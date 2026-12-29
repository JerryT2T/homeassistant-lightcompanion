"""Quick suggestions: situation rules, favorites and short labels (pure, no Home Assistant)."""

from __future__ import annotations

import os
import sys

import pytest

sys.path.insert(0, os.path.dirname(__file__))
from ai_helpers import imp

suggest = imp("suggest")
FavoriteBook = suggest.FavoriteBook
Situation = suggest.Situation
build_suggestions = suggest.build_suggestions
context_keys = suggest.context_keys
short_label = suggest.short_label
is_storable_command = suggest.is_storable_command
favorite_label = suggest.favorite_label


def test_late_night_with_lights_on_offers_all_off_first() -> None:
    keys = context_keys(Situation(hour=23, dark=True, lights_on=3))
    assert keys[0] == "all_off"
    assert "night_light" in keys


def test_dark_evening_without_light_offers_light_on() -> None:
    keys = context_keys(Situation(hour=18, dark=True, lights_on=0))
    assert keys[0] == "lights_on"
    assert "all_off" not in keys


def test_rainy_evening_is_cozy() -> None:
    keys = context_keys(Situation(hour=19, dark=True, weather="rainy", lights_on=2))
    assert keys.index("rain_cozy") < keys.index("cozy")


def test_grey_afternoon_brightens() -> None:
    keys = context_keys(Situation(hour=13, dark=False, weather="cloudy", lights_on=1))
    assert keys[0] == "gloomy"
    assert "focus" not in keys


def test_video_and_music() -> None:
    keys = context_keys(Situation(hour=20, dark=True, lights_on=2, video=True, music=True))
    assert keys[:2] == ["movie", "music"]


def test_weekend_night_music_is_party() -> None:
    keys = context_keys(Situation(hour=22, weekday=5, dark=True, lights_on=2, music=True))
    assert "party" in keys
    assert "music" not in keys


def test_advent_evening() -> None:
    assert "advent" in context_keys(Situation(hour=19, month=12, day=4, dark=True, lights_on=1))
    assert "advent" not in context_keys(Situation(hour=19, month=12, day=30, dark=True))


def test_build_puts_favorites_first_and_dedupes() -> None:
    items = build_suggestions(
        Situation(hour=23, dark=True, lights_on=2), ["Überall Licht aus", "Leselicht"], "de-DE"
    )
    assert [i.text for i in items][:2] == ["Überall Licht aus", "Leselicht"]
    assert [i.kind for i in items][:2] == ["favorite", "favorite"]
    assert len(items) == 4
    assert len({i.text.casefold() for i in items}) == 4


def test_build_english() -> None:
    items = build_suggestions(Situation(hour=7, dark=False), [], "en")
    assert items[0].text == "Soft morning light"


def test_short_label_keeps_short_own_words() -> None:
    assert short_label("Licht im Bad aus!", "Bad aus") == "Licht im Bad aus"


def test_short_label_uses_ai_summary_for_long_text() -> None:
    text = "Kannst du bitte im Wohnzimmer und in der Küche so ein schönes warmes Licht machen"
    assert short_label(text, '"Warmes Licht unten"') == "Warmes Licht unten"
    assert short_label(text, "") == ""


def test_favorite_book_ranks_by_hour_and_keeps_latest() -> None:
    clock = [1000.0]
    book = FavoriteBook(now=lambda: clock[0])
    for _ in range(3):
        book.record("u1", "Leselicht", 21)
    book.record("u1", "Morgenlicht", 7)
    clock[0] += 10
    book.record("u1", "Party", 14)
    book.record("u1", "Party", 14)
    top = book.top("u1", 21)
    assert top[0] == "Leselicht"
    assert "Party" in top  # the most recent one is always offered
    assert book.top("other", 21) == []


