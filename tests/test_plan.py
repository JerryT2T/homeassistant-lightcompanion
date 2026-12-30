"""validate_plan: the safety core. Every rule has a test."""

from __future__ import annotations

import os
import sys

import pytest

sys.path.insert(0, os.path.dirname(__file__))
from ai_helpers import FakeLight, imp, make_settings

plan_mod = imp("plan")
validate_plan = plan_mod.validate_plan
PlanValidationError = plan_mod.PlanValidationError
normalize_raw_plan = plan_mod.normalize_raw_plan

LIGHTS = [
    FakeLight("light.a"),
    FakeLight("light.wled", effect_list=("Rainbow", "Fire")),
    FakeLight("light.aquarium", excluded=True),
]
SETTINGS = make_settings()


def base(**kw):
    plan = {
        "reply": "ok",
        "action": "apply",
        "palette": [[255, 0, 0]],
        "pattern": "pulse",
        "tempo": "slow",
        "intensity": 3,
    }
    plan.update(kw)
    return plan


def check(raw, settings=SETTINGS):
    return validate_plan(raw, LIGHTS, settings)


def bad(**kw):
    with pytest.raises(PlanValidationError):
        check(base(**kw))


def test_minimal_valid():
    plan = check(base())
    assert plan.action == "apply"
    assert plan.palette == ((255, 0, 0),)
    assert plan.targets == ()
    assert plan.brightness_pct == 60
    assert plan.strobe_capped is False
    assert plan.as_dict()["palette"] == [[255, 0, 0]]


@pytest.mark.parametrize("raw", [None, [], "x", 5, [{"action": "apply"}]])
def test_not_an_object(raw):
    with pytest.raises(PlanValidationError):
        check(raw)


@pytest.mark.parametrize("action", [None, "", "explode", 1, ["apply"], "APPLY"])
def test_bad_action(action):
    bad(action=action)


def test_missing_action():
    raw = base()
    del raw["action"]
    with pytest.raises(PlanValidationError):
        check(raw)


@pytest.mark.parametrize("action", ["stop", "none"])
def test_stop_and_none_need_no_palette(action):
    plan = check({"action": action, "reply": "bye"})
    assert plan.action == action
    assert plan.palette == ()


def test_reply_must_be_string_and_is_capped():
    bad(reply=5)
    assert len(check(base(reply="x" * 5000)).reply) <= 600
    assert check(base(reply=None)).reply == ""


def test_booleans_strict():
    bad(party="yes")
    bad(follow_music=1)
    plan = check(base(party=True, follow_music=True))
    assert plan.party and plan.follow_music


def test_targets_ok_dedup_and_subset():
    assert check(base(targets=["light.a", "light.a"])).targets == ("light.a",)
    assert check(base(targets=[])).targets == ()


@pytest.mark.parametrize(
    "targets", [["light.nope"], ["light.aquarium"], "light.a", [5], [None], ["light.a", "light.x"]]
)
def test_targets_unknown_excluded_or_bad(targets):
    bad(targets=targets)


def test_excluded_flag_on_given_lights_is_respected():
    with pytest.raises(PlanValidationError):
        validate_plan(base(targets=["light.a"]), [FakeLight("light.a", excluded=True)], SETTINGS)


def test_palette_required_for_apply():
    raw = base()
    del raw["palette"]
    with pytest.raises(PlanValidationError):
        check(raw)
    bad(palette=[])


def test_kelvin_replaces_palette():
    raw = base(color_temp_kelvin=2700)
    del raw["palette"]
    plan = check(raw)
    assert plan.color_temp_kelvin == 2700
    assert plan.palette == ()


@pytest.mark.parametrize("kelvin", [0, 999, 10001, "warm", True, 2700.5])
def test_kelvin_invalid(kelvin):
    bad(color_temp_kelvin=kelvin)


