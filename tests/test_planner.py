"""Planner: chat flow, validation gate, budget, music follow."""

from __future__ import annotations

import asyncio
import os
import sys

import pytest

sys.path.insert(0, os.path.dirname(__file__))
from ai_helpers import FakeHass, FakeLight, FakeState, imp, make_settings

planner_mod = imp("planner")
music_mod = imp("music")
llm_base = imp("llm.base")
AiBudget = imp("ai_budget").AiBudget
Planner = planner_mod.Planner
EffectBlockedError = planner_mod.EffectBlockedError
LLMError = llm_base.LLMError

LIGHTS = [FakeLight("light.a"), FakeLight("light.b", effect_list=("Rainbow",))]


class FakeClient:
    def __init__(self, *responses):
        self.responses = list(responses)
        self.calls = []

    async def async_generate(self, *, task_name, instructions, schema):
        self.calls.append((task_name, instructions, schema))
        item = self.responses.pop(0) if len(self.responses) > 1 else self.responses[0]
        if isinstance(item, Exception):
            raise item
        return dict(item)


class FakeEngine:
    def __init__(self):
        self.applied = []
        self.stopped = []
        self.error = None

    async def async_apply(self, area_id, plan, lights, *, source):
        if self.error:
            raise self.error
        self.applied.append((area_id, plan, [light.entity_id for light in lights], source))

    async def async_stop(self, area_id, *, restore=True):
        self.stopped.append((area_id, restore))


class FakeMusic:
    def __init__(self):
        self.current = None
        self.cb = None
        self.unsubscribed = 0
        self.bpm = (120.0, "deezer")
        self.palette = ((200, 20, 20),)

    def track(self, area_id):
        return self.current

    def async_track_listener(self, area_id, cb):
        self.cb = cb

        def unsub():
            self.unsubscribed += 1

        return unsub

    async def async_cover_palette(self, track):
        return self.palette

    async def async_bpm(self, track):
        return self.bpm


def track(uri="spotify://track/1", playing=True, title="Song"):
    return music_mod.TrackInfo(
        "media_player.k", uri, title, "Artist", None, 100.0, 0.0, None, playing
    )


GOOD = {
    "reply": "Cozy!",
    "action": "apply",
    "palette": [[255, 120, 0]],
    "pattern": "breathe",
    "tempo": "slow",
    "intensity": 2,
    "brightness_pct": 40,
}


def build(*responses, limit=50, **settings):
    hass = FakeHass()
    st = make_settings(**settings)
    client = FakeClient(*(responses or (GOOD,)))
    engine, mus = FakeEngine(), FakeMusic()
    p = Planner(hass, st, AiBudget(limit), engine, mus, client=client)
    return p, hass, client, engine, mus


@pytest.fixture(autouse=True)
def patch_lights(monkeypatch):
    monkeypatch.setattr(planner_mod, "_area_lights", lambda hass, area, st: list(LIGHTS))
    monkeypatch.setattr(planner_mod, "_area_name", lambda hass, area: "Living Room")


def run(coro):
    return asyncio.run(coro)


def test_chat_applies_valid_plan():
    p, _, client, engine, _ = build()
    res = run(p.async_chat("room", "cozy please", "en"))
    assert res.applied and res.error is None and res.reply == "Cozy!"
    assert res.plan["pattern"] == "breathe"
    area, _plan, ids, source = engine.applied[0]
    assert (area, ids, source) == ("room", ["light.a", "light.b"], "chat")
    assert "cozy please" in client.calls[0][1] and "Living Room" in client.calls[0][1]


def test_chat_target_subset_passed_to_engine():
    p, _, _, engine, _ = build({**GOOD, "targets": ["light.b"]})
    run(p.async_chat("room", "x", None))
    assert engine.applied[0][2] == ["light.b"]


@pytest.mark.parametrize(
    "bad",
    [
        {**GOOD, "targets": ["light.ghost"]},
        {**GOOD, "targets": "light.ghost"},
        {"action": "off", "targets": ["light.nope", "light.ghost"]},
    ],
)
def test_invalid_plan_applies_nothing(bad):
    """Lights that do not exist are never guessed; the AI gets one chance to correct."""
    p, _, client, engine, _ = build(bad)
    res = run(p.async_chat("room", "x", "de"))
    assert not res.applied and res.error == "invalid_plan" and res.plan is None
    assert engine.applied == [] and engine.stopped == []
    assert "nichts" in res.reply
    assert len(client.calls) == 2 and "could not be used" in client.calls[1][1]
    assert p.status()["ai"]["used"] == 2


def test_one_correction_attempt_rescues_a_bad_answer():
    p, _, client, engine, _ = build({**GOOD, "targets": ["light.ghost"]}, GOOD)
    res = run(p.async_chat("room", "x", "en"))
    assert res.applied and res.error is None and len(client.calls) == 2
    assert engine.applied[0][2] == ["light.a", "light.b"]


def test_no_correction_attempt_without_budget():
    p, _, client, engine, _ = build({**GOOD, "targets": ["light.ghost"]}, GOOD, limit=1)
    res = run(p.async_chat("room", "x", "en"))
    assert res.error == "invalid_plan" and len(client.calls) == 1 and engine.applied == []


def test_unusable_json_is_asked_for_once_more():
    p, _, client, engine, _ = build(LLMError("invalid_json"), GOOD)
    res = run(p.async_chat("room", "x", "en"))
    assert res.applied and len(client.calls) == 2 and len(engine.applied) == 1


