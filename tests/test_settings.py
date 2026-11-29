"""Settings parsing and option validation."""

from __future__ import annotations

import pytest
import voluptuous as vol

from custom_components.lightcompanion.settings import Settings, validate_options


def test_defaults() -> None:
    s = Settings.from_options({})
    assert s.llm_provider == "ai_task"
    assert s.ai_calls_per_hour == 50
    assert s.light_rate == 4
    assert s.allow_strobe is False
    assert s.exclude_keywords == ("aquarium", "terrarium")
    assert s.excluded_lights == ()
    assert s.blocking_entities == ()
    assert s.exclude_label == "lightcompanion_exclude"
    assert s.show_panel is False
    assert s.default_area is None


def test_clamping_and_unknown_provider() -> None:
    s = Settings.from_options({"llm_provider": "nope", "ai_calls_per_hour": 9999, "light_rate": 0})
    assert s.llm_provider == "ai_task"
    assert s.ai_calls_per_hour == 200
    assert s.light_rate == 1


def test_public_dict_hides_key() -> None:
    s = Settings.from_options({"llm_provider": "openai", "api_key": "sk-secret"})
    pub = s.public_dict()
    assert "api_key" not in pub
    assert pub["has_api_key"] is True
    assert "sk-secret" not in str(pub)


def test_empty_keywords_allowed() -> None:
    assert Settings.from_options({"exclude_keywords": []}).exclude_keywords == ()


def test_validate_requires_key_for_own_key_provider() -> None:
    with pytest.raises(vol.Invalid):
        validate_options({"llm_provider": "openai"})
    assert validate_options({"llm_provider": "openai", "api_key": "k"})["api_key"] == "k"


@pytest.mark.parametrize(
    "bad",
    [
        {"ai_calls_per_hour": 1},
        {"light_rate": 11},
        {"excluded_lights": ["switch.x"]},
        {"blocking_entities": ["light.x"]},
        {"llm_provider": "other"},
    ],
)
def test_validate_rejects(bad: dict) -> None:
    with pytest.raises(vol.Invalid):
        validate_options(bad)


def test_validate_accepts_blocking() -> None:
    out = validate_options({"blocking_entities": ["input_boolean.cleaning", "switch.a"]})
    assert out["blocking_entities"] == ["input_boolean.cleaning", "switch.a"]


def test_special_lights_roundtrip() -> None:
    options = validate_options({"special_lights": {"light.star": "Only for stargazing."}})
    assert options["special_lights"] == {"light.star": "Only for stargazing."}
    s = Settings.from_options(options)
    assert s.special_lights == {"light.star": "Only for stargazing."}
    assert s.public_dict()["special_lights"] == {"light.star": "Only for stargazing."}
    assert Settings.from_options({}).special_lights == {}


def test_special_lights_rejects_long_notes() -> None:
    with pytest.raises(vol.Invalid):
        validate_options({"special_lights": {"light.star": "x" * 601}})


def test_room_notes_roundtrip_and_limits() -> None:
    options = validate_options(
        {"room_notes": {"living_room": " 30 m², only three lamps ", "hall": ""}}
    )
    settings = Settings.from_options(options)
    assert dict(settings.room_notes) == {"living_room": "30 m², only three lamps"}
    assert settings.public_dict()["room_notes"] == {"living_room": "30 m², only three lamps"}
    assert dict(Settings.from_options({}).room_notes) == {}
    with pytest.raises(vol.Invalid):
        validate_options({"room_notes": {"living_room": "x" * 401}})


def test_home_layout_roundtrip_and_limit() -> None:
    settings = Settings.from_options({"home_layout": "  Open kitchen.\nStairs in the hall.  "})
    assert settings.home_layout == "Open kitchen.\nStairs in the hall."
    assert settings.public_dict()["home_layout"] == settings.home_layout
    assert Settings.from_options({}).home_layout == ""
    assert validate_options({"home_layout": "x" * 3000})["home_layout"] == "x" * 3000
    with pytest.raises(vol.Invalid):
        validate_options({"home_layout": "x" * 3001})
