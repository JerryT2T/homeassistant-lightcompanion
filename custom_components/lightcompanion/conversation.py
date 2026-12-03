"""Light Companion as an Assist conversation agent.

An Assist pipeline with this agent turns spoken wishes into light plans, the
same way the card's chat does. The Home Assistant app records audio natively,
so this also works where the card's own microphone is blocked (plain HTTP),
and on voice satellites. The turns land in the same chat memory as the card.
"""

from __future__ import annotations

import logging
from typing import Literal

from homeassistant.components import conversation
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import MATCH_ALL
from homeassistant.core import HomeAssistant
from homeassistant.helpers import intent
from homeassistant.helpers.device_registry import DeviceEntryType, DeviceInfo
from homeassistant.helpers.entity_platform import AddEntitiesCallback
from homeassistant.util import ulid as ulid_util

from .const import DOMAIN

_LOGGER = logging.getLogger(__name__)

PARALLEL_UPDATES = 0
DEVICE_NAME = "Light Companion"


async def async_setup_entry(
    hass: HomeAssistant,
    entry: ConfigEntry,
    async_add_entities: AddEntitiesCallback,
) -> None:
    """Add the conversation agent to the main Light Companion device."""
    async_add_entities([LightCompanionAgent(entry)])


def memory_key(user_id: str | None, default_area: str | None) -> str:
    """The chat memory key the card uses for the same user (see websocket_api)."""
    return f"user:{user_id or 'anonymous'}:{default_area or ''}"


class LightCompanionAgent(conversation.ConversationEntity):
    """Speak to the lights: every sentence goes to the Light Companion planner."""

    _attr_has_entity_name = True
    _attr_name = None
    _attr_should_poll = False

    def __init__(self, entry: ConfigEntry) -> None:
        self._entry = entry
        self._attr_unique_id = f"{entry.entry_id}_agent"
        self._attr_device_info = DeviceInfo(
            identifiers={(DOMAIN, entry.entry_id)},
            entry_type=DeviceEntryType.SERVICE,
            name=DEVICE_NAME,
        )

    @property
    def supported_languages(self) -> list[str] | Literal["*"]:
        return MATCH_ALL

    async def async_process(
        self, user_input: conversation.ConversationInput
    ) -> conversation.ConversationResult:
        data = self._entry.runtime_data
        language = user_input.language
        key = memory_key(user_input.context.user_id, data.settings.default_area)
        response = intent.IntentResponse(language=language)
        try:
            result = await data.planner.async_converse(
                user_input.text,
                language,
                area_id=data.settings.default_area,
                conversation=key,
            )
            reply = result.reply
            if result.error:
                response.async_set_error(intent.IntentResponseErrorCode.UNKNOWN, reply)
            else:
                response.async_set_speech(reply)
            follow_up = not result.error and (bool(result.suggestions) or reply.endswith("?"))
        except Exception:
            _LOGGER.exception("Light Companion voice request failed")
            response.async_set_error(
                intent.IntentResponseErrorCode.UNKNOWN,
                "Light Companion konnte das nicht ausführen."
                if language.lower().startswith("de")
                else "Light Companion could not do that.",
            )
            follow_up = False
        return conversation.ConversationResult(
            response=response,
            conversation_id=user_input.conversation_id or ulid_util.ulid_now(),
            continue_conversation=follow_up,
        )