@pytest.mark.parametrize(
    ("sloppy", "check"),
    [
        ({"action": "apply", "palette": [[999, 0, 0]]}, lambda pl: pl.palette == ((255, 0, 0),)),
        ({"action": "apply"}, lambda pl: pl.color_temp_kelvin == 2700 and not pl.palette),
        ({**GOOD, "action": "turn_on"}, lambda pl: pl.action == "apply"),
        ({**GOOD, "native_effects": {"light.a": "Rainbow"}}, lambda pl: not pl.native_effects),
        ({**GOOD, "native_effects": {"light.b": "rainbow"}}, lambda pl: pl.native_effects),
        ({**GOOD, "intensity": 11}, lambda pl: pl.intensity == 5),
        ({**GOOD, "brightness_pct": "80 %"}, lambda pl: pl.brightness_pct == 80),
        ({**GOOD, "palette": ["#f80", "blue"]}, lambda pl: pl.palette[1] == (0, 0, 255)),
        ({**GOOD, "pattern": "Fade", "tempo": "warp"}, lambda pl: pl.pattern == "breathe"),
        ({**GOOD, "targets": ["a", "light.ghost"]}, lambda pl: pl.targets == ("light.a",)),
        ({**GOOD, "follow_music": "false", "party": "yes"}, lambda pl: pl.party),
    ],
)
def test_sloppy_answers_are_repaired_instead_of_rejected(sloppy, check):
    p, _, client, engine, _ = build(sloppy)
    res = run(p.async_chat("room", "x", "en"))
    assert res.applied and res.error is None and len(client.calls) == 1
    assert check(engine.applied[0][1])


def test_brighter_keeps_the_running_look():
    p, _, _, engine, _ = build(GOOD, {"action": "apply", "brightness_pct": 70, "reply": "Heller."})
    run(p.async_chat("room", "cozy", "de"))
    res = run(p.async_chat("room", "heller", "de"))
    plan = engine.applied[1][1]
    assert res.applied and plan.palette == ((255, 120, 0),) and plan.brightness_pct == 70


def test_strobe_is_capped_without_permission():
    p, _, _, engine, _ = build({**GOOD, "pattern": "strobe", "party": False})
    res = run(p.async_chat("room", "strobe!", "en"))
    plan = engine.applied[0][1]
    assert plan.pattern == "pulse" and plan.strobe_capped
    assert res.plan["strobe_capped"] is True


def test_strobe_allowed_in_party_mode_when_enabled():
    p, _, _, engine, _ = build({**GOOD, "pattern": "strobe", "party": True}, allow_strobe=True)
    run(p.async_chat("room", "party", "en"))
    assert engine.applied[0][1].pattern == "strobe"


def test_rate_limited_keeps_everything_and_skips_llm():
    p, _, client, engine, _ = build(limit=1)
    run(p.async_chat("room", "one", "en"))
    res = run(p.async_chat("room", "two", "de"))
    assert res.error == "rate_limited" and not res.applied
    assert len(client.calls) == 1 and len(engine.applied) == 1
    assert "Kontingent" in res.reply
    assert p.status()["ai"] == {"used": 1, "limit": 1}


@pytest.mark.parametrize(
    "code", ["timeout", "request_failed", "no_answer", "invalid_json", "not_configured"]
)
def test_llm_errors_are_reported(code):
    p, _, _, engine, _ = build(LLMError(code))
    res = run(p.async_chat("room", "x", "en"))
    assert res.error == code and not res.applied and engine.applied == []


def test_no_lights(monkeypatch):
    monkeypatch.setattr(planner_mod, "_area_lights", lambda *a: [])
    p, _, client, _, _ = build()
    res = run(p.async_chat("room", "x", "en"))
    assert res.error == "no_lights" and client.calls == []


def test_action_none_and_stop():
    p, _, _, engine, _ = build({"action": "none", "reply": "It is 3 lights."})
    res = run(p.async_chat("room", "how many?", "en"))
    assert not res.applied and res.error is None and res.reply == "It is 3 lights."
    assert engine.applied == []
    p, _, _, engine, _ = build({"action": "stop", "reply": "Stopped"})
    res = run(p.async_chat("room", "stop", "en"))
    assert res.applied and engine.stopped == [("room", True)]


def test_blocked_effect_reports_friendly_name():
    p, hass, _, engine, _ = build()
    engine.error = EffectBlockedError("light.tv")
    hass.states.data["light.tv"] = FakeState("on", {"friendly_name": "TV Lamp"})
    res = run(p.async_chat("room", "x", "de"))
    assert res.error == "blocked" and not res.applied
    assert res.reply == "Effekte sind gerade pausiert: TV Lamp ist an."
    assert p.status()["follow"] == {}


def test_prompt_mentions_current_track():
    p, _, client, _, mus = build()
    mus.current = track(title="Thunderstruck")
    run(p.async_chat("room", "x", "en"))
    assert "Thunderstruck" in client.calls[0][1]


# --- music follow ---


MUSIC_PLAN = {
    **GOOD,
    "pattern": "wave",
    "follow_music": True,
    "music_genre": "rock",
    "music_mood": "driving",
    "music_energy": 4,
    "music_tempo_class": "fast",
}


async def settle(hass):
    await asyncio.gather(*hass.tasks)


def follow_setup(*extra):
    p, hass, client, engine, mus = build({**GOOD, "follow_music": True}, *extra)
    return p, hass, client, engine, mus


