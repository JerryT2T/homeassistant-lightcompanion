/* Light Companion card — plain ES module Web Component, no build step, no dependencies. */

const CARD_TAG = "lightcompanion-card";
const EDITOR_TAG = "lightcompanion-card-editor";
const DESKTOP_QUERY = "(min-width: 870px) and (hover: hover) and (pointer: fine)";
const MAX_DOTS = 36; // per-light dots are hidden when the view covers more lights
const MAX_STATUS_ROOMS = 3;
const MAX_SUGGESTIONS = 3;
const METER_FROM = 0.8; // the AI budget is only worth showing when it runs out
const PHONE_QUERY = "(pointer: coarse) and (max-width: 699.98px)";
const APPEARANCES = ["theme", "glass"];
const FULLSCREEN_MODES = ["auto", "always", "never"];
const KEYBOARD_MIN = 120; // px the visual viewport loses when an on-screen keyboard opens

/* ------------------------------------------------------------------ i18n */

const STRINGS = {
  en: {
    placeholder: "What should the light do?",
    roomsHint: "Just say it: rooms, floors, lamps, a mood, a duration. I ask if something is unclear.",
    newChat: "New chat",
    wholeHome: "Whole home",
    left: "{n} min left",
    lightsOff: "Lights off",
    send: "Send",
    mic: "Voice input",
    micStop: "Stop listening",
    stop: "Stop effect",
    settings: "Settings",
    rooms: "Rooms",
    listening: "Listening…",
    noSpeech: "Voice input is not available in this browser.",
    noCatch: "I did not catch that, please try again.",
    idle: "No effect running",
    running: "Running",
    sourceChat: "Chat",
    sourceMusic: "Music",
    aiBudget: "AI calls",
    aiShort: "AI",
    aiBudgetTip: "AI calls this hour",
    favTip: "You use this often",
    voiceKeyboard: "Voice input needs a secure (HTTPS) connection here. Tap the microphone on your keyboard to dictate instead.",
    voiceHttps: "The browser blocks the microphone on this plain HTTP address. Open Home Assistant through its HTTPS address (e.g. your Home Assistant Cloud link) to talk to the lights.",
    voiceNoPipeline: "Voice needs an Assist pipeline with Light Companion. An administrator opens the card once to set it up.",
    rateLimitedNote: "AI limit reached — the current effect keeps running",
    notLoaded: "Light Companion is not loaded. Check Settings → Devices & services → Light Companion.",
    noAreas: "No room with lights found.",
    emptyHint: "Tell me what you want and where.",
    thinking: "Thinking",
    lightsOnOne: "1 light on",
    lightsOnMany: "{n} lights on",
    allOff: "All off",
    forget: "Remove suggestion",
    forgetFail: "The suggestion could not be removed.",
    closeChat: "Close chat",
    suggestions: ["Cozy warm evening", "Bright light for 30 minutes", "Disco like the music, but dark colors", "Lights off everywhere"],
    "err.rate_limited": "The AI call limit for this hour is used up. Try again later or raise the limit in the settings.",
    "err.invalid_plan": "I could not turn that into a safe light plan. Nothing was changed — try rephrasing.",
    "err.no_lights": "There are no controllable lights there.",
    "err.timeout": "The AI took too long to answer. Please try again.",
    "err.request_failed": "The AI request failed. Check the provider and API key in the settings.",
    "err.no_answer": "The AI gave no answer. Please try again.",
    "err.invalid_json": "The AI answer was not usable. Nothing was changed.",
    "err.not_configured": "No AI provider is configured yet. Set one up in the Light Companion settings.",
    "err.not_loaded": "Light Companion is not loaded.",
    "err.unknown_area": "That room is unknown.",
    "err.no_room": "I could not tell which room you mean. Please name it.",
    "err.generic": "Something went wrong.",
    "p.static": "Static",
    "p.breathe": "Breathe",
    "p.pulse": "Pulse",
    "p.wave": "Wave",
    "p.color_cycle": "Color cycle",
    "p.sparkle": "Sparkle",
    "p.strobe": "Strobe",
    sTitle: "Light Companion settings",
    sClose: "Close",
    sSave: "Save",
    sCancel: "Cancel",
    sSaving: "Saving…",
    sSaved: "Saved. The integration is reloading.",
    sLoading: "Loading settings…",
    sReadOnly: "Only administrators can change these settings. They are shown read-only.",
    sProvider: "AI provider",
    sModel: "Model",
    sApiKey: "API key",
    sApiKeySaved: "••• saved",
    sApiKeyHelp: "Leave empty to keep the stored key.",
    sAiTask: "AI task entity",
    sConversation: "Conversation agent",
    sDefaultEntity: "Default",
    sCalls: "AI calls per hour",
    sRate: "Light commands per second",
    sStrobe: "Allow strobe effects",
    sStrobeWarn: "Strobe flashing can trigger seizures in people with photosensitive epilepsy. Only enable it if everyone present is safe.",
    sExcluded: "Excluded lights",
    sExcludedHelp: "Checked lights are never touched. Lights matching an exclude keyword are locked.",
    sKeyword: "Matches a keyword",
    sSpecial: "Special lights (opt-in)",
    sSpecialHelp: "Checked lights are never part of “all lights”. The AI switches one on only when you ask for exactly that light or when your note allows it right now. It also sees which media players in the room are on.",
    sSpecialNote: "When does this light fit, and when not?",
    sKeywords: "Exclude keywords",
    sKeywordsHelp: "Comma separated. Lights whose name or room contains one are excluded.",
    sPlayers: "Music player per room",
    sAuto: "Automatic",
    sDefaultArea: "Default room for cards without a room",
    sNone: "None (the AI works it out)",
    sRoomNotes: "Room notes",
    sRoomNotesHelp: "Tell the AI what it cannot see: size, how dark the room is, what it is used for. It then chooses brightness and mood to fit.",
    sRoomNote: "e.g. about 30 m², only three lamps, rather dark",
    sLayout: "Home layout",
    sLayoutHelp: "Describe once how your home is built: which rooms are open to each other, where doors and stairs are, which room has no lamps of its own. The AI uses it to find the right rooms, also for names that are not in the list.",
    sLayoutPh: "e.g. Ground floor: kitchen, dining room and hallway are one open space without doors. The living room has no lamps of its own, it is lit by the dining room. Stairs from the hallway to the first floor.",
    sPanel: "Show sidebar panel",
    sFail: "Saving failed",
    "prov.ai_task": "Home Assistant AI task",
    "prov.conversation": "Conversation agent",
    "prov.openai": "OpenAI",
    "prov.anthropic": "Anthropic",
    "prov.google": "Google Gemini",
    eArea: "Room of this card (optional)",
    eAuto: "None (the AI works it out)",
    eAppearance: "Appearance",
    eTheme: "Follow the theme",
    eGlass: "Glass with amber",
    eFullscreen: "Full-screen chat",
    eFsAuto: "Automatic (phones)",
    eFsAlways: "Always",
    eFsNever: "Never",
  },
  de: {
    placeholder: "Was soll das Licht tun?",
    roomsHint: "Sag es einfach: Räume, Etagen, Lampen, eine Stimmung, eine Dauer. Wenn etwas unklar ist, frage ich nach.",
    newChat: "Neuer Chat",
    wholeHome: "Ganzes Zuhause",
    left: "noch {n} min",
    lightsOff: "Licht aus",
    send: "Senden",
    mic: "Spracheingabe",
    micStop: "Aufnahme beenden",
    stop: "Effekt stoppen",
    settings: "Einstellungen",
    rooms: "Räume",
    listening: "Ich höre zu…",
    noSpeech: "Spracheingabe ist in diesem Browser nicht verfügbar.",
    noCatch: "Das habe ich nicht verstanden, bitte noch einmal.",
    idle: "Kein Effekt aktiv",
    running: "Läuft",
    sourceChat: "Chat",
    sourceMusic: "Musik",
    aiBudget: "KI-Aufrufe",
    aiShort: "KI",
    aiBudgetTip: "KI-Aufrufe in dieser Stunde",
    favTip: "Nutzt du oft",
    voiceKeyboard: "Die Spracheingabe der Karte braucht hier eine sichere Verbindung (HTTPS). Tippe stattdessen aufs Mikrofon deiner Tastatur und diktiere.",
    voiceHttps: "Der Browser sperrt das Mikrofon auf dieser http-Adresse. Öffne Home Assistant über die HTTPS-Adresse (z. B. deinen Home-Assistant-Cloud-Link), dann klappt die Spracheingabe.",
    voiceNoPipeline: "Für die Spracheingabe fehlt die Assist-Pipeline mit Light Companion. Ein Administrator muss die Karte einmal öffnen, um sie anzulegen.",
    rateLimitedNote: "KI-Limit erreicht — der aktuelle Effekt läuft weiter",
    notLoaded: "Light Companion ist nicht geladen. Prüfe Einstellungen → Geräte & Dienste → Light Companion.",
    noAreas: "Kein Raum mit Lichtern gefunden.",
    emptyHint: "Sag mir, was du möchtest und wo.",
    thinking: "Denke nach",
    lightsOnOne: "1 Licht an",
    lightsOnMany: "{n} Lichter an",
    allOff: "Alles aus",
    forget: "Vorschlag löschen",
    forgetFail: "Der Vorschlag konnte nicht gelöscht werden.",
    closeChat: "Chat schließen",
    suggestions: ["Gemütlicher warmer Abend", "Helles Licht für 30 Minuten", "Disco passend zur Musik, aber dunkle Farben", "Überall Licht aus"],
    "err.rate_limited": "Das KI-Limit für diese Stunde ist aufgebraucht. Versuche es später oder erhöhe das Limit in den Einstellungen.",
    "err.invalid_plan": "Daraus konnte ich keinen sicheren Lichtplan machen. Es wurde nichts geändert — formuliere es anders.",
    "err.no_lights": "Dort gibt es keine steuerbaren Lichter.",
    "err.timeout": "Die KI hat zu lange gebraucht. Bitte erneut versuchen.",
    "err.request_failed": "Die KI-Anfrage ist fehlgeschlagen. Prüfe Anbieter und API-Key in den Einstellungen.",
    "err.no_answer": "Die KI hat nicht geantwortet. Bitte erneut versuchen.",
    "err.invalid_json": "Die KI-Antwort war nicht verwendbar. Es wurde nichts geändert.",
    "err.not_configured": "Es ist noch kein KI-Anbieter eingerichtet. Richte ihn in den Light-Companion-Einstellungen ein.",
    "err.not_loaded": "Light Companion ist nicht geladen.",
    "err.unknown_area": "Dieser Raum ist unbekannt.",
    "err.no_room": "Ich konnte nicht erkennen, welcher Raum gemeint ist. Bitte nenne ihn.",
    "err.generic": "Etwas ist schiefgelaufen.",
    "p.static": "Statisch",
    "p.breathe": "Atmen",
    "p.pulse": "Pulsieren",
    "p.wave": "Welle",
    "p.color_cycle": "Farbwechsel",
    "p.sparkle": "Funkeln",
    "p.strobe": "Stroboskop",
    sTitle: "Light-Companion-Einstellungen",
    sClose: "Schließen",
    sSave: "Speichern",
    sCancel: "Abbrechen",
    sSaving: "Speichere…",
    sSaved: "Gespeichert. Die Integration lädt neu.",
    sLoading: "Lade Einstellungen…",
    sReadOnly: "Nur Administratoren können diese Einstellungen ändern. Sie werden schreibgeschützt angezeigt.",
    sProvider: "KI-Anbieter",
    sModel: "Modell",
    sApiKey: "API-Key",
    sApiKeySaved: "••• gespeichert",
    sApiKeyHelp: "Leer lassen, um den gespeicherten Key zu behalten.",
    sAiTask: "KI-Task-Entität",
    sConversation: "Konversations-Agent",
    sDefaultEntity: "Standard",
    sCalls: "KI-Aufrufe pro Stunde",
    sRate: "Lichtbefehle pro Sekunde",
    sStrobe: "Stroboskop-Effekte erlauben",
    sStrobeWarn: "Stroboskop-Blitze können bei Menschen mit photosensibler Epilepsie Anfälle auslösen. Nur aktivieren, wenn alle Anwesenden sicher sind.",
    sExcluded: "Ausgeschlossene Lichter",
    sExcludedHelp: "Angehakte Lichter werden nie angefasst. Lichter mit passendem Ausschluss-Stichwort sind gesperrt.",
    sKeyword: "Passt auf ein Stichwort",
    sSpecial: "Sonderlichter (nur auf Wunsch)",
    sSpecialHelp: "Angehakte Lichter gehören nie zu „alle Lichter“. Die KI schaltet eines nur ein, wenn du genau dieses Licht verlangst oder dein Hinweis es in der aktuellen Situation erlaubt. Sie sieht dabei, welche Mediaplayer im Raum gerade laufen.",
    sSpecialNote: "Wann passt dieses Licht, wann nicht?",
    sKeywords: "Ausschluss-Stichwörter",
    sKeywordsHelp: "Kommagetrennt. Lichter, deren Name oder Raum eines enthält, werden ausgeschlossen.",
    sPlayers: "Musik-Player pro Raum",
    sAuto: "Automatisch",
    sDefaultArea: "Standardraum für Karten ohne Raum",
    sNone: "Keiner (die KI leitet ihn ab)",
    sRoomNotes: "Raumnotizen",
    sRoomNotesHelp: "Sag der KI, was sie nicht sehen kann: Größe, wie dunkel der Raum ist, wofür er genutzt wird. Sie wählt Helligkeit und Stimmung dann passend.",
    sRoomNote: "z. B. etwa 30 m², nur drei Lampen, eher dunkel",
    sLayout: "Grundriss",
    sLayoutHelp: "Beschreibe einmal, wie dein Zuhause aufgebaut ist: welche Räume offen ineinander übergehen, wo Türen und Treppen sind, welcher Raum keine eigenen Lampen hat. Die KI findet damit die passenden Räume, auch bei Namen, die nicht in der Liste stehen.",
    sLayoutPh: "z. B. Erdgeschoss: Küche, Esszimmer und Flur sind ein offener Raum ohne Türen. Das Wohnzimmer hat keine eigenen Lampen, es wird vom Esszimmer mit beleuchtet. Treppe vom Flur ins Obergeschoss.",
    sPanel: "Seitenleisten-Panel anzeigen",
    sFail: "Speichern fehlgeschlagen",
    "prov.ai_task": "Home-Assistant-KI-Task",
    "prov.conversation": "Konversations-Agent",
    "prov.openai": "OpenAI",
    "prov.anthropic": "Anthropic",
    "prov.google": "Google Gemini",
    eArea: "Raum dieser Karte (optional)",
    eAuto: "Keiner (die KI leitet ihn ab)",
    eAppearance: "Aussehen",
    eTheme: "Wie das Theme",
    eGlass: "Glas mit Bernstein",
    eFullscreen: "Chat im Vollbild",
    eFsAuto: "Automatisch (Handy)",
    eFsAlways: "Immer",
    eFsNever: "Nie",
  },
};

