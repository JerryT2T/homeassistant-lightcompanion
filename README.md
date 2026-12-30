# Light Companion

**Version: 1.6.1**

Home Assistant integration that turns chat or voice ("disco like the music, but dark colors") into a
validated light plan and plays it with a local effect engine on the lights of your rooms. You just say
what you want and where; the AI works out the rooms, asks when something is unclear and remembers the
last messages. It can follow the music playing in a room through Music Assistant. Music Assistant is only **read**,
never controlled. The integration controls entities in the `light` domain only.

## Installation (HACS)

1. HACS -> Integrations -> three-dot menu -> Custom repositories.
2. Add `https://github.com/JerryT2T/homeassistant-lightcompanion` as category **Integration**.
3. Download **Light Companion** and restart Home Assistant.
4. Settings -> Devices & services -> Add integration -> **Light Companion**.

Upgrading from the 0.x add-on (app)? 1.0 is an integration only. Uninstall the old **Light Companion App** and
remove this repository from Settings -> Apps -> App store -> three-dot menu -> Repositories (it shows up as `unknown`).

## Setup

Pick exactly one AI provider. All options (rate limits, excluded lights, default area, ...) are in the
integration's **Configure** dialog; on desktop the card also has a settings button.

| Provider | API key |
|---|---|
| Home Assistant AI Task (default) | no, uses your `ai_task` entity |
| Conversation agent | no, uses the selected agent |
| OpenAI, Anthropic, Google Gemini | yes, stored in the config entry |

## Card

```yaml
type: custom:lightcompanion-card
area: living_room   # optional: the room this card sits in
appearance: glass   # optional: theme (default) or glass
fullscreen: auto    # optional: auto (default), always or never
```

The card is loaded automatically and shows up in the card picker. An optional sidebar panel
("Show sidebar panel" option) is hidden by default. The card is a chat only, without a room picker.

The card has two parts. The stage shows an orb in the color of your lights, the room in focus, how many
lights are on (tap it for the list; a tap on a light opens its Home Assistant dialog) and one tile per
room where Light Companion runs: colors, pattern, time left and a stop button. The chat sits below it,
or beside it on a wide dashboard. Without a conversation the card is compact and grows with the chat.

An answer shows what it did (colors, brightness, duration, rooms). Under it you can tap "A bit
brighter", "A bit dimmer", "A bit warmer" or "Reset", which puts the lights back to how they were
before Light Companion changed them, without an AI call. Arrow up in the empty input brings back your
last message.

- `appearance: theme` follows your Home Assistant theme. `appearance: glass` draws a translucent card
  with a thin line and an amber accent, for dashboards with a picture or a gradient behind the cards.
  A theme can set the card's colors through `--lightcompanion-*` variables, for example
  `--lightcompanion-accent`.
- `fullscreen: auto` opens the chat full screen when you tap the input on a phone, with the input fixed
  above the keyboard. `always` does this on every device, `never` keeps the chat inside the card.

### Suggestions

The chips under the hint fit the moment (time of day, weather, lights that are on, music). What you
asked for before joins them once you have used it twice, in your own words, so a tap repeats exactly
that command (a long request is kept under a short summary). Questions, complaints and a plain
"thanks" are never remembered. The ✕ on such a chip removes it for good.

### Rooms

Name rooms the way you speak: the AI picks them from your room list with its aliases and floors, so
loose wording works ("kitchn", "the cinema", "where I cook", "upstairs", "everywhere"). Where you name
no room it uses, in this order, the conversation so far, the room of the card, and the situation: which
room is occupied, where the TV runs, where lights are on. If it still cannot tell, it asks and offers
answers to tap. Rooms may differ in one request ("kitchen bright, living room cozy, hallway off"), and
single lamps can be switched off in the same breath ("only the floor lamp, the rest off"). The reply
shows which rooms were used.

A place without lamps of its own (an area in Home Assistant with no light, or a name that is in no
list) is not refused: the AI works out which rooms light it and says which it took. Help it under
**Home layout** in the card settings. Describe once how your home is built, for example "Ground floor:
kitchen, dining room and hallway are one open space without doors. The living room has no lamps of its
own, the dining room lights it. Stairs from the hallway to the first floor."

### Chat memory and questions

The chat remembers the last messages for half an hour, per user and card room, so follow-ups work:
"brighter", "a bit warmer", "also in the hallway", "undo". It survives a page reload; **New chat**
clears it. Answers that are slightly off (a color name instead of a hex value, a brightness of "80 %",
a lamp given by its name) are repaired, and an answer that cannot be used gets one correction attempt.

### Time limits

"Movie light for 2 hours" or "lights off for 20 minutes" runs for that long. Afterwards every light
goes back to how it was before: on or off, with its old color and brightness, or back to the plan that
was running. The time limit does not survive a restart of Home Assistant. Starting something later
("in 10 minutes ...") is not supported.

### What the AI takes into account

Time of day, weekday, season, the sun (daylight or dark, next sunrise or sunset) and the weather from
your first `weather` entity; per room the number and kind of lamps, which are on and how bright,
illuminance sensors (lux), motion and occupancy sensors, and active media players. Under **Room notes**
in the card settings you can add what it cannot see, for example "about 30 m², only three lamps, rather
dark": such a room gets more brightness for the same mood.

### Special lights (opt-in)

Some lights only fit certain moments, for example a star projector. Mark them under **Special
lights** in the card settings and write a short note saying when they fit and when not. Such a light
is never part of "all lights": the AI switches it on only when you ask for exactly that light, or when
your note allows it in the current situation. To judge that, the AI is told which media players of
the room are on or playing, including their source and app (a running film, the receiver's input).

Services: `lightcompanion.chat` (one fixed area; returns the reply and the applied plan; calls with the
same `conversation_id` share the chat memory) and `lightcompanion.stop`.

## Safety

- The AI answer must be strict JSON and is validated before anything is executed; invalid output never
  reaches a light service. Lights that do not exist or are excluded are dropped, never guessed.
- One AI call per chat message or per new track, never per beat; one more only when an answer could not
  be used. Default limit: 50 calls per hour.
- Light commands are rate-limited per transport (default 4 per second overall).
- Strobe is off by default and only allowed in party mode when explicitly enabled.
- Lights containing "aquarium" or "terrarium" in name or area are excluded by default.

## Coexisting with your light automations

- Every area with lights gets a switch (`switch.lightcompanion_<area>_effect`, named "Effect") on its own
  "Light Companion" child device in that area; turn it off to stop the effect and restore the lights.
  Requires Home Assistant 2026.11 or newer.
- **Blocking entities** (input_boolean, switch or binary_sensor, e.g. a cleaning or sleep mode): while one
  is on, effects are refused or stopped.
- External changes (a scene, script or the user) make the effect release that light; it is not touched again.
- Adaptive Lighting manual control is set on the affected lights during effects, so it does not fight back.

Lights with the label `lightcompanion_exclude` (configurable) are never touched.

## Development

```
pip install -r requirements_test.txt
pytest
ruff check custom_components tests scripts
python scripts/bump_versions.py --check
```