def test_follow_subscribes_and_replans_on_new_track_with_last_instruction():
    async def go():
        p, hass, client, engine, mus = build({**GOOD, "follow_music": True}, MUSIC_PLAN)
        mus.current = track("u1")
        await p.async_chat("room", "aber dunkle Farben", "de")
        assert mus.cb is not None and client.calls[0][0] == planner_mod.TASK_CHAT
        mus.cb(track("u1"))  # same track as at chat time: no replan
        await settle(hass)
        assert len(client.calls) == 1
        mus.cb(track("u2", title="New Song"))
        await settle(hass)
        return p, client, engine

    p, client, engine = run(go())
    assert len(client.calls) == 2
    task, instructions, schema = client.calls[1]
    assert task == planner_mod.TASK_MUSIC
    assert "aber dunkle Farben" in instructions and "New Song" in instructions
    assert "Measured BPM: 120" in instructions and "#c81414" in instructions
    assert "music_genre" in schema
    _area, plan, _, source = engine.applied[-1]
    assert source == "music" and plan.follow_music and plan.pattern == "wave"
    prof = p.status()["follow"]["room"]["profile"]
    assert prof["genre"] == "rock" and prof["bpm"] == 120.0 and prof["bpm_source"] == "deezer"
    assert prof["energy"] == 4


def test_replayed_track_costs_no_llm_call():
    async def go():
        p, hass, client, engine, mus = build({**GOOD, "follow_music": True}, MUSIC_PLAN)
        await p.async_chat("room", "party", "en")
        for uri in ("u1", "u2", "u1"):
            mus.cb(track(uri))
            await settle(hass)
        return client, engine, p

    client, engine, p = run(go())
    assert len(client.calls) == 3  # chat + u1 + u2, replay of u1 served from the plan cache
    assert len([a for a in engine.applied if a[3] == "music"]) == 3
    assert p.status()["ai"]["used"] == 3


def test_second_track_with_known_profile_does_not_ask_for_profile():
    async def go():
        p, hass, client, _engine, mus = build({**GOOD, "follow_music": True}, MUSIC_PLAN)
        await p.async_chat("room", "x", "en")
        mus.cb(track("u1"))
        await settle(hass)
        p._plan_cache.clear()  # force a new call for the same known uri
        mus._ = None
        p._follow["room"].last_uri = None
        mus.cb(track("u1", title="again"))
        await settle(hass)
        return client

    client = run(go())
    assert "music_genre" in client.calls[1][2]
    assert "music_genre" not in client.calls[2][2]
    assert "Known profile: genre=rock" in client.calls[2][1]


def test_budget_exhausted_keeps_plan_and_reports():
    async def go():
        p, hass, client, engine, mus = build({**GOOD, "follow_music": True}, MUSIC_PLAN, limit=1)
        await p.async_chat("room", "x", "en")
        mus.cb(track("u9"))
        await settle(hass)
        return p, client, engine

    p, client, engine = run(go())
    assert len(client.calls) == 1
    assert [a[3] for a in engine.applied] == ["chat"]
    assert p.status()["follow"]["room"]["error"] == "rate_limited"
    assert p.status()["ai"] == {"used": 1, "limit": 1}


def test_invalid_music_plan_keeps_running_plan(monkeypatch):
    async def go():
        p, hass, _client, engine, mus = build({**GOOD, "follow_music": True}, MUSIC_PLAN)
        await p.async_chat("room", "x", "en")

        def reject(*_args):
            raise planner_mod.PlanValidationError("nope")

        monkeypatch.setattr(planner_mod, "validate_plan", reject)
        mus.cb(track("u2"))
        await settle(hass)
        return p, engine

    p, engine = run(go())
    assert [a[3] for a in engine.applied] == ["chat"]
    assert p.status()["follow"]["room"]["error"] == "invalid_plan"


def test_music_replan_keeps_the_lights_of_the_running_plan():
    async def go():
        p, hass, _client, engine, mus = build(
            {**GOOD, "follow_music": True, "targets": ["light.b"]},
            {"action": "apply", "palette": [[1, 2]], "targets": ["light.a"]},
        )
        await p.async_chat("room", "only b follows", "en")
        mus.cb(track("u2"))
        await settle(hass)
        return engine

    engine = run(go())
    assert [a[3] for a in engine.applied] == ["chat", "music"]
    _area, plan, ids, _source = engine.applied[1]
    # The broken color is dropped (the look is kept) and the music cannot widen the lights.
    assert ids == ["light.b"] and plan.palette == ((255, 120, 0),) and plan.follow_music


def test_music_llm_error_is_status_only():
    async def go():
        p, hass, client, _engine, mus = build({**GOOD, "follow_music": True}, LLMError("timeout"))
        await p.async_chat("room", "x", "en")
        client.responses = [LLMError("timeout")]
        mus.cb(track("u2"))
        await settle(hass)
        return p

    assert run(go()).status()["follow"]["room"]["error"] == "timeout"


def test_music_replan_blocked_is_skipped_silently():
    async def go():
        p, hass, _client, engine, mus = build({**GOOD, "follow_music": True}, MUSIC_PLAN)
        await p.async_chat("room", "x", "en")
        engine.error = EffectBlockedError("light.tv")
        mus.cb(track("u2"))
        await settle(hass)
        return engine

    assert [a[3] for a in run(go()).applied] == ["chat"]


