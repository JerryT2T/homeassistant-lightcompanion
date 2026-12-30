"""LightPlan contract, the tolerant repair pass and the strict validator (the safety core).

Nothing the LLM says reaches a light service unless ``validate_plan`` accepts it.
``repair_raw_plan`` runs before it and fixes what can be fixed without guessing
about safety (wrong types, out-of-range numbers, unknown lights are dropped).
"""

from __future__ import annotations

import contextlib
import json
import math
import re
from collections.abc import Mapping, Sequence
from dataclasses import dataclass, field
from typing import TYPE_CHECKING, Any, Literal

if TYPE_CHECKING:
    from .lights import LightInfo
    from .settings import Settings

ACTIONS = ("apply", "off", "stop", "none")
PATTERNS = ("static", "breathe", "pulse", "wave", "color_cycle", "sparkle", "strobe")
TEMPOS = ("slow", "medium", "fast")
MAX_PALETTE = 8
MAX_LOOK_COLORS = 5  # swatches a card draws for one answer
MIN_KELVIN = 1000
MAX_KELVIN = 10000
MAX_REPLY = 600
MIN_DURATION_MIN = 0.1
MAX_DURATION_MIN = 1440.0
MAX_SUGGESTIONS = 4
MAX_SUGGESTION_LEN = 60

DEFAULT_BRIGHTNESS = 60
DEFAULT_INTENSITY = 3
DEFAULT_TRANSITION = 1.5
DEFAULT_KELVIN = 2700

# Lists of entity ids a plan may carry.
ENTITY_LIST_KEYS = ("targets", "special_targets", "off_targets")

_HEX = re.compile(r"^#?([0-9a-fA-F]{6})$")
_HEX_SHORT = re.compile(r"^#([0-9a-fA-F]{3})$")
_NUMBER = re.compile(r"-?\d+(?:[.,]\d+)?")

_ACTION_ALIASES = {
    "apply": "apply",
    "on": "apply",
    "turn_on": "apply",
    "set": "apply",
    "change": "apply",
    "start": "apply",
    "off": "off",
    "turn_off": "off",
    "lights_off": "off",
    "stop": "stop",
    "restore": "stop",
    "undo": "stop",
    "end": "stop",
    "cancel": "stop",
    "none": "none",
    "ask": "none",
    "clarify": "none",
    "question": "none",
    "answer": "none",
    "reply": "none",
    "talk": "none",
}
_PATTERN_ALIASES = {
    "solid": "static",
    "steady": "static",
    "none": "static",
    "fade": "breathe",
    "breathing": "breathe",
    "flash": "pulse",
    "cycle": "color_cycle",
    "colorcycle": "color_cycle",
    "color cycle": "color_cycle",
    "rainbow": "color_cycle",
    "twinkle": "sparkle",
}
_COLOR_NAMES = {
    "red": (255, 0, 0),
    "green": (0, 200, 0),
    "blue": (0, 0, 255),
    "yellow": (255, 220, 0),
    "orange": (255, 140, 0),
    "amber": (255, 170, 40),
    "pink": (255, 105, 180),
    "magenta": (255, 0, 255),
    "purple": (140, 0, 255),
    "violet": (150, 60, 255),
    "cyan": (0, 255, 255),
    "turquoise": (40, 220, 200),
    "teal": (0, 150, 140),
    "white": (255, 255, 255),
    "warm white": (255, 190, 120),
    "cool white": (220, 235, 255),
    "gold": (255, 200, 60),
    "lime": (160, 255, 0),
}
_TRUE = ("true", "yes", "1", "on")
_FALSE = ("false", "no", "0", "off", "")
# Fields that make an answer a lighting plan even when "action" is missing.
_PLAN_HINTS = ("palette", "color_temp_kelvin", "brightness_pct", "pattern", "native_effects")


class PlanValidationError(ValueError):
    """The LLM answer is not an acceptable plan; apply nothing."""


