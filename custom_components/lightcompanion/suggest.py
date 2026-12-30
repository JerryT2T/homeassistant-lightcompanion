"""Quick suggestions for the chat card: what fits right now and what the user liked.

The situation rules and the favorite book are pure (unit-tested without Home
Assistant). ``async_situation`` reads states lazily and never controls anything.
"""

from __future__ import annotations

import re
import time
from collections.abc import Callable, Iterable, Mapping
from dataclasses import dataclass
from typing import TYPE_CHECKING, Any

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant

MAX_SUGGESTIONS = 4
MAX_FAVORITES_SHOWN = 2
MAX_LABEL = 40
MAX_LABEL_WORDS = 6
MAX_FAVORITES_PER_USER = 30
MAX_USERS = 20
MIN_FAVORITE_USES = 2  # asked once is not a favorite yet
RECENT_S = 7 * 24 * 3600

DARK_WEATHER = frozenset(
    {
        "rainy",
        "pouring",
        "cloudy",
        "fog",
        "snowy",
        "snowy-rainy",
        "lightning",
        "lightning-rainy",
        "hail",
    }
)
WET_WEATHER = frozenset({"rainy", "pouring", "lightning", "lightning-rainy", "hail"})
SNOW_WEATHER = frozenset({"snowy", "snowy-rainy"})
VIDEO_TYPES = frozenset({"movie", "tvshow", "episode", "video", "channel"})

PHRASES: dict[str, dict[str, str]] = {
    "de": {
        "all_off": "Überall Licht aus",
        "movie": "Gedimmtes Kinolicht",
        "music": "Licht passend zur Musik",
        "party": "Disco zur Musik, dunkle Farben",
        "lights_on": "Warmes Licht an",
        "wind_down": "Zum Schlafen runterdimmen",
        "night_light": "Sanftes Nachtlicht",
        "wake": "Sanftes Morgenlicht",
        "fresh": "Frisches Tageslicht",
        "gloomy": "Hell gegen das Grau draußen",
        "focus": "Konzentriert arbeiten",
        "cozy": "Gemütlicher warmer Abend",
        "rain_cozy": "Kuschelig bei Regenwetter",
        "snow_cozy": "Winterabend mit Kerzenschein",
        "advent": "Adventsstimmung",
        "halloween": "Gruselige Halloween-Farben",
        "bright": "Helles Licht für 30 Minuten",
    },
    "en": {
        "all_off": "Lights off everywhere",
        "movie": "Dim movie light",
        "music": "Lights to the music",
        "party": "Disco to the music, dark colors",
        "lights_on": "Warm light on",
        "wind_down": "Dim down for bed",
        "night_light": "Soft night light",
        "wake": "Soft morning light",
        "fresh": "Fresh daylight",
        "gloomy": "Bright against the grey outside",
        "focus": "Focused work light",
        "cozy": "Cozy warm evening",
        "rain_cozy": "Cozy rainy-day light",
        "snow_cozy": "Winter evening by candlelight",
        "advent": "Advent mood",
        "halloween": "Spooky Halloween colors",
        "bright": "Bright light for 30 minutes",
    },
}


@dataclass(frozen=True, slots=True)
class Situation:
    """What the home looks like right now (all plain facts)."""

    hour: int
    month: int = 1
    day: int = 1
    weekday: int = 0  # 0 = Monday
    dark: bool | None = None  # sun below the horizon
    weather: str | None = None  # HA weather condition, e.g. "rainy"
    lights_on: int = 0
    music: bool = False
    video: bool = False


@dataclass(frozen=True, slots=True)
class Suggestion:
    text: str
    kind: str  # "favorite" or "context"
    key: str = ""  # the phrase key of a context suggestion; the card picks its icon by it

    def as_dict(self) -> dict[str, str]:
        out = {"text": self.text, "kind": self.kind}
        if self.key:
            out["key"] = self.key
        return out


def _lang(language: str | None) -> str:
    return "de" if str(language or "").lower().startswith("de") else "en"