def test_paused_or_missing_track_does_not_replan():
    async def go():
        p, hass, client, _engine, mus = build({**GOOD, "follow_music": True}, MUSIC_PLAN)
        await p.async_chat("room", "x", "en")
        mus.cb(None)
        mus.cb(track("u3", playing=False))
        await settle(hass)
        return client

    assert len(run(go()).calls) == 1


def test_non_follow_chat_and_stop_unsubscribe():
    async def go():
        p, _hass, _client, _engine, mus = build(
            {**GOOD, "follow_music": True},
            GOOD,
            {**GOOD, "follow_music": True},
            {"action": "stop", "reply": "x"},
        )
        await p.async_chat("room", "follow", "en")
        assert "room" in p.status()["follow"]
        await p.async_chat("room", "just blue", "en")
        assert p.status()["follow"] == {} and mus.unsubscribed == 1
        await p.async_chat("room", "follow", "en")
        assert "room" in p.status()["follow"]
        await p.async_chat("room", "stop", "en")
        return p, mus

    p, mus = run(go())
    assert p.status()["follow"] == {} and mus.unsubscribed == 2


def test_async_stop_unsubscribes_all():
    async def go():
        p, _hass, _client, _engine, mus = build({**GOOD, "follow_music": True})
        await p.async_chat("room", "x", "en")
        await p.async_stop()
        return p, mus

    p, mus = run(go())
    assert mus.unsubscribed == 1 and p.status()["follow"] == {}


def test_status_is_json_serializable():
    import json

    async def go():
        p, hass, _client, _engine, mus = build({**GOOD, "follow_music": True}, MUSIC_PLAN)
        mus.current = track("u1")
        await p.async_chat("room", "x", "en")
        mus.cb(track("u2"))
        await settle(hass)
        return p.status()

    json.dumps(run(go()))


def test_listener_notified():
    p, _, _, _, _ = build()
    hits = []
    remove = p.async_add_listener(lambda: hits.append(1))
    run(p.async_chat("room", "x", "en"))
    assert hits
    remove()
    hits.clear()
    run(p.async_chat("room", "x", "en"))
    assert not hits


# --- special (opt-in) lights ---


STAR = FakeLight("light.star", name="Star projector", special=True, note="Not while a film runs.")


def test_special_light_is_not_part_of_all_lights(monkeypatch):
    monkeypatch.setattr(planner_mod, "_area_lights", lambda *a: [*LIGHTS, STAR])
    p, _, client, engine, _ = build()
    run(p.async_chat("room", "cozy", "en"))
    assert engine.applied[0][2] == ["light.a", "light.b"]
    prompt_text = client.calls[0][1]
    assert '"special":true' in prompt_text and "Not while a film runs." in prompt_text


def test_special_light_joins_only_when_named(monkeypatch):
    monkeypatch.setattr(planner_mod, "_area_lights", lambda *a: [*LIGHTS, STAR])
    p, _, _, engine, _ = build({**GOOD, "special_targets": ["light.star"]})
    res = run(p.async_chat("room", "stars please", "en"))
    assert engine.applied[0][2] == ["light.a", "light.b", "light.star"]
    assert res.plan["special_targets"] == ["light.star"]

    p, _, _, engine, _ = build({**GOOD, "targets": ["light.star"]})
    run(p.async_chat("room", "only the stars", "en"))
    assert engine.applied[0][2] == ["light.star"]


def test_special_targets_ignore_normal_lights_and_reject_unknown(monkeypatch):
    monkeypatch.setattr(planner_mod, "_area_lights", lambda *a: [*LIGHTS, STAR])
    p, _, _, engine, _ = build({**GOOD, "targets": ["light.a"], "special_targets": ["light.b"]})
    run(p.async_chat("room", "x", "en"))
    assert engine.applied[0][2] == ["light.a"]

    # An opt-in light that does not exist is dropped; it can never widen the plan.
    p, _, _, engine, _ = build({**GOOD, "special_targets": ["light.ghost"]})
    res = run(p.async_chat("room", "x", "en"))
    assert res.error is None and engine.applied[0][2] == ["light.a", "light.b"]


def test_media_context_reaches_the_prompt():
    p, _, client, _, mus = build()
    mus.media_context = lambda area: [{"name": "TV", "state": "playing", "app": "YouTube"}]
    run(p.async_chat("room", "x", "en"))
    assert '"app": "YouTube"' in client.calls[0][1]
    mus.media_context = lambda area: []
    run(p.async_chat("room", "x", "en"))
    assert "nothing is playing" in client.calls[1][1]


# --- several rooms, rooms picked from the text ---

Room = imp("rooms").Room
HOME = [
    Room("cinema", "Heimkino", light_count=2),
    Room("kitchen", "Küche", aliases=("Kochecke",), light_count=1),
    Room("bath", "Badezimmer", light_count=1),
]
ROOM_LIGHTS = {
    "cinema": [FakeLight("light.c1", area_id="cinema"), STAR],
    "kitchen": [FakeLight("light.k1", area_id="kitchen", effect_list=("Rainbow",))],
    "bath": [FakeLight("light.b1", area_id="bath")],
}


@pytest.fixture
def home(monkeypatch):
    monkeypatch.setattr(planner_mod, "_room_directory", lambda hass, st: list(HOME))
    monkeypatch.setattr(
        planner_mod, "_area_lights", lambda hass, area, st: list(ROOM_LIGHTS.get(area, []))
    )


