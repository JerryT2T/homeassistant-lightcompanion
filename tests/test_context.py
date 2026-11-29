"""Situational context: time, season, daylight, weather, facts per room."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta, timezone

import pytest
from homeassistant.core import HomeAssistant
from homeassistant.helpers import area_registry as ar
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers import floor_registry as fr

from custom_components.lightcompanion import context
from custom_components.lightcompanion.lights import LightInfo


def light(entity_id: str, modes: tuple[str, ...] = ("xy", "color_temp"), **kw) -> LightInfo:
    return LightInfo(
        entity_id=entity_id,
        name=entity_id,
        area_id="living",
        platform="x",
        transport="generic",
        color_modes=modes,
        supports_color=any(m in ("xy", "rgb", "hs") for m in modes),
        effect_list=(),
        min_kelvin=2000,
        max_kelvin=6500,
        is_group=False,
        excluded=kw.get("excluded", False),
    )


@pytest.mark.parametrize(
    ("month", "latitude", "season"),
    [
        (1, 52.5, "winter"),
        (4, 52.5, "spring"),
        (7, None, "summer"),
        (11, 52.5, "autumn"),
        (12, 52.5, "winter"),
        (1, -33.9, "summer"),
        (7, -33.9, "winter"),
    ],
)
def test_season(month, latitude, season):
    assert context.season_for(month, latitude) == season


@pytest.mark.parametrize(
    ("hour", "part"),
    [
        (0, "night"),
        (4, "night"),
        (6, "early morning"),
        (9, "morning"),
        (12, "midday"),
        (15, "afternoon"),
        (19, "evening"),
        (23, "late evening"),
    ],
)
def test_day_part(hour, part):
    assert context.day_part_for(hour) == part


def test_home_context_describes_time_sun_and_weather():
    berlin = timezone(timedelta(hours=1))
    now = datetime(2026, 11, 28, 21, 30, tzinfo=berlin)
    home = context.build_home_context(
        now,
        latitude=52.5,
        timezone="Europe/Berlin",
        sun_state="below_horizon",
        sun_attributes={"elevation": -32.4, "next_rising": "2026-11-29T06:52:00+00:00"},
        weather_state="partlycloudy",
        weather_attributes={"temperature": 3.5, "temperature_unit": "°C", "cloud_coverage": 80},
    )
    assert home.local_time == "2026-11-28 21:30" and home.weekday == "Saturday"
    assert home.day_part == "late evening" and home.season == "autumn"
    assert home.sun == "below the horizon (dark outside), elevation -32 deg, rises at 07:52"
    assert home.weather == "partlycloudy, 3.5 °C, cloud cover 80 %"

    day = context.build_home_context(
        now.replace(hour=12),
        sun_state="above_horizon",
        sun_attributes={"elevation": 15, "next_setting": "2026-11-28T15:01:00+00:00"},
        weather_state="unavailable",
    )
    assert day.sun == "above the horizon (daylight), elevation 15 deg, sets at 16:01"
    assert day.weather is None
    assert context.build_home_context(now).sun is None


def test_light_kinds_counts_what_a_room_can_do():
    lights = [
        light("light.a"),
        light("light.b"),
        light("light.c", ("color_temp",)),
        light("light.d", ("brightness",)),
        light("light.e", ("onoff",)),
        light("light.f", excluded=True),
    ]
    assert context.light_kinds(lights) == "2 color, 1 tunable white, 1 dimmable, 1 on/off"
    assert context.light_kinds([]) == ""


def test_light_state_labels(hass: HomeAssistant) -> None:
    hass.states.async_set("light.a", "on", {"brightness": 128})
    hass.states.async_set("light.b", "off")
    hass.states.async_set("light.c", "unavailable")
    hass.states.async_set("light.d", "on")
    assert context.light_state(hass, "light.a").label() == "on 50%"
    assert context.light_state(hass, "light.b").label() == "off"
    assert context.light_state(hass, "light.c").label() == "unavailable"
    assert context.light_state(hass, "light.d").label() == "on"
    assert context.light_state(hass, "light.missing").label() == "unavailable"


def test_room_facts_read_lights_lux_and_presence(hass: HomeAssistant) -> None:
    area = ar.async_get(hass).async_create("Living")
    other = ar.async_get(hass).async_create("Hall")
    reg = er.async_get(hass)

    def add(domain: str, uid: str, device_class: str, state: str, area_id: str) -> None:
        entry = reg.async_get_or_create(domain, "test", uid, original_device_class=device_class)
        reg.async_update_entity(entry.entity_id, area_id=area_id)
        hass.states.async_set(entry.entity_id, state)

    add("sensor", "lux1", "illuminance", "10", area.id)
    add("sensor", "lux2", "illuminance", "30", area.id)
    add("sensor", "lux3", "illuminance", "unknown", area.id)
    add("sensor", "temp", "temperature", "21", area.id)
    add("binary_sensor", "motion", "motion", "off", area.id)
    add("binary_sensor", "presence", "occupancy", "on", area.id)
    add("binary_sensor", "door", "door", "on", other.id)
    hass.states.async_set("light.a", "on", {"brightness": 255})
    hass.states.async_set("light.b", "on", {"brightness": 51})
    hass.states.async_set("light.c", "off")

    facts = context.async_room_facts(
        hass,
        {area.id: [light("light.a"), light("light.b"), light("light.c")], other.id: []},
    )
    assert facts[area.id] == context.RoomFacts(
        lights_on=2, brightness_pct=60, lux=20.0, occupied=True
    )
    assert facts[other.id] == context.RoomFacts()


def test_home_context_and_floors_from_home_assistant(hass: HomeAssistant) -> None:
    hass.states.async_set("sun.sun", "below_horizon", {"elevation": -5})
    hass.states.async_set("weather.forecast_home", "rainy", {"temperature": 7})
    hass.states.async_set("weather.aaa", "sunny", {"temperature": 30})
    home = context.async_home_context(hass)
    assert home.sun.startswith("below the horizon") and home.weather.startswith("rainy")
    assert home.timezone == hass.config.time_zone
    assert datetime.strptime(home.local_time, "%Y-%m-%d %H:%M") <= datetime.now(UTC).replace(
        tzinfo=None
    ) + timedelta(days=1)

    floors = fr.async_get(hass)
    floors.async_create("Upstairs", level=1, aliases={"oben"})
    floors.async_create("Ground", level=0)
    assert [(f.name, f.level, f.aliases) for f in context.async_floors(hass)] == [
        ("Ground", 0, ()),
        ("Upstairs", 1, ("oben",)),
    ]