function makeT(hass) {
  const lang = String(hass?.locale?.language || hass?.language || "en").toLowerCase();
  const dict = lang.startsWith("de") ? STRINGS.de : STRINGS.en;
  return (key) => dict[key] ?? STRINGS.en[key] ?? key;
}

/* ----------------------------------------------------------------- utils */

/** Tiny DOM builder. Text always goes through textContent / text nodes — never innerHTML. */
function h(tag, attrs, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k === "text") el.textContent = v;
    else if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2), v);
    else if (k === "value") el.value = v;
    else if (k === "checked" || k === "disabled" || k === "selected" || k === "hidden") el[k] = !!v;
    else el.setAttribute(k, v === true ? "" : String(v));
  }
  for (const c of children.flat()) {
    if (c === undefined || c === null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** Color temperature (K) → RGB, Tanner Helland approximation. */
function kelvinToRgb(kelvin) {
  const t = clamp(kelvin, 1000, 40000) / 100;
  const r = t <= 66 ? 255 : 329.698727446 * Math.pow(t - 60, -0.1332047592);
  const g = t <= 66 ? 99.4708025861 * Math.log(t) - 161.1195681661 : 288.1221695283 * Math.pow(t - 60, -0.0755148492);
  const b = t >= 66 ? 255 : t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
  return [r, g, b].map((v) => Math.round(clamp(v, 0, 255)));
}

function hsToRgb(hue, sat) {
  const s = clamp(sat, 0, 100) / 100;
  const hh = ((hue % 360) + 360) % 360 / 60;
  const c = s;
  const x = c * (1 - Math.abs((hh % 2) - 1));
  const [r, g, b] = hh < 1 ? [c, x, 0] : hh < 2 ? [x, c, 0] : hh < 3 ? [0, c, x] : hh < 4 ? [0, x, c] : hh < 5 ? [x, 0, c] : [c, 0, x];
  const m = 1 - c;
  return [r + m, g + m, b + m].map((v) => Math.round(v * 255));
}

const OFF_RGB = [96, 96, 96];

/** Color of one light entity state: {on, rgb, weight}. */
function lightColor(state) {
  if (!state || state.state !== "on") return { on: false, rgb: OFF_RGB, weight: 0 };
  const a = state.attributes || {};
  let rgb;
  if (Array.isArray(a.rgb_color) && a.rgb_color.length >= 3) rgb = a.rgb_color.slice(0, 3);
  else if (Array.isArray(a.hs_color) && a.hs_color.length >= 2) rgb = hsToRgb(a.hs_color[0], a.hs_color[1]);
  else if (a.color_temp_kelvin) rgb = kelvinToRgb(a.color_temp_kelvin);
  else if (a.color_temp) rgb = kelvinToRgb(1000000 / a.color_temp);
  else rgb = [255, 244, 229];
  const weight = typeof a.brightness === "number" ? clamp(a.brightness / 255, 0.02, 1) : 1;
  return { on: true, rgb, weight };
}

/** Brightness-weighted average. Returns {rgb, level 0..1, anyOn}. */
function averageColor(lights) {
  let r = 0, g = 0, b = 0, w = 0, maxW = 0;
  for (const l of lights) {
    if (!l.on) continue;
    r += l.rgb[0] * l.weight; g += l.rgb[1] * l.weight; b += l.rgb[2] * l.weight;
    w += l.weight; maxW = Math.max(maxW, l.weight);
  }
  if (!w) return { rgb: OFF_RGB, level: 0, anyOn: false };
  return { rgb: [Math.round(r / w), Math.round(g / w), Math.round(b / w)], level: maxW, anyOn: true };
}

const css = (rgb) => `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`;

/** Lights that are on, each counted once: groups stand for their members. */
function countLightsOn(infos, states, excluded) {
  const leaves = new Set();
  const opaque = []; // groups that do not tell their members
  const visit = (id, isGroup, seen) => {
    if (seen.has(id) || excluded.has(id)) return;
    const members = states[id]?.attributes?.entity_id;
    if (Array.isArray(members) && members.length) {
      const next = new Set(seen).add(id);
      for (const m of members) if (String(m).startsWith("light.")) visit(m, false, next);
    } else if (isGroup) opaque.push(id);
    else leaves.add(id);
  };
  for (const l of infos) visit(l.entity_id, !!l.is_group || !!states[l.entity_id]?.attributes?.is_hue_group, new Set());
  return (leaves.size ? [...leaves] : opaque).filter((id) => states[id]?.state === "on").length;
}

const atEnd = (el) => el.scrollHeight - el.scrollTop - el.clientHeight < 24;

function errorCode(err) {
  if (!err) return "generic";
  return err.code || err.error?.code || "generic";
}

/* ------------------------------------------------------------- AudioWorklet */

const WORKLET_SRC = `
class LcPcm extends AudioWorkletProcessor {
  constructor() {
    super();
    this.ratio = sampleRate / 16000;
    this.pos = 0; this.acc = 0; this.n = 0;
    this.out = new Int16Array(1600); this.fill = 0;
  }
  process(inputs) {
    const ch = inputs[0];
    if (!ch || !ch.length) return true;
    const len = ch[0].length;
    for (let i = 0; i < len; i++) {
      let s = 0;
      for (let c = 0; c < ch.length; c++) s += ch[c][i];
      this.acc += s / ch.length; this.n++; this.pos += 1;
      if (this.pos >= this.ratio) {
        let v = this.acc / this.n;
        v = Math.max(-1, Math.min(1, v));
        this.out[this.fill++] = v < 0 ? v * 32768 : v * 32767;
        this.pos -= this.ratio; this.acc = 0; this.n = 0;
        if (this.fill === this.out.length) {
          this.port.postMessage(this.out.slice().buffer);
          this.fill = 0;
        }
      }
    }
    return true;
  }
}
registerProcessor("lc-pcm", LcPcm);
`;

/* -------------------------------------------------------------------- CSS */

const STYLE = `
/* Tokens. Neutrals are tints of the text color, so they hold on any theme, light or dark;
   primary / secondary background / divider are never used. Override: --lightcompanion-*. */
:host {
  --lc-text: var(--lightcompanion-text, var(--primary-text-color, #212121));
  --lc-muted: var(--lightcompanion-muted, color-mix(in srgb, var(--lc-text) 78%, transparent));
  --lc-line: var(--lightcompanion-line, color-mix(in srgb, var(--lc-text) 16%, transparent));
  --lc-control-line: var(--lightcompanion-control-line, color-mix(in srgb, var(--lc-text) 30%, transparent));
  --lc-field: var(--lightcompanion-field, color-mix(in srgb, var(--lc-text) 8%, transparent));
  --lc-hover: var(--lightcompanion-hover, color-mix(in srgb, var(--lc-text) 14%, transparent));
  --lc-press: var(--lightcompanion-press, color-mix(in srgb, var(--lc-text) 22%, transparent));
  --lc-focus: var(--lightcompanion-focus, color-mix(in srgb, var(--lc-text) 85%, transparent));
  --lc-off: var(--lightcompanion-off, color-mix(in srgb, var(--lc-text) 50%, transparent));
  --lc-accent: var(--lightcompanion-accent, var(--accent-color, #ffc107));
  --lc-accent-fill: var(--lightcompanion-accent-fill, color-mix(in srgb, var(--lc-accent) 16%, transparent));
  --lc-accent-line: var(--lightcompanion-accent-line, color-mix(in srgb, var(--lc-accent) 45%, transparent));
  --lc-accent-ink: var(--lightcompanion-accent-ink, color-mix(in srgb, var(--lc-accent) 45%, var(--lc-text)));
  --lc-error: var(--lightcompanion-error, var(--error-color, #e53935));
  --lc-error-fill: var(--lightcompanion-error-fill, color-mix(in srgb, var(--lc-error) 14%, transparent));
  --lc-error-line: var(--lightcompanion-error-line, color-mix(in srgb, var(--lc-error) 45%, transparent));
  --lc-error-ink: var(--lightcompanion-error-ink, color-mix(in srgb, var(--lc-error) 40%, var(--lc-text)));
  --lc-sheet: var(--lightcompanion-sheet, var(--card-background-color, #fff));
  --lc-control-radius: var(--lightcompanion-control-radius, 14px);
  --lc-max: var(--lightcompanion-max-height, clamp(420px, calc(100dvh - 150px), 580px));
  display: flex; flex-direction: column; height: 100%; container-type: inline-size; color: var(--lc-text);
}
/* glass: translucent surface for dashboards with a dark (or image) background */
:host([data-appearance="glass"]) {
  --lc-accent: var(--lightcompanion-accent, #ffc107);
  --lc-accent-fill: var(--lightcompanion-accent-fill, color-mix(in srgb, var(--lc-accent) 14%, transparent));
  --lc-accent-line: var(--lightcompanion-accent-line, color-mix(in srgb, var(--lc-accent) 38%, transparent));
  --lc-error: var(--lightcompanion-error, #e53935);
  --lc-surface: var(--lightcompanion-surface, color-mix(in srgb, var(--lc-text) 6%, transparent));
  --lc-line: var(--lightcompanion-line, color-mix(in srgb, var(--lc-text) 12%, transparent));
  --lc-radius: var(--lightcompanion-radius, 14px);
  --lc-shadow: var(--lightcompanion-shadow, none);
}
:host([data-appearance="glass"][data-tone="dark"]) { --lc-sheet: var(--lightcompanion-sheet, #0e1620); }
:host([data-appearance="glass"]) ha-card { background: var(--lc-surface); border: 1px solid var(--lc-line); border-radius: var(--lc-radius); box-shadow: var(--lc-shadow); }
:host([data-tone="dark"]) { color-scheme: dark; }
:host([data-tone="light"]) { color-scheme: light; }
/* Engines without color-mix (older WebViews on wall tablets): fixed neutral tints, so inputs,
   chips and buttons keep their lines. The neutral grey holds on light and dark themes. */
@supports not (color: color-mix(in srgb, red 50%, blue)) {
  :host, :host([data-appearance="glass"]) {
    --lc-muted: var(--lightcompanion-muted, var(--secondary-text-color, #727272));
    --lc-line: var(--lightcompanion-line, rgba(127, 127, 127, .3));
    --lc-control-line: var(--lightcompanion-control-line, rgba(127, 127, 127, .55));
    --lc-field: var(--lightcompanion-field, rgba(127, 127, 127, .14));
    --lc-hover: var(--lightcompanion-hover, rgba(127, 127, 127, .24));
    --lc-press: var(--lightcompanion-press, rgba(127, 127, 127, .34));
    --lc-focus: var(--lightcompanion-focus, var(--lc-text));
    --lc-off: var(--lightcompanion-off, rgba(127, 127, 127, .8));
    --lc-accent-fill: var(--lightcompanion-accent-fill, rgba(255, 193, 7, .16));
    --lc-accent-line: var(--lightcompanion-accent-line, rgba(255, 193, 7, .45));
    --lc-accent-ink: var(--lightcompanion-accent-ink, var(--lc-text));
    --lc-error-fill: var(--lightcompanion-error-fill, rgba(229, 57, 53, .14));
    --lc-error-line: var(--lightcompanion-error-line, rgba(229, 57, 53, .45));
    --lc-error-ink: var(--lightcompanion-error-ink, var(--lc-text));
  }
  :host([data-appearance="glass"]) { --lc-surface: var(--lightcompanion-surface, rgba(127, 127, 127, .1)); }
}
@supports not (height: 100dvh) {
  :host { --lc-max: var(--lightcompanion-max-height, clamp(420px, calc(100vh - 150px), 580px)); }
  .fs { height: var(--vv-height, 100vh) !important; }
}

* { box-sizing: border-box; scrollbar-width: thin; scrollbar-color: var(--lc-off) transparent; }
*::-webkit-scrollbar { width: 8px; height: 8px; }
*::-webkit-scrollbar-thumb { background: var(--lc-off); border-radius: 8px; }
*::-webkit-scrollbar-track { background: transparent; }
[hidden] { display: none !important; }
svg { fill: currentColor; flex: none; }
button { font: inherit; color: inherit; cursor: pointer; }
:focus-visible { outline: 2px solid var(--lc-focus); outline-offset: 2px; }

/* tooltips: app-styled, label tier (delayed), hover-capable devices only */
[data-tip] { position: relative; }
@media (hover: hover) {
  [data-tip]::after {
    content: attr(data-tip); position: absolute; z-index: 20; right: 0; top: calc(100% + 6px);
    background: linear-gradient(var(--lc-hover), var(--lc-hover)), var(--lc-sheet); color: var(--lc-text); border: 1px solid var(--lc-control-line);
    font-size: 12px; font-weight: 400; line-height: 1; padding: 6px 8px; border-radius: 6px; white-space: nowrap;
    opacity: 0; visibility: hidden; pointer-events: none; transition: opacity .12s ease 0s;
  }
  [data-tip].tip-up::after { top: auto; bottom: calc(100% + 6px); }
  [data-tip].tip-c::after { right: auto; left: 50%; transform: translateX(-50%); }
  [data-tip].tip-l::after { right: auto; left: 0; }
  [data-tip]:hover::after, [data-tip]:focus-visible::after { opacity: 1; visibility: visible; transition-delay: .5s; }
}

/* layout: the header (orb, room, lights on, status) and the chat. The card is as high as its
   content up to --lc-max; from there on the message list scrolls. */
ha-card { display: flex; flex-direction: column; flex: 0 1 auto; min-height: 0; max-height: var(--lc-max); overflow: hidden; position: relative; isolation: isolate; color: var(--lc-text); }
:host([fill]) ha-card { flex: 1 1 auto; max-height: none; }
.side { position: relative; flex: none; display: grid; grid-template-columns: auto minmax(0, 1fr) auto;
  grid-template-areas: "orb info tools" "status status status"; align-items: center; align-content: start; column-gap: 12px; padding: 12px; }
.chat { flex: 1 1 auto; min-height: 0; min-width: 0; display: flex; flex-direction: column; }
.tools { grid-area: tools; display: flex; flex-direction: column; align-items: flex-end; gap: 4px; }
.tools .row { gap: 6px; }
.meter { font-size: 12px; line-height: 1; font-variant-numeric: tabular-nums; white-space: nowrap; padding: 2px; }
.meter.warn { color: var(--lc-accent-ink); }
.meter.bad { color: var(--lc-error-ink); }
.orbwrap { grid-area: orb; position: relative; width: 52px; aspect-ratio: 1; display: grid; place-items: center; }
.halo { position: absolute; inset: -90%; border-radius: 50%; filter: blur(28px); opacity: 0; pointer-events: none; z-index: 0;
  transition: background-color 1.2s ease, opacity 1.2s ease; }
.orb { --gs: 52px; position: relative; z-index: 1; width: 100%; height: 100%; border-radius: 50%; transition: background-color 1.2s ease, box-shadow 1.2s ease, opacity 1.2s ease, transform 1.2s ease;
  box-shadow: 0 0 calc(var(--gs) * (.22 + var(--lvl, 0) * .3)) calc(var(--gs) * (.03 + var(--lvl, 0) * .06)) color-mix(in srgb, var(--col, transparent) calc(30% + var(--lvl, 0) * 40%), transparent); }
.orb.off { box-shadow: none; }
.orb::after { content: ""; position: absolute; inset: 0; border-radius: 50%;
  background: radial-gradient(circle at 32% 26%, rgba(255,255,255,.55), rgba(255,255,255,0) 52%), radial-gradient(circle at 70% 80%, rgba(0,0,0,.22), rgba(0,0,0,0) 60%); }
.orb.running { animation: breathe 4s ease-in-out infinite; }
@keyframes breathe { 50% { transform: scale(1.045); } }
.info { grid-area: info; position: relative; z-index: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.where { font-size: 16px; font-weight: 600; line-height: 1.25; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-height: 20px; }
.sub { font-size: 14px; line-height: 1.3; color: var(--lc-muted); display: flex; align-items: center; gap: 6px; min-width: 0; white-space: nowrap; overflow: hidden; }
.sub .count { font-variant-numeric: tabular-nums; }
.sub .state { overflow: hidden; text-overflow: ellipsis; }
.dots { display: flex; gap: 6px; flex-wrap: nowrap; overflow: hidden; min-height: 10px; margin-top: 4px; }
.dot { flex: none; width: 10px; height: 10px; border-radius: 50%; border: 1.5px solid transparent; transition: background-color 1s ease, box-shadow 1s ease; cursor: default; }
.dot.off { background: transparent !important; border-color: var(--lc-off); box-shadow: none !important; }

.status { grid-area: status; position: relative; z-index: 1; display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 10px; font-size: 14px; min-width: 0; }
.status:empty { display: none; }
.status .pills { display: flex; flex-wrap: wrap; gap: 6px; min-width: 0; flex: 1 1 200px; }
.pill { max-width: 100%; border: 1px solid var(--lc-line); border-radius: var(--lc-control-radius); padding: 5px 10px; display: inline-flex; gap: 8px; align-items: center; color: var(--lc-muted); overflow-wrap: anywhere; }
.pill.warn { color: var(--lc-accent-ink); border-color: var(--lc-accent-line); }
.pill.live { color: var(--lc-text); background: var(--lc-accent-fill); border-color: var(--lc-accent-line); }
.pill.live::before { content: ""; flex: none; width: 7px; height: 7px; border-radius: 50%; background: var(--lc-accent); animation: breathe 2s ease-in-out infinite; }
.stopbtn { flex: none; min-height: 44px; padding: 0 14px; border-radius: var(--lc-control-radius); border: 1px solid var(--lc-error-line); color: var(--lc-error-ink); background: var(--lc-error-fill); font-weight: 500; display: inline-flex; align-items: center; gap: 6px; }
.stopbtn svg { width: 18px; height: 18px; }
@media (hover: hover) { .stopbtn:hover { background: color-mix(in srgb, var(--lc-error) 24%, transparent); } }
.stopbtn:active { background: color-mix(in srgb, var(--lc-error) 34%, transparent); }

.msgs { flex: 1 1 auto; min-height: 0; overflow: hidden auto; overscroll-behavior: auto; padding: 12px 12px 4px; display: flex; flex-direction: column; gap: 8px; border-top: 1px solid var(--lc-line); }
.msgs:empty { display: none; }
.msgs > * { flex: none; }
.bubble { max-width: min(86%, 72ch); padding: 9px 13px; border-radius: 14px; border: 1px solid var(--lc-line); line-height: 1.4; font-size: 15px; white-space: pre-wrap; overflow-wrap: anywhere; }
.bubble.user { align-self: flex-end; background: var(--lc-accent-fill); border-color: var(--lc-accent-line); border-bottom-right-radius: 5px; }
.bubble.bot { align-self: flex-start; background: var(--lc-field); border-bottom-left-radius: 5px; }
.bubble.err { background: var(--lc-error-fill); border-color: var(--lc-error-line); }
.bubble .tag { display: block; margin-top: 4px; font-size: 12px; color: var(--lc-muted); }
.typing span { display: inline-block; width: 6px; height: 6px; margin: 0 2px; border-radius: 50%; background: var(--lc-muted); animation: blink 1.2s infinite both; }
.typing span:nth-child(2) { animation-delay: .2s; } .typing span:nth-child(3) { animation-delay: .4s; }
@keyframes blink { 0%, 80%, 100% { opacity: .25; } 40% { opacity: 1; } }
.empty { display: flex; flex-direction: column; gap: 10px; align-items: flex-start; }
.empty .title { font-size: 14px; line-height: 1.4; color: var(--lc-muted); }
.empty .help { font-size: 14px; line-height: 1.4; max-width: 60ch; color: var(--lc-muted); display: none; }
.sugs, .quick { display: flex; flex-wrap: wrap; gap: 8px; max-width: 100%; }
.quick { align-self: flex-start; }
.chip { display: inline-flex; max-width: 100%; border: 1px solid var(--lc-control-line); background: var(--lc-field); border-radius: var(--lc-control-radius); }
.chip button { border: 0; background: none; border-radius: calc(var(--lc-control-radius) - 1px); min-height: 44px; display: inline-flex; align-items: center; justify-content: center; }
@media (hover: hover) { .chip button:hover { background: var(--lc-hover); } }
.chip button:active:not(:disabled) { background: var(--lc-press); }
.chip .sug { min-width: 44px; padding: 4px 14px; gap: 8px; font-size: 14px; line-height: 1.25; text-align: left; overflow-wrap: anywhere; }
.chip .sug svg { width: 16px; height: 16px; opacity: .75; }
.chip.fav .sug { padding-right: 6px; }
.chip .forget { flex: none; width: 44px; padding: 0; color: var(--lc-muted); }
.chip .forget svg { width: 18px; height: 18px; }
.chip .forget:disabled { opacity: .45; cursor: default; }
.quick .chip { border-color: var(--lc-accent-line); background: var(--lc-accent-fill); }

.composer { flex: none; display: flex; gap: 8px; padding: 8px 12px 12px; align-items: center; }
.composer input { flex: 1; min-width: 0; min-height: 44px; padding: 0 12px; border-radius: var(--lc-control-radius); border: 1px solid var(--lc-control-line); background: var(--lc-field); color: var(--lc-text); font: inherit; font-size: 16px; text-overflow: ellipsis; }
.composer input::placeholder { color: var(--lc-muted); opacity: 1; text-overflow: ellipsis; }
/* narrow cards (360 px phones): the whole placeholder still fits */
@container (max-width: 345px) {
  .composer { gap: 6px; padding-left: 8px; padding-right: 8px; }
  .composer input { padding: 0 10px; }
  .composer input::placeholder { font-size: 15px; }
}
.composer input:focus { outline: 2px solid var(--lc-focus); outline-offset: 1px; }
.iconbtn { width: 44px; height: 44px; flex: none; border-radius: var(--lc-control-radius); border: 1px solid var(--lc-line); background: var(--lc-field); display: grid; place-items: center; padding: 0; transition: background .2s, color .2s; }
@media (hover: hover) { .iconbtn:hover { background: var(--lc-hover); } }
.iconbtn:active:not(:disabled) { background: var(--lc-press); }
.iconbtn svg { width: 22px; height: 22px; }
.iconbtn.primary { background: var(--lc-accent-fill); border-color: var(--lc-accent-line); color: var(--lc-accent-ink); }
@media (hover: hover) { .iconbtn.primary:hover { background: color-mix(in srgb, var(--lc-accent) 28%, transparent); } }
.iconbtn.primary:active:not(:disabled) { background: color-mix(in srgb, var(--lc-accent) 38%, transparent); }
.iconbtn:disabled { opacity: .5; cursor: default; }
.iconbtn.rec { background: var(--lc-error-fill); border-color: var(--lc-error-line); color: var(--lc-error-ink); animation: breathe 1.2s ease-in-out infinite; }
.notice { padding: 10px 12px; border-radius: 10px; background: var(--lc-field); border: 1px solid var(--lc-line); font-size: 14px; line-height: 1.4; }

/* narrow: the idle state line would only be cut off next to the light count */
@container (max-width: 519.98px) {
  .sub .sep, .sub .state { display: none; }
}
/* inline keyboard on touch: the card fits the visible area, the header shrinks */
ha-card.kb .side { padding: 8px 12px; }
ha-card.kb .orbwrap { width: 36px; }
ha-card.kb .orb { --gs: 36px; }
ha-card.kb .dots, ha-card.kb .meter { display: none; }

/* wide: header column left of the chat; still only as high as the content */
@container (min-width: 700px) {
  ha-card { flex-direction: row; align-items: stretch; }
  .side { flex: 0 0 clamp(250px, 24%, 340px); padding: 16px; border-right: 1px solid var(--lc-line); }
  .msgs { border-top: 0; padding: 16px 16px 4px; }
  .composer { padding: 8px 16px 16px; }
  .tools .row { flex-direction: column; }
  .where { white-space: normal; overflow-wrap: anywhere; }
  .sub { flex-direction: column; align-items: flex-start; gap: 0; white-space: normal; }
  .sub .sep { display: none; }
  .dots { flex-wrap: wrap; }
  .status { flex-direction: column; align-items: flex-start; margin-top: 14px; }
  .status .pills { flex: none; max-width: 100%; }
}

/* full-screen chat: a modal <dialog> (top layer); .plain is the fallback without <dialog>.
   --vv-top / --vv-height follow the visual viewport, so the composer sits on the keyboard. */
.fs { position: fixed; inset: var(--vv-top, 0px) auto auto 0; z-index: 1000; width: 100%; max-width: none; height: var(--vv-height, 100dvh); max-height: none; margin: 0; padding: 0; border: 0; overflow: hidden;
  background: linear-gradient(var(--lc-sheet), var(--lc-sheet)), linear-gradient(var(--primary-background-color, #fff), var(--primary-background-color, #fff)), Canvas; color: var(--lc-text); }
.fs[open], .fs.plain { display: flex; flex-direction: column; }
.fs::backdrop { background: var(--lc-sheet, #000); }
.fs > header { flex: none; display: flex; align-items: center; gap: 8px; border-bottom: 1px solid var(--lc-line);
  padding: calc(8px + env(safe-area-inset-top, 0px)) calc(12px + env(safe-area-inset-right, 0px)) 8px calc(12px + env(safe-area-inset-left, 0px)); }
.fs .titles { flex: 1; min-width: 0; }
.fs h2 { margin: 0; font-size: 16px; font-weight: 600; line-height: 1.25; }
.fs .sub { display: block; text-overflow: ellipsis; }
.fs .chat { width: 100%; max-width: 760px; margin: 0 auto; }
.fs .msgs, .fs .msgs:empty { display: flex; border-top: 0; overscroll-behavior: contain;
  padding: 12px calc(12px + env(safe-area-inset-right, 0px)) 12px calc(12px + env(safe-area-inset-left, 0px)); }
.fs .msgs > :first-child { margin-top: auto; } /* a short chat sits above the composer */
.fs .empty .help { display: block; }
.fs .composer { border-top: 1px solid var(--lc-line);
  padding: 8px calc(12px + env(safe-area-inset-right, 0px)) calc(8px + env(safe-area-inset-bottom, 0px)) calc(12px + env(safe-area-inset-left, 0px)); }
/* the keyboard covers the home indicator: no inset above it */
.fs.kb .composer { padding-bottom: 8px; }

/* settings */
.backdrop { position: fixed; inset: 0; background: rgba(0,0,0,.5); z-index: 1000; display: grid; place-items: center; padding: 16px; }
.dialog { background: linear-gradient(var(--lc-sheet), var(--lc-sheet)), var(--primary-background-color, #fff); color: var(--lc-text); width: min(560px, 100%); max-height: min(86vh, 800px); display: flex; flex-direction: column; border: 1px solid var(--lc-line); border-radius: 14px; overflow: hidden; }
.dialog header { display: flex; align-items: center; justify-content: space-between; padding: 14px 16px; border-bottom: 1px solid var(--lc-line); }
.dialog header h2 { margin: 0; font-size: 18px; font-weight: 500; }
.dialog .body { padding: 8px 16px 16px; overflow-y: auto; display: flex; flex-direction: column; gap: 14px; }
.dialog footer { display: flex; justify-content: flex-end; gap: 8px; padding: 12px 16px; border-top: 1px solid var(--lc-line); }
.field { display: flex; flex-direction: column; gap: 4px; }
.field > label, .field > .lbl { font-size: 14px; color: var(--lc-muted); }
.field input[type=text], .field input[type=password], .field select, .dialog textarea { width: 100%; padding: 0 10px; border-radius: 10px; border: 1px solid var(--lc-control-line); background: var(--lc-field); color: var(--lc-text); font: inherit; font-size: 16px; }
.field input[type=text], .field input[type=password], .field select { min-height: 44px; }
.field option { background: var(--lc-sheet); color: var(--lc-text); }
.field .help { font-size: 12px; color: var(--lc-muted); }
.field .warn { font-size: 12px; color: var(--lc-accent-ink); }
.row { display: flex; align-items: center; gap: 10px; }
.row input[type=range] { flex: 1; min-height: 44px; accent-color: var(--lc-accent); }
.row output { min-width: 3ch; text-align: right; font-variant-numeric: tabular-nums; }
.check { display: flex; align-items: center; gap: 10px; min-height: 44px; font-size: 14px; }
.check input { width: 18px; height: 18px; accent-color: var(--lc-accent); }
.list { max-height: 190px; overflow-y: auto; border: 1px solid var(--lc-line); border-radius: 10px; padding: 4px 10px; }
.list .check small { color: var(--lc-muted); font-size: 12px; }
.notes { display: flex; flex-direction: column; gap: 10px; }
.dialog textarea { min-height: 64px; padding: 8px 10px; font-size: 14px; resize: vertical; }
.list textarea { margin: 0 0 8px; }
.btn { min-height: 44px; padding: 0 18px; border-radius: var(--lc-control-radius); border: 1px solid var(--lc-control-line); background: transparent; }
@media (hover: hover) { .btn:hover { background: var(--lc-hover); } }
.btn:active:not(:disabled) { background: var(--lc-press); }
.btn.primary { background: var(--lc-accent-fill); border-color: var(--lc-accent-line); color: var(--lc-accent-ink); }
.btn:disabled { opacity: .5; cursor: default; }
.formerr { color: var(--lc-error-ink); font-size: 14px; }
@media (prefers-reduced-motion: reduce) { * { animation: none !important; transition-duration: .01s !important; } }
`;

const ICONS = {
  gear: "M12 15.5A3.5 3.5 0 1 1 15.5 12 3.5 3.5 0 0 1 12 15.5m7.43-2.53c.04-.32.07-.64.07-.97s-.03-.66-.07-1l2.11-1.63a.5.5 0 0 0 .12-.64l-2-3.46a.5.5 0 0 0-.61-.22l-2.49 1a7.3 7.3 0 0 0-1.69-.98l-.38-2.65A.49.49 0 0 0 14 2h-4a.49.49 0 0 0-.49.42l-.38 2.65a7.3 7.3 0 0 0-1.69.98l-2.49-1a.5.5 0 0 0-.61.22l-2 3.46a.5.5 0 0 0 .12.64L4.57 11c-.04.34-.07.67-.07 1s.03.65.07.97l-2.11 1.66a.5.5 0 0 0-.12.64l2 3.46c.12.22.39.3.61.22l2.49-1c.52.4 1.08.73 1.69.98l.38 2.65c.05.24.26.42.49.42h4c.25 0 .46-.18.49-.42l.38-2.65a7.3 7.3 0 0 0 1.69-.98l2.49 1c.23.09.49 0 .61-.22l2-3.46a.5.5 0 0 0-.12-.64z",
  mic: "M12 14a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3m5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-3.08A7 7 0 0 0 19 11z",
  send: "M2.01 21 23 12 2.01 3 2 10l15 2-15 2z",
  stop: "M6 6h12v12H6z",
  close: "M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z",
  history: "M13 3a9 9 0 0 0-9 9H1l3.89 3.89.07.14L9 12H6c0-3.87 3.13-7 7-7s7 3.13 7 7-3.13 7-7 7c-1.93 0-3.68-.79-4.94-2.06l-1.42 1.42A8.95 8.95 0 0 0 13 21a9 9 0 0 0 0-18m-1 5v5l4.28 2.54.72-1.21-3.5-2.08V8z",
  fresh: "M20 2H4a2 2 0 0 0-2 2v18l4-4h14a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2m-3 9h-4v4h-2v-4H7V9h4V5h2v4h4z",
};

function icon(name) {
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  const p = document.createElementNS(NS, "path");
  p.setAttribute("d", ICONS[name]);
  svg.append(p);
  return svg;
}

/* ------------------------------------------------------------------- Card */

class LightCompanionCard extends HTMLElement {
  static getConfigElement() {
    return document.createElement(EDITOR_TAG);
  }

  static getStubConfig() {
    return {};
  }

  constructor() {
    super();
    this._config = {};
    this._hass = null;
    this._narrow = false;
    this._areas = [];
    this._areasLoaded = false;
    this._loadError = null;
    this._focus = [];
    this._quick = [];
    this._defaultArea = null;
    this._thread = [];
    this._busy = false;
    this._status = { engine: {}, planner: {} };
    this._unsub = null;
    this._subscribing = false;
    this._retryTimer = null;
    this._voice = null;
    this._lastSig = "";
    this._built = false;
    this._connected = false;
    this._desktop = false;
    this._mq = null;
    this._onMq = () => this._updateGear();
    this._sugs = null;
    this._sugTimer = null;
    this._kb = false;
    this._onVv = () => this._fitKeyboard();
    this._fs = false;
    this._onFsVv = () => this._fitFullscreen();
    this._sugError = false;
    this._voiceHinted = false;
    this.attachShadow({ mode: "open" });
  }

  setConfig(config) {
    const c = { ...(config || {}) };
    if (c.appearance !== undefined && !APPEARANCES.includes(c.appearance)) throw new Error(`appearance: use one of ${APPEARANCES.join(", ")}`);
    if (c.fullscreen !== undefined && !FULLSCREEN_MODES.includes(c.fullscreen)) throw new Error(`fullscreen: use one of ${FULLSCREEN_MODES.join(", ")}`);
    this._config = c;
    this.dataset.appearance = c.appearance || "theme";
    this._renderAll();
  }

  set hass(hass) {
    const first = !this._hass;
    const themed = this._hass?.themes !== hass?.themes || this._hass?.selectedTheme !== hass?.selectedTheme;
    this._hass = hass;
    if (!this._built) this._build();
    if (first) this._renderAll(); // labels and placeholder before the data arrives
    if (themed) requestAnimationFrame(() => this._syncTone());
    if (first || this._connChanged(hass)) {
      this._conn = hass?.connection;
      if (this._connected) this._init();
    }
    this._updateColors();
  }
  get hass() { return this._hass; }

  set narrow(v) { this._narrow = !!v; this._updateGear(); }
  get narrow() { return this._narrow; }

  getCardSize() { return this._thread.length ? 11 : 6; }

  getGridOptions() {
    return { columns: 12, rows: "auto", min_columns: 6 };
  }

  connectedCallback() {
    this._connected = true;
    if (!this._built) this._build();
    this._mq = window.matchMedia ? window.matchMedia(DESKTOP_QUERY) : null;
    this._mq?.addEventListener?.("change", this._onMq);
    this._updateGear();
    this._syncTone();
    if (this._hass) this._init();
  }

  disconnectedCallback() {
    this._connected = false;
    this._mq?.removeEventListener?.("change", this._onMq);
    this._teardown();
    this._voice?.stop?.(true);
    this._closeFullscreen();
    this._endKeyboard();
    this._closeSettings();
  }

  /* Light or dark follows from the text color: the theme does not say it reliably. */
  _syncTone() {
    if (!this._connected) return;
    const color = getComputedStyle(this).color;
    const scale = color.startsWith("color(") ? 255 : 1; // color(srgb 0..1) after a color-mix()
    const [r, g, b] = (color.match(/[\d.]+/g) || [0, 0, 0]).map((v) => Number(v) * scale);
    this.dataset.tone = 0.299 * r + 0.587 * g + 0.114 * b > 140 ? "dark" : "light";
  }

  _connChanged(hass) { return hass?.connection !== this._conn; }

  /* ---- data loading ---- */

  async _init() {
    this._teardown();
    await this._loadAreas();
    this._subscribe();
  }

  _teardown() {
    clearTimeout(this._retryTimer);
    clearTimeout(this._sugTimer);
    this._retryTimer = null;
    const u = this._unsub;
    this._unsub = null;
    this._subGen = (this._subGen || 0) + 1;
    if (u) { try { u(); } catch (_e) { /* connection gone */ } }
  }

  async _loadAreas() {
    if (!this._hass) return;
    try {
      const res = await this._hass.callWS({ type: "lightcompanion/areas" });
      this._areas = Array.isArray(res?.areas) ? res.areas : [];
      this._loadError = null;
    } catch (err) {
      this._areas = [];
      this._loadError = errorCode(err);
      this._scheduleRetry();
    }
    this._areasLoaded = true;
    try {
      const s = await this._hass.callWS({ type: "lightcompanion/settings/get" });
      this._defaultArea = s?.settings?.default_area || null;
    } catch (_e) { /* optional */ }
    await this._loadHistory();
    await this._loadSuggestions();
    this._renderAll();
  }

  /* Quick suggestions from the server: the user's favorites, then what fits the home now. */
  async _loadSuggestions() {
    clearTimeout(this._sugTimer);
    if (!this._hass || this._loadError) return;
    try {
      const lang = this._hass?.locale?.language || this._hass?.language;
      const res = await this._hass.callWS({ type: "lightcompanion/suggestions", language: lang || undefined });
      const list = Array.isArray(res?.suggestions) ? res.suggestions.filter((x) => x && typeof x.text === "string" && x.text) : [];
      this._sugs = list.length ? list : null;
    } catch (_e) { /* older backend: the static suggestions stay */ }
    if (this._connected) this._sugTimer = setTimeout(() => this._refreshSuggestions(), 5 * 60 * 1000);
  }

  async _refreshSuggestions() {
    await this._loadSuggestions();
    if (!this._thread.length && !this._busy) this._renderMessages();
  }

  /* Delete one of the user's own favorites, then ask for the current list. */
  async _forget(text, btn) {
    btn.disabled = true;
    const hadFocus = this.shadowRoot.activeElement === btn;
    try {
      await this._hass.callWS({ type: "lightcompanion/suggestions/forget", text });
      this._sugError = false;
      // Gone at once, also when the refresh below fails and keeps the old list.
      const rest = (this._sugs || []).filter((x) => x.text !== text);
      this._sugs = rest.length ? rest : null;
    } catch (err) {
      console.debug("lightcompanion: suggestion not removed", err);
      this._sugError = true;
    }
    await this._refreshSuggestions();
    if (hadFocus) this._elMsgs.querySelector(".sug")?.focus({ preventScroll: true });
  }

  /* The chat lives on the server for half an hour: bring it back after a reload. */
  async _loadHistory() {
    if (this._thread.length || !this._hass || this._loadError) return;
    try {
      const res = await this._hass.callWS({ type: "lightcompanion/history", area_id: this._hint() });
      if (this._thread.length) return;
      const turns = Array.isArray(res?.turns) ? res.turns : [];
      for (const turn of turns) {
        this._thread.push({ role: "user", text: String(turn.user || ""), err: false, tag: "" });
        this._thread.push({ role: "bot", text: String(turn.reply || "…"), err: turn.outcome === "failed", tag: turn.outcome === "applied" ? this._roomTag(turn.rooms) : "" });
      }
      const last = turns[turns.length - 1];
      this._quick = last?.outcome === "asked" && Array.isArray(last.suggestions) ? last.suggestions : [];
      if (Array.isArray(res?.areas) && res.areas.length) this._focus = res.areas;
    } catch (_e) { /* older backend: no history */ }
  }

  async _reloadHistory() {
    if (this._busy || this._reloading) return;
    this._reloading = true;
    try {
      const thread = this._thread;
      this._thread = [];
      await this._loadHistory();
      if (!this._thread.length) this._thread = thread;
      this._renderAll();
    } finally { this._reloading = false; }
  }

  _scheduleRetry() {
    clearTimeout(this._retryTimer);
    if (!this._connected) return;
    this._retryTimer = setTimeout(() => { if (this._connected) this._init(); }, 10000);
  }

  async _subscribe() {
    if (!this._hass?.connection || !this._connected || this._loadError) return;
    const gen = this._subGen;
    try {
      const unsub = await this._hass.connection.subscribeMessage((msg) => {
        this._status = { engine: msg?.engine || {}, planner: msg?.planner || {} };
        this._renderStatus();
        // A wish spoken in the app's Assist dialog lands in the same chat: show it here.
        if (this._appVoiceAt && Date.now() - this._appVoiceAt < 5 * 60 * 1000) this._reloadHistory();
      }, { type: "lightcompanion/subscribe" });
      if (gen !== this._subGen || !this._connected) { unsub(); return; }
      this._unsub = unsub;
    } catch (err) {
      this._loadError = errorCode(err);
      this._renderAll();
      this._scheduleRetry();
    }
  }

  /* There is no room picker: the AI works the rooms out. The card only passes the room it
     sits in (card config, else the default room) as a hint. */
  _hint() {
    const ids = this._areas.map((a) => a.area_id);
    const want = this._config.area || this._defaultArea;
    return want && ids.includes(want) ? want : null;
  }

  /* Rooms the orb shows: the ones the chat last acted on, else the card's room, else the
     rooms where something runs; none of these means the whole home. */
  _focusAreas() {
    const ids = this._areas.map((a) => a.area_id);
    const focus = this._focus.filter((a) => ids.includes(a));
    if (focus.length) return focus;
    const hint = this._hint();
    if (hint) return [hint];
    return ids.filter((a) => this._status.engine?.[a]?.active);
  }

  _areaName(areaId) { return this._areas.find((a) => a.area_id === areaId)?.name || areaId; }

  _roomTag(areaIds) {
    const names = (areaIds || []).filter((a) => this._areas.some((x) => x.area_id === a)).map((a) => this._areaName(a));
    return names.length ? `→ ${names.join(", ")}` : "";
  }

  _selLights() {
    const focus = this._focusAreas();
    return this._areas.filter((a) => !focus.length || focus.includes(a.area_id)).flatMap((a) => a.lights || []).filter((l) => !l.excluded);
  }

  /* Rooms where Light Companion plays something, the rooms in focus first. */
  _activeAreas() {
    const focus = this._focusAreas();
    const active = this._areas.map((a) => a.area_id).filter((a) => this._status.engine?.[a]?.active);
    return [...active.filter((a) => focus.includes(a)), ...active.filter((a) => !focus.includes(a))];
  }

  /* ---- build DOM once ---- */

  _build() {
    this._built = true;
    const root = this.shadowRoot;
    root.append(h("style", { text: STYLE }));

    this._elWhere = h("div", { class: "where" });
    this._elCount = h("span", { class: "count" });
    this._elSep = h("span", { class: "sep", "aria-hidden": "true", text: "·" });
    this._elState = h("span", { class: "state" });
    this._elDots = h("div", { class: "dots" });
    const info = h("div", { class: "info" }, this._elWhere, h("div", { class: "sub" }, this._elCount, this._elSep, this._elState), this._elDots);
    this._elNew = h("button", { class: "iconbtn newchat", type: "button", hidden: true, onclick: () => this._newChat() }, icon("fresh"));
    this._elGear = h("button", { class: "iconbtn gear-btn", type: "button", hidden: true, onclick: () => this._openSettings() }, icon("gear"));
    this._elMeter = h("div", { class: "meter", hidden: true });
    const tools = h("div", { class: "tools" }, h("div", { class: "row" }, this._elNew, this._elGear), this._elMeter);
    this._elHalo = h("div", { class: "halo" });
    this._elOrb = h("div", { class: "orb", role: "img" });
    const orbwrap = h("div", { class: "orbwrap" }, this._elHalo, this._elOrb);
    this._elStatus = h("div", { class: "status", "aria-live": "polite" });
    const side = h("div", { class: "side" }, orbwrap, info, tools, this._elStatus);

    this._elMsgs = h("div", { class: "msgs", role: "log", "aria-live": "polite" });

    this._elInput = h("input", { type: "text", enterkeyhint: "send", autocomplete: "off", autocapitalize: "sentences",
      onfocus: () => this._startKeyboard(), onblur: () => setTimeout(() => { if (this.shadowRoot.activeElement !== this._elInput) this._endKeyboard(); }, 200) });
    this._elMic = h("button", { class: "iconbtn tip-up", type: "button", onclick: () => this._toggleVoice() }, icon("mic"));
    this._elSend = h("button", { class: "iconbtn primary tip-up", type: "submit",
      onmousedown: (e) => e.preventDefault() }, icon("send")); // the field keeps the focus, the keyboard stays open
    // mousedown would focus the inline field; the click that follows opens the full-screen chat
    // and focuses the field there, inside the same user gesture, so the keyboard opens with it.
    this._elForm = h("form", { class: "composer",
      onmousedown: (e) => { if (this._opensFullscreen(e)) e.preventDefault(); },
      onclick: (e) => { if (this._opensFullscreen(e)) this._openFullscreen(); },
      onsubmit: (e) => { e.preventDefault(); this._send(this._elInput.value); } }, this._elInput, this._elMic, this._elSend);

    this._elChat = h("div", { class: "chat" }, this._elMsgs, this._elForm);
    this._elCard = h("ha-card", {}, side, this._elChat);
    this._elModal = h("div", {});

    this._elFsCount = h("div", { class: "sub" });
    this._elFsNew = h("button", { class: "iconbtn", type: "button", hidden: true, onclick: () => this._newChat() }, icon("fresh"));
    this._elFsClose = h("button", { class: "iconbtn", type: "button", onclick: () => this._closeFullscreen() }, icon("close"));
    const header = h("header", {}, h("div", { class: "titles" }, h("h2", { text: "Light Companion" }), this._elFsCount), this._elFsNew, this._elFsClose);
    this._fsNative = typeof window.HTMLDialogElement === "function" && typeof HTMLDialogElement.prototype.showModal === "function";
    this._elFs = this._fsNative
      ? h("dialog", { class: "fs", "aria-label": "Light Companion", onclose: () => this._closeFullscreen() }, header)
      : h("div", { class: "fs plain", role: "dialog", "aria-modal": "true", "aria-label": "Light Companion", hidden: true, onkeydown: (e) => this._fsKey(e) }, header);
    root.append(this._elCard, this._elModal, this._elFs);
  }

  _renderAll() {
    if (!this._built) return;
    const t = makeT(this._hass);
    this._elInput.placeholder = this._placeholder();
    this._elInput.setAttribute("aria-label", this._placeholder());
    this._elMic.setAttribute("aria-label", this._voice ? t("micStop") : t("mic"));
    this._elMic.dataset.tip = this._voice ? t("micStop") : t("mic");
    this._elMic.setAttribute("aria-pressed", String(!!this._voice));
    this._elSend.setAttribute("aria-label", t("send"));
    this._elSend.dataset.tip = t("send");
    this._elGear.setAttribute("aria-label", t("settings"));
    this._elGear.dataset.tip = t("settings");
    this._elNew.setAttribute("aria-label", t("newChat"));
    this._elNew.dataset.tip = t("newChat");
    for (const [el, key] of [[this._elFsNew, "newChat"], [this._elFsClose, "closeChat"]]) {
      el.setAttribute("aria-label", t(key));
      el.dataset.tip = t(key);
    }

    this._syncTone();
    this._updateGear();
    this._renderMessages();
    this._renderStatus();
    this._lastSig = "";
    this._updateColors();
    this._updateComposer();
  }

  _updateGear() {
    if (!this._built) return;
    const desktop = !!this._mq?.matches && !this._narrow;
    this._elGear.hidden = !desktop;
    if (!desktop && this._modalEl) this._closeSettings();
  }

  _placeholder() {
    const t = makeT(this._hass);
    return this._voice ? t("listening") : t("placeholder");
  }

  _updateComposer() {
    this._elSend.disabled = this._busy || !this._areas.length;
    this._elInput.disabled = !this._areas.length;
  }

  /* ---- phone keyboard ---- */

  _touch() { return !!window.matchMedia?.("(pointer: coarse)").matches; }

  /* The keyboard is up when the visual viewport is clearly lower than the tallest one seen at
     this width. A rotation or a pinch zoom changes the width too and starts the measure over;
     the keyboard never changes the width. */
  _vvStart() {
    const vv = window.visualViewport;
    this._vvWidth = vv ? vv.width : window.innerWidth;
    this._vvTall = vv ? vv.height : window.innerHeight;
    this._vvUp = false;
    this._vvLow = null;
  }

  _keyboardUp(vv) {
    if (Math.abs(vv.width - this._vvWidth) > 1) {
      // New width: the old height says nothing. A keyboard that was up stays up until the
      // height grows again from this one.
      this._vvWidth = vv.width;
      this._vvTall = vv.height;
      this._vvLow = this._vvUp ? vv.height : null;
      return this._vvUp;
    }
    if (this._vvLow !== null && vv.height - this._vvLow >= KEYBOARD_MIN) this._vvLow = null;
    this._vvTall = Math.max(this._vvTall, vv.height);
    this._vvUp = this._vvLow !== null || this._vvTall - vv.height >= KEYBOARD_MIN;
    return this._vvUp;
  }

  /* Inline use on a touch device (tablets, fullscreen: never): the open keyboard leaves little
     room, so the card gets a lower maximum height and the composer is brought into view once
     per keyboard opening. Only a resize of the visual viewport counts; scrolling is the user's. */
  _startKeyboard() {
    const vv = window.visualViewport;
    if (!vv || this._fs || !this._touch() || this._kbListen) return;
    this._kbListen = true;
    this._vvStart();
    this._kbSeen = false;
    vv.addEventListener("resize", this._onVv);
  }

  _endKeyboard() {
    clearTimeout(this._kbTimer);
    if (this._kbListen) window.visualViewport?.removeEventListener("resize", this._onVv);
    this._kbListen = false;
    this._setKb(null);
  }

  /* Limit the inline card to `max` px, or lift the limit (null). Keeps the log at its end. */
  _setKb(max) {
    if (max === null && !this._kb) return;
    const end = atEnd(this._elMsgs);
    this._kb = max !== null;
    this._elCard.classList.toggle("kb", this._kb);
    this._elCard.style.maxHeight = this._kb ? `${max}px` : "";
    if (end) this._elMsgs.scrollTop = this._elMsgs.scrollHeight;
  }

  _fitKeyboard() {
    const vv = window.visualViewport;
    if (!vv || !this._kbListen) return;
    clearTimeout(this._kbTimer);
    if (!this._keyboardUp(vv)) { this._kbSeen = false; this._setKb(null); return; }
    const root = getComputedStyle(document.documentElement);
    const header = (parseFloat(root.getPropertyValue("--header-height")) || 56) + 8;
    const limit = parseFloat(getComputedStyle(this._elCard).maxHeight);
    const avail = Math.max(240, Math.round(vv.height - header));
    if (this._kb || !(limit <= avail)) this._setKb(avail);
    if (this._kbSeen) return;
    // Some keyboards slide in over several resize events: wait for the last one.
    this._kbTimer = setTimeout(() => {
      this._kbSeen = true;
      this._elForm.scrollIntoView({ block: "nearest" });
    }, 120);
  }

  /* ---- full-screen chat ---- */

  _wantsFullscreen() {
    const mode = this._config.fullscreen || "auto";
    return mode === "always" || (mode === "auto" && !!window.matchMedia?.(PHONE_QUERY).matches);
  }

  /* A tap on the composer, except on its buttons (voice and send work inline). */
  _opensFullscreen(e) {
    return !this._fs && !this._elInput.disabled && !e.target.closest("button") && this._wantsFullscreen();
  }

  /* The one real chat (list and composer) moves into the dialog and back, so the text being
     typed, the conversation and a running voice input all survive. */
  _moveChat(target) {
    const end = atEnd(this._elMsgs);
    const top = this._elMsgs.scrollTop;
    target.append(this._elChat);
    this._elMsgs.scrollTop = end ? this._elMsgs.scrollHeight : top;
  }

  _openFullscreen() {
    // A late voice failure can arrive after the card left the page: nothing to open then.
    if (this._fs || !this.isConnected) return;
    this._endKeyboard();
    this._syncTone();
    const height = this._elCard.getBoundingClientRect().height;
    this._elFs.hidden = false;
    if (this._fsNative) {
      try { this._elFs.showModal(); } catch (_e) { return; }
    }
    // The inline card keeps its size behind the dialog: the page must not jump.
    this._elCard.style.height = `${height}px`;
    this._fs = true;
    this._vvStart();
    this._moveChat(this._elFs);
    this._fitFullscreen();
    window.visualViewport?.addEventListener("resize", this._onFsVv);
    this._elInput.focus({ preventScroll: true });
  }

  _closeFullscreen() {
    if (!this._fs) return;
    this._fs = false;
    clearTimeout(this._fsTimer);
    window.visualViewport?.removeEventListener("resize", this._onFsVv);
    this._elCard.style.height = "";
    this._moveChat(this._elCard);
    this._elFs.classList.remove("kb");
    if (this._fsNative) { if (this._elFs.open) this._elFs.close(); }
    else this._elFs.hidden = true;
  }

  _fitFullscreen() {
    this._placeFullscreen();
    // iOS settles the offset a moment after the last resize event.
    clearTimeout(this._fsTimer);
    this._fsTimer = setTimeout(() => this._placeFullscreen(), 300);
  }

  _placeFullscreen() {
    const vv = window.visualViewport;
    if (!vv || !this._fs) return;
    const end = atEnd(this._elMsgs);
    this._elFs.style.setProperty("--vv-top", `${Math.max(0, vv.offsetTop)}px`);
    this._elFs.style.setProperty("--vv-height", `${vv.height}px`);
    this._elFs.classList.toggle("kb", this._keyboardUp(vv));
    if (end) this._elMsgs.scrollTop = this._elMsgs.scrollHeight;
  }

  /* Fallback without <dialog>: Escape and the focus trap by hand. */
  _fsKey(e) {
    if (e.key === "Escape") { e.stopPropagation(); this._closeFullscreen(); return; }
    if (e.key !== "Tab") return;
    const f = [...this._elFs.querySelectorAll("button, input")].filter((n) => !n.disabled && n.offsetParent !== null);
    const act = this.shadowRoot.activeElement;
    if (e.shiftKey && act === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && act === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
  }

  /* ---- colors ---- */

  _updateColors() {
    if (!this._built) return;
    const t = makeT(this._hass);
    const lights = this._selLights();
    const focus = this._focusAreas();
    const data = lights.map((l) => ({ info: l, ...lightColor(this._hass?.states?.[l.entity_id]) }));
    const states = this._hass?.states || {};
    const excluded = new Set(this._areas.flatMap((a) => a.lights || []).filter((l) => l.excluded).map((l) => l.entity_id));
    const on = countLightsOn(lights, states, excluded);
    const sig = makeLang(this._hass) + focus.join(",") + "|" + on + "|" + data.map((d) => `${d.on}${d.rgb}${d.weight.toFixed(2)}`).join(";");
    if (sig === this._lastSig) return;
    this._lastSig = sig;
    const where = !this._areas.length ? "" : focus.length ? focus.map((a) => this._areaName(a)).join(", ") : t("wholeHome");
    this._elWhere.textContent = where;
    const avg = averageColor(data);
    const col = css(avg.rgb);
    this._elOrb.style.backgroundColor = col;
    this._elOrb.style.opacity = avg.anyOn ? "1" : ".4";
    this._elOrb.style.setProperty("--col", col);
    this._elOrb.style.setProperty("--lvl", avg.level.toFixed(2));
    this._elOrb.classList.toggle("off", !avg.anyOn);
    this._elHalo.style.backgroundColor = col;
    this._elHalo.style.opacity = avg.anyOn ? String(0.22 + avg.level * 0.28) : "0";
    const count = !this._areas.length ? "" : on === 0 ? t("allOff") : on === 1 ? t("lightsOnOne") : t("lightsOnMany").replace("{n}", String(on));
    this._elCount.textContent = count;
    this._elFsCount.textContent = [where, count].filter(Boolean).join(" · ");
    this._elOrb.setAttribute("aria-label", [where, count].filter(Boolean).join(": "));
    // One dot per lamp, in step with the count: a group only shows when it is all there is.
    const lamps = data.filter((d) => !d.info.is_group);
    const dots = lamps.length ? lamps : data;
    this._elDots.hidden = dots.length > MAX_DOTS || !dots.length;
    this._elDots.replaceChildren(...dots.slice(0, MAX_DOTS).map((d) => h("span", {
      class: "dot tip-up tip-c" + (d.on ? "" : " off"),
      style: d.on ? `background-color:${css(d.rgb)};box-shadow:0 0 8px ${css(d.rgb)}` : null,
      "data-tip": d.info.name || d.info.entity_id,
      "aria-label": d.info.name || d.info.entity_id,
      role: "img",
    })));
  }

  /* ---- status ---- */

  _renderStatus() {
    if (!this._built) return;
    const t = makeT(this._hass);
    const running = this._activeAreas();
    const planner = this._status.planner || {};
    const follow = running.map((a) => planner.follow?.[a]).find(Boolean);
    const ai = planner.ai;
    const items = [];
    const active = running.length > 0;
    const focus = this._focusAreas();
    this._elOrb.classList.toggle("running", running.some((a) => !focus.length || focus.includes(a)));

    const pills = [];
    for (const area of running.slice(0, MAX_STATUS_ROOMS)) {
      const eng = this._status.engine[area];
      const pat = eng.action === "off" ? t("lightsOff") : t(`p.${eng.pattern}`) !== `p.${eng.pattern}` ? t(`p.${eng.pattern}`) : eng.pattern || "";
      let label = `${this._areaName(area)}: ${pat}`;
      if (eng.source === "music") {
        const title = planner.follow?.[area]?.track?.title;
        label += ` · ${t("sourceMusic")}${title ? ` — ${title}` : ""}`;
      }
      const end = eng.until ? Date.parse(eng.until) : NaN;
      if (!Number.isNaN(end)) label += ` · ${t("left").replace("{n}", String(Math.max(1, Math.ceil((end - Date.now()) / 60000))))}`;
      pills.push(h("span", { class: "pill live", text: label }));
    }
    if (running.length > MAX_STATUS_ROOMS) pills.push(h("span", { class: "pill", text: `+${running.length - MAX_STATUS_ROOMS}` }));
    const rl = follow && (follow.rate_limited || follow.status === "rate_limited" || follow.error === "rate_limited");
    if (rl) pills.push(h("span", { class: "pill warn", text: t("rateLimitedNote") }));
    if (pills.length) items.push(h("div", { class: "pills" }, pills));
    if (active) {
      items.push(h("button", { class: "stopbtn", type: "button", onclick: () => this._stop() }, icon("stop"), t("stop")));
    }
    this._elStatus.replaceChildren(...items);
    // Idle is a quiet line under the room name, not a pill.
    this._elState.textContent = active || !this._areas.length ? "" : t("idle");
    this._elSep.hidden = active || !this._areas.length;
    // The AI budget is a detail: it only shows up when it is nearly used.
    const share = ai && typeof ai.used === "number" && ai.limit > 0 ? ai.used / ai.limit : 0;
    this._elMeter.hidden = share < METER_FROM;
    if (share >= METER_FROM) {
      this._elMeter.textContent = `${t("aiShort")} ${ai.used}/${ai.limit}`;
      this._elMeter.className = `meter ${share >= 1 ? "bad" : "warn"}`;
      this._elMeter.dataset.tip = t("aiBudgetTip");
      this._elMeter.setAttribute("aria-label", `${t("aiBudgetTip")}: ${ai.used}/${ai.limit}`);
    }
    // The rooms the orb shows can follow from what runs: keep label and colors in step.
    this._updateColors();
  }

  async _stop() {
    for (const area of this._activeAreas()) {
      try { await this._hass.callWS({ type: "lightcompanion/stop", area_id: area }); }
      catch (err) { this._push("bot", this._errText(errorCode(err)), true); }
    }
  }

  /* ---- chat ---- */

  _push(role, text, isErr = false, tag = "") {
    this._thread.push({ role, text, err: isErr, tag });
    this._renderMessages(role === "user");
  }

  async _newChat() {
    if (this._busy) return;
    this._thread = [];
    this._quick = [];
    this._focus = [];
    this._renderAll();
    try { await this._hass.callWS({ type: "lightcompanion/reset", area_id: this._hint() }); }
    catch (_e) { /* the chat is cleared locally either way */ }
    await this._loadSuggestions();
    if (!this._thread.length) this._renderMessages();
  }

  _errText(code) {
    const t = makeT(this._hass);
    const k = `err.${code}`;
    return t(k) !== k ? t(k) : t("err.generic");
  }

  /* The log follows new messages while it is at its end, or when the user just sent one. */
  _renderMessages(toEnd = false) {
    if (!this._built) return;
    const end = toEnd || atEnd(this._elMsgs);
    const top = this._elMsgs.scrollTop;
    const t = makeT(this._hass);
    const nodes = [];
    if (this._loadError) {
      nodes.push(h("div", { class: "notice", text: this._loadError === "not_loaded" || this._loadError === "unknown_command" ? t("notLoaded") : this._errText(this._loadError) }));
    } else if (this._areasLoaded && !this._areas.length) {
      nodes.push(h("div", { class: "notice", text: t("noAreas") }));
    }
    const thread = this._thread;
    if (!thread.length && this._areas.length && !this._busy) {
      const sugs = this._sugs?.length
        ? this._sugs
        : (STRINGS[makeLang(this._hass)].suggestions || []).map((text) => ({ text, kind: "context" }));
      nodes.push(h("div", { class: "empty" },
        h("div", { class: "title", text: t("emptyHint") }),
        this._areas.length > 1 ? h("div", { class: "help", text: t("roomsHint") }) : null,
        h("div", { class: "sugs" }, sugs.slice(0, MAX_SUGGESTIONS).map((sg) => {
          const fav = sg.kind === "favorite";
          return h("div", { class: "chip" + (fav ? " fav" : "") },
            h("button", { class: "sug" + (fav ? " tip-up tip-l" : ""), type: "button", "data-tip": fav ? t("favTip") : null,
              onclick: () => this._send(sg.text) }, fav ? icon("history") : null, h("span", { text: sg.text })),
            fav ? h("button", { class: "forget tip-up", type: "button", "aria-label": `${t("forget")}: ${sg.text}`, "data-tip": t("forget"),
              onclick: (e) => this._forget(sg.text, e.currentTarget) }, icon("close")) : null);
        })),
        this._sugError ? h("div", { class: "notice", role: "status", text: t("forgetFail") }) : null));
    }
    for (const m of thread) {
      nodes.push(h("div", { class: `bubble ${m.role === "user" ? "user" : "bot"}${m.err ? " err" : ""}` },
        m.text, m.tag ? h("span", { class: "tag", text: m.tag }) : null));
    }
    if (this._busy) {
      nodes.push(h("div", { class: "bubble bot typing", role: "status", "aria-label": t("thinking") }, h("span"), h("span"), h("span")));
    } else if (this._quick.length && thread.length) {
      // Tap answers to the question the AI just asked.
      nodes.push(h("div", { class: "quick" }, this._quick.map((q) =>
        h("div", { class: "chip" }, h("button", { class: "sug", type: "button", onclick: () => this._send(q) }, h("span", { text: q }))))));
    }
    this._elNew.hidden = this._elFsNew.hidden = !thread.length;
    this._elMsgs.replaceChildren(...nodes);
    this._elMsgs.scrollTop = end ? this._elMsgs.scrollHeight : top;
    this._updateComposer();
  }

  async _send(text) {
    text = String(text || "").trim();
    if (!text || !this._areas.length || this._busy) return;
    const hint = this._hint();
    this._elInput.value = "";
    this._quick = [];
    this._sugError = false;
    this._push("user", text);
    this._busy = true;
    this._renderMessages();
    const lang = this._hass?.locale?.language || this._hass?.language;
    try {
      const res = await this._hass.callWS({ type: "lightcompanion/chat", area_id: hint || undefined, text, language: lang || undefined });
      this._busy = false;
      if (res?.error) {
        // The server reply already says what went wrong, in the user's language.
        this._push("bot", res.reply || this._errText(res.error), true);
      } else {
        // The AI chose the rooms: show them and point the orb at them.
        const applied = (res?.areas || []).filter((a) => this._areas.some((x) => x.area_id === a));
        this._quick = Array.isArray(res?.suggestions) ? res.suggestions : [];
        this._push("bot", res?.reply || "…", false, applied.length ? this._roomTag(applied) : "");
        if (applied.length) { this._focus = applied; this._renderAll(); }
        if (res?.applied) this._loadSuggestions();
      }
    } catch (err) {
      this._busy = false;
      this._push("bot", this._errText(errorCode(err)), true);
    }
    this._renderMessages();
  }

  /* ---- voice ---- */

  _toggleVoice() {
    if (this._voice) { this._voice.stop(); return; }
    this._startVoice();
  }

  _setListening(on) {
    const t = makeT(this._hass);
    this._elMic.classList.toggle("rec", on);
    this._elMic.setAttribute("aria-pressed", String(!!on));
    this._elMic.setAttribute("aria-label", on ? t("micStop") : t("mic"));
    this._elMic.dataset.tip = on ? t("micStop") : t("mic");
    this._elInput.placeholder = on ? t("listening") : this._placeholder();
  }

  /* The Home Assistant app records audio natively: its Assist dialog works even where the
     page itself may not use the microphone (plain HTTP). */
  _appAssist() {
    const ext = this._hass?.auth?.external;
    return ext && ext.config?.hasAssist && typeof ext.fireMessage === "function" ? ext : null;
  }

  _agentEntity() {
    const ents = this._hass?.entities || {};
    return Object.keys(ents).find((id) => id.startsWith("conversation.") && ents[id]?.platform === "lightcompanion") || null;
  }

  /* The Assist pipeline whose agent is Light Companion; created once (admins) from the
     preferred pipeline's speech settings. */
  async _voicePipeline() {
    const agent = this._agentEntity();
    if (!agent) return null;
    const res = await this._hass.callWS({ type: "assist_pipeline/pipeline/list" });
    const list = Array.isArray(res?.pipelines) ? res.pipelines : [];
    const own = list.find((p) => p.conversation_engine === agent);
    if (own) return own.id;
    if (!this._hass.user?.is_admin) return null;
    const base = list.find((p) => p.id === res?.preferred_pipeline) || list[0] || {};
    const lang = String(this._hass?.locale?.language || this._hass?.language || "en").split("-")[0];
    const created = await this._hass.callWS({
      type: "assist_pipeline/pipeline/create",
      name: "Light Companion",
      language: base.language || lang,
      conversation_engine: agent,
      conversation_language: base.conversation_language || base.language || lang,
      stt_engine: base.stt_engine ?? null,
      stt_language: base.stt_language ?? null,
      tts_engine: base.tts_engine ?? null,
      tts_language: base.tts_language ?? null,
      tts_voice: base.tts_voice ?? null,
      wake_word_entity: null,
      wake_word_id: null,
      prefer_local_intents: false,
    });
    return created?.id || null;
  }

  async _startAppAssist(ext) {
    const t = makeT(this._hass);
    let pipelineId = null;
    try { pipelineId = await this._voicePipeline(); } catch (err) { console.debug("lightcompanion: no voice pipeline", err); }
    if (!pipelineId) { this._push("bot", t("voiceNoPipeline"), true); return; }
    this._appVoiceAt = Date.now();
    ext.fireMessage({ type: "assist/show", payload: { pipeline_id: pipelineId, start_listening: true } });
  }

  async _startVoice() {
    const t = makeT(this._hass);
    const app = !window.isSecureContext ? this._appAssist() : null;
    if (app) { await this._startAppAssist(app); return; }
    const canAssist = window.isSecureContext && navigator.mediaDevices?.getUserMedia && window.AudioWorkletNode && this._hass?.connection?.socket;
    if (canAssist) {
      try {
        await this._startAssist();
        return;
      } catch (err) {
        console.debug("lightcompanion: Assist STT unavailable, falling back", err);
        this._voice = null;
        this._setListening(false);
      }
    }
    if (!this._startSpeech()) this._voiceUnavailable();
  }

  /* No voice path in this browser (the Home Assistant app over plain HTTP has neither the
     microphone API nor speech recognition): the keyboard's own dictation still works. */
  _voiceUnavailable() {
    if (!this.isConnected) return;
    const t = makeT(this._hass);
    const secure = window.isSecureContext;
    if (!secure && !this._touch()) { this._push("bot", t("voiceHttps"), true); return; }
    if (this._touch()) {
      if (this._wantsFullscreen()) this._openFullscreen();
      this._elInput.focus({ preventScroll: true });
      if (!this._voiceHinted) {
        this._voiceHinted = true;
        this._push("bot", secure ? t("noSpeech") : t("voiceKeyboard"));
      }
      return;
    }
    this._push("bot", secure ? t("noSpeech") : t("voiceKeyboard"), true);
  }

  async _startAssist() {
    const conn = this._hass.connection;
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
    let ctx, node, url, unsub;
    const cleanupAudio = () => {
      try { node?.disconnect(); } catch (_e) { /* noop */ }
      stream.getTracks().forEach((tr) => tr.stop());
      try { ctx?.close(); } catch (_e) { /* noop */ }
    };
    let handlerId = null;
    let queue = [];
    let audioDone = false;
    let endSent = false;
    let gotText = false;
    let settled = false;
    let safety = null;

    const sendFrame = (buf) => {
      const out = new Uint8Array(1 + (buf ? buf.byteLength : 0));
      out[0] = handlerId;
      if (buf) out.set(new Uint8Array(buf), 1);
      conn.socket.send(out);
    };
    const finish = () => {
      if (settled) return;
      settled = true;
      clearTimeout(safety);
      cleanupAudio();
      if (unsub) { try { unsub(); } catch (_e) { /* noop */ } }
      this._voice = null;
      this._setListening(false);
    };
    const endAudio = () => {
      if (audioDone) return;
      audioDone = true;
      cleanupAudio();
      if (handlerId !== null && !endSent) { endSent = true; try { sendFrame(null); } catch (_e) { /* noop */ } }
    };
    const fail = (fallback) => {
      finish();
      if (fallback && !gotText && !this._startSpeech()) this._voiceUnavailable();
    };

    this._voice = { stop: (silent) => { endAudio(); if (silent) finish(); } };
    this._setListening(true);

    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      const blob = new Blob([WORKLET_SRC], { type: "application/javascript" });
      url = URL.createObjectURL(blob);
      await ctx.audioWorklet.addModule(url);
      URL.revokeObjectURL(url);
      const source = ctx.createMediaStreamSource(stream);
      node = new AudioWorkletNode(ctx, "lc-pcm", { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1] });
      node.port.onmessage = (ev) => {
        if (audioDone) return;
        if (handlerId === null) queue.push(ev.data);
        else { try { sendFrame(ev.data); } catch (_e) { /* noop */ } }
      };
      const mute = ctx.createGain();
      mute.gain.value = 0;
      source.connect(node);
      node.connect(mute);
      mute.connect(ctx.destination);
      if (ctx.state === "suspended") await ctx.resume();
    } catch (err) {
      finish();
      throw err;
    }

    safety = setTimeout(() => endAudio(), 20000);
    try {
      unsub = await conn.subscribeMessage((ev) => {
        const d = ev?.data || {};
        switch (ev?.type) {
          case "run-start":
            handlerId = d.runner_data?.stt_binary_handler_id ?? null;
            if (handlerId === null) { fail(true); return; }
            for (const b of queue) { try { sendFrame(b); } catch (_e) { /* noop */ } }
            queue = [];
            if (audioDone && !endSent) { endSent = true; sendFrame(null); }
            break;
          case "stt-vad-end":
            endAudio();
            break;
          case "stt-end": {
            const text = d.stt_output?.text;
            gotText = !!text;
            endAudio();
            if (text) {
              this._elInput.value = text;
              this._send(text);
            }
            break;
          }
          case "error":
            endAudio();
            if (d.code === "stt-no-text-recognized") {
              this._push("bot", makeT(this._hass)("noCatch"), true);
              finish();
            } else fail(true);
            break;
          case "run-end":
            finish();
            break;
          default:
        }
      }, { type: "assist_pipeline/run", start_stage: "stt", end_stage: "stt", input: { sample_rate: 16000 } });
    } catch (err) {
      finish();
      throw err;
    }
    if (settled) { try { unsub(); } catch (_e) { /* noop */ } }
  }

  _startSpeech() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    // Without a secure context the browser refuses the microphone ("not-allowed").
    if (!SR || !window.isSecureContext) return false;
    const rec = new SR();
    rec.lang = this._hass?.locale?.language || this._hass?.language || "en";
    rec.interimResults = true;
    rec.continuous = false;
    let finalText = "";
    const done = () => { this._voice = null; this._setListening(false); };
    rec.onresult = (e) => {
      let txt = "";
      for (const r of e.results) { txt += r[0].transcript; if (r.isFinal) finalText = txt; }
      this._elInput.value = txt;
    };
    rec.onerror = (e) => {
      const blocked = e?.error === "not-allowed" || e?.error === "service-not-allowed" || e?.error === "audio-capture";
      this._voice = null;
      done();
      if (blocked) this._voiceUnavailable();
    };
    rec.onend = () => {
      const had = this._voice;
      done();
      if (had && finalText.trim()) this._send(finalText);
    };
    this._voice = { stop: () => { try { rec.stop(); } catch (_e) { /* noop */ } } };
    this._setListening(true);
    try { rec.start(); } catch (_e) { done(); return false; }
    return true;
  }

  /* ---- settings dialog (desktop only) ---- */

  async _openSettings() {
    if (this._modalEl) return;
    const t = makeT(this._hass);
    this._opener = this.shadowRoot.activeElement;
    const body = h("div", { class: "body" }, h("div", { class: "help", text: t("sLoading") }));
    const dialog = h("div", { class: "dialog", role: "dialog", "aria-modal": "true", "aria-label": t("sTitle"), tabindex: "-1" },
      h("header", {}, h("h2", { text: t("sTitle") }),
        h("button", { class: "iconbtn", type: "button", "aria-label": t("sClose"), onclick: () => this._closeSettings() }, icon("close"))),
      body);
    const backdrop = h("div", { class: "backdrop", onmousedown: (e) => { if (e.target === backdrop) this._closeSettings(); } }, dialog);
    this._modalEl = backdrop;
    this._onKey = (e) => {
      if (e.key === "Escape") { e.stopPropagation(); this._closeSettings(); return; }
      if (e.key !== "Tab") return;
      const f = [...dialog.querySelectorAll("button, input, select, textarea, [tabindex]:not([tabindex='-1'])")].filter((n) => !n.disabled && n.offsetParent !== null);
      if (!f.length) return;
      const act = this.shadowRoot.activeElement;
      if (e.shiftKey && (act === f[0] || act === dialog)) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && act === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    };
    backdrop.addEventListener("keydown", this._onKey);
    this._elModal.append(backdrop);
    dialog.focus();

    try {
      const data = await this._hass.callWS({ type: "lightcompanion/settings/get" });
      if (this._modalEl !== backdrop) return;
      dialog.replaceChildren(dialog.firstChild, ...this._settingsForm(data, dialog));
      dialog.querySelector("select, input, button.btn")?.focus();
    } catch (err) {
      body.replaceChildren(h("div", { class: "formerr", text: this._errText(errorCode(err)) }));
    }
  }

  _closeSettings() {
    if (!this._modalEl) return;
    this._modalEl.remove();
    this._modalEl = null;
    try { this._opener?.focus?.(); } catch (_e) { /* noop */ }
  }

  _settingsForm(data, dialog) {
    const t = makeT(this._hass);
    const s = data.settings || {};
    const admin = !!data.is_admin;
    const providers = (data.providers || []).map((p) => (typeof p === "string" ? { value: p } : { value: p.value ?? p.id ?? p.key, label: p.label ?? p.name }));
    const provLabel = (p) => (t(`prov.${p.value}`) !== `prov.${p.value}` ? t(`prov.${p.value}`) : p.label || p.value);
    const candidates = data.light_candidates || [];
    const states = this._hass?.states || {};
    const ids = (domain) => Object.keys(states).filter((e) => e.startsWith(domain + ".")).sort();
    const ro = !admin;
    const f = {}; // field refs

    const field = (label, control, help, warn) => h("div", { class: "field" },
      h("label", { text: label }, ), control,
      help ? h("div", { class: "help", text: help }) : null, warn ? h("div", { class: "warn", text: warn }) : null);
    const select = (opts, val) => {
      const el = h("select", { disabled: ro });
      for (const [v, l] of opts) el.append(h("option", { value: v, text: l, selected: String(v) === String(val ?? "") }));
      el.value = String(val ?? "");
      return el;
    };
    const entityOpts = (domain, cur) => {
      const list = ids(domain);
      if (cur && !list.includes(cur)) list.unshift(cur);
      return [["", t("sDefaultEntity")], ...list.map((e) => [e, states[e]?.attributes?.friendly_name || e])];
    };
    const slider = (min, max, val) => {
      const out = h("output", { text: String(val) });
      const input = h("input", { type: "range", min, max, step: 1, value: val, disabled: ro, oninput: () => { out.textContent = input.value; } });
      return { input, wrap: h("div", { class: "row" }, input, out) };
    };

    f.provider = select(providers.map((p) => [p.value, provLabel(p)]), s.llm_provider);
    f.model = h("input", { type: "text", value: s.model || "", disabled: ro, autocomplete: "off" });
    f.key = h("input", { type: "password", value: "", placeholder: s.has_api_key ? t("sApiKeySaved") : "", disabled: ro, autocomplete: "new-password" });
    f.aiTask = select(entityOpts("ai_task", s.ai_task_entity), s.ai_task_entity);
    f.conv = select(entityOpts("conversation", s.conversation_agent), s.conversation_agent);
    const calls = slider(5, 200, s.ai_calls_per_hour ?? 50);
    const rate = slider(1, 10, s.light_rate ?? 4);
    f.calls = calls.input; f.rate = rate.input;
    f.strobe = h("input", { type: "checkbox", checked: !!s.allow_strobe, disabled: ro });
    f.keywords = h("input", { type: "text", value: (s.exclude_keywords || []).join(", "), disabled: ro, autocomplete: "off" });
    f.panel = h("input", { type: "checkbox", checked: !!s.show_panel, disabled: ro });
    f.defArea = select([["", t("sNone")], ...this._areas.map((a) => [a.area_id, a.name || a.area_id])], s.default_area);

    const players = ids("media_player");
    f.players = {};
    const playerRows = this._areas.map((a) => {
      const cur = (s.player_overrides || {})[a.area_id] || "";
      const list = cur && !players.includes(cur) ? [cur, ...players] : players;
      f.players[a.area_id] = select([["", t("sAuto")], ...list.map((e) => [e, states[e]?.attributes?.friendly_name || e])], cur);
      return field(a.name || a.area_id, f.players[a.area_id]);
    });

    const explicit = new Set(s.excluded_lights || []);
    const kw = () => f.keywords.value.split(",").map((x) => x.trim().toLowerCase()).filter(Boolean);
    f.lightBoxes = [];
    const lightRows = candidates.map((c) => {
      const box = h("input", { type: "checkbox", checked: explicit.has(c.entity_id), disabled: ro });
      const note = h("small", {});
      f.lightBoxes.push({ id: c.entity_id, box, note, hay: `${c.name || ""} ${c.area || ""}`.toLowerCase() });
      return h("label", { class: "check" }, box, h("span", {}, c.name || c.entity_id, " ", h("small", { text: c.area ? `· ${c.area}` : "" }), " ", note));
    });
    const refreshKw = () => {
      const words = kw();
      for (const lb of f.lightBoxes) {
        const hit = words.some((w) => lb.hay.includes(w));
        lb.hit = hit;
        if (hit) { lb.box.checked = true; lb.box.disabled = true; lb.note.textContent = `(${t("sKeyword")})`; }
        else { lb.box.disabled = ro; lb.note.textContent = ""; }
      }
    };
    f.keywords.addEventListener("input", refreshKw);
    refreshKw();

    const special = s.special_lights || {};
    f.special = [];
    const specialRows = candidates.flatMap((c) => {
      const on = Object.prototype.hasOwnProperty.call(special, c.entity_id);
      const note = h("textarea", { maxlength: 600, placeholder: t("sSpecialNote"), "aria-label": `${c.name || c.entity_id}: ${t("sSpecialNote")}`, disabled: ro, hidden: !on });
      note.value = special[c.entity_id] || "";
      const box = h("input", { type: "checkbox", checked: on, disabled: ro, onchange: () => { note.hidden = !box.checked; if (box.checked) note.focus(); } });
      f.special.push({ id: c.entity_id, box, note });
      return [h("label", { class: "check" }, box, h("span", {}, c.name || c.entity_id, " ", h("small", { text: c.area ? `· ${c.area}` : "" }))), note];
    });

    const notes = s.room_notes || {};
    f.roomNotes = {};
    const noteRows = this._areas.map((a) => {
      const area = h("textarea", { maxlength: 400, rows: 2, placeholder: t("sRoomNote"), disabled: ro });
      area.value = notes[a.area_id] || "";
      f.roomNotes[a.area_id] = area;
      return h("div", { class: "field" }, h("label", { text: a.name || a.area_id }), area);
    });

    f.layout = h("textarea", { maxlength: 3000, rows: 5, placeholder: t("sLayoutPh"), "aria-label": t("sLayout"), disabled: ro });
    f.layout.value = s.home_layout || "";

    const providerFields = h("div", { class: "field-group", style: "display:flex;flex-direction:column;gap:14px" });
    const fModel = field(t("sModel"), f.model);
    const fKey = field(t("sApiKey"), f.key, t("sApiKeyHelp"));
    const fAi = field(t("sAiTask"), f.aiTask);
    const fConv = field(t("sConversation"), f.conv);
    providerFields.append(fAi, fConv, fModel, fKey);
    const syncProvider = () => {
      const p = f.provider.value;
      fAi.hidden = p !== "ai_task";
      fConv.hidden = p !== "conversation";
      fModel.hidden = fKey.hidden = !["openai", "anthropic", "google"].includes(p);
    };
    f.provider.addEventListener("change", syncProvider);
    syncProvider();

    const checkRow = (box, label) => h("label", { class: "check" }, box, h("span", { text: label }));
    const err = h("div", { class: "formerr", role: "alert" });

    const bodyEl = h("div", { class: "body" },
      ro ? h("div", { class: "notice", style: "margin:0", text: t("sReadOnly") }) : null,
      field(t("sProvider"), f.provider),
      providerFields,
      field(t("sCalls"), calls.wrap),
      field(t("sRate"), rate.wrap),
      h("div", { class: "field" }, checkRow(f.strobe, t("sStrobe")), h("div", { class: "warn", text: t("sStrobeWarn") })),
      h("div", { class: "field" }, h("span", { class: "lbl", text: t("sExcluded") }), h("div", { class: "list" }, lightRows), h("div", { class: "help", text: t("sExcludedHelp") })),
      field(t("sKeywords"), f.keywords, t("sKeywordsHelp")),
      h("div", { class: "field" }, h("span", { class: "lbl", text: t("sSpecial") }), h("div", { class: "list" }, specialRows), h("div", { class: "help", text: t("sSpecialHelp") })),
      h("div", { class: "field" }, h("span", { class: "lbl", text: t("sRoomNotes") }), h("div", { class: "help", text: t("sRoomNotesHelp") }), h("div", { class: "notes" }, noteRows)),
      h("div", { class: "field" }, h("span", { class: "lbl", text: t("sLayout") }), h("div", { class: "help", text: t("sLayoutHelp") }), h("div", { class: "notes" }, f.layout)),
      h("div", { class: "field" }, h("span", { class: "lbl", text: t("sPlayers") }), playerRows),
      field(t("sDefaultArea"), f.defArea),
      h("div", { class: "field" }, checkRow(f.panel, t("sPanel"))),
      err,
    );

    const save = h("button", { class: "btn primary", type: "button", disabled: ro, onclick: async () => {
      const next = {
        llm_provider: f.provider.value,
        ai_task_entity: f.aiTask.value || null,
        conversation_agent: f.conv.value || null,
        model: f.model.value.trim() || null,
        ai_calls_per_hour: Number(f.calls.value),
        light_rate: Number(f.rate.value),
        allow_strobe: f.strobe.checked,
        exclude_keywords: kw(),
        default_area: f.defArea.value || null,
        show_panel: f.panel.checked,
        excluded_lights: f.lightBoxes.filter((lb) => lb.box.checked && !lb.hit).map((lb) => lb.id),
        player_overrides: Object.fromEntries(Object.entries(f.players).filter(([, el]) => el.value).map(([k, el]) => [k, el.value])),
        special_lights: Object.fromEntries(f.special.filter((x) => x.box.checked).map((x) => [x.id, x.note.value.trim()])),
        room_notes: Object.fromEntries(Object.entries(f.roomNotes).map(([k, el]) => [k, el.value.trim()]).filter(([, v]) => v)),
        home_layout: f.layout.value.trim(),
      };
      const sortedObj = (o) => JSON.stringify(Object.entries(o || {}).sort(([a], [b]) => a.localeCompare(b)));
      const norm = (v) => JSON.stringify(Array.isArray(v) ? [...v].sort() : v ?? null);
      const changed = {};
      for (const [k, v] of Object.entries(next)) {
        let before = s[k];
        if (k === "player_overrides") before = s[k] || {};
        if (k === "model" || k === "ai_task_entity" || k === "conversation_agent" || k === "default_area") before = s[k] || null;
        if (k === "home_layout") before = s[k] || "";
        if (k === "special_lights" || k === "room_notes") { if (sortedObj(v) !== sortedObj(before)) changed[k] = v; continue; }
        if (k === "player_overrides" ? JSON.stringify(v) !== JSON.stringify(before) : norm(v) !== norm(before)) changed[k] = v;
      }
      if (f.key.value) changed.api_key = f.key.value;
      if (!Object.keys(changed).length) { this._closeSettings(); return; }
      save.disabled = true; save.textContent = t("sSaving"); err.textContent = "";
      try {
        await this._hass.callWS({ type: "lightcompanion/settings/set", options: changed });
        f.key.value = "";
        this._closeSettings();
        this._push("bot", t("sSaved"));
        setTimeout(() => { if (this._connected) this._init(); }, 3000);
      } catch (e) {
        save.disabled = false; save.textContent = t("sSave");
        err.textContent = `${t("sFail")}: ${e?.message || errorCode(e)}`;
      }
    } }, t("sSave"));

    return [bodyEl, h("footer", {}, h("button", { class: "btn", type: "button", onclick: () => this._closeSettings() }, t(ro ? "sClose" : "sCancel")), ro ? null : save)];
  }
}

