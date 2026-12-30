"""Short chat memory: the last turns of each conversation, kept in RAM only.

Pure helpers without Home Assistant imports. A conversation is forgotten after
``ttl_s`` seconds without a new turn, so an old chat never steers a new wish.
"""

from __future__ import annotations

import time
from collections import OrderedDict
from collections.abc import Callable
from dataclasses import dataclass
from typing import Any

DEFAULT_TTL_S = 30 * 60
MAX_TURNS = 8
MAX_CONVERSATIONS = 50
MAX_TEXT = 400

OUTCOME_APPLIED = "applied"
OUTCOME_ASKED = "asked"
OUTCOME_TALK = "talk"
OUTCOME_FAILED = "failed"


@dataclass(frozen=True, slots=True)
class Turn:
    """One exchange: what the user said, what was answered and what was done."""

    at: float
    user: str
    reply: str
    rooms: tuple[str, ...] = ()
    did: str = ""
    outcome: str = OUTCOME_TALK
    suggestions: tuple[str, ...] = ()
    looks: tuple[dict[str, Any], ...] = ()  # per room, what the card draws under the answer

    def as_dict(self) -> dict[str, Any]:
        return {
            "at": self.at,
            "user": self.user,
            "reply": self.reply,
            "rooms": list(self.rooms),
            "did": self.did,
            "outcome": self.outcome,
            "suggestions": list(self.suggestions),
            "looks": [dict(look) for look in self.looks],
        }


class ConversationStore:
    """Turns per conversation key, oldest first."""

    def __init__(
        self,
        *,
        ttl_s: float = DEFAULT_TTL_S,
        max_turns: int = MAX_TURNS,
        max_conversations: int = MAX_CONVERSATIONS,
        now: Callable[[], float] = time.time,
    ) -> None:
        self._ttl = ttl_s
        self._max_turns = max_turns
        self._max_conversations = max_conversations
        self._now = now
        self._data: OrderedDict[str, list[Turn]] = OrderedDict()

    def now(self) -> float:
        return self._now()

    def turns(self, key: str | None) -> list[Turn]:
        """The remembered turns; empty when the conversation went stale."""
        if not key:
            return []
        turns = self._data.get(key)
        if not turns:
            return []
        if self._now() - turns[-1].at > self._ttl:
            del self._data[key]
            return []
        return list(turns)

    def add(  # noqa: PLR0913 - one keyword per remembered fact
        self,
        key: str | None,
        *,
        user: str,
        reply: str,
        rooms: tuple[str, ...] = (),
        did: str = "",
        outcome: str = OUTCOME_TALK,
        suggestions: tuple[str, ...] = (),
        looks: tuple[dict[str, Any], ...] = (),
    ) -> None:
        if not key:
            return
        turns = self.turns(key)
        turns.append(
            Turn(
                at=self._now(),
                user=user[:MAX_TEXT],
                reply=reply[:MAX_TEXT],
                rooms=tuple(rooms),
                did=did[:MAX_TEXT],
                outcome=outcome,
                suggestions=tuple(suggestions),
                looks=tuple(looks),
            )
        )
        self._data[key] = turns[-self._max_turns :]
        self._data.move_to_end(key)
        while len(self._data) > self._max_conversations:
            self._data.popitem(last=False)

    def clear(self, key: str | None) -> None:
        if key:
            self._data.pop(key, None)

    def last_rooms(self, key: str | None) -> tuple[str, ...]:
        """Rooms of the most recent turn that acted on or asked about rooms."""
        for turn in reversed(self.turns(key)):
            if turn.rooms:
                return turn.rooms
        return ()