def context_keys(s: Situation) -> list[str]:  # noqa: PLR0912 - one flat rule list
    """Phrase keys that fit the situation, the best first."""
    scored: list[tuple[int, str]] = []
    h = s.hour
    night = h >= 23 or h < 5
    late = 21 <= h < 23
    evening = 17 <= h < 21
    weekend_night = (
        (s.weekday == 4 and h >= 19)
        or (s.weekday == 5 and (h >= 19 or h < 4))
        or (s.weekday == 6 and h < 4)
    )
    weather = (s.weather or "").lower()
    dark_out = s.dark if s.dark is not None else (h >= 18 or h < 7)

    if s.video and (dark_out or evening or late or night):
        scored.append((92, "movie"))
    if s.music:
        scored.append((86, "party" if weekend_night else "music"))
    if night and s.lights_on:
        scored.append((95, "all_off"))
    if dark_out and not s.lights_on and 15 <= h < 23:
        scored.append((90, "lights_on"))
    if late and s.lights_on:
        scored.append((80, "wind_down"))
    if night:
        scored.append((62, "night_light"))
    if 5 <= h < 8:
        scored.append((82, "wake"))
    elif 8 <= h < 11:
        scored.append((70, "fresh"))
    if 8 <= h < 17 and weather in DARK_WEATHER:
        scored.append((84, "gloomy"))
    elif 11 <= h < 17:
        scored.append((60, "focus"))
    if evening or late:
        if weather in WET_WEATHER:
            scored.append((83, "rain_cozy"))
        elif weather in SNOW_WEATHER:
            scored.append((83, "snow_cozy"))
        scored.append((76 if evening else 58, "cozy"))
    if (evening or late) and s.month == 12 and s.day <= 26:
        scored.append((72, "advent"))
    if (evening or late or night) and s.month == 10 and s.day >= 25:
        scored.append((72, "halloween"))
    scored.append((30, "bright"))
    if s.lights_on:
        scored.append((25, "all_off"))
    seen: set[str] = set()
    out: list[str] = []
    for _, key in sorted(scored, key=lambda item: -item[0]):
        if key not in seen:
            seen.add(key)
            out.append(key)
    return out


def build_suggestions(
    situation: Situation,
    favorites: Iterable[str],
    language: str | None,
    *,
    limit: int = MAX_SUGGESTIONS,
) -> list[Suggestion]:
    """Up to ``limit`` suggestions: the user's favorites first, then what fits now."""
    phrases = PHRASES[_lang(language)]
    out: list[Suggestion] = []
    seen: set[str] = set()

    def add(text: str, kind: str, phrase: str = "") -> None:
        key = text.casefold()
        if text and key not in seen and len(out) < limit:
            seen.add(key)
            out.append(Suggestion(text, kind, phrase))

    for text in list(favorites)[:MAX_FAVORITES_SHOWN]:
        add(text, "favorite")
    for key in context_keys(situation):
        add(phrases[key], "context", key)
    return out


# Always a question, whatever follows.
_QUESTION_ALWAYS = frozenset({"warum", "wieso", "weshalb", "wer", "why", "who"})
# A question only with a verb behind it ("wie hell ist es"), not as a comparison ("wie im Kino").
_QUESTION_WORDS = frozenset(
    {
        "was",
        "wie",
        "wo",
        "wann",
        "welche",
        "welcher",
        "welches",
        "welchen",
        "welchem",
        "what",
        "how",
        "where",
        "when",
        "which",
    }
)
_QUESTION_VERBS = frozenset(
    {
        "ist",
        "sind",
        "war",
        "waren",
        "wird",
        "werden",
        "bin",
        "bist",
        "kann",
        "kannst",
        "können",
        "könnt",
        "soll",
        "sollte",
        "sollen",
        "geht",
        "gehen",
        "läuft",
        "laufen",
        "brennt",
        "brennen",
        "leuchtet",
        "leuchten",
        "macht",
        "machst",
        "hat",
        "hast",
        "habe",
        "haben",
        "gibt",
        "kostet",
        "is",
        "are",
        "am",
        "was",
        "were",
        "do",
        "does",
        "did",
        "can",
        "could",
        "should",
        "would",
        "will",
    }
)
_QUESTION_CONTRACTION = re.compile(r"^[^\W\d_]+'(?:s|re|d|ll)\b")
_WORD = re.compile(r"[^\W\d_]+")
_COMPLAINT = re.compile(
    r"""\b(?:
        nein
      | nicht\ das(?=$|[.!])
      | seh(?:e)?\ (?:(?:ich|das|es|davon|da|immer|noch|gar|hier|aber)\ )*nichts?
      | (?:geht|funktioniert|klappt|passiert|tut\ sich)
        \ (?:(?:das|es|so|immer|noch|gar|leider|hier|aber)\ )*nichts?
      | stimmt\ (?:(?:so|immer|noch|gar|aber)\ )*nicht
      | falsch(?:e[rsnm]?)?
      | wrong
      | (?:doesn'?t|does\ not|didn'?t|did\ not|isn'?t|is\ not|not)\ work(?:ing)?
      | (?:that'?s|that\ is|this\ is|it'?s|it\ is)\ not\ right
      | (?:can'?t|cannot|don'?t)\ see
      | nothing\ happen(?:s|ed)
    )\b
    | ^nicht\ das\b
    | ^no(?:$|[,!]|\.(?!\s*\d))
    | ^(?:nö+|nee+|nope)(?:$|[\s,.!])""",
    re.VERBOSE,
)
# A whole input that is no command at all.
_COURTESY = re.compile(
    r"^(?:danke(?:schön|\ schön|\ dir)?|vielen\ dank|thanks?|thank\ you|ok(?:ay)?|super|passt"
    r"|perfekt|ja|yes|hallo|hi|hey)[\s.!]*$"
)