def applied_map(engine):
    return {area: ids for area, _plan, ids, _source in engine.applied}


def test_selected_rooms_get_one_plan_with_one_ai_call(home):
    p, _, client, engine, _ = build(limit=5)
    res = run(p.async_chat_rooms(["cinema", "kitchen"], "cozy", "de"))
    assert res.applied and res.areas == ("cinema", "kitchen")
    assert applied_map(engine) == {"cinema": ["light.c1"], "kitchen": ["light.k1"]}
    assert len(client.calls) == 1 and p.status()["ai"]["used"] == 1
    text, schema = client.calls[0][1], client.calls[0][2]
    assert "rooms" in schema and "room_overrides" in schema and "duration_min" in schema
    assert "Room of the card this chat runs in: cinema (Heimkino), kitchen (Küche)" in text
    assert all(f"=== Room {a}" in text for a in ("cinema", "kitchen", "bath"))
    assert '"id":"bath","name":"Badezimmer","lights":1' in text


def test_room_named_in_text_wins_over_selection(home):
    p, _, client, engine, _ = build({**GOOD, "rooms": ["kitchen"]})
    res = run(p.async_chat_rooms(["cinema"], "mach die Kueche blau", "de"))
    assert res.areas == ("kitchen",) and applied_map(engine) == {"kitchen": ["light.k1"]}
    # The typo was matched, so the kitchen lights were described to the AI.
    assert "=== Room kitchen" in client.calls[0][1]


def test_ai_may_answer_with_room_names_and_pick_unlisted_rooms(home, monkeypatch):
    monkeypatch.setattr(planner_mod, "MAX_AUTO_LIGHTS", 0)  # a big home: only rooms in play
    p, _, client, engine, _ = build({**GOOD, "rooms": ["Badezimmer", "attic"]})
    res = run(p.async_chat_rooms(["cinema"], "da wo ich dusche", "de"))
    assert "=== Room bath" not in client.calls[0][1]
    assert res.areas == ("bath",) and applied_map(engine) == {"bath": ["light.b1"]}


def test_no_selection_lets_the_ai_choose_from_all_rooms(home):
    p, _, client, engine, _ = build({**GOOD, "rooms": ["cinema"]})
    res = run(p.async_chat_rooms([], "kino gemütlich", "de"))
    text = client.calls[0][1]
    assert "Room of the card this chat runs in: none" in text
    assert all(f"=== Room {a}" in text for a in ("cinema", "kitchen", "bath"))
    assert res.areas == ("cinema",) and list(applied_map(engine)) == ["cinema"]


def test_no_room_found_changes_nothing(home):
    p, _, _, engine, _ = build({"action": "none", "reply": "Welcher Raum?"})
    res = run(p.async_chat_rooms([], "gemütlich", "de"))
    assert res.reply == "Welcher Raum?" and not res.applied and res.error is None
    # The AI wants to act but no room can be worked out: ask, with the rooms to tap.
    p, _, _, engine, _ = build(GOOD)
    res = run(p.async_chat_rooms([], "gemütlich", "de"))
    assert res.error is None and not res.applied and engine.applied == []
    assert res.reply == "Welchen Raum meinst du?"
    assert res.suggestions == ("Heimkino", "Küche", "Badezimmer")


def test_targets_are_split_per_room_and_listed_rooms_without_targets_are_skipped(home):
    p, _, _, engine, _ = build(
        {**GOOD, "targets": ["light.k1"], "native_effects": {"light.k1": "Rainbow"}}
    )
    res = run(p.async_chat_rooms(["cinema", "kitchen"], "nur die Küchenlampe", "de"))
    assert res.areas == ("kitchen",) and applied_map(engine) == {"kitchen": ["light.k1"]}
    assert engine.applied[0][1].native_effects == {"light.k1": "Rainbow"}


def test_special_light_in_one_of_several_rooms(home):
    p, _, _, engine, _ = build({**GOOD, "special_targets": ["light.star"]})
    run(p.async_chat_rooms(["cinema", "kitchen"], "Sternenhimmel", "de"))
    assert applied_map(engine) == {
        "cinema": ["light.c1", "light.star"],
        "kitchen": ["light.k1"],
    }


def test_unknown_light_is_dropped_and_never_widens_the_plan(home):
    p, _, _, engine, _ = build({**GOOD, "targets": ["light.c1", "light.ghost"]})
    res = run(p.async_chat_rooms(["cinema", "kitchen"], "x", "de"))
    assert res.error is None and applied_map(engine) == {"cinema": ["light.c1"]}

    p, _, _, engine, _ = build({**GOOD, "targets": ["light.ghost"]})
    res = run(p.async_chat_rooms(["cinema", "kitchen"], "x", "de"))
    assert res.error == "invalid_plan" and engine.applied == []


def test_unknown_selected_rooms_are_ignored_and_stop_hits_every_room(home):
    p, _, _, engine, _ = build({"action": "stop", "reply": "Aus"})
    res = run(p.async_chat_rooms(["cinema", "nowhere", "bath"], "stopp", "de"))
    assert res.areas == ("cinema", "bath")
    assert engine.stopped == [("cinema", True), ("bath", True)]


def test_follow_music_is_tracked_per_room(home):
    p, _, _, _, mus = build({**GOOD, "follow_music": True})
    mus.current = track("u1")
    run(p.async_chat_rooms(["cinema", "kitchen"], "folge der Musik", "de"))
    assert set(p.status()["follow"]) == {"cinema", "kitchen"}


