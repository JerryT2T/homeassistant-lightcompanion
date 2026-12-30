"""Chat memory: turns per conversation, forgotten after a pause."""

from __future__ import annotations

import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from ai_helpers import imp

memory = imp("memory")


class Clock:
    def __init__(self) -> None:
        self.t = 1000.0

    def __call__(self) -> float:
        return self.t


def store(**kw):
    clock = Clock()
    return memory.ConversationStore(now=clock, **kw), clock


def test_turns_are_kept_in_order_per_conversation():
    s, clock = store()
    s.add("a", user="cozy", reply="Done", rooms=("living",), did="apply", outcome="applied")
    clock.t += 60
    s.add("a", user="brighter", reply="Ok")
    s.add("b", user="other", reply="x")
    turns = s.turns("a")
    assert [t.user for t in turns] == ["cozy", "brighter"]
    assert turns[0].rooms == ("living",) and turns[0].outcome == "applied"
    assert turns[0].as_dict()["rooms"] == ["living"]
    assert [t.user for t in s.turns("b")] == ["other"]
    assert s.turns("c") == [] and s.turns(None) == []


def test_a_turn_keeps_the_looks_it_applied():
    s, _ = store()
    look = {"area": "living", "action": "apply", "palette": [[255, 120, 0]], "brightness_pct": 40}
    s.add("a", user="cozy", reply="Done", rooms=("living",), outcome="applied", looks=(look,))
    s.add("a", user="thanks", reply="Sure")
    first, second = (t.as_dict() for t in s.turns("a"))
    assert first["looks"] == [look] and first["looks"][0] is not look
    assert second["looks"] == []


def test_conversation_is_forgotten_after_the_idle_time():
    s, clock = store(ttl_s=600)
    s.add("a", user="cozy", reply="Done")
    clock.t += 599
    assert len(s.turns("a")) == 1
    clock.t += 2
    assert s.turns("a") == []
    s.add("a", user="new", reply="x")
    assert [t.user for t in s.turns("a")] == ["new"]


def test_only_the_latest_turns_and_conversations_are_kept():
    s, _ = store(max_turns=3, max_conversations=2)
    for i in range(5):
        s.add("a", user=f"u{i}", reply="r")
    assert [t.user for t in s.turns("a")] == ["u2", "u3", "u4"]
    s.add("b", user="b", reply="r")
    s.add("c", user="c", reply="r")
    assert s.turns("a") == [] and s.turns("b") and s.turns("c")


def test_last_rooms_skips_turns_without_rooms_and_clear_forgets():
    s, _ = store()
    assert s.last_rooms("a") == ()
    s.add("a", user="kitchen", reply="ok", rooms=("kitchen",))
    s.add("a", user="thanks", reply="np")
    assert s.last_rooms("a") == ("kitchen",)
    s.clear("a")
    assert s.turns("a") == [] and s.last_rooms("a") == ()


def test_long_texts_are_capped_and_missing_key_is_ignored():
    s, _ = store()
    s.add(None, user="x", reply="y")
    s.add("a", user="x" * 5000, reply="y" * 5000, did="z" * 5000)
    turn = s.turns("a")[0]
    assert len(turn.user) == memory.MAX_TEXT and len(turn.reply) == memory.MAX_TEXT
    assert len(turn.did) == memory.MAX_TEXT