def test_palette_limits():
    assert len(check(base(palette=[[i, 0, 0] for i in range(8)])).palette) == 8
    bad(palette=[[i, 0, 0] for i in range(9)])


@pytest.mark.parametrize(
    "color",
    [
        [256, 0, 0],
        [-1, 0, 0],
        [1, 2],
        [1, 2, 3, 4],
        "red",
        [1.5, 0, 0],
        [True, 0, 0],
        ["1", 0, 0],
        None,
        [float("nan"), 0, 0],
    ],
)
def test_palette_bad_entries(color):
    bad(palette=[color])


def test_palette_bounds_and_integral_floats():
    assert check(base(palette=[[0, 255, 0.0]])).palette == ((0, 255, 0),)


def test_palette_not_a_list():
    bad(palette="#ff0000")
    bad(palette={"r": 1})


def test_normalize_hex_and_json_strings():
    raw = normalize_raw_plan(base(palette=["#ff8000", "00FF00"]))
    assert check(raw).palette == ((255, 128, 0), (0, 255, 0))
    raw = normalize_raw_plan(base(palette="[[1,2,3]]", targets='["light.a"]'))
    plan = check(raw)
    assert plan.palette == ((1, 2, 3),)
    assert plan.targets == ("light.a",)
    assert normalize_raw_plan("x") == "x"


def test_normalize_does_not_rescue_garbage():
    with pytest.raises(PlanValidationError):
        check(normalize_raw_plan(base(palette=["#zzzzzz"])))


@pytest.mark.parametrize(
    "pattern", ["static", "breathe", "pulse", "wave", "color_cycle", "sparkle"]
)
def test_patterns(pattern):
    assert check(base(pattern=pattern)).pattern == pattern


@pytest.mark.parametrize(
    "field,value", [("pattern", "disco"), ("pattern", 3), ("tempo", "ludicrous"), ("tempo", 1)]
)
def test_enum_violations(field, value):
    bad(**{field: value})


@pytest.mark.parametrize("tempo", ["slow", "medium", "fast"])
def test_tempos(tempo):
    assert check(base(tempo=tempo)).tempo == tempo


def test_brightness_clamped_not_rejected():
    assert check(base(brightness_pct=500)).brightness_pct == 100
    assert check(base(brightness_pct=0)).brightness_pct == 1
    assert check(base(brightness_pct=-9)).brightness_pct == 1
    assert check(base(brightness_pct=33.4)).brightness_pct == 33


@pytest.mark.parametrize("value", ["bright", True, None.__class__, float("nan")])
def test_brightness_non_numeric(value):
    bad(brightness_pct=value)


def test_transition_clamped():
    assert check(base(transition_s=99)).transition_s == 10.0
    assert check(base(transition_s=-3)).transition_s == 0.0
    assert check(base(transition_s=2.5)).transition_s == 2.5
    bad(transition_s="fast")


@pytest.mark.parametrize("intensity", [0, 6, -1, 2.5, "3", True])
def test_intensity_out_of_range_is_error(intensity):
    bad(intensity=intensity)


def test_intensity_bounds():
    assert check(base(intensity=1)).intensity == 1
    assert check(base(intensity=5)).intensity == 5


def test_native_effects_valid():
    plan = check(base(native_effects={"light.wled": "Rainbow"}))
    assert plan.native_effects == {"light.wled": "Rainbow"}


@pytest.mark.parametrize(
    "effects",
    [
        {"light.wled": "Disco"},
        {"light.a": "Rainbow"},
        {"light.ghost": "Rainbow"},
        {"light.aquarium": "Rainbow"},
        {"light.wled": 5},
        ["Rainbow"],
        "Rainbow",
    ],
)
def test_native_effects_invalid(effects):
    bad(native_effects=effects)


def test_native_effect_must_be_in_targets():
    bad(targets=["light.a"], native_effects={"light.wled": "Rainbow"})


# --- strobe policy -----------------------------------------------------------------