def test_a_one_tap_follow_up_keeps_the_wish_the_music_follows(home):
    async def go():
        follow = {**GOOD, "rooms": ["kitchen"], "follow_music": True}
        p, hass, client, _, mus = build(follow, follow, MUSIC_PLAN)
        mus.current = track("u1")
        await p.async_converse("Disco, aber dunkle Farben", "de", area_id="kitchen")
        await p.async_converse("Etwas heller", "de", area_id="kitchen", follow_up=True)
        mus.cb(track("u2", title="New Song"))
        await settle(hass)
        return client

    task, instructions, _ = run(go()).calls[2]
    assert task == planner_mod.TASK_MUSIC
    assert "Disco, aber dunkle Farben" in instructions and "Etwas heller" in instructions


def test_a_typed_wish_replaces_the_one_before_and_follow_ups_do_not_pile_up(home):
    assert planner_mod._refined_wish("", "brighter") == "brighter"
    wish = "disco"
    for step in ("a", "b", "c", "d"):
        wish = planner_mod._refined_wish(wish, step)
    assert wish.split("\n") == ["disco", "b", "c", "d"]

    async def go():
        follow = {**GOOD, "rooms": ["kitchen"], "follow_music": True}
        p, hass, client, _, mus = build(follow, follow, MUSIC_PLAN)
        mus.current = track("u1")
        await p.async_converse("Disco, aber dunkle Farben", "de", area_id="kitchen")
        await p.async_converse("Jetzt lieber Strand", "de", area_id="kitchen")
        mus.cb(track("u2", title="New Song"))
        await settle(hass)
        return client

    instructions = run(go()).calls[2][1]
    assert "Jetzt lieber Strand" in instructions and "dunkle Farben" not in instructions


# --- conversation memory, questions, context ---


def test_follow_up_sees_the_conversation_and_keeps_the_rooms(home):
    p, _, client, engine, _ = build(
        {**GOOD, "rooms": ["kitchen"], "reply": "Küche ist gemütlich."},
        {"action": "apply", "brightness_pct": 90, "reply": "Heller."},
    )
    run(p.async_converse("Küche gemütlich", "de", conversation="c1"))
    res = run(p.async_converse("heller", "de", conversation="c1"))
    assert res.applied and res.areas == ("kitchen",)
    text = client.calls[1][1]
    assert "Conversation so far" in text and '"user":"Küche gemütlich"' in text
    assert '"you":"Küche ist gemütlich."' in text and '"rooms":["kitchen"]' in text
    assert '"did":"apply breathe palette #ff7800 40 %"' in text and '"result":"applied"' in text
    assert "Conversation so far" not in client.calls[0][1]
    # "brighter" without a color keeps the look that is running in the kitchen.
    assert engine.applied[1][1].palette == ((255, 120, 0),)
    assert engine.applied[1][1].brightness_pct == 90


def test_the_answer_carries_the_look_of_every_room_and_history_keeps_it(home):
    p, _, _, _, _ = build({**GOOD, "rooms": ["cinema", "kitchen"], "duration_min": 30})
    res = run(p.async_converse("gemütlich in Kino und Küche", "de", conversation="c"))
    assert [look["area"] for look in res.looks] == ["cinema", "kitchen"]
    assert res.looks[0] == {
        "area": "cinema",
        "action": "apply",
        "duration_min": 30,
        "palette": [[255, 120, 0]],
        "color_temp_kelvin": None,
        "brightness_pct": 40,
        "pattern": "breathe",
        "follow_music": False,
    }
    assert p.history("c")[0]["looks"] == list(res.looks)


def test_a_question_or_a_failed_plan_has_no_look(home):
    ghost = {**GOOD, "rooms": ["kitchen"], "targets": ["light.ghost"]}
    p, _, _, _, _ = build({"action": "none", "reply": "Welcher Raum?"}, ghost)
    asked = run(p.async_converse("mach es gemütlich", "de", conversation="c"))
    assert not asked.applied and asked.looks == ()
    failed = run(p.async_converse("küche rot", "de", conversation="c"))
    assert failed.error and failed.looks == ()
    assert [turn["looks"] for turn in p.history("c")] == [[], []]


def test_conversations_do_not_leak_into_each_other_and_can_be_reset(home):
    p, _, client, _, _ = build({**GOOD, "rooms": ["kitchen"]})
    run(p.async_converse("Küche gemütlich", "de", conversation="c1"))
    run(p.async_converse("und jetzt?", "de", conversation="c2"))
    assert "Küche gemütlich" not in client.calls[1][1].split("<user_request>")[0]
    assert [t["user"] for t in p.history("c1")] == ["Küche gemütlich"]
    assert p.last_rooms("c1") == ("kitchen",)
    p.reset("c1")
    assert p.history("c1") == [] and p.last_rooms("c1") == ()
    run(p.async_converse("x", "de"))  # no conversation: nothing is remembered
    assert p.history(None) == []


