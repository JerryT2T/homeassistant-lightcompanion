"""Chat + music-follow orchestration: LLM call -> repair -> validation -> engine."""

from __future__ import annotations

import asyncio
import dataclasses
import logging
from collections import OrderedDict
from collections.abc import Callable, Mapping, Sequence
from dataclasses import dataclass, field
from datetime import datetime
from typing import TYPE_CHECKING, Any

from .context import light_kinds
from .llm import LLMError, create_client
from .memory import (
    OUTCOME_APPLIED,
    OUTCOME_ASKED,
    OUTCOME_FAILED,
    OUTCOME_TALK,
    ConversationStore,
)
from .music import MusicProfile, ProfileCache, TrackInfo
from .plan import (
    ENTITY_LIST_KEYS,
    MAX_REPLY,
    LightPlan,
    PlanValidationError,
    clean_suggestions,
    infer_action,
    match_light,
    normalize_raw_plan,
    repair_raw_plan,
    validate_plan,
)
from .prompt import (
    TASK_CHAT,
    TASK_MUSIC,
    RoomInfo,
    RoomSection,
    build_chat_instructions,
    build_music_instructions,
    media_summary,
    plan_structure,
    retry_note,
)
from .rooms import Room, match_rooms, resolve_room, resolve_rooms

try:  # engine owner defines it; guard so this module stands alone
    from .engine import EffectBlockedError
except ImportError:  # pragma: no cover

    class EffectBlockedError(Exception):  # type: ignore[no-redef]
        """Fallback stand-in: ``entity_id`` is the light that blocks effects."""

        def __init__(self, entity_id: str = "") -> None:
            super().__init__(entity_id)
            self.entity_id = entity_id


if TYPE_CHECKING:
    from homeassistant.core import CALLBACK_TYPE, HomeAssistant

    from .ai_budget import AiBudget
    from .context import Floor, HomeContext, LightState, RoomFacts
    from .engine import EffectEngine
    from .lights import LightInfo
    from .llm import LLMClient
    from .music import MusicService
    from .settings import Settings

_LOGGER = logging.getLogger(__name__)

PLAN_CACHE_SIZE = 100
# One-tap follow-ups ("a bit brighter") kept with the wish music follow re-plans from.
MAX_WISH_FOLLOW_UPS = 3
TEMPO_CLASSES = ("slow", "medium", "fast")
# Light lists of every room go into the prompt up to this many lights in the home;
# above it only the rooms in play are listed (the AI can still choose the others).
MAX_AUTO_LIGHTS = 60
# LLM failures worth one more try: the model answered, just not usably.
RETRY_CODES = ("invalid_json", "no_answer")
# What a room may change against the shared plan.
OVERRIDE_KEYS = (
    "action",
    "palette",
    "color_temp_kelvin",
    "brightness_pct",
    "pattern",
    "tempo",
    "intensity",
    "transition_s",
    "duration_min",
    "follow_music",
    "party",
    "targets",
    "special_targets",
    "off_targets",
    "native_effects",
)
MAX_LABEL = 40
_ROUTING_KEYS = ("rooms", "room_overrides", "suggestions", "label")

_REPLIES: dict[str, dict[str, str]] = {
    "rate_limited": {
        "en": "I have used up my AI calls for this hour. The current lights stay as they are.",
        "de": (
            "Mein KI-Kontingent für diese Stunde ist aufgebraucht. "
            "Das aktuelle Licht bleibt, wie es ist."
        ),
    },
    "no_lights": {
        "en": "There are no lights here that I may control.",
        "de": "Hier gibt es keine Lichter, die ich steuern darf.",
    },
    "invalid_plan": {
        "en": "I could not turn that into a safe lighting plan, so nothing was changed.",
        "de": "Daraus konnte ich keinen sicheren Lichtplan machen, deshalb wurde nichts verändert.",
    },
    "llm": {
        "en": "The AI did not answer ({code}). Nothing was changed.",
        "de": "Die KI hat nicht geantwortet ({code}). Es wurde nichts verändert.",
    },
    "blocked": {
        "en": "Effects are paused right now: {name} is on.",
        "de": "Effekte sind gerade pausiert: {name} ist an.",
    },
    "no_room": {
        "en": "Which room do you mean?",
        "de": "Welchen Raum meinst du?",
    },
    "done": {"en": "Done.", "de": "Erledigt."},
}


def _msg(key: str, language: str | None, **kwargs: str) -> str:
    table = _REPLIES[key]
    lang = (language or "en").lower()[:2]
    return table.get(lang, table["en"]).format(**kwargs)


def _area_lights(hass: HomeAssistant, area_id: str, settings: Settings) -> list[LightInfo]:
    from .lights import async_area_lights

    return async_area_lights(hass, area_id, settings)