@dataclass(frozen=True, slots=True)
class LightPlan:
    reply: str
    action: Literal["apply", "off", "stop", "none"]
    party: bool
    follow_music: bool
    targets: tuple[str, ...]
    palette: tuple[tuple[int, int, int], ...]
    color_temp_kelvin: int | None
    brightness_pct: int
    pattern: str
    tempo: str
    intensity: int
    transition_s: float
    native_effects: Mapping[str, str] = field(default_factory=dict)
    strobe_capped: bool = False
    # Opt-in lights the plan switches on in addition to ``targets``.
    special_targets: tuple[str, ...] = ()
    # Lights an "apply" plan switches off at the same time.
    off_targets: tuple[str, ...] = ()
    # Minutes until the lights return to their previous state; None = until changed.
    duration_min: float | None = None

    def chosen(self, lights: Sequence[LightInfo]) -> list[LightInfo]:
        """The lights this plan touches: targets (or all normal lights), opt-ins, offs."""
        extra = set(self.special_targets) | set(self.off_targets)
        return [
            light
            for light in lights
            if not getattr(light, "excluded", False)
            and (
                light.entity_id in extra
                or (
                    light.entity_id in self.targets
                    if self.targets
                    else not getattr(light, "special", False)
                )
            )
        ]

    def as_dict(self) -> dict[str, Any]:
        return {
            "reply": self.reply,
            "action": self.action,
            "party": self.party,
            "follow_music": self.follow_music,
            "targets": list(self.targets),
            "palette": [list(c) for c in self.palette],
            "color_temp_kelvin": self.color_temp_kelvin,
            "brightness_pct": self.brightness_pct,
            "pattern": self.pattern,
            "tempo": self.tempo,
            "intensity": self.intensity,
            "transition_s": self.transition_s,
            "native_effects": dict(self.native_effects),
            "strobe_capped": self.strobe_capped,
            "special_targets": list(self.special_targets),
            "off_targets": list(self.off_targets),
            "duration_min": self.duration_min,
        }

    def look(self) -> dict[str, Any]:
        """What a card shows next to the answer: colors, brightness, pattern, duration."""
        look: dict[str, Any] = {"action": self.action, "duration_min": self.duration_min}
        if self.action == "apply":
            look.update(
                palette=[list(c) for c in self.palette[:MAX_LOOK_COLORS]],
                color_temp_kelvin=self.color_temp_kelvin,
                brightness_pct=self.brightness_pct,
                pattern=self.pattern,
                follow_music=self.follow_music,
            )
        return look

    def summary(self) -> str:
        """Compact one-line description (chat memory, prompts, logs)."""
        if self.action == "stop":
            return "stop, lights restored"
        if self.action == "none":
            return "no change"
        parts: list[str] = [self.action]
        if self.action == "apply":
            parts.append(self.pattern)
            if self.palette:
                parts.append(
                    "palette " + ",".join("#{:02x}{:02x}{:02x}".format(*c) for c in self.palette)
                )
            elif self.color_temp_kelvin:
                parts.append(f"{self.color_temp_kelvin} K")
            parts.append(f"{self.brightness_pct} %")
            if self.party:
                parts.append("party")
            if self.follow_music:
                parts.append("follows music")
        if self.targets:
            parts.append("lights " + ",".join(self.targets))
        if self.special_targets:
            parts.append("special " + ",".join(self.special_targets))
        if self.off_targets:
            parts.append("switched off " + ",".join(self.off_targets))
        if self.duration_min:
            parts.append(f"for {self.duration_min:g} min")
        return " ".join(parts)


def _is_number(value: Any) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool)


def _as_int(value: Any, name: str) -> int:
    """Integral number (int or integral float) or error."""
    if not _is_number(value) or math.isnan(value) or value in (float("inf"), float("-inf")):
        raise PlanValidationError(f"{name} must be a number")
    if int(value) != value:
        raise PlanValidationError(f"{name} must be a whole number")
    return int(value)


def _bool(raw: Mapping[str, Any], name: str) -> bool:
    value = raw.get(name, False)
    if value is None:
        return False
    if not isinstance(value, bool):
        raise PlanValidationError(f"{name} must be a boolean")
    return value


def _enum(raw: Mapping[str, Any], name: str, allowed: Sequence[str], default: str) -> str:
    value = raw.get(name)
    if value is None:
        return default
    if not isinstance(value, str) or value not in allowed:
        raise PlanValidationError(f"{name} must be one of {', '.join(allowed)}")
    return value