def test_question_with_tap_answers_then_the_answer_is_combined(home):
    p, _, client, engine, _ = build(
        {"action": "none", "reply": "Wo denn?", "suggestions": ["Küche", "Heimkino", "Küche"]},
        {**GOOD, "rooms": ["kitchen"]},
    )
    res = run(p.async_converse("mach es gemütlich", "de", conversation="c"))
    assert not res.applied and res.error is None and res.reply == "Wo denn?"
    assert res.suggestions == ("Küche", "Heimkino") and engine.applied == []
    assert p.history("c")[0]["outcome"] == "asked"
    res = run(p.async_converse("Küche", "de", conversation="c"))
    assert res.applied and res.areas == ("kitchen",)
    text = client.calls[1][1]
    assert '"user":"mach es gemütlich","you":"Wo denn?"' in text
    # The AI sees what it offered, so a tap answer or another detail can be combined.
    assert '"offered":["Küche","Heimkino"],"result":"asked"' in text


# --- places without lights, home layout, dry run ---


def test_place_without_lights_is_described_with_the_layout(home, monkeypatch):
    living = Room("livingroom", "Wohnzimmer", floor="Erdgeschoss")
    monkeypatch.setattr(planner_mod, "_other_areas", lambda hass, known: [living])
    p, _, client, _, mus = build(
        {**GOOD, "rooms": ["cinema"], "duration_min": 60},
        home_layout="Heimkino, Esszimmer und Küche sind <ein> offener Raum.\n\nTreppe im Flur.",
    )
    mus.media_context = lambda area: (
        [{"name": "Nest", "state": "playing"}] if area == "livingroom" else []
    )
    res = run(p.async_converse("ich mache yoga im wohnzimmer", "de", conversation="c"))
    assert res.applied and res.areas == ("cinema",)
    text = client.calls[0][1]
    assert (
        '{"id":"livingroom","name":"Wohnzimmer","floor":"Erdgeschoss","media":["Nest: playing"]}'
        in text
    )
    # Line breaks of the owner's text stay; markup that could close the tag does not.
    assert (
        "<home_layout>\nHeimkino, Esszimmer und Küche sind (ein) offener Raum.\n"
        "Treppe im Flur.\n</home_layout>" in text
    )
    assert "The request names Wohnzimmer: no lights of its own there." in text
    assert "Never answer that it does not exist or cannot be found." in text
    # Places made of several rooms, background rooms and places named by activity.
    assert "Rooms the layout calls background" in text and '"where I sleep" is the bedroom' in text


def test_place_without_lights_is_never_a_target(home, monkeypatch):
    living = Room("livingroom", "Wohnzimmer")
    monkeypatch.setattr(planner_mod, "_other_areas", lambda hass, known: [living])
    p, _, client, engine, _ = build({**GOOD, "rooms": ["livingroom"]})
    res = run(p.async_converse("wohnzimmer hell", "de"))
    assert not res.applied and engine.applied == [] and res.error is None
    assert res.suggestions == ("Heimkino", "Küche", "Badezimmer")
    # Without such places and without a layout the prompt carries neither block.
    monkeypatch.setattr(planner_mod, "_other_areas", lambda hass, known: [])
    client.responses = [{**GOOD, "rooms": ["kitchen"]}]
    run(p.async_converse("küche hell", "de"))
    assert "Areas without lights you can control" not in client.calls[-1][1]
    assert "<home_layout>\n" not in client.calls[-1][1]


def test_dry_run_plans_and_remembers_without_touching_lights(home):
    p, _, _, engine, _ = build({**GOOD, "rooms": ["kitchen"], "duration_min": 60})
    res = run(p.async_converse("küche gemütlich", "de", conversation="c", dry_run=True))
    assert not res.applied and res.error is None and res.areas == ("kitchen",)
    assert res.plan["action"] == "apply" and res.plan["duration_min"] == 60
    assert engine.applied == []
    turn = p.history("c")[0]
    assert turn["rooms"] == ["kitchen"] and "kitchen: apply" in turn["did"]


def test_failures_are_remembered_so_again_works():
    p, _, client, _, _ = build(LLMError("timeout"), GOOD)
    run(p.async_chat("room", "party", "en", conversation="c"))
    client.responses = [GOOD]
    run(p.async_chat("room", "again", "en", conversation="c"))
    assert '"user":"party"' in client.calls[-1][1] and '"result":"failed"' in client.calls[-1][1]


def test_rooms_may_differ_from_the_shared_plan(home):
    p, _, _, engine, _ = build(
        {
            **GOOD,
            "rooms": ["cinema", "kitchen"],
            "room_overrides": {
                "Küche": {"brightness_pct": 100, "color_temp_kelvin": 4000, "pattern": "static"},
                "bath": {"action": "off"},
                "attic": {"action": "off"},
            },
        }
    )
    res = run(p.async_converse("Kino gemütlich, Küche hell, Bad aus", "de", conversation="c"))
    plans = {area: plan for area, plan, _ids, _source in engine.applied}
    assert res.areas == ("cinema", "kitchen", "bath")
    assert plans["cinema"].palette == ((255, 120, 0),) and plans["cinema"].brightness_pct == 40
    assert plans["kitchen"].color_temp_kelvin == 4000 and plans["kitchen"].palette == ()
    assert plans["kitchen"].brightness_pct == 100 and plans["kitchen"].pattern == "static"
    assert plans["bath"].action == "off"
    did = p.history("c")[0]["did"]
    assert "cinema: apply breathe" in did and "kitchen: apply static 4000 K 100 %" in did
    assert "bath: off" in did