def _is_question(clean: str) -> bool:
    if "?" in clean:
        return True
    words = _WORD.findall(clean)
    if not words:
        return False
    if words[0] in _QUESTION_ALWAYS:
        return True
    if words[0] not in _QUESTION_WORDS:
        return False
    return bool(_QUESTION_CONTRACTION.match(clean)) or any(w in _QUESTION_VERBS for w in words[1:])


def is_storable_command(text: str) -> bool:
    """Whether an input may become a suggestion: never a question, a complaint or a thank-you."""
    clean = " ".join(str(text or "").split()).casefold().replace("\u2019", "'")
    if not clean or _is_question(clean) or _COURTESY.match(clean):
        return False
    return not _COMPLAINT.search(clean)


def favorite_label(text: str, ai_label: str | None) -> str:
    """What to store for one chat input, "" for nothing.

    The user's own words when they are short: a tap then repeats exactly that command, and the
    same sentence always lands on the same entry. Only a long input uses the AI's summary.
    """
    if not is_storable_command(text):
        return ""
    label = short_label(text, ai_label)[:MAX_LABEL].rstrip()
    return label if is_storable_command(label) else ""


def short_label(text: str, ai_label: str | None) -> str:
    """The tap text to remember: the user's own words when short, else the AI's summary."""
    own = " ".join(str(text or "").split())
    if own and len(own) <= MAX_LABEL and len(own.split()) <= MAX_LABEL_WORDS:
        return own.rstrip(".!")
    label = " ".join(str(ai_label or "").split()).strip(" .!\"'")
    return label[:MAX_LABEL] if label else ""


def _number(value: Any) -> float:
    ok = isinstance(value, int | float) and not isinstance(value, bool) and value >= 0
    return float(value) if ok else 0.0


def _clean_item(raw: Any) -> dict[str, Any] | None:
    """One stored entry with every field in its expected shape, None for junk."""
    if not isinstance(raw, dict) or not isinstance(raw.get("label"), str):
        return None
    label = " ".join(raw["label"].split())[:MAX_LABEL]
    if not label:
        return None
    hours = raw.get("hours")
    whole = isinstance(hours, list) and len(hours) == 24
    return {
        "label": label,
        "count": int(_number(raw.get("count"))),
        "hours": [int(_number(h)) for h in hours] if whole else [0] * 24,
        "last": _number(raw.get("last")),
    }