@pytest.mark.parametrize(
    "allow,party,capped",
    [(False, False, True), (False, True, True), (True, False, True), (True, True, False)],
)
def test_strobe_policy(allow, party, capped):
    plan = check(base(pattern="strobe", party=party), make_settings(allow_strobe=allow))
    assert plan.strobe_capped is capped
    assert plan.pattern == ("pulse" if capped else "strobe")


def test_non_strobe_never_flagged():
    assert check(base(pattern="wave", party=True)).strobe_capped is False


def test_strobe_in_stop_action_is_capped_too():
    plan = check({"action": "stop", "pattern": "strobe"})
    assert plan.pattern == "pulse" and plan.strobe_capped


def test_plan_is_immutable():
    plan = check(base())
    with pytest.raises(AttributeError):
        plan.pattern = "strobe"  # type: ignore[misc]


# --- special (opt-in) lights ---

OPT_IN = [*LIGHTS, FakeLight("light.star", special=True, effect_list=("Nebula",))]


def test_special_targets_keep_only_opt_in_lights():
    plan = validate_plan(base(special_targets=["light.star", "light.a"]), OPT_IN, SETTINGS)
    assert plan.special_targets == ("light.star",)
    assert plan.as_dict()["special_targets"] == ["light.star"]
    assert [light.entity_id for light in plan.chosen(OPT_IN)] == [
        "light.a",
        "light.wled",
        "light.star",
    ]  # the excluded aquarium light is never chosen


def test_all_lights_never_include_opt_in_lights():
    plan = validate_plan(base(), OPT_IN, SETTINGS)
    assert "light.star" not in [light.entity_id for light in plan.chosen(OPT_IN)]


@pytest.mark.parametrize("value", ["light.star", ["light.ghost"], ["light.aquarium"], [5]])
def test_special_targets_rejects(value):
    with pytest.raises(PlanValidationError):
        validate_plan(base(special_targets=value), OPT_IN, SETTINGS)


def test_native_effect_for_special_target_next_to_targets():
    plan = validate_plan(
        base(
            targets=["light.a"],
            special_targets=["light.star"],
            native_effects={"light.star": "Nebula"},
        ),
        OPT_IN,
        SETTINGS,
    )
    assert plan.native_effects == {"light.star": "Nebula"}


def test_normalize_parses_stringified_room_and_special_lists():
    out = normalize_raw_plan({"rooms": '["a"]', "special_targets": '["light.star"]'})
    assert out["rooms"] == ["a"] and out["special_targets"] == ["light.star"]


# --- off, off_targets, duration ---


def test_off_needs_no_color_and_ignores_off_targets():
    plan = check({"action": "off", "targets": ["light.a"], "off_targets": ["light.wled"]})
    assert plan.action == "off" and plan.targets == ("light.a",) and plan.off_targets == ()
    assert [light.entity_id for light in plan.chosen(LIGHTS)] == ["light.a"]
    assert plan.summary() == "off lights light.a"


def test_off_targets_join_the_chosen_lights_and_win_over_targets():
    plan = check(base(targets=["light.a", "light.wled"], off_targets=["light.wled"]))
    assert plan.targets == ("light.a",) and plan.off_targets == ("light.wled",)
    assert [light.entity_id for light in plan.chosen(LIGHTS)] == ["light.a", "light.wled"]
    plan = check(base(off_targets=["light.wled"]))
    assert [light.entity_id for light in plan.chosen(LIGHTS)] == ["light.a", "light.wled"]
    assert plan.as_dict()["off_targets"] == ["light.wled"]


@pytest.mark.parametrize("value", ["light.a", ["light.ghost"], ["light.aquarium"], [5]])
def test_off_targets_rejects(value):
    bad(off_targets=value)


def test_native_effect_for_a_light_switched_off_is_rejected():
    bad(off_targets=["light.wled"], native_effects={"light.wled": "Fire"})