def test_off_and_off_targets_and_duration_reach_the_engine():
    p, _, _, engine, _ = build({"action": "off", "reply": "Aus."})
    res = run(p.async_chat("room", "Licht aus", "de"))
    _area, plan, ids, _source = engine.applied[0]
    assert res.applied and plan.action == "off" and ids == ["light.a", "light.b"]

    p, _, _, engine, _ = build(
        {**GOOD, "targets": ["light.a"], "off_targets": ["light.b"], "duration_min": 20}
    )
    res = run(p.async_chat("room", "nur a, Rest aus, 20 Minuten", "de"))
    _area, plan, ids, _source = engine.applied[0]
    assert ids == ["light.a", "light.b"] and plan.off_targets == ("light.b",)
    assert plan.duration_min == 20.0 and res.plan["duration_min"] == 20.0


def test_a_named_light_brings_its_room_and_the_card_room_is_left_alone(home):
    p, _, _, engine, _ = build({**GOOD, "targets": ["light.k1"]})
    res = run(p.async_converse("die Küchenlampe rot", "de", area_id="cinema"))
    assert res.areas == ("kitchen",) and applied_map(engine) == {"kitchen": ["light.k1"]}


def test_card_room_is_only_the_default(home):
    p, _, client, _, _ = build(GOOD, {**GOOD, "rooms": ["bath"]})
    res = run(p.async_converse("gemütlich", "de", area_id="cinema"))
    assert res.areas == ("cinema",)
    assert "Room of the card this chat runs in: cinema (Heimkino)" in client.calls[0][1]
    res = run(p.async_converse("im Bad auch", "de", area_id="cinema"))
    assert res.areas == ("bath",)


def test_lights_off_in_another_room_of_a_targeted_plan(home):
    p, _, _, engine, _ = build(
        {**GOOD, "rooms": ["cinema", "kitchen"], "targets": ["light.c1"], "off_targets": ["k1"]}
    )
    run(p.async_converse("Kino an, Küchenlampe aus", "de"))
    plans = {area: (plan, ids) for area, plan, ids, _source in engine.applied}
    assert plans["cinema"][1] == ["light.c1"] and plans["cinema"][0].action == "apply"
    assert plans["kitchen"][1] == ["light.k1"] and plans["kitchen"][0].action == "off"


def test_context_notes_and_light_states_reach_the_prompt(monkeypatch):
    context = imp("context")
    monkeypatch.setattr(
        planner_mod,
        "_home_context",
        lambda hass: context.HomeContext(
            "2026-11-28 21:30", "Saturday", "late evening", "autumn", None, "dark", "rainy"
        ),
    )
    monkeypatch.setattr(
        planner_mod,
        "_room_facts",
        lambda hass, lights: {"room": context.RoomFacts(1, 35, 4.0, True)},
    )
    p, hass, client, _, _ = build(room_notes={"room": "Groß, nur zwei Lampen"})
    hass.states.data["light.a"] = FakeState("on", {"brightness": 128})
    hass.states.data["light.b"] = FakeState("off")
    run(p.async_chat("room", "x", "de"))
    text = client.calls[0][1]
    assert "Now: Saturday 2026-11-28 21:30, late evening, autumn. Sun: dark." in text
    assert "Weather outside: rainy." in text
    assert '"lights":2,"kinds":"2 color","on":1,"brightness_pct":35,"lux":4.0' in text
    assert '"occupied":true,"note":"Groß, nur zwei Lampen"' in text
    assert '"now":"on 50%"' in text and '"now":"off"' in text
    assert "The rooms are fixed for this request: room (Living Room)" in text


def test_running_plan_is_part_of_the_room_list():
    p, _, client, _, _ = build({**GOOD, "duration_min": 30}, GOOD)
    run(p.async_chat("room", "cozy for 30 min", "en"))
    run(p.async_chat("room", "and now?", "en"))
    assert '"light_companion":"apply breathe palette #ff7800 40 % for 30 min"' in client.calls[1][1]


class LiveEngine(FakeEngine):
    """Engine stand-in that can end plans on its own, like the real one."""

    def __init__(self):
        super().__init__()
        self.plans = {}
        self.cb = None

    async def async_apply(self, area_id, plan, lights, *, source):
        await super().async_apply(area_id, plan, lights, source=source)
        self.plans[area_id] = plan

    def async_add_listener(self, cb):
        self.cb = cb
        return lambda: setattr(self, "cb", None)

    def is_active(self, area_id):
        return area_id in self.plans

    def current(self, area_id):
        return self.plans.get(area_id)

    def status(self):
        return {a: {"until": "2099-01-01T00:00:00+00:00"} for a in self.plans}


def test_planner_follows_what_the_engine_ends_or_brings_back():
    async def go():
        p, _hass, _client, _engine, mus = build({**GOOD, "follow_music": True}, GOOD)
        engine = LiveEngine()
        p._engine = engine
        await p.async_start()
        await p.async_chat("room", "follow", "en")
        assert "room" in p.status()["follow"] and engine.cb is not None
        text = p._running_text("room")
        assert "follows music" in text and "min left then back" in text
        # A timed plan without music replaces it, then the engine brings the first one back.
        first = engine.plans["room"]
        await p.async_chat("room", "red for 5 min", "en")
        assert p.status()["follow"] == {}
        engine.plans["room"] = first
        engine.cb()
        assert "room" in p.status()["follow"]
        # The time limit of a plan ends: nothing runs, nothing is followed.
        engine.plans.clear()
        engine.cb()
        assert p.status()["follow"] == {} and p._current_plan("room") is None
        await p.async_stop()
        return engine, mus

    engine, _mus = run(go())
    assert engine.cb is None