class FavoriteBook:
    """What each user asked for and how often, by hour of day (persisted by the caller)."""

    def __init__(
        self, data: Mapping[str, Any] | None = None, *, now: Callable[[], float] = time.time
    ) -> None:
        self._now = now
        self._users: dict[str, list[dict[str, Any]]] = {}
        for user, items in dict((data or {}).get("users") or {}).items():
            clean = [c for c in map(_clean_item, items or []) if c]
            self._users[str(user)] = clean[:MAX_FAVORITES_PER_USER]

    def as_data(self) -> dict[str, Any]:
        return {"users": self._users}

    def record(self, user: str | None, label: str, hour: int) -> bool:
        label = " ".join(str(label or "").split())[:MAX_LABEL]
        if not user or not is_storable_command(label):
            return False
        items = self._users.setdefault(str(user), [])
        key = label.casefold()
        item = next((i for i in items if i["label"].casefold() == key), None)
        if item is None:
            item = {"label": label, "count": 0, "hours": [0] * 24, "last": 0.0}
            items.append(item)
        item["count"] = int(item.get("count", 0)) + 1
        item["hours"][hour % 24] += 1
        item["last"] = self._now()
        if len(items) > MAX_FAVORITES_PER_USER:
            # Never the entry just used: a new one could otherwise not reach a second use.
            # Entries that are no longer offered go first.
            rest = sorted(
                (i for i in items if i is not item),
                key=lambda i: (is_storable_command(i["label"]), i["count"], i["last"]),
                reverse=True,
            )
            items[:] = [*rest[: MAX_FAVORITES_PER_USER - 1], item]
        if len(self._users) > MAX_USERS:
            oldest = min(
                self._users, key=lambda u: max((i["last"] for i in self._users[u]), default=0)
            )
            self._users.pop(oldest, None)
        return True

    def forget(self, user: str | None, label: str) -> bool:
        """Drop the user's entry with this label (any case, any spacing)."""
        items = self._users.get(str(user)) if user else None
        if not items:
            return False
        key = " ".join(str(label or "").split()).casefold()
        kept = [i for i in items if " ".join(i["label"].split()).casefold() != key]
        if len(kept) == len(items):
            return False
        items[:] = kept
        return True

    def top(self, user: str | None, hour: int, limit: int = MAX_FAVORITES_SHOWN) -> list[str]:
        """The repeated labels that fit this hour best; the latest of them is always a candidate."""
        stored = self._users.get(str(user), []) if user else []
        # A stored question or complaint (from 1.4.x) stays in the file but is never offered.
        items = [
            i
            for i in stored
            if int(i.get("count", 0)) >= MIN_FAVORITE_USES and is_storable_command(i["label"])
        ]
        if not items:
            return []
        now = self._now()

        def score(item: dict[str, Any]) -> float:
            near = sum(item["hours"][(hour + d) % 24] for d in (-2, -1, 0, 1, 2))
            recent = 2.0 if now - float(item.get("last", 0)) < RECENT_S else 0.0
            return near * 3 + int(item.get("count", 0)) + recent

        ranked = sorted(items, key=lambda i: (score(i), i.get("last", 0)), reverse=True)
        picked = [i["label"] for i in ranked[:limit]]
        latest = max(items, key=lambda i: i.get("last", 0))["label"]
        if latest not in picked:
            picked = [*picked[: max(0, limit - 1)], latest]
        return picked


# --- Home Assistant reader -----------------------------------------------------------


def async_situation(hass: HomeAssistant) -> Situation:
    """Time, daylight, weather, lights and media of this home (read only)."""
    from homeassistant.util import dt as dt_util

    from .context import UNAVAILABLE, _pick_weather

    now = dt_util.now()
    sun = hass.states.get("sun.sun")
    dark = None
    if sun is not None and sun.state in ("above_horizon", "below_horizon"):
        dark = sun.state == "below_horizon"
    weather = _pick_weather(hass)
    lights_on = sum(
        1
        for state in hass.states.async_all("light")
        if state.state == "on" and not state.attributes.get("entity_id")
    )
    music = video = False
    for state in hass.states.async_all("media_player"):
        if state.state != "playing" or state.state in UNAVAILABLE:
            continue
        attrs = state.attributes
        kind = str(attrs.get("media_content_type") or "").lower()
        is_tv = attrs.get("device_class") == "tv" or any(
            word in state.entity_id for word in ("tv", "fernseh", "beamer", "projector")
        )
        if kind in VIDEO_TYPES or (is_tv and kind != "music"):
            video = True
        else:
            music = True
    return Situation(
        hour=now.hour,
        month=now.month,
        day=now.day,
        weekday=now.weekday(),
        dark=dark,
        weather=weather.state if weather is not None else None,
        lights_on=lights_on,
        music=music,
        video=video,
    )
