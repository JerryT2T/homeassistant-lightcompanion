"""WebSocket API consumed by the Lightcompanion card and panel."""

from __future__ import annotations

import inspect
import logging
from dataclasses import asdict
from datetime import timedelta
from typing import Any

import voluptuous as vol
from homeassistant.components import websocket_api
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import area_registry as ar
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.event import async_track_time_interval

from .const import (
    CONF_API_KEY,
    CONF_PLAYER_OVERRIDES,
    DEFAULT_MODELS,
    DOMAIN,
    KEY_PROVIDERS,
    LLM_PROVIDERS,
)
from .engine import EffectBlockedError
from .lights import async_list_areas
from .settings import Settings, validate_options
from .suggest import FavoriteBook, async_situation, build_suggestions, favorite_label

_LOGGER = logging.getLogger(__name__)

_REGISTERED = "ws_registered"
_FAVORITES = "favorites"
_FAVORITES_STORE = "favorites_store"
FAVORITES_KEY = f"{DOMAIN}.favorites"
FAVORITES_SAVE_DELAY = 30
MAX_CHAT_ROOMS = 50
MAX_CONVERSATION_ID = 100
MAX_FORGET_TEXT = 200
SUBSCRIBE_REFRESH = timedelta(seconds=10)


def _entry(hass: HomeAssistant) -> ConfigEntry | None:
    for entry in hass.config_entries.async_loaded_entries(DOMAIN):
        if getattr(entry, "runtime_data", None) is not None:
            return entry
    return None


async def _favorites(hass: HomeAssistant) -> FavoriteBook:
    """The per-user favorite book, loaded once and kept across entry reloads."""
    data = hass.data.setdefault(DOMAIN, {})
    book = data.get(_FAVORITES)
    if book is None:
        from homeassistant.helpers.storage import Store

        store = data.setdefault(_FAVORITES_STORE, Store(hass, 1, FAVORITES_KEY))
        try:
            stored = await store.async_load()
        except Exception:
            _LOGGER.warning("Could not read the quick suggestion history", exc_info=True)
            stored = None
        book = data.setdefault(_FAVORITES, FavoriteBook(stored))
    return book


def _user_id(connection: websocket_api.ActiveConnection) -> str | None:
    user = getattr(connection, "user", None)
    return getattr(user, "id", None)


def _save_favorites(hass: HomeAssistant, book: FavoriteBook) -> None:
    store = hass.data[DOMAIN].get(_FAVORITES_STORE)
    if store is not None:
        store.async_delay_save(book.as_data, FAVORITES_SAVE_DELAY)


async def _remember_favorite(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, text: str, result: Any
) -> None:
    """Remember what the user had done, short, for the quick suggestions."""
    if not getattr(result, "applied", False) or getattr(result, "error", None):
        return
    label = favorite_label(text, getattr(result, "label", ""))
    if not label:
        return
    from homeassistant.util import dt as dt_util

    book = await _favorites(hass)
    if book.record(_user_id(connection), label, dt_util.now().hour):
        _save_favorites(hass, book)


def _not_loaded(connection: websocket_api.ActiveConnection, msg_id: int) -> None:
    connection.send_error(msg_id, "not_loaded", "Light Companion is not loaded")


async def _maybe_await(value: Any) -> Any:
    return await value if inspect.isawaitable(value) else value


def _known_area(hass: HomeAssistant, area_id: str) -> bool:
    return ar.async_get(hass).async_get_area(area_id) is not None


def _light_candidates(hass: HomeAssistant) -> list[dict[str, Any]]:
    ent_reg = er.async_get(hass)
    dev_reg = dr.async_get(hass)
    area_reg = ar.async_get(hass)
    out: list[dict[str, Any]] = []
    for state in hass.states.async_all("light"):
        reg = ent_reg.async_get(state.entity_id)
        area_id = reg.area_id if reg else None
        if reg and not area_id and reg.device_id and (dev := dev_reg.async_get(reg.device_id)):
            area_id = dev.area_id
        area = area_reg.async_get_area(area_id) if area_id else None
        out.append(
            {
                "entity_id": state.entity_id,
                "name": state.name,
                "area": area.name if area else None,
            }
        )
    return sorted(out, key=lambda c: c["name"].casefold())


def _providers() -> list[dict[str, Any]]:
    return [
        {
            "id": provider,
            "needs_api_key": provider in KEY_PROVIDERS,
            "default_model": DEFAULT_MODELS.get(provider),
        }
        for provider in LLM_PROVIDERS
    ]


def _settings_payload(hass: HomeAssistant, settings: Settings, connection: Any) -> dict[str, Any]:
    return {
        "settings": settings.public_dict(),
        "is_admin": bool(connection.user and connection.user.is_admin),
        "providers": _providers(),
        "light_candidates": _light_candidates(hass),
    }


