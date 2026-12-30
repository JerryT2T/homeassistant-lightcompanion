# Changelog

All notable changes to Light Companion are documented in this file.

## [1.6.1] — 2026-12-30

### Changed
- Release tags are set by GitHub Actions: `alpha/vX.Y.Z` when the version on `main` changes (`tag-on-version.yml`); the "Promote tag" workflow (`promote-tag.yml`) re-tags the same commit as beta, stable and the bare `vX.Y.Z`
- `release.yml` can also be started by hand on a `v*` tag, so a tag set by a workflow still publishes the GitHub Release that HACS reads
- No change to the integration itself

## [1.6.0] — 2026-12-30

### Added
- "Now playing" tiles: every room where Light Companion runs shows its colors, pattern, brightness, the track it follows, the time left with a progress bar, and its own stop button. "Stop all" appears when several rooms run
- An answer shows what it did: color swatches, pattern, brightness, duration and the rooms (chat result and history carry `looks`)
- One-tap follow-ups under an answer: "A bit brighter", "A bit dimmer", "A bit warmer", and "Reset", which puts the lights back to how they were before Light Companion changed them, without an AI call. They show while what the answer started still runs. A follow-up is not learned as a suggestion and refines the wish music follow re-plans from instead of replacing it (`lightcompanion/chat` accepts `remember: false`)
- "Try again" under a failed request
- The light count opens the list of lights in focus with color and brightness; a tap on one opens Home Assistant's light dialog
- A greeting by time of day with your first name, and an icon on every suggestion (suggestions carry the `key` of their phrase)
- Arrow up in the empty input brings back your last message

### Changed
- New look of the card: a stage with a glowing orb in the color of the lights (a ring in the colors of the running effect, a spinner while the AI thinks, movement with your voice while it listens), a recessed chat with clearer bubbles, and one rounded input with the microphone and a round send button
- On wide dashboards the stage is a column left of the chat; the sidebar panel uses the same layout
- Thin line icons instead of filled ones
- The send button is active only when there is something to send
- Settings are grouped into AI, Lights, Rooms, Music and Display
- The card is ready sooner: rooms and settings, then chat and suggestions load side by side. A placeholder is shown until then
- The chat stays at its newest message when the card changes size
- A full stage (list of lights open, several rooms running) scrolls by itself; the chat always keeps its room
- Keyboard focus stays in the card when a button removes itself (stop, a follow-up, new chat, send)
- The room in focus may take two lines; a name that is still cut short shows in full when you point at it

### Fixed
- Words spoken while another request is still running wait in the input instead of getting lost
- A click beside the settings dialog returns the focus to the gear button

## [1.5.0] — 2026-12-29

### Added
- Card option `appearance`: `glass` draws a translucent card with a thin line and an amber accent; `theme` (default) follows the Home Assistant theme
- Full-screen chat on phones: a tap on the input opens the chat over the whole screen, with the input fixed above the keyboard and a close button. Card option `fullscreen` (`auto`, `always`, `never`)
- The header shows how many lights are on, in the room in focus or in the whole home
- A learned suggestion can be removed with the ✕ on its chip (WebSocket command `lightcompanion/suggestions/forget`)
- `tests/harness/card-harness.html` runs the card without Home Assistant, for layout and interaction checks

### Changed
- Without a conversation the card is compact (header, hint, up to three wrapped suggestions, input) and grows with the chat, instead of always taking the full height
- The card's colors come from its own tokens, which a theme can override through `--lightcompanion-*` variables. They no longer depend on the theme's primary, secondary background and divider colors
- A learned suggestion is offered once it was used twice. It is kept in your own words, so a tap repeats exactly that command; only a long request is kept under the AI's short summary
- Buttons and the input are 44 px high with 22 px icons; the input text is 16 px, so phones do not zoom in
- The AI call counter is shown from 80 % of the hourly limit on

### Fixed
- Microphone, send and settings icons were black on dark themes
- With the keyboard open the card snapped back and jumped to the newest message whenever the page was scrolled
- The message list kept the page from scrolling when it reached its end
- Questions and complaints ("Sehe das nicht?") were remembered as one-tap suggestions; stored ones are no longer offered
- On themes with a grey primary color the input had no visible focus and too little contrast, and user and assistant bubbles looked the same
- A damaged entry in the suggestion store (a missing count or hour list) could stop new suggestions from being saved

## [1.4.1] — 2026-12-13

### Added
- `brand/icon.png` and `brand/promo.jpg`: app icon and store-style promo image, shown on the jerry-tools hub.

## [1.4.0] — 2026-12-04

### Added
- Quick suggestions that fit the moment: time of day, daylight, weather (rain, grey sky, snow), the season (Advent, Halloween), lights that are on, music or a film that plays
- The quick suggestions learn per user: what you had done before comes first, sorted by the hour you usually ask for it. Long wishes are remembered by a short label the AI gives them in the same answer, no extra AI call
- Light Companion is an Assist conversation agent (`conversation.light_companion`): pick it in any Assist pipeline, also for voice satellites
- In the Home Assistant app the card's microphone opens the app's own Assist dialog with a "Light Companion" pipeline, created once from your preferred pipeline's speech settings. This works over plain HTTP, where the page itself may not use the microphone