def normalize_raw_plan(raw: Any) -> Any:
    """Make provider quirks uniform before validation (no leniency on values).

    Accepts hex colors (``#ff8800``) in the palette, JSON-encoded strings for the
    list/object fields (some providers stringify them) and ``null`` placeholders.
    Anything it cannot convert is left untouched for the validator to reject.
    """
    if not isinstance(raw, Mapping):
        return raw
    out = dict(raw)
    for key in (
        "palette",
        "targets",
        "special_targets",
        "off_targets",
        "rooms",
        "native_effects",
        "room_overrides",
        "suggestions",
    ):
        value = out.get(key)
        if isinstance(value, str):
            with contextlib.suppress(ValueError):
                out[key] = json.loads(value)
    palette = out.get("palette")
    if isinstance(palette, list):
        converted: list[Any] = []
        for item in palette:
            match = _HEX.match(item) if isinstance(item, str) else None
            if match:
                h = match.group(1)
                converted.append([int(h[i : i + 2], 16) for i in (0, 2, 4)])
            else:
                converted.append(item)
        out["palette"] = converted
    if out.get("native_effects") in ([], ""):
        out["native_effects"] = {}
    return out


# --- tolerant repair -----------------------------------------------------------


def _to_number(value: Any) -> float | None:
    """A finite number out of a number or a string such as "60 %" or "2700K"."""
    if isinstance(value, bool):
        return None
    if isinstance(value, (int, float)):
        return None if math.isnan(value) or math.isinf(value) else float(value)
    if isinstance(value, str):
        match = _NUMBER.search(value)
        if match:
            return float(match.group(0).replace(",", "."))
    return None


def _to_bool(value: Any) -> bool | None:
    if isinstance(value, bool):
        return value
    if isinstance(value, (int, float)):
        # Only 0 and 1 are switches; any other number is no answer (party stays off).
        return bool(value) if value in (0, 1) else None
    if isinstance(value, str):
        text = value.strip().lower()
        if text in _TRUE:
            return True
        if text in _FALSE:
            return False
    return None


def _to_color(item: Any) -> list[int] | None:  # noqa: PLR0911 - one form per return
    """One RGB triple out of the forms models produce; None when it is no color."""
    if isinstance(item, Mapping):
        item = [item.get(k, item.get(k[0])) for k in ("red", "green", "blue")]
    if isinstance(item, str):
        text = item.strip().lower()
        if match := _HEX.match(text):
            h = match.group(1)
            return [int(h[i : i + 2], 16) for i in (0, 2, 4)]
        if match := _HEX_SHORT.match(text):
            return [int(c * 2, 16) for c in match.group(1)]
        if text in _COLOR_NAMES:
            return list(_COLOR_NAMES[text])
        numbers = _NUMBER.findall(text)
        if len(numbers) != 3:
            return None
        item = [float(n.replace(",", ".")) for n in numbers]
    if isinstance(item, (list, tuple)) and len(item) == 3:
        channels = [_to_number(c) for c in item]
        if any(c is None for c in channels):
            return None
        return [max(0, min(255, round(c))) for c in channels if c is not None]
    return None


def _repair_palette(value: Any, notes: list[str]) -> list[list[int]] | None:
    if value is None:
        return None
    if isinstance(value, (str, Mapping)):
        value = [value]
    if isinstance(value, (list, tuple)) and len(value) == 3 and all(_is_number(c) for c in value):
        value = [value]  # one bare [r, g, b]
    if not isinstance(value, (list, tuple)):
        notes.append("palette ignored")
        return None
    colors: list[list[int]] = []
    for item in value:
        color = _to_color(item)
        if color is None:
            notes.append(f"color {item!r} ignored")
        else:
            colors.append(color)
    return colors[:MAX_PALETTE]


def match_light(item: Any, allowed: Mapping[str, LightInfo]) -> str | None:
    """The entity id a model means: the id, the id without its domain, or the name."""
    if not isinstance(item, str):
        return None
    text = item.strip()
    if text in allowed:
        return text
    if f"light.{text}" in allowed:
        return f"light.{text}"
    wanted = text.casefold()
    for entity_id, light in allowed.items():
        if str(light.name).strip().casefold() == wanted:
            return entity_id
    return None