@pytest.mark.parametrize(
    ("given", "kept"),
    [(None, None), (0, None), (-5, None), (20, 20.0), (0.01, 0.1), (99999, 1440.0), (90.5, 90.5)],
)
def test_duration_is_clamped_and_optional(given, kept):
    plan = check(base(duration_min=given))
    assert plan.duration_min == kept and plan.as_dict()["duration_min"] == kept


@pytest.mark.parametrize("value", ["20", True, [20], float("nan")])
def test_duration_must_be_a_number(value):
    bad(duration_min=value)


def test_summary_describes_the_plan():
    plan = check(base(brightness_pct=40, duration_min=30, follow_music=True))
    assert plan.summary() == "apply pulse palette #ff0000 40 % follows music for 30 min"
    assert check({"action": "stop"}).summary() == "stop, lights restored"
    white = check({"action": "apply", "color_temp_kelvin": 2700})
    assert white.summary() == "apply static 2700 K 60 %"


def test_look_is_what_a_card_draws_under_the_answer():
    plan = check(base(brightness_pct=40, duration_min=30, follow_music=True))
    assert plan.look() == {
        "action": "apply",
        "duration_min": 30,
        "palette": [[255, 0, 0]],
        "color_temp_kelvin": None,
        "brightness_pct": 40,
        "pattern": "pulse",
        "follow_music": True,
    }
    white = check({"action": "apply", "color_temp_kelvin": 2700}).look()
    assert white["palette"] == [] and white["color_temp_kelvin"] == 2700
    many = check(base(palette=[[30 * i, 0, 255 - 30 * i] for i in range(8)]))
    assert len(many.palette) == 8 and len(many.look()["palette"]) == plan_mod.MAX_LOOK_COLORS
    # Nothing to draw for "off" and "stop": only the action and how long it holds.
    assert check({"action": "off", "duration_min": 20}).look() == {
        "action": "off",
        "duration_min": 20,
    }
    assert check({"action": "stop"}).look() == {"action": "stop", "duration_min": None}


# --- tolerant repair ---

repair = plan_mod.repair_raw_plan


def fixed(raw, **kw):
    out, _notes = repair(raw, LIGHTS, **kw)
    return validate_plan(out, LIGHTS, SETTINGS)


@pytest.mark.parametrize(
    ("action", "expected"),
    [
        ("Turn_On", "apply"),
        ("on", "apply"),
        ("turn off", "off"),
        ("OFF", "off"),
        ("undo", "stop"),
        ("restore", "stop"),
        ("ask", "none"),
        ("clarify", "none"),
    ],
)
def test_repair_action_aliases(action, expected):
    assert fixed(base(action=action)).action == expected
    assert plan_mod.infer_action({"action": action}) == expected


def test_repair_infers_a_missing_action():
    assert fixed({"palette": ["#ff0000"]}).action == "apply"
    assert fixed({"brightness_pct": 30}).action == "apply"
    assert fixed({"reply": "Which room?"}).action == "none"
    assert fixed({"action": "dance", "reply": "?"}).action == "none"


@pytest.mark.parametrize(
    ("palette", "expected"),
    [
        (["#f80"], ((255, 136, 0),)),
        (["red", "Warm White"], ((255, 0, 0), (255, 190, 120))),
        ([{"r": 1, "g": 2, "b": 3}], ((1, 2, 3),)),
        (["rgb(10, 20, 30)"], ((10, 20, 30),)),
        ([[300, -4, 12.6]], ((255, 0, 13),)),
        ([255, 0, 0], ((255, 0, 0),)),
        ("#00ff00", ((0, 255, 0),)),
        (["nonsense", "#0000ff"], ((0, 0, 255),)),
        ([[1, 2, 3]] * 12, ((1, 2, 3),) * 8),
    ],
)
def test_repair_palette_forms(palette, expected):
    assert fixed(base(palette=palette)).palette == expected