### Changed
- The card layout: on wide screens a control column (orb, room, status) next to the chat; on phones one compact header row. "No effect running" is a quiet line under the room name, the AI call counter a tiny number at the edge of the card
- On phones the card fits the visible area while the keyboard is open, so the chat and the input stay in view
- Card and panel URLs carry a hash of the file, so browsers never keep a stale card after an update

### Fixed
- The microphone failed silently in a browser over plain HTTP; the card now says to use the HTTPS address

## [1.3.1] — 2026-11-29

### Added
- Chat memory: the last messages are remembered for half an hour, so follow-ups such as "brighter", "also in the hallway" or "undo" work. The chat comes back after a page reload; "New chat" clears it
- The AI asks when it is truly unclear what or where is meant, and always offers answers to tap. Otherwise it decides on its own: from the conversation, the room of the card, and the situation (occupied room, running TV, lights that are on). A question is not repeated when the next message adds another detail such as a duration
- Time limits: "for 20 minutes" or "for 2 hours" runs that long, then every light returns to how it was before (on or off, color, brightness) or to the plan that was running
- Lights off as a real action, also for single lamps of a scene ("only the floor lamp, the rest off")
- Rooms can differ within one request ("kitchen bright, living room cozy, hallway off")
- The AI now knows the time of day, season, daylight and weather, and per room the number and kind of lamps, what is on, measured brightness (lux), presence and floors with their aliases
- Room notes in the card settings: tell the AI the size and character of a room so it chooses brightness to fit
- Home layout in the card settings: describe once how the rooms connect (open spaces, doors, stairs). The AI uses it to find the right rooms
- The AI also knows the areas that have no light of their own, with their floor and media players. A place without lamps or one that is in no list ("yoga in the living room") is not refused: the AI works out which rooms light it, acts and says which rooms it took
- A place can consist of several rooms ("the living room is dining room plus home cinema, kitchen and hallway in the background"): the main rooms get the plan, background rooms a softer version. Descriptions such as "where I live" or "where I sleep" are resolved to rooms
- `conversation_id` for the `lightcompanion.chat` service

### Changed
- The card is a chat only: the room chips are gone. The optional `area` of a card is the room it sits in and serves as the default
- Slightly wrong AI answers are repaired instead of rejected (color names, "80 %", a lamp given by its name, values out of range); an unusable answer gets one correction attempt
- A light that does not exist is dropped from a plan instead of rejecting the whole plan; a plan that names only such lights still changes nothing

### Fixed
- AI Task providers that compile the answer structure (Anthropic) took around 40 seconds or refused it as "Schema is too complex", which showed up as timeouts in the chat. Every field of the structure is now required with a neutral value, and answers arrive in a few seconds
- Native effects never arrived through such providers, because free-form object fields came back empty; they now travel as JSON text
- A special light named next to explicit targets was left out by the effect engine
- When the music changes, a plan for single lamps no longer spreads to all lights of the room

## [1.2.0] — 2026-11-22

### Added
- Several rooms at once: tap more than one room chip and the same plan is applied to all of them, with a single AI call
- Rooms can be named in the chat instead of tapped. The AI picks them from the fixed room list, so typos, nicknames, aliases and descriptions ("where I cook", "upstairs", "everywhere") work; the reply shows which rooms were used
- Special lights (opt-in), for example a star projector: mark a light in the card settings and add a note saying when it fits. It is never part of "all lights" and is only switched on when you ask for exactly that light or the note allows it right now
- The AI is told which media players of a room are on or playing (state, source, app, title), so it can tell a running film from background music

### Changed
- The card keeps one chat for all rooms instead of one per room

### Fixed
- Rooms with several Music Assistant players no longer pick an unavailable or switched-off player while another one is usable, and following the music now watches all players of the room instead of only the one that was chosen first

## [1.1.0] — 2026-11-08

### Changed
- Each area's effect switch now sits on its own child device of "Light Companion", placed in that area. With the Home Assistant 2026.11 naming model the switch is simply called "Effect" and Home Assistant adds the area from context; entity IDs and unique IDs are unchanged
- Requires Home Assistant 2026.11 or newer (child devices)

## [1.0.2] — 2026-11-08

### Changed
- Repository links, issue tracker and code owner point to the renamed GitHub account JerryT2T (#37)
- The README explains how to remove the old 0.x add-on and its repository from the Home Assistant app store, where it shows up as "unknown" (#37)
- New CHANGELOG (#37)

## [1.0.1] — 2026-11-04

### Fixed
- The card is registered again when mobile Home Assistant swaps the custom element registry, so dashboards no longer show "Custom element doesn't exist: lightcompanion-card" (#36)

## [1.0.0] — 2026-11-01

See the [v1.0.0 release](https://github.com/JerryT2T/homeassistant-lightcompanion/releases/tag/v1.0.0).