def _repair_entities(
    value: Any, allowed: Mapping[str, LightInfo], notes: list[str], name: str
) -> list[str] | None:
    """Known light ids of a list; names and ids without the domain are mapped."""
    if value is None:
        return None
    if isinstance(value, str):
        value = [value]
    if not isinstance(value, (list, tuple)):
        notes.append(f"{name} ignored")
        return []
    out: list[str] = []
    for item in value:
        entity_id = match_light(item, allowed)
        if entity_id is None:
            notes.append(f"{name}: unknown light {item!r} dropped")
        elif entity_id not in out:
            out.append(entity_id)
    return out


def _repair_action(out: dict[str, Any]) -> str:
    action = out.get("action")
    if isinstance(action, str):
        known = _ACTION_ALIASES.get(action.strip().lower().replace(" ", "_"))
        if known:
            return known
    return "apply" if any(out.get(key) for key in _PLAN_HINTS) else "none"


def infer_action(raw: Mapping[str, Any]) -> str:
    """The action a raw answer means, with aliases and a missing action resolved."""
    return _repair_action(dict(raw))


def _repair_numbers(out: dict[str, Any]) -> None:
    brightness = _to_number(out.get("brightness_pct"))
    if brightness is None:
        out.pop("brightness_pct", None)
    else:
        if 0 < brightness < 1:  # a fraction such as 0.6
            brightness *= 100
        out["brightness_pct"] = brightness
    kelvin = _to_number(out.get("color_temp_kelvin"))
    if kelvin is None or kelvin <= 0:
        out["color_temp_kelvin"] = None
    else:
        out["color_temp_kelvin"] = max(MIN_KELVIN, min(MAX_KELVIN, round(kelvin)))
    intensity = _to_number(out.get("intensity"))
    if intensity is None:
        out.pop("intensity", None)
    else:
        out["intensity"] = max(1, min(5, round(intensity)))
    transition = _to_number(out.get("transition_s"))
    if transition is None:
        out.pop("transition_s", None)
    else:
        out["transition_s"] = transition
    duration = _to_number(out.get("duration_min"))
    out["duration_min"] = duration if duration is not None and duration > 0 else None


def repair_raw_plan(  # noqa: PLR0912, PLR0915 - one linear repair list
    raw: Any,
    lights: Sequence[LightInfo],
    *,
    inherit: Mapping[str, Any] | None = None,
) -> tuple[Any, list[str]]:
    """Fix what a model commonly gets slightly wrong; returns (plan, notes).

    Safe by construction: lights that do not exist or are excluded are dropped,
    never guessed; numbers are clamped into their range. ``inherit`` is the plan
    running in the room: an "apply" without any color keeps its look. A plan
    that named lights of which none exists is rejected here.
    """
    if not isinstance(raw, Mapping):
        return raw, []
    out = dict(normalize_raw_plan(raw))
    notes: list[str] = []
    allowed = {light.entity_id: light for light in lights if not light.excluded}

    reply = out.get("reply")
    out["reply"] = "" if reply is None else str(reply)
    out["action"] = _repair_action(out)
    for key in ("party", "follow_music"):
        value = _to_bool(out.get(key))
        out[key] = bool(value) if value is not None else False

    named = False
    for key in ENTITY_LIST_KEYS:
        before = out.get(key)
        fixed = _repair_entities(before, allowed, notes, key)
        if fixed is None:
            out.pop(key, None)
            continue
        if key == "targets" and before and not fixed:
            named = True
        out[key] = fixed
    if named:
        # An emptied list would mean "all lights": never widen a plan that way.
        raise PlanValidationError("none of the lights named in targets exists in this room")

    _repair_numbers(out)
    palette = _repair_palette(out.get("palette"), notes)
    if palette is None:
        out.pop("palette", None)
    else:
        out["palette"] = palette

    for key, options, aliases, default in (
        ("pattern", PATTERNS, _PATTERN_ALIASES, "static"),
        ("tempo", TEMPOS, {}, "medium"),
    ):
        value = out.get(key)
        if value is None:
            continue
        text = str(value).strip().lower()
        text = aliases.get(text, text)
        if text not in options:
            notes.append(f"{key} {value!r} replaced by {default}")
            text = default
        out[key] = text

    effects = out.get("native_effects")
    kept: dict[str, str] = {}
    if isinstance(effects, Mapping):
        named_ids = set(out.get("targets") or ()) | set(out.get("special_targets") or ())
        off_ids = set(out.get("off_targets") or ())
        for entity_id, effect in effects.items():
            light = allowed.get(entity_id) if isinstance(entity_id, str) else None
            match = None
            if light is not None and isinstance(effect, str):
                wanted = effect.strip().casefold()
                match = next((e for e in light.effect_list if e.casefold() == wanted), None)
            if match is None or entity_id in off_ids or (named_ids and entity_id not in named_ids):
                notes.append(f"native effect for {entity_id!r} dropped")
            else:
                kept[entity_id] = match
    out["native_effects"] = kept

    if out["action"] == "apply":
        brightness = out.get("brightness_pct")
        if brightness is not None and brightness <= 0:
            out["action"] = "off"
        elif not out.get("palette") and out.get("color_temp_kelvin") is None:
            previous = inherit or {}
            if previous.get("palette"):
                out["palette"] = [list(c) for c in previous["palette"]]
            else:
                out["color_temp_kelvin"] = previous.get("color_temp_kelvin") or DEFAULT_KELVIN
            notes.append("no color given: kept the current look")
    return out, notes