function makeLang(hass) {
  const lang = String(hass?.locale?.language || hass?.language || "en").toLowerCase();
  return lang.startsWith("de") ? "de" : "en";
}

/* ----------------------------------------------------------------- Editor */

class LightCompanionCardEditor extends HTMLElement {
  constructor() {
    super();
    this._config = {};
    this._hass = null;
    this._areas = null;
    this.attachShadow({ mode: "open" });
  }

  setConfig(config) { this._config = { ...(config || {}) }; this._render(); }

  set hass(hass) {
    const first = !this._hass;
    this._hass = hass;
    if (first) this._load();
  }

  async _load() {
    try {
      const res = await this._hass.callWS({ type: "lightcompanion/areas" });
      this._areas = res?.areas || [];
    } catch (_e) {
      this._areas = [];
    }
    this._render();
  }

  _changed(key, value) {
    const config = { ...this._config };
    if (value) config[key] = value; else delete config[key];
    this._config = config;
    this.dispatchEvent(new CustomEvent("config-changed", { detail: { config }, bubbles: true, composed: true }));
  }

  _render() {
    const t = makeT(this._hass);
    const root = this.shadowRoot;
    const style = h("style", { text: `
      :host { display: block; --lc-text: var(--primary-text-color, #212121); }
      .f + .f { margin-top: 16px; }
      label { display: block; font-size: 14px; margin-bottom: 4px; }
      select, input { width: 100%; box-sizing: border-box; min-height: 44px; padding: 0 10px; border-radius: 10px; border: 1px solid color-mix(in srgb, var(--lc-text) 30%, transparent); background: color-mix(in srgb, var(--lc-text) 8%, transparent); color: var(--lc-text); font: inherit; }
      option { background: var(--card-background-color); color: var(--lc-text); }
      select:focus-visible, input:focus-visible { outline: 2px solid var(--lc-text); outline-offset: 2px; }` });
    let control;
    if (this._areas && this._areas.length) {
      control = h("select", { onchange: (e) => this._changed("area", e.target.value) },
        h("option", { value: "", text: t("eAuto") }),
        ...this._areas.map((a) => h("option", { value: a.area_id, text: a.name || a.area_id, selected: a.area_id === this._config.area })));
      control.value = this._config.area || "";
    } else {
      control = h("input", { type: "text", value: this._config.area || "", placeholder: "area_id", onchange: (e) => this._changed("area", e.target.value.trim()) });
    }
    // The first option is the default and stays out of the config.
    const choice = (key, options) => {
      const el = h("select", { onchange: (e) => this._changed(key, e.target.value === options[0][0] ? "" : e.target.value) },
        ...options.map(([value, label]) => h("option", { value, text: t(label) })));
      el.value = this._config[key] || options[0][0];
      return el;
    };
    const field = (id, label, el) => { el.id = id; return h("div", { class: "f" }, h("label", { for: id, text: t(label) }), el); };
    root.replaceChildren(style,
      field("area", "eArea", control),
      field("appearance", "eAppearance", choice("appearance", [["theme", "eTheme"], ["glass", "eGlass"]])),
      field("fullscreen", "eFullscreen", choice("fullscreen", [["auto", "eFsAuto"], ["always", "eFsAlways"], ["never", "eFsNever"]])));
  }
}

function registerElements() {
  if (!customElements.get(CARD_TAG)) customElements.define(CARD_TAG, LightCompanionCard);
  if (!customElements.get(EDITOR_TAG)) customElements.define(EDITOR_TAG, LightCompanionCardEditor);
}

registerElements();

// This module loads early (extra_js_url). On mobile HA swaps window.customElements for a
// scoped-registry polyfill afterwards, which does not see the define above, so Lovelace shows
// "Custom element doesn't exist". Re-register while the frontend boots.
const REGISTER_WATCH_MS = 30000;
const registerWatch = setInterval(() => {
  try {
    registerElements();
  } catch (err) {
    console.warn("Light Companion: card registration failed", err);
  }
}, 250);
setTimeout(() => clearInterval(registerWatch), REGISTER_WATCH_MS);

window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === CARD_TAG)) {
  window.customCards.push({
    type: CARD_TAG,
    name: "Light Companion",
    description: "Chat or voice control for room lighting effects, with a live average-color glow.",
    preview: true,
  });
}