def _refined_wish(wish: str, follow_up: str) -> str:
    """The wish of a room with a one-tap follow-up added: the wish itself stays first."""
    if not wish:
        return follow_up
    base, *earlier = wish.split("\n")
    return "\n".join([base, *earlier[1 - MAX_WISH_FOLLOW_UPS :], follow_up])


def _area_name(hass: HomeAssistant, area_id: str) -> str:
    try:
        from homeassistant.helpers import area_registry as ar

        area = ar.async_get(hass).async_get_area(area_id)
        return area.name if area else area_id
    except Exception:
        return area_id


def _friendly_name(hass: HomeAssistant, entity_id: str) -> str:
    state = hass.states.get(entity_id)
    name = state.attributes.get("friendly_name") if state else None
    return str(name) if name else entity_id


def _room_directory(hass: HomeAssistant, settings: Settings) -> list[Room]:
    """The fixed room list: every area that has a light Light Companion may control."""
    from homeassistant.helpers import area_registry as ar

    from .lights import async_list_areas

    area_reg = ar.async_get(hass)
    rooms: list[Room] = []
    for area in async_list_areas(hass, settings):
        count = sum(1 for light in area["lights"] if not light["excluded"])
        if not count:
            continue
        entry = area_reg.async_get_area(area["area_id"])
        aliases = tuple(sorted(a for a in (entry.aliases if entry else ()) if a and a.strip()))
        rooms.append(
            Room(
                area_id=area["area_id"],
                name=area["name"],
                aliases=aliases,
                floor=area.get("floor_name"),
                light_count=count,
            )
        )
    return rooms


def _other_areas(hass: HomeAssistant, known: set[str]) -> list[Room]:
    """Areas without a light Light Companion may control: context for the AI only."""
    try:
        from homeassistant.helpers import area_registry as ar
        from homeassistant.helpers import floor_registry as fr

        floor_reg = fr.async_get(hass)
        others: list[Room] = []
        for area in ar.async_get(hass).async_list_areas():
            if area.id in known:
                continue
            floor = floor_reg.async_get_floor(area.floor_id) if area.floor_id else None
            aliases = tuple(sorted(a for a in area.aliases if a and a.strip()))
            others.append(Room(area.id, area.name, aliases, floor.name if floor else None))
        return sorted(others, key=lambda room: room.name.lower())
    except Exception:
        _LOGGER.debug("Other areas unavailable", exc_info=True)
        return []


def _home_context(hass: HomeAssistant) -> HomeContext | None:
    """Time, season, daylight and weather; None when it cannot be read."""
    try:
        from .context import async_home_context

        return async_home_context(hass)
    except Exception:
        _LOGGER.debug("Home context unavailable", exc_info=True)
        return None


def _floors(hass: HomeAssistant) -> list[Floor]:
    try:
        from .context import async_floors

        return async_floors(hass)
    except Exception:
        _LOGGER.debug("Floors unavailable", exc_info=True)
        return []


def _room_facts(
    hass: HomeAssistant, lights_by_area: Mapping[str, Sequence[LightInfo]]
) -> dict[str, RoomFacts]:
    try:
        from .context import async_room_facts

        return async_room_facts(hass, lights_by_area)
    except Exception:
        _LOGGER.debug("Room facts unavailable", exc_info=True)
        return {}


def _light_states(hass: HomeAssistant, lights: Sequence[LightInfo]) -> dict[str, LightState]:
    try:
        from .context import light_states

        return light_states(hass, lights)
    except Exception:
        _LOGGER.debug("Light states unavailable", exc_info=True)
        return {}


def _id_list(value: Any) -> list[Any]:
    if isinstance(value, str):
        return [value]
    return list(value) if isinstance(value, (list, tuple)) else []


def _raw_for_room(
    raw: dict[str, Any],
    lights: list[LightInfo],
    *,
    listed: bool,
    override: Mapping[str, Any] | None = None,
) -> dict[str, Any] | None:
    """The shared plan narrowed to one room; None when the plan skips that room.

    ``override`` holds what this room does differently. ``listed`` says whether
    the model saw this room's lights. A plan whose ``targets`` name lights, but
    none of a listed room, leaves that room alone (or only switches off or adds
    the lights it names there); a room the model chose without seeing its lights
    gets the plan on all its normal lights. Lights that are not in this room are
    dropped from every list, so an unknown id can never reach a light service.
    """
    allowed = {light.entity_id: light for light in lights if not light.excluded}
    out = dict(raw)
    for key in _ROUTING_KEYS:
        out.pop(key, None)
    if override:
        merged = {key: value for key, value in override.items() if key in OVERRIDE_KEYS}
        if merged.get("palette") and "color_temp_kelvin" not in merged:
            out["color_temp_kelvin"] = None
        if merged.get("color_temp_kelvin") is not None and "palette" not in merged:
            out["palette"] = []
        out.update(merged)
        out = dict(normalize_raw_plan(out))
    targeted = bool(_id_list(out.get("targets")))
    for key in ENTITY_LIST_KEYS:
        if out.get(key) is not None:
            found = [match_light(item, allowed) for item in _id_list(out[key])]
            out[key] = list(dict.fromkeys(entity_id for entity_id in found if entity_id))
    effects = out.get("native_effects")
    if isinstance(effects, dict):
        out["native_effects"] = {
            entity_id: effect
            for name, effect in effects.items()
            if (entity_id := match_light(name, allowed))
        }
    if targeted and not out.get("targets"):
        if out.get("special_targets"):
            out["targets"] = list(out["special_targets"])  # only the opt-in lights named here
        elif out.get("off_targets"):
            out.update(action="off", targets=list(out["off_targets"]), off_targets=[])
        elif listed:
            return None
    return out