def clean_suggestions(value: Any) -> tuple[str, ...]:
    """Short tap answers the model offers with a question."""
    if isinstance(value, str):
        value = [value]
    if not isinstance(value, (list, tuple)):
        return ()
    out: list[str] = []
    for item in value:
        if not isinstance(item, str):
            continue
        text = " ".join(item.split())[:MAX_SUGGESTION_LEN]
        if text and text not in out:
            out.append(text)
    return tuple(out[:MAX_SUGGESTIONS])


# --- strict validation ---------------------------------------------------------


def _palette(raw: Mapping[str, Any]) -> tuple[tuple[int, int, int], ...]:
    value = raw.get("palette")
    if value is None:
        return ()
    if not isinstance(value, (list, tuple)):
        raise PlanValidationError("palette must be a list of RGB triples")
    if len(value) > MAX_PALETTE:
        raise PlanValidationError(f"palette has more than {MAX_PALETTE} colors")
    colors: list[tuple[int, int, int]] = []
    for color in value:
        if not isinstance(color, (list, tuple)) or len(color) != 3:
            raise PlanValidationError("palette entries must be [r, g, b]")
        r, g, b = (_as_int(c, "palette channel") for c in color)
        if not all(0 <= c <= 255 for c in (r, g, b)):
            raise PlanValidationError("palette channel out of range 0..255")
        colors.append((r, g, b))
    return tuple(colors)


def _entity_list(
    raw: Mapping[str, Any], key: str, allowed: Mapping[str, LightInfo], label: str
) -> list[str]:
    value = raw.get(key)
    out: list[str] = []
    if value is None:
        return out
    if not isinstance(value, (list, tuple)):
        raise PlanValidationError(f"{key} must be a list of entity ids")
    for target in value:
        if not isinstance(target, str) or target not in allowed:
            raise PlanValidationError(f"unknown or excluded {label}: {target!r}")
        if target not in out:
            out.append(target)
    return out


