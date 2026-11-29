"""Situational context for the AI: time, season, daylight, weather, room facts.

The dataclasses and the pure helpers have no Home Assistant imports; the
``async_*`` readers import Home Assistant lazily and only read states and
registries (nothing is ever controlled from here).
"""

from __future__ import annotations

from collections.abc import Iterable, Mapping, Sequence
from dataclasses import dataclass
from datetime import datetime
from typing import TYPE_CHECKING, Any

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant

    from .lights import LightInfo

UNAVAILABLE = ("unavailable", "unknown")
OCCUPANCY_CLASSES = ("occupancy", "motion", "presence")
WEEKDAYS = ("Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday")
_SEASONS_NORTH = ("winter", "spring", "summer", "autumn")
_SEASONS_SOUTH = ("summer", "autumn", "winter", "spring")
# First hour of each part of the day, in order.
_DAY_PARTS = (
    (0, "night"),
    (5, "early morning"),
    (8, "morning"),
    (11, "midday"),
    (14, "afternoon"),
    (17, "evening"),
    (21, "late evening"),
)
_TEXT_LIMIT = 60


@dataclass(frozen=True, slots=True)
class HomeContext:
    """What applies to the whole home right now."""

    local_time: str
    weekday: str
    day_part: str
    season: str
    timezone: str | None = None
    sun: str | None = None
    weather: str | None = None


@dataclass(frozen=True, slots=True)
class LightState:
    """Live state of one light."""

    on: bool
    brightness_pct: int | None = None
    available: bool = True

    def label(self) -> str:
        if not self.available:
            return "unavailable"
        if not self.on:
            return "off"
        return f"on {self.brightness_pct}%" if self.brightness_pct is not None else "on"


@dataclass(frozen=True, slots=True)
class RoomFacts:
    """Live facts about one room."""

    lights_on: int = 0
    brightness_pct: int | None = None
    lux: float | None = None
    occupied: bool | None = None


@dataclass(frozen=True, slots=True)
class Floor:
    floor_id: str
    name: str
    level: int | None = None
    aliases: tuple[str, ...] = ()


def season_for(month: int, latitude: float | None = None) -> str:
    """Meteorological season; flipped south of the equator."""
    index = (month % 12) // 3
    table = _SEASONS_SOUTH if latitude is not None and latitude < 0 else _SEASONS_NORTH
    return table[index]


def day_part_for(hour: int) -> str:
    name = _DAY_PARTS[0][1]
    for start, label in _DAY_PARTS:
        if hour >= start:
            name = label
    return name


def light_kinds(lights: Iterable[LightInfo]) -> str:
    """What a room can do with its lamps, e.g. "3 color, 2 white, 1 on/off"."""
    counts = {"color": 0, "tunable white": 0, "dimmable": 0, "on/off": 0}
    for light in lights:
        if light.excluded:
            continue
        modes = tuple(light.color_modes)
        if light.supports_color:
            counts["color"] += 1
        elif "color_temp" in modes:
            counts["tunable white"] += 1
        elif any(mode != "onoff" for mode in modes):
            counts["dimmable"] += 1
        else:
            counts["on/off"] += 1
    return ", ".join(f"{count} {kind}" for kind, count in counts.items() if count)


def build_home_context(  # noqa: PLR0913 - plain facts in, one record out
    now: datetime,
    *,
    latitude: float | None = None,
    timezone: str | None = None,
    sun_state: str | None = None,
    sun_attributes: Mapping[str, Any] | None = None,
    weather_state: str | None = None,
    weather_attributes: Mapping[str, Any] | None = None,
) -> HomeContext:
    """Pure builder (unit-tested without Home Assistant)."""
    return HomeContext(
        local_time=now.strftime("%Y-%m-%d %H:%M"),
        weekday=WEEKDAYS[now.weekday()],
        day_part=day_part_for(now.hour),
        season=season_for(now.month, latitude),
        timezone=timezone,
        sun=_sun_text(sun_state, sun_attributes or {}, now),
        weather=_weather_text(weather_state, weather_attributes or {}),
    )


def _clock(value: Any, now: datetime) -> str | None:
    """Local HH:MM of an ISO timestamp attribute."""
    if not isinstance(value, str):
        return None
    try:
        moment = datetime.fromisoformat(value)
    except ValueError:
        return None
    if moment.tzinfo is not None and now.tzinfo is not None:
        moment = moment.astimezone(now.tzinfo)
    return moment.strftime("%H:%M")


def _sun_text(state: str | None, attrs: Mapping[str, Any], now: datetime) -> str | None:
    if state not in ("above_horizon", "below_horizon"):
        return None
    up = state == "above_horizon"
    parts = ["above the horizon (daylight)" if up else "below the horizon (dark outside)"]
    elevation = attrs.get("elevation")
    if isinstance(elevation, (int, float)) and not isinstance(elevation, bool):
        parts.append(f"elevation {elevation:.0f} deg")
    change = _clock(attrs.get("next_setting" if up else "next_rising"), now)
    if change:
        parts.append(f"{'sets' if up else 'rises'} at {change}")
    return ", ".join(parts)