def test_favorite_book_round_trip_and_case_merge() -> None:
    book = FavoriteBook()
    book.record("u1", "Leselicht", 20)
    book.record("u1", "leselicht", 20)
    again = FavoriteBook(book.as_data())
    items = again.as_data()["users"]["u1"]
    assert len(items) == 1
    assert items[0]["count"] == 2
    assert not book.record(None, "x", 1)
    assert not book.record("u1", "  ", 1)


@pytest.mark.parametrize(
    "text",
    [
        "",
        "   ",
        "Sehe das nicht?",
        "Sehe das nicht",
        "Kannst du das Licht anmachen?",
        "Warum ist es dunkel",
        "Welche Lampen sind an",
        "  wie hell ist es",
        "What's on in the kitchen",
        "how bright is it",
        "geht nicht",
        "Das geht immer noch nicht",
        "funktioniert nicht",
        "stimmt nicht",
        "das ist falsch",
        "Nein",
        "nein, blau",
        "nicht das",
        "No, the other one",
        "It doesn't work",
        "that\u2019s wrong",
    ],
)
def test_questions_and_complaints_are_not_storable(text: str) -> None:
    assert not is_storable_command(text)


@pytest.mark.parametrize(
    "text",
    [
        "Wohnzimmer gemütlich",
        "alles aus",
        "Kino an",
        "Küche 50 %",
        "make the kitchen warm",
        "warmes Licht",
        "no blue light",
    ],
)
def test_plain_commands_are_storable(text: str) -> None:
    assert is_storable_command(text)


def test_favorite_label_prefers_the_ai_summary() -> None:
    assert favorite_label("mach bitte das Licht im Bad aus", "Bad aus.") == "Bad aus"
    assert favorite_label("Licht im Bad aus!", "") == "Licht im Bad aus"
    assert favorite_label("alles aus", "Was ist an?") == "alles aus"
    assert favorite_label("Sehe das nicht?", "Licht heller") == ""


def test_favorite_book_offers_only_repeated_entries() -> None:
    assert suggest.MIN_FAVORITE_USES == 2
    book = FavoriteBook()
    book.record("u1", "Leselicht", 20)
    assert book.top("u1", 20) == []
    book.record("u1", "Leselicht", 20)
    book.record("u1", "Party", 20)  # newer, but used only once
    assert book.top("u1", 20) == ["Leselicht"]


def test_favorite_book_never_records_a_question() -> None:
    book = FavoriteBook()
    assert not book.record("u1", "Sehe das nicht?", 20)
    assert book.as_data() == {"users": {}}


def test_favorite_book_forget() -> None:
    book = FavoriteBook()
    book.record("u1", "Kino an", 20)
    assert not book.forget("u1", "Party")
    assert not book.forget("other", "Kino an")
    assert not book.forget(None, "Kino an")
    assert book.forget("u1", "  KINO \t  AN ")
    assert book.as_data()["users"]["u1"] == []
    assert not book.forget("u1", "Kino an")


def test_favorite_book_cleans_unstorable_entries_on_load() -> None:
    items = [{"label": "Sehe das nicht?", "count": 5}, {"label": "Kino an", "count": 2}]
    book = FavoriteBook({"users": {"u1": items}})
    assert [i["label"] for i in book.as_data()["users"]["u1"]] == ["Kino an"]


def test_favorite_book_keeps_a_new_entry_when_full() -> None:
    clock = [1000.0]
    book = FavoriteBook(now=lambda: clock[0])
    for n in range(suggest.MAX_FAVORITES_PER_USER):
        for _ in range(2):
            clock[0] += 1
            book.record("u1", f"Szene {n}", 20)
    clock[0] += 1
    book.record("u1", "Neu", 20)  # the book is full of repeated entries
    labels = [i["label"] for i in book.as_data()["users"]["u1"]]
    assert len(labels) == suggest.MAX_FAVORITES_PER_USER
    assert "Neu" in labels and "Szene 0" not in labels  # the stalest one made room
    clock[0] += 1
    book.record("u1", "Neu", 20)
    assert "Neu" in book.top("u1", 20)