def validate_plan(  # noqa: PLR0912, PLR0915 - one linear rule list, kept in one place
    raw: Any, lights: Sequence[LightInfo], settings: Settings
) -> LightPlan:
    """Return a safe :class:`LightPlan` or raise :class:`PlanValidationError`."""
    if not isinstance(raw, Mapping):
        raise PlanValidationError("plan must be a JSON object")

    action = raw.get("action")
    if not isinstance(action, str) or action not in ACTIONS:
        raise PlanValidationError("action must be apply, off, stop or none")

    reply = raw.get("reply", "")
    if reply is None:
        reply = ""
    if not isinstance(reply, str):
        raise PlanValidationError("reply must be a string")
    reply = reply.strip()[:MAX_REPLY]

    party = _bool(raw, "party")
    follow_music = _bool(raw, "follow_music")

    allowed = {light.entity_id: light for light in lights if not light.excluded}

    targets = _entity_list(raw, "targets", allowed, "target")
    # Only opt-in lights count here; a normal light is covered by ``targets``.
    special_targets = [
        target
        for target in _entity_list(raw, "special_targets", allowed, "special target")
        if getattr(allowed[target], "special", False)
    ]
    off_targets = _entity_list(raw, "off_targets", allowed, "off target")
    if action == "apply":
        # A light cannot be lit and switched off by the same plan: off wins.
        targets = [t for t in targets if t not in off_targets]
        special_targets = [t for t in special_targets if t not in off_targets]
    else:
        off_targets = []

    duration_raw = raw.get("duration_min")
    duration: float | None = None
    if duration_raw is not None:
        if not _is_number(duration_raw) or math.isnan(duration_raw):
            raise PlanValidationError("duration_min must be a number")
        if duration_raw > 0:
            duration = float(max(MIN_DURATION_MIN, min(MAX_DURATION_MIN, duration_raw)))

    palette = _palette(raw)

    kelvin_raw = raw.get("color_temp_kelvin")
    kelvin: int | None = None
    if kelvin_raw is not None:
        kelvin = _as_int(kelvin_raw, "color_temp_kelvin")
        if not MIN_KELVIN <= kelvin <= MAX_KELVIN:
            raise PlanValidationError("color_temp_kelvin out of range")

    if action == "apply" and not palette and kelvin is None:
        raise PlanValidationError("apply needs a palette or color_temp_kelvin")

    brightness_raw = raw.get("brightness_pct", DEFAULT_BRIGHTNESS)
    if not _is_number(brightness_raw) or math.isnan(brightness_raw):
        raise PlanValidationError("brightness_pct must be a number")
    brightness = max(1, min(100, round(brightness_raw)))

    transition_raw = raw.get("transition_s", DEFAULT_TRANSITION)
    if not _is_number(transition_raw) or math.isnan(transition_raw):
        raise PlanValidationError("transition_s must be a number")
    transition = float(max(0.0, min(10.0, transition_raw)))

    intensity_raw = raw.get("intensity")
    intensity = DEFAULT_INTENSITY if intensity_raw is None else _as_int(intensity_raw, "intensity")
    if not 1 <= intensity <= 5:
        raise PlanValidationError("intensity must be 1..5")

    pattern = _enum(raw, "pattern", PATTERNS, "static")
    tempo = _enum(raw, "tempo", TEMPOS, "medium")

    strobe_capped = False
    if pattern == "strobe" and not (settings.allow_strobe and party):
        pattern = "pulse"
        strobe_capped = True

    effects_raw = raw.get("native_effects")
    native: dict[str, str] = {}
    if effects_raw:
        if not isinstance(effects_raw, Mapping):
            raise PlanValidationError("native_effects must be an object")
        for entity_id, effect in effects_raw.items():
            light = allowed.get(entity_id) if isinstance(entity_id, str) else None
            if light is None:
                raise PlanValidationError(f"native effect for unknown light: {entity_id!r}")
            if entity_id in off_targets:
                raise PlanValidationError(f"native effect for a light switched off: {entity_id}")
            if targets and entity_id not in targets and entity_id not in special_targets:
                raise PlanValidationError(f"native effect for non-target light: {entity_id}")
            if not isinstance(effect, str) or effect not in light.effect_list:
                raise PlanValidationError(f"effect not supported by {entity_id}: {effect!r}")
            native[entity_id] = effect

    return LightPlan(
        reply=reply,
        action=action,  # type: ignore[arg-type]
        party=party,
        follow_music=follow_music,
        targets=tuple(targets),
        palette=palette,
        color_temp_kelvin=kelvin,
        brightness_pct=brightness,
        pattern=pattern,
        tempo=tempo,
        intensity=intensity,
        transition_s=transition,
        native_effects=native,
        strobe_capped=strobe_capped,
        special_targets=tuple(special_targets),
        off_targets=tuple(off_targets),
        duration_min=duration,
    )