def _weather_text(state: str | None, attrs: Mapping[str, Any]) -> str | None:
    if not state or state in UNAVAILABLE:
        return None
    parts = [str(state).replace("-", " ").replace("_", " ")[:_TEXT_LIMIT]]
    temperature = attrs.get("temperature")
    if isinstance(temperature, (int, float)) and not isinstance(temperature, bool):
        unit = str(attrs.get("temperature_unit") or "").strip()[:4]
        parts.append(f"{temperature:g} {unit}".strip())
    clouds = attrs.get("cloud_coverage")
    if isinstance(clouds, (int, float)) and not isinstance(clouds, bool):
        parts.append(f"cloud cover {clouds:.0f} %")
    return ", ".join(parts)


# --- Home Assistant readers ------------------------------------------------------


def async_home_context(hass: HomeAssistant) -> HomeContext:
    """Time, season, sun and weather of this Home Assistant."""
    from homeassistant.util import dt as dt_util

    sun = hass.states.get("sun.sun")
    weather = _pick_weather(hass)
    return build_home_context(
        dt_util.now(),
        latitude=getattr(hass.config, "latitude", None),
        timezone=getattr(hass.config, "time_zone", None),
        sun_state=sun.state if sun else None,
        sun_attributes=sun.attributes if sun else None,
        weather_state=weather.state if weather else None,
        weather_attributes=weather.attributes if weather else None,
    )


def _pick_weather(hass: HomeAssistant) -> Any:
    """The first usable weather entity (``weather.home`` preferred)."""
    states = [s for s in hass.states.async_all("weather") if s.state not in UNAVAILABLE]
    if not states:
        return None
    states.sort(
        key=lambda s: (s.entity_id not in ("weather.home", "weather.forecast_home"), s.entity_id)
    )
    return states[0]


def light_state(hass: HomeAssistant, entity_id: str) -> LightState:
    state = hass.states.get(entity_id)
    if state is None or state.state in UNAVAILABLE:
        return LightState(on=False, available=False)
    if state.state != "on":
        return LightState(on=False)
    brightness = state.attributes.get("brightness")
    pct = None
    if isinstance(brightness, (int, float)) and not isinstance(brightness, bool):
        pct = max(1, min(100, round(brightness / 255 * 100)))
    return LightState(on=True, brightness_pct=pct)


def light_states(hass: HomeAssistant, lights: Iterable[LightInfo]) -> dict[str, LightState]:
    return {light.entity_id: light_state(hass, light.entity_id) for light in lights}


def async_room_facts(
    hass: HomeAssistant, lights_by_area: Mapping[str, Sequence[LightInfo]]
) -> dict[str, RoomFacts]:
    """Lights that are on, measured brightness and presence for each room."""
    sensors = _area_sensors(hass, set(lights_by_area))
    facts: dict[str, RoomFacts] = {}
    for area_id, lights in lights_by_area.items():
        levels: list[int] = []
        lights_on = 0
        for light in lights:
            if light.excluded:
                continue
            state = light_state(hass, light.entity_id)
            if state.on:
                lights_on += 1
                if state.brightness_pct is not None:
                    levels.append(state.brightness_pct)
        lux_values, presence = sensors.get(area_id, ([], []))
        facts[area_id] = RoomFacts(
            lights_on=lights_on,
            brightness_pct=round(sum(levels) / len(levels)) if levels else None,
            lux=round(sum(lux_values) / len(lux_values), 1) if lux_values else None,
            occupied=any(presence) if presence else None,
        )
    return facts


def _area_sensors(
    hass: HomeAssistant, area_ids: set[str]
) -> dict[str, tuple[list[float], list[bool]]]:
    """Illuminance readings and presence flags per area (one registry pass)."""
    from homeassistant.helpers import device_registry as dr
    from homeassistant.helpers import entity_registry as er

    ent_reg = er.async_get(hass)
    dev_reg = dr.async_get(hass)
    out: dict[str, tuple[list[float], list[bool]]] = {}
    for entry in ent_reg.entities.values():
        if entry.domain not in ("sensor", "binary_sensor"):
            continue
        if entry.disabled_by is not None or entry.hidden_by is not None:
            continue
        device_class = entry.device_class or entry.original_device_class
        wanted = (
            device_class == "illuminance"
            if entry.domain == "sensor"
            else device_class in OCCUPANCY_CLASSES
        )
        if not wanted:
            continue
        area_id = entry.area_id
        if area_id is None and entry.device_id:
            device = dev_reg.async_get(entry.device_id)
            area_id = device.area_id if device else None
        if area_id not in area_ids:
            continue
        state = hass.states.get(entry.entity_id)
        if state is None or state.state in UNAVAILABLE:
            continue
        lux_values, presence = out.setdefault(area_id, ([], []))
        if entry.domain == "sensor":
            try:
                lux_values.append(float(state.state))
            except ValueError:
                continue
        else:
            presence.append(state.state == "on")
    return out


def async_floors(hass: HomeAssistant) -> list[Floor]:
    """Floors of the home, lowest first."""
    from homeassistant.helpers import floor_registry as fr

    floors = [
        Floor(
            floor_id=floor.floor_id,
            name=floor.name,
            level=floor.level,
            aliases=tuple(sorted(a for a in (floor.aliases or ()) if a and a.strip())),
        )
        for floor in fr.async_get(hass).async_list_floors()
    ]
    floors.sort(key=lambda f: (f.level is None, f.level or 0, f.name.casefold()))
    return floors