@dataclass(frozen=True, slots=True)
class ChatResult:
    reply: str
    applied: bool
    plan: dict[str, Any] | None
    error: str | None
    areas: tuple[str, ...] = ()
    suggestions: tuple[str, ...] = ()
    label: str = ""  # a few words naming what was done (for quick suggestions)
    looks: tuple[dict[str, Any], ...] = ()  # per applied room: colors, brightness, pattern


@dataclass(slots=True)
class _Follow:
    unsub: Callable[[], None]
    track: TrackInfo | None = None
    last_uri: str | None = None
    error: str | None = None
    profile: MusicProfile | None = None
    task: asyncio.Task | None = None


@dataclass(slots=True)
class _Scene:
    """What one chat message can work with."""

    directory: list[Room]
    defaults: list[str]  # the card's room, or the fixed rooms of a service call
    fixed: bool
    hinted: list[str] = field(default_factory=list)  # rooms matched in the text
    recent: list[str] = field(default_factory=list)  # rooms of the conversation so far
    listed: list[str] = field(default_factory=list)  # rooms whose lights the AI sees
    lights: dict[str, list[LightInfo]] = field(default_factory=dict)
    others: list[Room] = field(default_factory=list)  # areas without a usable light


@dataclass(slots=True)
class _Outcome:
    """A model answer turned into validated per-room plans."""

    reply: str
    action: str
    rooms: list[str]
    plans: list[tuple[str, LightPlan, list[LightInfo]]] = field(default_factory=list)
    suggestions: tuple[str, ...] = ()
    no_room: bool = False
    label: str = ""