@websocket_api.websocket_command({vol.Required("type"): "lightcompanion/areas"})
@websocket_api.async_response
async def ws_areas(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """List areas with lights, enriched with the music player."""
    entry = _entry(hass)
    if entry is None:
        _not_loaded(connection, msg["id"])
        return
    data = entry.runtime_data
    areas = await _maybe_await(async_list_areas(hass, data.settings))
    result = []
    for area in areas:
        area = dict(area)
        area["player"] = data.music.player_for_area(area["area_id"])
        result.append(area)
    connection.send_result(msg["id"], {"areas": result})


_CONVERSATION_ID = vol.All(str, vol.Length(min=1, max=MAX_CONVERSATION_ID))
_ROOM_HINT = vol.Any(None, vol.All(str, vol.Length(max=200)))


def _conversation_key(connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> str:
    """Chat memory key: an explicit id, else one conversation per user and card room."""
    if msg.get("conversation_id"):
        return f"id:{msg['conversation_id']}"
    user = getattr(connection, "user", None)
    return f"user:{getattr(user, 'id', None) or 'anonymous'}:{msg.get('area_id') or ''}"


@websocket_api.websocket_command(
    {
        vol.Required("type"): "lightcompanion/chat",
        vol.Exclusive("area_id", "rooms"): _ROOM_HINT,
        vol.Exclusive("area_ids", "rooms"): vol.All([str], vol.Length(max=MAX_CHAT_ROOMS)),
        vol.Required("text"): vol.All(str, vol.Length(min=1, max=2000)),
        vol.Optional("language"): str,
        vol.Optional("conversation_id"): _CONVERSATION_ID,
        vol.Optional("dry_run"): bool,
        vol.Optional("remember"): bool,
    }
)
@websocket_api.async_response
async def ws_chat(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Run one chat message.

    The AI works out the rooms from the text, the conversation and the state of
    the home. ``area_id`` is only a hint: the room of the card the chat runs in.
    ``area_ids`` (cards before 1.3) is taken as the default rooms. ``dry_run``
    plans and answers without touching a light. ``remember: false`` marks a
    one-tap follow-up such as "brighter": it stays out of the quick suggestions
    and refines the wish music follow re-plans from instead of replacing it.
    """
    entry = _entry(hass)
    if entry is None:
        _not_loaded(connection, msg["id"])
        return
    area_ids = list(msg.get("area_ids") or ())
    if msg.get("area_id"):
        area_ids = [msg["area_id"]]
    for area_id in area_ids:
        if not _known_area(hass, area_id):
            connection.send_error(msg["id"], "unknown_area", f"Unknown area {area_id}")
            return
    planner = entry.runtime_data.planner
    key = _conversation_key(connection, msg)
    try:
        if "area_ids" in msg:
            result = await planner.async_chat_rooms(
                area_ids, msg["text"], msg.get("language"), conversation=key
            )
        else:
            result = await planner.async_converse(
                msg["text"],
                msg.get("language"),
                area_id=area_ids[0] if area_ids else None,
                conversation=key,
                dry_run=bool(msg.get("dry_run")),
                follow_up=not msg.get("remember", True),
            )
    except EffectBlockedError as err:
        connection.send_error(msg["id"], "blocked", str(err))
        return
    except Exception:
        _LOGGER.exception("Chat failed")
        connection.send_error(msg["id"], "chat_failed", "Chat failed, see the log")
        return
    connection.send_result(msg["id"], asdict(result))
    if not msg.get("dry_run") and msg.get("remember", True):
        try:
            await _remember_favorite(hass, connection, msg["text"], result)
        except Exception:
            _LOGGER.debug("Could not remember the quick suggestion", exc_info=True)


@websocket_api.websocket_command(
    {
        vol.Required("type"): "lightcompanion/suggestions",
        vol.Optional("language"): vol.Any(None, vol.All(str, vol.Length(max=20))),
    }
)
@websocket_api.async_response
async def ws_suggestions(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Quick suggestions: the user's own favorites, then what fits the home right now."""
    situation = async_situation(hass)
    try:
        favorites = (await _favorites(hass)).top(_user_id(connection), situation.hour)
    except Exception:
        _LOGGER.debug("Quick suggestion history unavailable", exc_info=True)
        favorites = []
    items = build_suggestions(situation, favorites, msg.get("language"))
    connection.send_result(msg["id"], {"suggestions": [item.as_dict() for item in items]})


@websocket_api.websocket_command(
    {
        vol.Required("type"): "lightcompanion/suggestions/forget",
        vol.Required("text"): vol.All(str, vol.Length(min=1, max=MAX_FORGET_TEXT)),
    }
)
@websocket_api.async_response
async def ws_suggestions_forget(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Remove one of the user's own quick suggestions."""
    book = await _favorites(hass)
    removed = book.forget(_user_id(connection), msg["text"])
    if removed:
        _save_favorites(hass, book)
    connection.send_result(msg["id"], {"removed": removed})


@websocket_api.websocket_command(
    {
        vol.Required("type"): "lightcompanion/history",
        vol.Optional("area_id"): _ROOM_HINT,
        vol.Optional("conversation_id"): _CONVERSATION_ID,
    }
)
@callback
def ws_history(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """The remembered turns of this user's conversation (to restore the chat)."""
    entry = _entry(hass)
    if entry is None:
        _not_loaded(connection, msg["id"])
        return
    planner = entry.runtime_data.planner
    key = _conversation_key(connection, msg)
    connection.send_result(
        msg["id"], {"turns": planner.history(key), "areas": list(planner.last_rooms(key))}
    )


@websocket_api.websocket_command(
    {
        vol.Required("type"): "lightcompanion/reset",
        vol.Optional("area_id"): _ROOM_HINT,
        vol.Optional("conversation_id"): _CONVERSATION_ID,
    }
)
@callback
def ws_reset(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Forget this user's conversation; the lights stay as they are."""
    entry = _entry(hass)
    if entry is None:
        _not_loaded(connection, msg["id"])
        return
    entry.runtime_data.planner.reset(_conversation_key(connection, msg))
    connection.send_result(msg["id"], {})


@websocket_api.websocket_command(
    {vol.Required("type"): "lightcompanion/stop", vol.Required("area_id"): str}
)
@websocket_api.async_response
async def ws_stop(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Stop the effect of an area and restore its lights."""
    entry = _entry(hass)
    if entry is None:
        _not_loaded(connection, msg["id"])
        return
    if not _known_area(hass, msg["area_id"]):
        connection.send_error(msg["id"], "unknown_area", f"Unknown area {msg['area_id']}")
        return
    await entry.runtime_data.engine.async_stop(msg["area_id"])
    connection.send_result(msg["id"], {})


@websocket_api.websocket_command({vol.Required("type"): "lightcompanion/settings/get"})
@callback
def ws_settings_get(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Return the public settings (never the API key)."""
    entry = _entry(hass)
    if entry is None:
        _not_loaded(connection, msg["id"])
        return
    payload = _settings_payload(hass, entry.runtime_data.settings, connection)
    connection.send_result(msg["id"], payload)


@websocket_api.websocket_command(
    {vol.Required("type"): "lightcompanion/settings/set", vol.Required("options"): dict}
)
@websocket_api.require_admin
@callback
def ws_settings_set(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Merge partial options, validate, store (the entry reloads afterwards)."""
    entry = _entry(hass)
    if entry is None:
        _not_loaded(connection, msg["id"])
        return
    incoming = dict(msg["options"])
    incoming.pop("has_api_key", None)
    # An omitted or empty key keeps the stored one.
    if not incoming.get(CONF_API_KEY):
        incoming.pop(CONF_API_KEY, None)
    merged = {**entry.options, **incoming}
    try:
        validated = validate_options(merged)
    except vol.Invalid as err:
        connection.send_error(msg["id"], "invalid_options", str(err))
        return
    if CONF_PLAYER_OVERRIDES not in validated and CONF_PLAYER_OVERRIDES in merged:
        validated[CONF_PLAYER_OVERRIDES] = merged[CONF_PLAYER_OVERRIDES]
    hass.config_entries.async_update_entry(entry, options=validated)
    connection.send_result(
        msg["id"],
        {"settings": Settings.from_options(validated).public_dict()},
    )


@websocket_api.websocket_command({vol.Required("type"): "lightcompanion/subscribe"})
@callback
def ws_subscribe(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Stream engine/planner status."""
    entry = _entry(hass)
    if entry is None:
        _not_loaded(connection, msg["id"])
        return
    data = entry.runtime_data
    msg_id = msg["id"]

    @callback
    def _push(*_: Any) -> None:
        connection.send_message(
            websocket_api.event_message(
                msg_id,
                {"engine": data.engine.status(), "planner": data.planner.status()},
            )
        )

    unsub_engine = data.engine.async_add_listener(_push)
    # Planner pushes follow/budget changes directly; the timer stays as a fallback.
    add_planner_listener = getattr(data.planner, "async_add_listener", None)
    unsub_planner = add_planner_listener(_push) if add_planner_listener else None
    unsub_timer = async_track_time_interval(hass, _push, SUBSCRIBE_REFRESH)

    @callback
    def _unsub() -> None:
        unsub_engine()
        if unsub_planner:
            unsub_planner()
        unsub_timer()

    connection.subscriptions[msg_id] = _unsub
    connection.send_result(msg_id)
    _push()


@callback
def async_register_websocket_api(hass: HomeAssistant) -> None:
    """Register all commands once per Home Assistant instance."""
    store = hass.data.setdefault(DOMAIN, {})
    if store.get(_REGISTERED):
        return
    for handler in (
        ws_areas,
        ws_chat,
        ws_history,
        ws_reset,
        ws_stop,
        ws_settings_get,
        ws_settings_set,
        ws_subscribe,
        ws_suggestions,
        ws_suggestions_forget,
    ):
        websocket_api.async_register_command(hass, handler)
    store[_REGISTERED] = True