def test_repair_numbers_from_text_and_ranges():
    plan = fixed(
        base(
            brightness_pct="80 %",
            intensity="9",
            color_temp_kelvin="2700K",
            palette=None,
            transition_s="2,5",
            duration_min="45 min",
        )
    )
    assert plan.brightness_pct == 80 and plan.intensity == 5 and plan.color_temp_kelvin == 2700
    assert plan.transition_s == 2.5 and plan.duration_min == 45.0
    assert fixed(base(brightness_pct=0.6)).brightness_pct == 60
    assert fixed(base(color_temp_kelvin=50000, palette=[])).color_temp_kelvin == 10000
    assert fixed(base(intensity=None, brightness_pct=None)).brightness_pct == 60


def test_repair_brightness_zero_means_off():
    assert fixed(base(brightness_pct=0)).action == "off"


def test_repair_enums_and_booleans():
    plan = fixed(base(pattern="Rainbow", tempo="LUDICROUS", party="yes", follow_music="false"))
    assert plan.pattern == "color_cycle" and plan.tempo == "medium"
    assert plan.party is True and plan.follow_music is False
    assert fixed(base(pattern="whirl")).pattern == "static"
    # Numbers: only 0 and 1 are switches, anything else never turns party mode on.
    assert fixed(base(party=1)).party is True and fixed(base(party=0)).party is False
    assert fixed(base(party=2)).party is False
    assert fixed(base(follow_music=0.5)).follow_music is False


def test_repair_maps_light_names_and_short_ids_and_drops_unknown():
    out, notes = repair(base(targets=["a", "Lamp", "light.ghost", 5]), LIGHTS)
    assert out["targets"] == ["light.a"]
    assert any("light.ghost" in note for note in notes)
    out, _ = repair(base(targets="light.wled", off_targets=["light.ghost"]), LIGHTS)
    assert out["targets"] == ["light.wled"] and out["off_targets"] == []


def test_repair_never_widens_a_plan_whose_lights_do_not_exist():
    with pytest.raises(PlanValidationError):
        repair(base(targets=["light.ghost"]), LIGHTS)
    with pytest.raises(PlanValidationError):
        repair(base(targets=["light.aquarium"], special_targets=["light.a"]), LIGHTS)


def test_repair_native_effects_keep_only_what_the_light_supports():
    out, _ = repair(
        base(native_effects={"light.wled": "fire", "light.a": "Fire", "light.ghost": "x"}), LIGHTS
    )
    assert out["native_effects"] == {"light.wled": "Fire"}
    out, _ = repair(base(targets=["light.a"], native_effects={"light.wled": "Fire"}), LIGHTS)
    assert out["native_effects"] == {}
    assert repair(base(native_effects="none"), LIGHTS)[0]["native_effects"] == {}


def test_repair_apply_without_color_keeps_the_running_look():
    plan = fixed({"action": "apply", "brightness_pct": 80})
    assert plan.color_temp_kelvin == 2700 and plan.palette == ()
    plan = fixed({"action": "apply", "brightness_pct": 80}, inherit={"palette": [[1, 2, 3]]})
    assert plan.palette == ((1, 2, 3),) and plan.brightness_pct == 80
    plan = fixed({"action": "apply"}, inherit={"palette": [], "color_temp_kelvin": 4000})
    assert plan.color_temp_kelvin == 4000


def test_repair_leaves_non_objects_to_the_validator():
    assert repair("nope", LIGHTS) == ("nope", [])
    assert fixed({"reply": 5, "action": "none"}).reply == "5"


def test_clean_suggestions():
    clean = plan_mod.clean_suggestions
    assert clean(["Küche", " Bad ", "Küche", 5, "", "a", "b", "c"]) == ("Küche", "Bad", "a", "b")
    assert clean("Überall") == ("Überall",) and clean(None) == () and clean({"a": 1}) == ()
    assert len(clean(["x" * 200])[0]) == plan_mod.MAX_SUGGESTION_LEN