class Planner:
    def __init__(  # noqa: PLR0913 - contract signature
        self,
        hass: HomeAssistant,
        settings: Settings,
        budget: AiBudget,
        engine: EffectEngine,
        music: MusicService,
        *,
        client: LLMClient | None = None,
        memory: ConversationStore | None = None,
    ) -> None:
        self.hass = hass
        self._settings = settings
        self._budget = budget
        self._engine = engine
        self._music = music
        self._client = client
        self._memory = memory or ConversationStore()
        self._last_text: dict[str, str] = {}
        self._last_plan: dict[str, LightPlan] = {}
        self._follow: dict[str, _Follow] = {}
        self._profiles = ProfileCache()
        self._plan_cache: OrderedDict[tuple[str, str, str], dict[str, Any]] = OrderedDict()
        self._locks: dict[str, asyncio.Lock] = {}
        self._listeners: list[Callable[[], None]] = []
        self._unsub_engine: Callable[[], None] | None = None

    # -- lifecycle -------------------------------------------------------------

    async def async_start(self) -> None:
        if self._client is None:
            try:
                self._client = create_client(self.hass, self._settings)
            except LLMError as err:
                _LOGGER.warning("LLM provider not usable: %s", err.code)
        add_listener = getattr(self._engine, "async_add_listener", None)
        if add_listener is not None and self._unsub_engine is None:
            self._unsub_engine = add_listener(self._on_engine_change)

    async def async_stop(self) -> None:
        if self._unsub_engine is not None:
            self._unsub_engine()
            self._unsub_engine = None
        for area_id in list(self._follow):
            self._unfollow(area_id)

    # -- listeners (extra, additive: lets the WS subscription push planner changes) ----

    def async_add_listener(self, cb: Callable[[], None]) -> CALLBACK_TYPE:
        self._listeners.append(cb)

        def _remove() -> None:
            if cb in self._listeners:
                self._listeners.remove(cb)

        return _remove

    def _notify(self) -> None:
        for cb in list(self._listeners):
            try:
                cb()
            except Exception:
                _LOGGER.debug("planner listener failed", exc_info=True)

    def _on_engine_change(self) -> None:
        """Keep plan memory and music follow in step with what the engine plays.

        The engine ends plans on its own (time limit, a user taking over, a
        blocking entity) and brings a previous plan back after a time limit.
        """
        is_active = getattr(self._engine, "is_active", None)
        current = getattr(self._engine, "current", None)
        if is_active is None or current is None:
            return
        for area_id in [a for a in self._last_plan if not is_active(a)]:
            self._last_plan.pop(area_id, None)
        for area_id in list(self._follow):
            plan = current(area_id)
            if plan is None or not plan.follow_music:
                self._unfollow(area_id)
        status = getattr(self._engine, "status", None)
        for area_id in status() if status is not None else ():
            plan = current(area_id)
            if plan is not None and plan.follow_music and area_id not in self._follow:
                self._follow_area(area_id)

    # -- chat ------------------------------------------------------------------

    async def async_chat(
        self,
        area_id: str,
        text: str,
        language: str | None,
        *,
        conversation: str | None = None,
    ) -> ChatResult:
        """Chat for exactly one room (services, automations): the text cannot re-route."""
        return await self._converse(
            text, language, rooms=[area_id], fixed=True, conversation=conversation
        )

    async def async_chat_rooms(
        self,
        area_ids: Sequence[str],
        text: str,
        language: str | None,
        *,
        route: bool = True,
        conversation: str | None = None,
    ) -> ChatResult:
        """Chat with the given rooms as default; with ``route`` the AI may pick others."""
        return await self._converse(
            text, language, rooms=area_ids, fixed=not route, conversation=conversation
        )

    async def async_converse(  # noqa: PLR0913 - keyword-only chat inputs
        self,
        text: str,
        language: str | None,
        *,
        area_id: str | None = None,
        conversation: str | None = None,
        dry_run: bool = False,
        follow_up: bool = False,
    ) -> ChatResult:
        """Free chat: the AI works out the rooms itself; ``area_id`` is only a hint.

        With ``dry_run`` the answer is planned and remembered but no light is touched.
        A ``follow_up`` ("a bit brighter") refines the wish of its rooms instead of
        replacing it: music follow keeps re-planning from the wish it belongs to.
        """
        return await self._converse(
            text,
            language,
            rooms=[area_id] if area_id else [],
            fixed=False,
            conversation=conversation,
            dry_run=dry_run,
            follow_up=follow_up,
        )

    def history(self, conversation: str | None) -> list[dict[str, Any]]:
        """The remembered turns of a conversation, oldest first."""
        return [turn.as_dict() for turn in self._memory.turns(conversation)]

    def last_rooms(self, conversation: str | None) -> tuple[str, ...]:
        return self._memory.last_rooms(conversation)

    def reset(self, conversation: str | None) -> None:
        """Forget a conversation (the lights stay as they are)."""
        self._memory.clear(conversation)

    async def _converse(  # noqa: PLR0913 - keyword-only chat inputs
        self,
        text: str,
        language: str | None,
        *,
        rooms: Sequence[str],
        fixed: bool,
        conversation: str | None,
        dry_run: bool = False,
        follow_up: bool = False,
    ) -> ChatResult:
        result, about, did = await self._chat(
            text,
            language,
            rooms=rooms,
            fixed=fixed,
            conversation=conversation,
            dry_run=dry_run,
            follow_up=follow_up,
        )
        if result.error is not None:
            outcome = OUTCOME_FAILED
        elif result.applied:
            outcome = OUTCOME_APPLIED
        elif result.suggestions or result.reply.rstrip().endswith("?"):
            outcome = OUTCOME_ASKED
        else:
            outcome = OUTCOME_TALK
        self._memory.add(
            conversation,
            user=text,
            reply=result.reply,
            rooms=tuple(about),
            did=did,
            outcome=outcome,
            suggestions=result.suggestions,
            looks=result.looks,
        )
        return result

    def _scene(
        self, text: str, rooms: Sequence[str], fixed: bool, conversation: str | None
    ) -> _Scene:
        settings = self._settings
        if fixed:
            defaults = list(dict.fromkeys(rooms))
            lights = {a: _area_lights(self.hass, a, settings) for a in defaults}
            directory = [
                Room(a, _area_name(self.hass, a), light_count=len(lights[a])) for a in defaults
            ]
            return _Scene(directory, defaults, True, listed=list(defaults), lights=lights)
        directory = _room_directory(self.hass, settings)
        known = {room.area_id for room in directory}
        lights = {
            room.area_id: _area_lights(self.hass, room.area_id, settings) for room in directory
        }
        scene = _Scene(
            directory,
            [a for a in dict.fromkeys(rooms) if a in known],
            False,
            hinted=match_rooms(text, directory),
            recent=[a for a in self._memory.last_rooms(conversation) if a in known],
            lights=lights,
            others=_other_areas(self.hass, known),
        )
        if sum(room.light_count for room in directory) <= MAX_AUTO_LIGHTS:
            scene.listed = [room.area_id for room in directory]
        else:
            scene.listed = list(dict.fromkeys([*scene.defaults, *scene.hinted, *scene.recent]))
        return scene

    def _instructions(
        self, scene: _Scene, text: str, language: str | None, conversation: str | None
    ) -> str:
        settings = self._settings
        names = {room.area_id: room.name for room in scene.directory}
        notes = getattr(settings, "room_notes", None) or {}
        facts = _room_facts(self.hass, scene.lights)
        info: dict[str, RoomInfo] = {}
        media: dict[str, list[dict[str, str]] | None] = {}
        for room in scene.directory:
            area = room.area_id
            lights = [light for light in scene.lights.get(area, ()) if not light.excluded]
            media[area] = self._media(area)
            info[area] = RoomInfo(
                lights=sum(1 for light in lights if not getattr(light, "special", False)),
                special=sum(1 for light in lights if getattr(light, "special", False)),
                kinds=light_kinds(lights),
                facts=facts.get(area),
                media=media_summary(media[area]),
                running=self._running_text(area),
                note=str(notes.get(area) or ""),
            )
        sections = [
            RoomSection(
                area,
                names.get(area, area),
                scene.lights[area],
                media.get(area),
                self._music.track(area),
                _light_states(self.hass, scene.lights[area]),
            )
            for area in scene.listed
            if scene.lights.get(area)
        ]
        return build_chat_instructions(
            rooms=scene.directory,
            sections=sections,
            settings=settings,
            text=text,
            language=language,
            home=_home_context(self.hass),
            floors=[] if scene.fixed else _floors(self.hass),
            room_info=info,
            card_rooms=[] if scene.fixed else scene.defaults,
            fixed_rooms=scene.defaults if scene.fixed else [],
            history=self._memory.turns(conversation),
            now=self._memory.now(),
            other_areas=scene.others,
            other_media={
                room.area_id: media_summary(self._media(room.area_id)) for room in scene.others
            },
            named_others=match_rooms(text, scene.others),
        )

    async def _chat(  # noqa: PLR0911, PLR0913 - one linear chat flow with early exits
        self,
        text: str,
        language: str | None,
        *,
        rooms: Sequence[str],
        fixed: bool,
        conversation: str | None,
        dry_run: bool = False,
        follow_up: bool = False,
    ) -> tuple[ChatResult, list[str], str]:
        """One chat message -> (result, rooms it was about, what was done)."""
        scene = self._scene(text, rooms, fixed, conversation)
        if not (any(scene.lights.values()) if fixed else scene.directory):
            return ChatResult(_msg("no_lights", language), False, None, "no_lights"), [], ""
        if not self._budget.try_spend():
            self._notify()
            return ChatResult(_msg("rate_limited", language), False, None, "rate_limited"), [], ""

        instructions = self._instructions(scene, text, language, conversation)
        structure = plan_structure(with_rooms=True)
        outcome: _Outcome | None = None
        reason = ""
        for attempt in range(2):
            prompt_text = instructions if not reason else f"{instructions}\n\n{retry_note(reason)}"
            try:
                raw = await self._generate(TASK_CHAT, prompt_text, structure)
            except LLMError as err:
                if attempt == 0 and err.code in RETRY_CODES and self._budget.try_spend():
                    reason = "it was not one JSON object"
                    continue
                self._notify()
                return (
                    ChatResult(_msg("llm", language, code=err.code), False, None, err.code),
                    [],
                    "",
                )
            _LOGGER.debug("Chat prompt %s chars, answer: %s", len(prompt_text), raw)
            try:
                outcome = self._outcome(raw, scene)
                break
            except PlanValidationError as err:
                _LOGGER.warning("Rejected LLM plan (attempt %s): %s", attempt + 1, err)
                reason = str(err)
                if attempt == 0 and not self._budget.try_spend():
                    break
        self._notify()
        if outcome is None:
            return ChatResult(_msg("invalid_plan", language), False, None, "invalid_plan"), [], ""
        if outcome.no_room:
            # The AI wants to act but no room can be worked out: ask instead of guessing.
            reply = outcome.reply if outcome.reply.endswith("?") else _msg("no_room", language)
            names = outcome.suggestions or tuple(room.name for room in scene.directory[:4])
            return ChatResult(reply, False, None, None, (), names), [], ""
        if not outcome.plans:
            if outcome.action == "none":
                reply = outcome.reply or _msg("done", language)
                result = ChatResult(reply, False, None, None, (), outcome.suggestions)
                return result, outcome.rooms, ""
            return ChatResult(_msg("no_lights", language), False, None, "no_lights"), [], ""
        if dry_run:
            head = outcome.plans[0][1]
            areas = [area for area, _, _ in outcome.plans]
            did = "; ".join(f"{area}: {plan.summary()}" for area, plan, _ in outcome.plans)
            reply = outcome.reply or head.reply or _msg("done", language)
            return ChatResult(reply, False, head.as_dict(), None, tuple(areas)), areas, did
        return await self._apply_plans(outcome, text, language, follow_up=follow_up)

    async def _apply_plans(
        self, outcome: _Outcome, text: str, language: str | None, *, follow_up: bool = False
    ) -> tuple[ChatResult, list[str], str]:
        head = outcome.plans[0][1]
        applied: list[str] = []
        done: list[tuple[str, LightPlan]] = []
        failure: ChatResult | None = None
        for area, plan, lights in outcome.plans:
            result = await self._execute(area, plan, lights, source="chat", language=language)
            if result.error is not None:
                failure = failure or result
                continue
            wish = self._last_text.get(area, "")
            self._last_text[area] = _refined_wish(wish, text) if follow_up else text
            if not result.applied:
                continue
            applied.append(area)
            done.append((area, plan))
            if plan.action == "stop":
                self._last_plan.pop(area, None)
                self._unfollow(area)
                continue
            self._last_plan[area] = plan
            if plan.action == "apply" and plan.follow_music:
                self._follow_area(area)
            else:
                self._unfollow(area)
        self._notify()
        if failure is not None and not applied:
            return failure, outcome.rooms, ""
        summaries = {plan.summary() for _, plan in done}
        if len(summaries) == 1:
            did = summaries.pop()
        else:
            did = "; ".join(f"{area}: {plan.summary()}" for area, plan in done)
        reply = outcome.reply or head.reply or _msg("done", language)
        result = ChatResult(
            reply,
            bool(applied),
            head.as_dict(),
            None,
            tuple(applied),
            label=outcome.label,
            looks=tuple({"area": area, **plan.look()} for area, plan in done),
        )
        return result, applied or outcome.rooms, did

    def _outcome(self, raw: Any, scene: _Scene) -> _Outcome:
        """Rooms and validated per-room plans of one model answer."""
        raw = normalize_raw_plan(raw)
        if not isinstance(raw, dict):
            raise PlanValidationError("the answer must be one JSON object")
        text = raw.get("reply")
        reply = text.strip()[:MAX_REPLY] if isinstance(text, str) else ""
        action = infer_action(raw)
        overrides = self._overrides(raw, scene)
        rooms = self._rooms(raw, scene, overrides, action)
        label = raw.get("label")
        outcome = _Outcome(
            reply,
            action,
            rooms,
            suggestions=clean_suggestions(raw.get("suggestions")),
            label=" ".join(label.split())[:MAX_LABEL] if isinstance(label, str) else "",
        )
        acting = action != "none" or any(o.get("action") for o in overrides.values())
        if not acting:
            return outcome
        if not rooms:
            outcome.no_room = True
            return outcome
        for area in rooms:
            lights = scene.lights.get(area)
            if lights is None:
                lights = scene.lights[area] = _area_lights(self.hass, area, self._settings)
            if not lights:
                continue
            room_raw = _raw_for_room(
                raw, lights, listed=area in scene.listed, override=overrides.get(area)
            )
            if room_raw is None:
                continue
            current = self._current_plan(area)
            repaired, notes = repair_raw_plan(
                room_raw, lights, inherit=current.as_dict() if current else None
            )
            if notes:
                _LOGGER.debug("Repaired plan for %s: %s", area, "; ".join(notes))
            if repaired["action"] == "none":
                continue
            outcome.plans.append((area, validate_plan(repaired, lights, self._settings), lights))
        if _id_list(raw.get("targets")) and not outcome.plans:
            raise PlanValidationError(
                "targets names lights that exist in none of the chosen rooms; use entity ids "
                "from the light lists"
            )
        return outcome

    def _overrides(self, raw: dict[str, Any], scene: _Scene) -> dict[str, dict[str, Any]]:
        value = raw.get("room_overrides")
        out: dict[str, dict[str, Any]] = {}
        if not isinstance(value, Mapping):
            return out
        for key, override in value.items():
            area = resolve_room(key, scene.directory)
            if area is None or not isinstance(override, Mapping):
                continue
            if scene.fixed and area not in scene.defaults:
                continue
            out[area] = dict(override)
        return out

    def _rooms(
        self, raw: dict[str, Any], scene: _Scene, overrides: Mapping[str, Any], action: str
    ) -> list[str]:
        """Rooms an answer is about: the model's choice, else the best fallback."""
        if scene.fixed:
            return list(scene.defaults)
        wanted = resolve_rooms(raw.get("rooms"), scene.directory)
        if not wanted and action != "none":
            wanted = list(scene.hinted or scene.recent or scene.defaults)
        # Rooms of lights the model named without listing their room.
        owner = {
            light.entity_id: area
            for area, lights in scene.lights.items()
            for light in lights
            if not light.excluded
        }
        for key in ENTITY_LIST_KEYS:
            for item in _id_list(raw.get(key)):
                area = None
                if isinstance(item, str):
                    area = owner.get(item) or owner.get(f"light.{item}")
                if area and area not in wanted:
                    wanted.append(area)
        for area in overrides:
            if area not in wanted:
                wanted.append(area)
        return wanted

    def _current_plan(self, area_id: str) -> LightPlan | None:
        """The plan playing in a room: the engine knows best (time limits, takeovers)."""
        current = getattr(self._engine, "current", None)
        if current is not None:
            return current(area_id)
        return self._last_plan.get(area_id)

    def _running_text(self, area_id: str) -> str:
        """What Light Companion plays in a room right now, for the room list."""
        plan = self._current_plan(area_id)
        if plan is None:
            return ""
        text = plan.summary()
        status = getattr(self._engine, "status", None)
        until = (status().get(area_id) or {}).get("until") if status is not None else None
        if isinstance(until, str):
            try:
                end = datetime.fromisoformat(until)
                minutes = max(0, round((end - datetime.now(end.tzinfo)).total_seconds() / 60))
                text += f", {minutes} min left then back to the previous state"
            except ValueError:
                pass
        return text

    def _media(self, area_id: str) -> list[dict[str, str]] | None:
        """Active media players of the room, or None when that cannot be read."""
        reader = getattr(self._music, "media_context", None)
        if reader is None:
            return None
        try:
            return list(reader(area_id))
        except Exception:
            _LOGGER.debug("Media context unavailable for %s", area_id, exc_info=True)
            return None

    async def _execute(
        self,
        area_id: str,
        plan: LightPlan,
        lights: list[LightInfo],
        *,
        source: str,
        language: str | None = None,
    ) -> ChatResult:
        as_dict = plan.as_dict()
        if plan.action == "none":
            return ChatResult(plan.reply, False, as_dict, None)
        if plan.action == "stop":
            await self._engine.async_stop(area_id, restore=True)
            return ChatResult(plan.reply, True, as_dict, None)
        chosen = plan.chosen(lights)
        if not chosen:  # e.g. a room that only has opt-in lights the plan leaves out
            return ChatResult(plan.reply, False, as_dict, None)
        try:
            await self._engine.async_apply(area_id, plan, chosen, source=source)
        except EffectBlockedError as err:
            name = _friendly_name(self.hass, err.entity_id)
            return ChatResult(_msg("blocked", language, name=name), False, None, "blocked")
        return ChatResult(plan.reply, True, as_dict, None)

    async def _generate(
        self, task: str, instructions: str, structure: dict[str, Any]
    ) -> dict[str, Any]:
        if self._client is None:
            self._client = create_client(self.hass, self._settings)
        return await self._client.async_generate(
            task_name=task, instructions=instructions, schema=structure
        )

    # -- music follow ------------------------------------------------------------

    def _follow_area(self, area_id: str) -> None:
        current = self._music.track(area_id)
        existing = self._follow.get(area_id)
        if existing is not None:
            existing.track = current
            existing.last_uri = current.uri if current else existing.last_uri
            existing.error = None
            return

        def _on_track(track: TrackInfo | None) -> None:
            self._on_track(area_id, track)

        unsub = self._music.async_track_listener(area_id, _on_track)
        self._follow[area_id] = _Follow(
            unsub=unsub, track=current, last_uri=current.uri if current else None
        )

    def _unfollow(self, area_id: str) -> None:
        follow = self._follow.pop(area_id, None)
        if follow is None:
            return
        follow.unsub()
        if follow.task is not None and not follow.task.done():
            follow.task.cancel()

    def _on_track(self, area_id: str, track: TrackInfo | None) -> None:
        follow = self._follow.get(area_id)
        if follow is None:
            return
        follow.track = track
        self._notify()
        if track is None or not track.is_playing or not track.uri:
            return  # keep the running plan
        if track.uri == follow.last_uri:
            return
        follow.last_uri = track.uri
        if follow.task is not None and not follow.task.done():
            follow.task.cancel()
        follow.task = self.hass.async_create_task(self._async_replan(area_id, track))

    async def _async_replan(self, area_id: str, track: TrackInfo) -> None:
        follow = self._follow.get(area_id)
        if follow is None:
            return
        lock = self._locks.setdefault(area_id, asyncio.Lock())
        async with lock:
            try:
                await self._replan(area_id, track, follow)
            except asyncio.CancelledError:
                raise
            except Exception:
                _LOGGER.exception("Music replan failed for %s", area_id)
            self._notify()

    async def _replan(self, area_id: str, track: TrackInfo, follow: _Follow) -> None:
        lights = _area_lights(self.hass, area_id, self._settings)
        if not lights:
            return
        last_text = self._last_text.get(area_id, "")
        uri = track.uri or ""
        cache_key = (uri, last_text, self._settings.llm_provider)
        raw = self._plan_cache.get(cache_key)
        profile = self._profiles.get(uri)

        if raw is None:
            cover, bpm = await asyncio.gather(
                self._music.async_cover_palette(track),
                self._music.async_bpm(track),
                return_exceptions=True,
            )
            cover = () if isinstance(cover, BaseException) else cover
            bpm = None if isinstance(bpm, BaseException) else bpm
            if not self._budget.try_spend():
                follow.error = "rate_limited"
                return
            previous = self._current_plan(area_id)
            instructions = build_music_instructions(
                area_name=_area_name(self.hass, area_id),
                lights=lights,
                settings=self._settings,
                last_text=last_text,
                language=None,
                track=track,
                profile=profile,
                bpm=bpm,
                cover_palette=cover,
                current_plan=previous.as_dict() if previous else None,
                need_profile=profile is None,
                media=self._media(area_id),
                home=_home_context(self.hass),
            )
            try:
                raw = await self._generate(
                    TASK_MUSIC, instructions, plan_structure(with_profile=profile is None)
                )
            except LLMError as err:
                follow.error = err.code
                return
            if profile is None:
                features = getattr(self._music, "audio_features", lambda _t: None)(track)
                profile = self._profile_from(raw, bpm, cover, features)
                self._profiles.put(uri, profile)
            self._plan_cache[cache_key] = raw
            while len(self._plan_cache) > PLAN_CACHE_SIZE:
                self._plan_cache.popitem(last=False)
        follow.profile = profile
        follow.error = None

        running = self._current_plan(area_id)
        try:
            repaired, _notes = repair_raw_plan(
                raw, lights, inherit=running.as_dict() if running else None
            )
            if running is not None and isinstance(repaired, dict):
                # The music decides the look, never which lights take part.
                repaired.update(
                    targets=list(running.targets),
                    special_targets=list(running.special_targets),
                    off_targets=list(running.off_targets),
                    duration_min=None,
                )
                repaired["native_effects"] = {
                    k: v
                    for k, v in (repaired.get("native_effects") or {}).items()
                    if not running.targets or k in running.targets or k in running.special_targets
                }
            plan = validate_plan(repaired, lights, self._settings)
        except PlanValidationError as err:
            _LOGGER.warning("Rejected music plan for %s: %s", area_id, err)
            follow.error = "invalid_plan"
            return
        chosen = plan.chosen(lights)
        if plan.action != "apply" or not chosen or self._follow.get(area_id) is not follow:
            return
        plan = dataclasses.replace(plan, follow_music=True)
        try:
            await self._engine.async_apply(area_id, plan, chosen, source="music")
        except EffectBlockedError as err:
            _LOGGER.debug("Music replan skipped, %s blocks effects", err.entity_id)
            return
        self._last_plan[area_id] = plan

    @staticmethod
    def _profile_from(
        raw: dict[str, Any],
        bpm: tuple[float, str] | None,
        cover: Any,
        features: dict[str, float] | None = None,
    ) -> MusicProfile:
        energy = raw.get("music_energy")
        energy_i = (
            max(1, min(5, round(energy)))
            if isinstance(energy, (int, float)) and not isinstance(energy, bool)
            else 3
        )
        if features and "energy" in features:  # measured beats the LLM estimate
            parts = [features["energy"], features.get("danceability", features["energy"])]
            energy_i = max(1, min(5, round(1 + 4 * (0.7 * parts[0] + 0.3 * parts[1]))))
        tempo = raw.get("music_tempo_class")
        return MusicProfile(
            genre=str(raw.get("music_genre") or "")[:60],
            mood=str(raw.get("music_mood") or "")[:60],
            energy=energy_i,
            tempo_class=tempo if tempo in TEMPO_CLASSES else "medium",
            bpm=bpm[0] if bpm else None,
            bpm_source=bpm[1] if bpm else None,
            cover_palette=tuple(tuple(c) for c in cover),  # type: ignore[misc]
        )

    # -- status ----------------------------------------------------------------------

    def status(self) -> dict[str, Any]:
        follow: dict[str, Any] = {}
        for area_id, state in self._follow.items():
            track = state.track
            profile = state.profile
            follow[area_id] = {
                "track": (
                    {
                        "title": track.title,
                        "artist": track.artist,
                        "album": track.album,
                        "uri": track.uri,
                        "image_url": track.image_url,
                        "is_playing": track.is_playing,
                    }
                    if track
                    else None
                ),
                "profile": (
                    {
                        "genre": profile.genre,
                        "mood": profile.mood,
                        "energy": profile.energy,
                        "tempo_class": profile.tempo_class,
                        "bpm": profile.bpm,
                        "bpm_source": profile.bpm_source,
                    }
                    if profile
                    else None
                ),
                "error": state.error,
            }
        return {
            "ai": {"used": self._budget.used_last_hour, "limit": self._budget.limit},
            "follow": follow,
        }
