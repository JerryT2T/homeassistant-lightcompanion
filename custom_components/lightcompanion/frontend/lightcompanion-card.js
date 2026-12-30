/* Light Companion card — plain ES module Web Component, no build step, no dependencies. */

const CARD_TAG = "lightcompanion-card";
const EDITOR_TAG = "lightcompanion-card-editor";
const DESKTOP_QUERY = "(min-width: 870px) and (hover: hover) and (pointer: fine)";
const MAX_DOTS = 36; // per-light dots are hidden when the view covers more lights
const MAX_STATUS_ROOMS = 3;
const MAX_SUGGESTIONS = 4; // a narrow card shows three of them
const MAX_SWATCHES = 5; // colors drawn for one look
const MAX_NAME = 16; // a longer first name does not fit the greeting
const RISE_MS = 220; // how long a new message takes to slide in (the "rise" animation)
const METER_FROM = 0.8; // the AI budget is only worth showing when it runs out
const CHAT_MEMORY_MS = 30 * 60 * 1000; // the server forgets a chat after half an hour without a turn
const SHORT_FIELD = 304; // px: a composer narrower than this has no room for the full placeholder
const PHONE_QUERY = "(pointer: coarse) and (max-width: 699.98px)";
const APPEARANCES = ["theme", "glass"];
const FULLSCREEN_MODES = ["auto", "always", "never"];
const KEYBOARD_MIN = 120; // px the visual viewport loses when an on-screen keyboard opens
const NO_RETRY = new Set(["rate_limited", "not_configured", "not_loaded", "no_lights", "unknown_area"]); // sending again changes nothing
const FALLBACK_KEYS = ["cozy", "bright", "party", "all_off"]; // icons of the built-in suggestions

/* ------------------------------------------------------------------ i18n */

const STRINGS = {
  en: {
    placeholder: "What should the light do?",
    placeholderShort: "Your wish…",
    roomsHint: "Just say it: rooms, floors, lamps, a mood, a duration. I ask if something is unclear.",
    newChat: "New chat",
    wholeHome: "Whole home",
    left: "{n} min left",
    leftH: "{n} h left",
    lightsOff: "Lights off",
    stopped: "Effect stopped",
    stopAll: "Stop all",
    more: "+{n} more",
    lamps: "Lights",
    lampOn: "On",
    lampOff: "Off",
    lampGone: "Unavailable",
    helloMorning: "Good morning",
    helloDay: "Hello",
    helloEvening: "Good evening",
    retry: "Try again",
    brighter: "A bit brighter",
    dimmer: "A bit dimmer",
    warmer: "A bit warmer",
    reset: "Reset",
    resetTip: "Back to the lights before Light Companion",
    resetDone: "Done — the lights are back to how they were before.",
    resetNone: "Nothing from Light Companion is running there any more.",
    send: "Send",
    mic: "Voice input",
    micStop: "Stop listening",
    stop: "Stop effect",
    settings: "Settings",
    listening: "Listening…",
    noSpeech: "Voice input is not available in this browser.",
    noCatch: "I did not catch that, please try again.",
    sourceMusic: "Music",
    aiShort: "AI",
    aiBudgetTip: "AI calls this hour",
    favTip: "You use this often",
    voiceKeyboard: "Voice input needs a secure (HTTPS) connection here. Tap the microphone on your keyboard to dictate instead.",
    voiceHttps: "The browser blocks the microphone on this plain HTTP address. Open Home Assistant through its HTTPS address (e.g. your Home Assistant Cloud link) to talk to the lights.",
    voiceNoPipeline: "Voice needs an Assist pipeline with Light Companion. An administrator opens the card once to set it up.",
    rateLimitedNote: "AI limit reached — the current effect keeps running",
    notLoaded: "Light Companion is not loaded. Check Settings → Devices & services → Light Companion.",
    noAreas: "No room with lights found.",
    emptyHint: "Tell me what the light should do, and where.",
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
    secAi: "AI",
    secLights: "Lights",
    secRooms: "Rooms",
    secMusic: "Music",
    secDisplay: "Display",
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
    placeholderShort: "Dein Wunsch…",
    roomsHint: "Sag es einfach: Räume, Etagen, Lampen, eine Stimmung, eine Dauer. Wenn etwas unklar ist, frage ich nach.",
    newChat: "Neuer Chat",
    wholeHome: "Ganzes Zuhause",
    left: "noch {n} min",
    leftH: "noch {n} h",
    lightsOff: "Licht aus",
    stopped: "Effekt gestoppt",
    stopAll: "Alle stoppen",
    more: "+{n} weitere",
    lamps: "Lichter",
    lampOn: "An",
    lampOff: "Aus",
    lampGone: "Nicht erreichbar",
    helloMorning: "Guten Morgen",
    helloDay: "Hallo",
    helloEvening: "Guten Abend",
    retry: "Erneut versuchen",
    brighter: "Etwas heller",
    dimmer: "Etwas dunkler",
    warmer: "Etwas wärmer",
    reset: "Zurücksetzen",
    resetTip: "Zurück zum Licht vor Light Companion",
    resetDone: "Erledigt — die Lichter sind wieder wie vorher.",
    resetNone: "Dort läuft nichts mehr von Light Companion.",
    send: "Senden",
    mic: "Spracheingabe",
    micStop: "Aufnahme beenden",
    stop: "Effekt stoppen",
    settings: "Einstellungen",
    listening: "Ich höre zu…",
    noSpeech: "Spracheingabe ist in diesem Browser nicht verfügbar.",
    noCatch: "Das habe ich nicht verstanden, bitte noch einmal.",
    sourceMusic: "Musik",
    aiShort: "KI",
    aiBudgetTip: "KI-Aufrufe in dieser Stunde",
    favTip: "Nutzt du oft",
    voiceKeyboard: "Die Spracheingabe der Karte braucht hier eine sichere Verbindung (HTTPS). Tippe stattdessen aufs Mikrofon deiner Tastatur und diktiere.",
    voiceHttps: "Der Browser sperrt das Mikrofon auf dieser http-Adresse. Öffne Home Assistant über die HTTPS-Adresse (z. B. deinen Home-Assistant-Cloud-Link), dann klappt die Spracheingabe.",
    voiceNoPipeline: "Für die Spracheingabe fehlt die Assist-Pipeline mit Light Companion. Ein Administrator muss die Karte einmal öffnen, um sie anzulegen.",
    rateLimitedNote: "KI-Limit erreicht — der aktuelle Effekt läuft weiter",
    notLoaded: "Light Companion ist nicht geladen. Prüfe Einstellungen → Geräte & Dienste → Light Companion.",
    noAreas: "Kein Raum mit Lichtern gefunden.",
    emptyHint: "Sag mir, was das Licht tun soll und wo.",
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
    secAi: "KI",
    secLights: "Lichter",
    secRooms: "Räume",
    secMusic: "Musik",
    secDisplay: "Anzeige",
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

const shade = (rgb, f) => rgb.map((v) => Math.round(clamp(v * f, 0, 255)));

const isRgb = (c) => Array.isArray(c) && c.length >= 3 && c.slice(0, 3).every((v) => Number.isFinite(Number(v)));

/** Colors of a running effect or an applied look: its palette, else its white tone. */
function runColors(look) {
  const palette = Array.isArray(look?.palette) ? look.palette.filter(isRgb).map((c) => c.slice(0, 3).map((v) => Math.round(clamp(Number(v), 0, 255)))) : [];
  if (palette.length) return palette;
  const kelvin = Number(look?.color_temp_kelvin);
  return kelvin > 0 ? [kelvinToRgb(kelvin)] : [];
}

/** What an answer did, from its looks: "stop", "off" (lights off) or "apply". */
function lookKind(looks) {
  const actions = (Array.isArray(looks) ? looks : []).map((l) => l?.action).filter(Boolean);
  if (!actions.length) return "apply";
  if (actions.every((a) => a === "stop")) return "stop";
  return actions.every((a) => a === "off" || a === "stop") ? "off" : "apply";
}

/** Perceived lightness 0..255 of a computed CSS color (rgb() or color(srgb …)). */
function luma(color) {
  const scale = String(color).startsWith("color(") ? 255 : 1; // color(srgb 0..1) after a color-mix()
  const [r, g, b] = (String(color).match(/[\d.]+/g) || [0, 0, 0]).map((v) => Number(v) * scale);
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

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

/** A label that is cut short ("…") shows its full text as a tip of `host`, and only then.
    `host` is an ancestor that does not clip: the label itself would cut off its own tip. */
function tipWhenCut(label, host) {
  host.classList.add("tip-in");
  host.addEventListener("mouseenter", () => {
    const cut = label.scrollWidth > label.clientWidth + 1 || label.scrollHeight > label.clientHeight + 1;
    if (cut) host.dataset.tip = label.textContent;
    else delete host.dataset.tip;
  });
}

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
  --lc-muted: var(--lightcompanion-muted, color-mix(in srgb, var(--lc-text) 76%, transparent));
  --lc-line: var(--lightcompanion-line, color-mix(in srgb, var(--lc-text) 13%, transparent));
  --lc-control-line: var(--lightcompanion-control-line, color-mix(in srgb, var(--lc-text) 26%, transparent));
  --lc-field: var(--lightcompanion-field, color-mix(in srgb, var(--lc-text) 7%, transparent));
  --lc-bubble: var(--lightcompanion-bubble, color-mix(in srgb, var(--lc-text) 10%, transparent));
  --lc-hover: var(--lightcompanion-hover, color-mix(in srgb, var(--lc-text) 14%, transparent));
  --lc-press: var(--lightcompanion-press, color-mix(in srgb, var(--lc-text) 22%, transparent));
  --lc-focus: var(--lightcompanion-focus, color-mix(in srgb, var(--lc-text) 85%, transparent));
  --lc-off: var(--lightcompanion-off, color-mix(in srgb, var(--lc-text) 46%, transparent));
  --lc-well: var(--lightcompanion-well, color-mix(in srgb, var(--lc-text) 4%, transparent));
  --lc-accent: var(--lightcompanion-accent, var(--accent-color, #ffc107));
  --lc-on-accent: var(--lightcompanion-on-accent, var(--lc-on-accent-auto, #1d1500));
  --lc-accent-fill: var(--lightcompanion-accent-fill, color-mix(in srgb, var(--lc-accent) 16%, transparent));
  --lc-accent-line: var(--lightcompanion-accent-line, color-mix(in srgb, var(--lc-accent) 42%, transparent));
  --lc-accent-ink: var(--lightcompanion-accent-ink, color-mix(in srgb, var(--lc-accent) 55%, var(--lc-text)));
  --lc-error: var(--lightcompanion-error, var(--error-color, #e53935));
  --lc-error-fill: var(--lightcompanion-error-fill, color-mix(in srgb, var(--lc-error) 15%, transparent));
  --lc-error-line: var(--lightcompanion-error-line, color-mix(in srgb, var(--lc-error) 45%, transparent));
  --lc-error-ink: var(--lightcompanion-error-ink, color-mix(in srgb, var(--lc-error) 45%, var(--lc-text)));
  --lc-sheet: var(--lightcompanion-sheet, var(--card-background-color, #fff));
  --lc-control-radius: var(--lightcompanion-control-radius, 14px);
  --lc-pill: var(--lightcompanion-pill-radius, 999px);
  --lc-max: var(--lightcompanion-max-height, clamp(420px, calc(100dvh - 150px), 600px));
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
  --lc-radius: var(--lightcompanion-radius, 18px);
  --lc-shadow: var(--lightcompanion-shadow, none);
}
:host([data-appearance="glass"][data-tone="dark"]) { --lc-sheet: var(--lightcompanion-sheet, #0e1620); }
:host([data-appearance="glass"]) ha-card { background: var(--lc-surface); border: 1px solid var(--lc-line); border-radius: var(--lc-radius); box-shadow: var(--lc-shadow);
  -webkit-backdrop-filter: blur(14px); backdrop-filter: blur(14px); }
:host([data-tone="dark"]) { color-scheme: dark; --lc-well: var(--lightcompanion-well, color-mix(in srgb, #000 17%, transparent)); }
:host([data-tone="light"]) { color-scheme: light; }
/* Engines without color-mix (older WebViews on wall tablets): fixed neutral tints, so inputs,
   chips and buttons keep their lines. The neutral grey holds on light and dark themes. */
@supports not (color: color-mix(in srgb, red 50%, blue)) {
  :host, :host([data-appearance="glass"]) {
    --lc-muted: var(--lightcompanion-muted, var(--secondary-text-color, #727272));
    --lc-line: var(--lightcompanion-line, rgba(127, 127, 127, .26));
    --lc-control-line: var(--lightcompanion-control-line, rgba(127, 127, 127, .5));
    --lc-field: var(--lightcompanion-field, rgba(127, 127, 127, .13));
    --lc-bubble: var(--lightcompanion-bubble, rgba(127, 127, 127, .18));
    --lc-hover: var(--lightcompanion-hover, rgba(127, 127, 127, .24));
    --lc-press: var(--lightcompanion-press, rgba(127, 127, 127, .34));
    --lc-focus: var(--lightcompanion-focus, var(--lc-text));
    --lc-off: var(--lightcompanion-off, rgba(127, 127, 127, .8));
    --lc-well: var(--lightcompanion-well, rgba(127, 127, 127, .08));
    --lc-accent-fill: var(--lightcompanion-accent-fill, rgba(255, 193, 7, .16));
    --lc-accent-line: var(--lightcompanion-accent-line, rgba(255, 193, 7, .45));
    --lc-accent-ink: var(--lightcompanion-accent-ink, var(--lc-text));
    --lc-error-fill: var(--lightcompanion-error-fill, rgba(229, 57, 53, .14));
    --lc-error-line: var(--lightcompanion-error-line, rgba(229, 57, 53, .45));
    --lc-error-ink: var(--lightcompanion-error-ink, var(--lc-text));
  }
  :host([data-tone="dark"]) { --lc-well: var(--lightcompanion-well, rgba(0, 0, 0, .17)); }
  :host([data-appearance="glass"]) { --lc-surface: var(--lightcompanion-surface, rgba(127, 127, 127, .1)); }
  .bubble.user { background: var(--lc-accent-fill) !important; }
}
@supports not (height: 100dvh) {
  :host { --lc-max: var(--lightcompanion-max-height, clamp(420px, calc(100vh - 150px), 600px)); }
  .fs { height: var(--vv-height, 100vh) !important; }
}

* { box-sizing: border-box; scrollbar-width: thin; scrollbar-color: var(--lc-off) transparent; }
*::-webkit-scrollbar { width: 8px; height: 8px; }
*::-webkit-scrollbar-thumb { background: var(--lc-off); border-radius: 8px; }
*::-webkit-scrollbar-track { background: transparent; }
[hidden] { display: none !important; }
svg { flex: none; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
svg.solid { fill: currentColor; stroke: none; }
button { font: inherit; color: inherit; cursor: pointer; -webkit-tap-highlight-color: transparent; }
button:disabled { cursor: default; }
:focus-visible { outline: 2px solid var(--lc-focus); outline-offset: 2px; }
.probe { position: absolute; width: 0; height: 0; overflow: hidden; visibility: hidden; color: var(--lc-accent); }

/* tooltips: app-styled, label tier (delayed), hover-capable devices only */
[data-tip] { position: relative; }
@media (hover: hover) {
  [data-tip]::after {
    content: attr(data-tip); position: absolute; z-index: 20; right: 0; top: calc(100% + 6px);
    background: linear-gradient(var(--lc-hover), var(--lc-hover)), var(--lc-sheet); color: var(--lc-text); border: 1px solid var(--lc-control-line);
    font-size: 12px; font-weight: 400; line-height: 1; letter-spacing: 0; padding: 6px 8px; border-radius: 8px; white-space: nowrap;
    opacity: 0; visibility: hidden; pointer-events: none; transition: opacity .12s ease 0s;
  }
  [data-tip].tip-up::after { top: auto; bottom: calc(100% + 6px); }
  [data-tip].tip-c::after { right: auto; left: 50%; transform: translateX(-50%); }
  [data-tip].tip-l::after { right: auto; left: 0; }
  [data-tip].tip-side::after { top: 50%; right: calc(100% + 6px); transform: translateY(-50%); }
  /* the full text of a cut label, over the label itself: the stage clips what leaves it */
  [data-tip].tip-in::after { top: 0; left: 0; right: auto; width: max-content; max-width: 100%; white-space: normal; line-height: 1.3; overflow-wrap: anywhere; }
  [data-tip]:hover::after, [data-tip]:focus-visible::after { opacity: 1; visibility: visible; transition-delay: .5s; }
}

/* layout: the stage (orb, room, lamps, what runs) and the chat. The card is as high as its
   content up to --lc-max; from there on the message list scrolls. */
ha-card { --lc-orb: 52px; display: flex; flex-direction: column; flex: 0 1 auto; min-height: 0; max-height: var(--lc-max); overflow: hidden; position: relative; isolation: isolate; color: var(--lc-text); }
:host([fill]) ha-card { flex: 1 1 auto; max-height: none; }
/* The chat gives way first (shrink 1000 : 1) down to its minimum; only then the stage shrinks
   and scrolls, so a full stage (lamp list, several rooms) never pushes the chat out. */
.side { position: relative; flex: 0 1 auto; min-width: 0; min-height: 0; overflow: hidden auto; display: flex; flex-direction: column; gap: 10px; padding: 14px 12px 12px 14px; }
.side > * { flex: none; }
.chat { flex: 1 1000 auto; min-height: 190px; min-width: 0; display: flex; flex-direction: column; justify-content: flex-end; background: var(--lc-well); border-top: 1px solid var(--lc-line); }

/* the stage */
.glow { position: absolute; z-index: 0; inset: 0; overflow: hidden; pointer-events: none; }
.halo { position: absolute; left: -70px; top: -90px; width: 300px; height: 250px; border-radius: 50%; filter: blur(48px); opacity: 0; pointer-events: none;
  transition: background-color 1.2s ease, opacity 1.2s ease; }
.head { position: relative; z-index: 1; display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; column-gap: 14px; }
.orbwrap { position: relative; width: var(--lc-orb); aspect-ratio: 1; display: grid; place-items: center; }
.ring { position: absolute; inset: -6px; border-radius: 50%; opacity: 0; pointer-events: none; transition: opacity .5s ease;
  background: conic-gradient(var(--ring, var(--lc-accent), transparent, var(--lc-accent)));
  -webkit-mask: radial-gradient(farthest-side, transparent calc(100% - 3px), #000 calc(100% - 2.5px));
  mask: radial-gradient(farthest-side, transparent calc(100% - 3px), #000 calc(100% - 2.5px)); }
.orbwrap.running .ring { opacity: .95; animation: spin 10s linear infinite; }
.orbwrap.busy .ring { opacity: 1; background: conic-gradient(transparent 0 55%, var(--lc-accent)); animation: spin 1.1s linear infinite; }
.orbwrap.listening .ring { opacity: 1; background: var(--lc-error); animation: none; transform: scale(calc(1 + var(--voice, 0) * .22)); transition: transform .09s linear, opacity .3s ease; }
.orb { position: relative; z-index: 1; width: 100%; height: 100%; border-radius: 50%;
  transition: background-color 1.2s ease, box-shadow 1.2s ease, opacity 1.2s ease, transform .5s ease;
  box-shadow: 0 0 calc(var(--lc-orb) * (.22 + var(--lvl, 0) * .34)) calc(var(--lc-orb) * (.02 + var(--lvl, 0) * .07)) color-mix(in srgb, var(--col, transparent) calc(30% + var(--lvl, 0) * 42%), transparent); }
.orb.off { box-shadow: inset 0 0 0 1px var(--lc-control-line); }
.orb::after { content: ""; position: absolute; inset: 0; border-radius: 50%;
  background: radial-gradient(circle at 32% 26%, rgba(255,255,255,.62), rgba(255,255,255,0) 50%), radial-gradient(circle at 72% 82%, rgba(0,0,0,.28), rgba(0,0,0,0) 62%);
  box-shadow: inset 0 0 0 1px rgba(255,255,255,.16), inset 0 -3px 8px rgba(0,0,0,.18); }
.orbwrap.running .orb { animation: breathe 4s ease-in-out infinite; }
.orbwrap.busy .orb { animation: breathe 1.3s ease-in-out infinite; }
.orbwrap.listening .orb { animation: none; transform: scale(calc(1 + var(--voice, 0) * .12)); transition: transform .09s linear, background-color 1.2s ease; }
@keyframes breathe { 50% { transform: scale(1.05); } }
@keyframes spin { to { transform: rotate(360deg); } }
@keyframes rise { from { opacity: 0; transform: translateY(6px); } }
@keyframes drift { to { background-position: 100% 100%; } }
.info { position: relative; z-index: 1; min-width: 0; display: flex; flex-direction: column; align-items: flex-start; }
.wherebox { min-width: 0; max-width: 100%; }
.where { font-size: 17px; font-weight: 600; line-height: 1.25; letter-spacing: -.01em; overflow: hidden; overflow-wrap: anywhere; min-height: 21px;
  display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; }
.lampsbtn { max-width: 100%; min-height: 44px; margin: 0 0 -8px -8px; padding: 3px 8px 6px; border: 0; background: none; border-radius: 12px; text-align: left;
  display: flex; flex-direction: column; justify-content: center; align-items: flex-start; gap: 6px; transition: background .15s ease; }
.lampsbtn:disabled { cursor: default; }
@media (hover: hover) { .lampsbtn:not(:disabled):hover { background: var(--lc-hover); } }
.lampsbtn:not(:disabled):active { background: var(--lc-press); }
.lampsbtn .line { max-width: 100%; display: flex; align-items: center; gap: 4px; font-size: 14px; line-height: 1.3; color: var(--lc-muted); white-space: nowrap; }
.lampsbtn .count { overflow: hidden; text-overflow: ellipsis; font-variant-numeric: tabular-nums; }
.lampsbtn .chev { width: 16px; height: 16px; transition: transform .2s ease; }
.lampsbtn[aria-expanded="true"] .chev { transform: rotate(180deg); }
.lampsbtn:disabled .chev { display: none; }
.dots { display: flex; gap: 6px; flex-wrap: nowrap; overflow: hidden; max-width: 100%; }
.dot { flex: none; width: 10px; height: 10px; border-radius: 50%; border: 1.5px solid transparent; transition: background-color 1s ease, box-shadow 1s ease; }
.dot.off { background: transparent !important; border-color: var(--lc-off); box-shadow: none !important; }
.tools { position: relative; z-index: 1; align-self: start; display: flex; align-items: center; gap: 2px; }
.meter { margin-top: 10px; font-size: 12px; line-height: 1; font-variant-numeric: tabular-nums; white-space: nowrap; padding: 5px 9px; border-radius: var(--lc-pill); }
.meter.warn { color: var(--lc-accent-ink); background: var(--lc-accent-fill); }
.meter.bad { color: var(--lc-error-ink); background: var(--lc-error-fill); }

/* the lamps of the rooms in focus: a tap opens Home Assistant's own light dialog */
.lamps { position: relative; z-index: 1; flex: none; display: flex; flex-direction: column; gap: 2px; max-height: 204px; overflow: hidden auto; padding: 4px; border-radius: 16px;
  background: var(--lc-field); border: 1px solid var(--lc-line); animation: rise .2s ease both; }
.lamp { flex: none; display: grid; grid-template-columns: auto minmax(0, 1fr) auto auto; align-items: center; gap: 10px; min-height: 44px; padding: 0 6px 0 12px; border: 0; background: none; border-radius: 12px;
  text-align: left; font-size: 14px; line-height: 1.3; }
@media (hover: hover) { .lamp:hover { background: var(--lc-hover); } }
.lamp:active { background: var(--lc-press); }
.lamp .sw { width: 12px; height: 12px; border-radius: 50%; border: 1.5px solid transparent; transition: background-color 1s ease, box-shadow 1s ease; }
.lamp .sw.off { background: transparent !important; border-color: var(--lc-off); box-shadow: none !important; }
.lamp .nm { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.lamp .val { color: var(--lc-muted); font-size: 13px; font-variant-numeric: tabular-nums; white-space: nowrap; }
.lamp svg { width: 16px; height: 16px; color: var(--lc-off); }

/* what runs right now: one tile per room, like a track that plays */
.now { position: relative; z-index: 1; flex: none; display: flex; flex-direction: column; gap: 8px; min-width: 0; }
.now:empty { display: none; }
.tile { position: relative; display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 10px; padding: 8px 6px 8px 8px; border-radius: 16px;
  background: var(--lc-field); border: 1px solid var(--lc-line); animation: rise .25s ease both; }
.tile .sw { width: 40px; height: 40px; border-radius: 12px; display: grid; place-items: center; color: var(--lc-muted); background-size: 220% 220%; box-shadow: inset 0 0 0 1px rgba(255,255,255,.16); }
.tile .sw.live { animation: drift 5s ease-in-out infinite alternate; }
.tile .sw.dark { background: var(--lc-hover); box-shadow: inset 0 0 0 1px var(--lc-line); }
.tile .sw svg { width: 18px; height: 18px; }
.tile .tx { min-width: 0; display: flex; flex-direction: column; gap: 1px; }
.tile .t1 { font-size: 14px; font-weight: 600; line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tile .t2 { font-size: 13px; line-height: 1.35; color: var(--lc-muted); overflow: hidden; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; overflow-wrap: anywhere; }
/* inside the rounded corners, so the tile need not clip (a tip may leave it) */
.tile .bar { position: absolute; left: 16px; right: 16px; bottom: 0; height: 3px; border-radius: 3px 3px 0 0; overflow: hidden; background: var(--lc-line); }
.tile .bar i { display: block; height: 100%; width: 0; background: var(--lc-accent); border-radius: 0 3px 3px 0; transition: width 1s linear; }
.now .foot { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-width: 0; font-size: 13px; color: var(--lc-muted); }
.now .foot:empty { display: none; }
.now .warnline { display: flex; align-items: flex-start; gap: 8px; font-size: 13px; line-height: 1.4; color: var(--lc-accent-ink); }
.now .warnline svg { width: 16px; height: 16px; margin-top: 1px; }
.textbtn { margin-left: auto; min-height: 44px; padding: 0 12px; border: 0; background: none; border-radius: var(--lc-pill); color: var(--lc-error-ink); font-size: 13px; font-weight: 500; }
@media (hover: hover) { .textbtn:hover { background: var(--lc-error-fill); } }
.textbtn:active { background: color-mix(in srgb, var(--lc-error) 28%, transparent); }

/* chat */
.msgs { flex: 1 1 auto; min-height: 0; overflow: hidden auto; overscroll-behavior: auto; padding: 14px 14px 6px; display: flex; flex-direction: column; gap: 6px; }
.msgs:empty { display: none; }
.msgs > * { flex: none; }
.bubble { max-width: min(86%, 68ch); padding: 9px 14px 10px; border-radius: 18px; line-height: 1.45; font-size: 15px; white-space: pre-wrap; overflow-wrap: anywhere; }
.bubble.new, .quick.new { animation: rise .22s ease both; } /* .22s = RISE_MS */
.bubble.user { align-self: flex-end; border-bottom-right-radius: 6px; box-shadow: inset 0 0 0 1px var(--lc-accent-line);
  background: linear-gradient(135deg, color-mix(in srgb, var(--lc-accent) 32%, transparent), color-mix(in srgb, var(--lc-accent) 20%, transparent)); }
.bubble.bot { align-self: flex-start; background: var(--lc-bubble); border-bottom-left-radius: 6px; }
.bubble.user + .bubble.bot, .bubble.bot + .bubble.user { margin-top: 4px; }
.bubble.err { display: flex; align-items: flex-start; gap: 10px; background: var(--lc-error-fill); box-shadow: inset 0 0 0 1px var(--lc-error-line); }
.bubble.err > svg { width: 18px; height: 18px; margin-top: 2px; color: var(--lc-error-ink); }
.bubble.err > span { min-width: 0; }
.did { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-top: 8px; padding-top: 8px; border-top: 1px solid var(--lc-line); font-size: 13px; line-height: 1.3; color: var(--lc-muted); white-space: normal; }
.did + .did { margin-top: 6px; padding-top: 0; border-top: 0; }
.did .sws { display: inline-flex; gap: 3px; margin-right: 2px; }
.did .sws i { width: 14px; height: 14px; border-radius: 50%; box-shadow: inset 0 0 0 1px rgba(255,255,255,.22), 0 0 0 1px rgba(0,0,0,.12); }
.did .bit { padding: 2px 8px; border-radius: var(--lc-pill); background: var(--lc-field); box-shadow: inset 0 0 0 1px var(--lc-line); white-space: nowrap; font-variant-numeric: tabular-nums; }
.did .rooms { display: inline-flex; align-items: center; gap: 4px; min-width: 0; overflow-wrap: anywhere; }
.did .rooms svg { width: 13px; height: 13px; }
.typing { display: inline-flex; align-items: center; gap: 5px; padding: 15px 16px; }
.typing span { width: 7px; height: 7px; border-radius: 50%; background: var(--lc-muted); animation: blink 1.2s infinite both; }
.typing span:nth-child(2) { animation-delay: .2s; } .typing span:nth-child(3) { animation-delay: .4s; }
@keyframes blink { 0%, 80%, 100% { opacity: .25; transform: translateY(0); } 40% { opacity: 1; transform: translateY(-2px); } }
.skel { display: flex; flex-direction: column; gap: 8px; padding: 4px 2px 6px; }
.skel i { display: block; height: 13px; width: 62%; border-radius: 8px; background: var(--lc-bubble); animation: glow 1.1s ease-in-out infinite alternate; }
.skel i:first-child { width: 44%; height: 20px; }
.skel i:last-child { width: 36%; height: 38px; margin-top: 6px; border-radius: var(--lc-pill); }
@keyframes glow { to { opacity: .4; } }
.empty { display: flex; flex-direction: column; align-items: flex-start; gap: 3px; padding: 2px 2px 6px; }
.empty .hello { font-size: 19px; font-weight: 600; line-height: 1.3; letter-spacing: -.01em; }
.empty .hint { font-size: 14px; line-height: 1.45; max-width: 62ch; color: var(--lc-muted); }
.empty .help { display: none; }
.sugs, .quick { display: flex; flex-wrap: wrap; gap: 8px; max-width: 100%; }
.sugs { margin-top: 10px; }
.quick { align-self: flex-start; margin-top: 4px; }
.chip { display: inline-flex; max-width: 100%; border-radius: var(--lc-pill); background: var(--lc-bubble); box-shadow: inset 0 0 0 1px var(--lc-line); }
.chip button { border: 0; background: none; border-radius: var(--lc-pill); min-height: 44px; display: inline-flex; align-items: center; justify-content: center; transition: background .15s ease; }
@media (hover: hover) { .chip button:hover:not(:disabled) { background: var(--lc-hover); } }
.chip button:active:not(:disabled) { background: var(--lc-press); }
.chip .sug { min-width: 44px; padding: 4px 16px 4px 13px; gap: 8px; font-size: 14px; line-height: 1.25; text-align: left; overflow-wrap: anywhere; }
.chip .sug svg { width: 17px; height: 17px; color: var(--lc-accent-ink); }
.chip.plain .sug { padding-left: 16px; }
.chip.fav .sug { padding-right: 4px; }
.chip .forget { flex: none; width: 44px; padding: 0; color: var(--lc-muted); }
.chip .forget svg { width: 16px; height: 16px; }
.chip .forget:disabled { opacity: .45; }
.quick.answer .chip { background: var(--lc-accent-fill); box-shadow: inset 0 0 0 1px var(--lc-accent-line); }
.quick.soft .chip { background: none; }
.quick.soft .sug svg { color: var(--lc-muted); }
/* fine pointers: lower chips; touch keeps the 44 px target */
@media (hover: hover) and (pointer: fine) {
  .chip button { min-height: 38px; }
  .chip .forget { width: 38px; }
  .quick.soft .chip button { min-height: 34px; font-size: 13px; }
}

.composer { flex: none; padding: 8px 14px 14px; }
.field { display: flex; align-items: center; gap: 2px; min-height: 52px; padding: 4px 4px 4px 8px; border-radius: calc(var(--lc-control-radius) + 12px);
  background: var(--lc-field); box-shadow: inset 0 0 0 1px var(--lc-control-line); transition: box-shadow .15s ease, background .15s ease; }
.field:focus-within { box-shadow: inset 0 0 0 1.5px var(--lc-accent), 0 0 0 4px var(--lc-accent-fill);
  outline: 2px solid transparent; outline-offset: 2px; /* the ring forced-colors mode draws */ }
.field input { flex: 1; min-width: 0; min-height: 44px; padding: 0 8px; border: 0; background: none; color: var(--lc-text); font: inherit; font-size: 16px; text-overflow: ellipsis; outline: none; }
.field input::placeholder { color: var(--lc-muted); opacity: 1; text-overflow: ellipsis; }
.field input:disabled { opacity: .6; }
/* narrow cards (360 px phones): the whole placeholder still fits */
@container (max-width: 345px) {
  .composer { padding-left: 8px; padding-right: 8px; }
  .field input { padding: 0 4px; }
  .field input::placeholder { font-size: 15px; }
}
.cbtn { position: relative; width: 44px; height: 44px; flex: none; border: 0; border-radius: 50%; background: none; color: var(--lc-muted); display: grid; place-items: center; padding: 0;
  transition: background .15s ease, color .15s ease, transform .1s ease; }
.cbtn svg { width: 22px; height: 22px; }
@media (hover: hover) { .cbtn:hover:not(:disabled):not(.send):not(.rec) { background: var(--lc-hover); color: var(--lc-text); } }
.cbtn:active:not(:disabled) { transform: scale(.93); }
.cbtn.send { background: var(--lc-accent); color: var(--lc-on-accent); }
.cbtn.send svg { stroke-width: 2.4; }
@media (hover: hover) { .cbtn.send:hover:not(:disabled) { filter: brightness(1.1); } }
.cbtn.send:disabled { background: var(--lc-hover); color: var(--lc-off); }
.cbtn.rec { background: var(--lc-error); color: #fff; }
.cbtn.rec::before { content: ""; position: absolute; inset: 0; border-radius: 50%; background: var(--lc-error); opacity: .35; z-index: -1; transform: scale(calc(1.12 + var(--voice, 0) * .5)); transition: transform .09s linear; }
.iconbtn { width: 44px; height: 44px; flex: none; border: 0; border-radius: 50%; background: none; color: var(--lc-muted); display: grid; place-items: center; padding: 0; transition: background .15s ease, color .15s ease; }
@media (hover: hover) { .iconbtn:hover:not(:disabled) { background: var(--lc-hover); color: var(--lc-text); } }
.iconbtn:active:not(:disabled) { background: var(--lc-press); }
.iconbtn svg { width: 20px; height: 20px; }
.iconbtn:disabled { opacity: .5; }
.iconbtn.stop { color: var(--lc-error-ink); }
.iconbtn.stop svg { width: 32px; height: 32px; padding: 9px; border-radius: 50%; background: var(--lc-error-fill); transition: background .15s ease; }
@media (hover: hover) { .iconbtn.stop:hover:not(:disabled) { background: none; color: var(--lc-error-ink); } .iconbtn.stop:hover:not(:disabled) svg { background: color-mix(in srgb, var(--lc-error) 30%, transparent); } }
.iconbtn.stop:active:not(:disabled) { background: none; }
.notice { display: flex; align-items: flex-start; gap: 10px; padding: 10px 12px; border-radius: 14px; background: var(--lc-field); border: 1px solid var(--lc-line); font-size: 14px; line-height: 1.4; }
.notice svg { width: 18px; height: 18px; margin-top: 1px; color: var(--lc-muted); }

/* inline keyboard on touch: the card fits the visible area, the stage shrinks */
ha-card.kb { --lc-orb: 36px; }
ha-card.kb .side { padding: 8px 12px; gap: 6px; }
ha-card.kb .chat { min-height: 150px; }
ha-card.kb .where { -webkit-line-clamp: 1; line-clamp: 1; }
ha-card.kb .dots, ha-card.kb .meter, ha-card.kb .lamps, ha-card.kb .now { display: none; }

/* wide: the stage as a column left of the chat; still only as high as the content */
@container (min-width: 700px) {
  ha-card.kb .now { display: flex; }
  ha-card { --lc-orb: 84px; flex-direction: row; align-items: stretch; }
  .side { flex: 0 0 clamp(264px, 26%, 344px); padding: 18px 16px 16px; gap: 14px; }
  .halo { left: -15%; top: -120px; width: 130%; height: 340px; }
  .head { display: flex; flex-direction: column; align-items: center; gap: 12px; padding-top: 10px; }
  .info { align-items: center; max-width: 100%; }
  .where { font-size: 18px; text-align: center; overflow-wrap: break-word; padding: 0 4px; -webkit-line-clamp: 3; line-clamp: 3; }
  .lampsbtn { margin: 2px 0 -4px; align-items: center; }
  .dots { flex-wrap: wrap; justify-content: center; }
  .meter { margin-top: 12px; }
  .tools { position: absolute; top: -8px; right: -8px; flex-direction: column; }
  .chat { border-top: 0; border-left: 1px solid var(--lc-line); }
  .msgs { padding: 18px max(20px, calc((100% - 880px) / 2)) 6px; }
  .composer { padding: 8px max(20px, calc((100% - 880px) / 2)) 18px; }
  :host([fill]) .msgs > .empty:first-child { margin-block: auto; }
}
/* narrow: three suggestions are enough, and three or more running rooms become one-line rows
   so the chat keeps its room; the time left stays readable, what runs gives way first */
@container (max-width: 699.98px) {
  .sugs > .chip:nth-child(n + 4) { display: none; }
  .now:has(.tile + .tile + .tile) { gap: 6px; }
  .now:has(.tile + .tile + .tile) .tile { padding: 2px 2px 2px 8px; border-radius: 14px; }
  .now:has(.tile + .tile + .tile) .tile .sw { width: 28px; height: 28px; border-radius: 8px; }
  .now:has(.tile + .tile + .tile) .tile .sw svg { width: 15px; height: 15px; }
  .now:has(.tile + .tile + .tile) .tile .tx { flex-direction: row; align-items: baseline; gap: 0; }
  .now:has(.tile + .tile + .tile) .tile .t1 { flex: 0 1 auto; min-width: 2.5em; margin-right: 8px; }
  /* One row: what runs and the time left always show, the details give way first, then the
     name. The shrink factor is that large so the name's share stays below a layout unit: any
     fraction of a pixel taken from it would already put an ellipsis on it. */
  .now:has(.tile + .tile + .tile) .tile .t2 { display: contents; }
  .now:has(.tile + .tile + .tile) .tile .t2 > span { flex: none; white-space: pre; }
  .now:has(.tile + .tile + .tile) .tile .t2 > .more { flex: 0 1000000 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; }
}

/* full-screen chat: a modal <dialog> (top layer); .plain is the fallback without <dialog>.
   --vv-top / --vv-height follow the visual viewport, so the composer sits on the keyboard. */
.fs { position: fixed; inset: var(--vv-top, 0px) auto auto 0; z-index: 1000; width: 100%; max-width: none; height: var(--vv-height, 100dvh); max-height: none; margin: 0; padding: 0; border: 0; overflow: hidden;
  background: linear-gradient(var(--lc-sheet), var(--lc-sheet)), linear-gradient(var(--primary-background-color, #fff), var(--primary-background-color, #fff)), Canvas; color: var(--lc-text); }
.fs[open], .fs.plain { display: flex; flex-direction: column; }
.fs::backdrop { background: var(--lc-sheet, #000); }
.fs > header { flex: none; display: flex; align-items: center; gap: 4px; border-bottom: 1px solid var(--lc-line);
  padding: calc(8px + env(safe-area-inset-top, 0px)) calc(8px + env(safe-area-inset-right, 0px)) 8px calc(16px + env(safe-area-inset-left, 0px)); }
.fs .fsorb { flex: none; width: 28px; height: 28px; margin-right: 8px; border-radius: 50%; position: relative; transition: background-color 1.2s ease, opacity 1.2s ease; }
.fs .fsorb::after { content: ""; position: absolute; inset: 0; border-radius: 50%; background: radial-gradient(circle at 32% 26%, rgba(255,255,255,.6), rgba(255,255,255,0) 52%), radial-gradient(circle at 72% 82%, rgba(0,0,0,.26), rgba(0,0,0,0) 62%); }
.fs .titles { flex: 1; min-width: 0; }
.fs h2 { margin: 0; font-size: 16px; font-weight: 600; line-height: 1.25; }
.fs .sub { font-size: 13px; line-height: 1.3; color: var(--lc-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.fs .chat { width: 100%; max-width: 760px; margin: 0 auto; background: none; border: 0; }
.fs .msgs, .fs .msgs:empty { display: flex; overscroll-behavior: contain;
  padding: 14px calc(14px + env(safe-area-inset-right, 0px)) 12px calc(14px + env(safe-area-inset-left, 0px)); }
.fs .msgs > :first-child { margin-top: auto; } /* a short chat sits above the composer */
.fs .empty .help { display: block; font-size: 14px; line-height: 1.45; max-width: 62ch; color: var(--lc-muted); }
.fs .sugs > .chip { display: inline-flex; }
.fs .composer { padding: 8px calc(12px + env(safe-area-inset-right, 0px)) calc(10px + env(safe-area-inset-bottom, 0px)) calc(12px + env(safe-area-inset-left, 0px)); }
/* the keyboard covers the home indicator: no inset above it */
.fs.kb .composer { padding-bottom: 8px; }

/* settings */
.backdrop { position: fixed; inset: 0; background: rgba(0,0,0,.55); z-index: 1000; display: grid; place-items: center; padding: 16px; animation: fade .15s ease both; }
@keyframes fade { from { opacity: 0; } }
.dialog { background: linear-gradient(var(--lc-sheet), var(--lc-sheet)), var(--primary-background-color, #fff); color: var(--lc-text); width: min(600px, 100%); max-height: min(88vh, 860px); display: flex; flex-direction: column;
  border: 1px solid var(--lc-line); border-radius: 20px; overflow: hidden; box-shadow: 0 24px 60px rgba(0,0,0,.4); animation: rise .2s ease both; }
.dialog header { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 10px 10px 10px 20px; border-bottom: 1px solid var(--lc-line); }
.dialog header h2 { margin: 0; font-size: 18px; font-weight: 600; letter-spacing: -.01em; }
.dialog .body { padding: 16px; overflow-y: auto; display: flex; flex-direction: column; gap: 14px; }
.dialog footer { display: flex; justify-content: flex-end; gap: 8px; padding: 12px 16px; border-top: 1px solid var(--lc-line); }
.sec { display: flex; flex-direction: column; gap: 14px; padding: 14px 14px 16px; border-radius: 16px; background: var(--lc-well); border: 1px solid var(--lc-line); }
.sec > h3 { margin: 0; display: flex; align-items: center; gap: 8px; font-size: 13px; font-weight: 600; letter-spacing: .04em; text-transform: uppercase; color: var(--lc-muted); }
.sec > h3 svg { width: 16px; height: 16px; color: var(--lc-accent-ink); }
.group { display: flex; flex-direction: column; gap: 14px; }
.field-row { display: flex; flex-direction: column; gap: 6px; }
.field-row > label, .field-row > .lbl { font-size: 14px; font-weight: 500; }
.field-row input[type=text], .field-row input[type=password], .field-row select, .dialog textarea { width: 100%; padding: 0 12px; border-radius: 12px; border: 1px solid var(--lc-control-line); background: var(--lc-field); color: var(--lc-text); font: inherit; font-size: 16px; }
.field-row input[type=text], .field-row input[type=password], .field-row select { min-height: 44px; }
.field-row option { background: var(--lc-sheet); color: var(--lc-text); }
.field-row .help { font-size: 13px; line-height: 1.4; color: var(--lc-muted); }
.field-row .warn { font-size: 13px; line-height: 1.4; color: var(--lc-accent-ink); }
.row { display: flex; align-items: center; gap: 10px; }
.row input[type=range] { flex: 1; min-height: 44px; accent-color: var(--lc-accent); }
.row output { min-width: 3ch; text-align: right; font-variant-numeric: tabular-nums; }
.check { display: flex; align-items: center; gap: 10px; min-height: 44px; font-size: 14px; }
.check input { width: 18px; height: 18px; accent-color: var(--lc-accent); }
.list { max-height: 190px; overflow-y: auto; border: 1px solid var(--lc-line); border-radius: 12px; padding: 4px 12px; background: var(--lc-field); }
.list .check small { color: var(--lc-muted); font-size: 12px; }
.notes { display: flex; flex-direction: column; gap: 10px; }
.dialog textarea { min-height: 64px; padding: 9px 12px; font-size: 14px; line-height: 1.4; resize: vertical; }
.list textarea { margin: 0 0 8px; background: none; }
.btn { min-height: 44px; padding: 0 20px; border-radius: var(--lc-pill); border: 0; background: none; box-shadow: inset 0 0 0 1px var(--lc-control-line); font-weight: 500; transition: background .15s ease; }
@media (hover: hover) { .btn:hover:not(:disabled) { background: var(--lc-hover); } }
.btn:active:not(:disabled) { background: var(--lc-press); }
.btn.primary { background: var(--lc-accent); color: var(--lc-on-accent); box-shadow: none; }
@media (hover: hover) { .btn.primary:hover:not(:disabled) { background: var(--lc-accent); filter: brightness(1.1); } }
.btn:disabled { opacity: .5; }
.formerr { color: var(--lc-error-ink); font-size: 14px; }
.formerr:empty { display: none; }
@media (prefers-reduced-motion: reduce) { * { animation: none !important; transition-duration: .01s !important; } }
`;

/* Stroke icons on a 24 px grid (2 px, round caps). "solid" ones are filled shapes. */
const ICONS = {
  gear: "M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
  mic: "M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3zM19 10v2a7 7 0 0 1-14 0v-2M12 19v3",
  send: "M12 19V5M5 12l7-7 7 7",
  stop: "M8 6h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z",
  close: "M18 6 6 18M6 6l12 12",
  history: "M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8M3 3v5h5M12 7v5l4 2",
  fresh: "M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2zM12 7v6M9 10h6",
  chevron: "m6 9 6 6 6-6",
  right: "m9 18 6-6-6-6",
  retry: "M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8M21 3v5h-5",
  undo: "M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11",
  alert: "m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3zM12 9v4M12 17h.01",
  pin: "M20 10c0 4.99-5.54 10.19-7.4 11.8a1 1 0 0 1-1.2 0C9.54 20.19 4 14.99 4 10a8 8 0 0 1 16 0zM12 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
  power: "M12 2v10M18.4 6.6a9 9 0 1 1-12.77.04",
  moon: "M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9z",
  sun: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41",
  sunrise: "M12 2v8M4.93 10.93l1.41 1.41M2 18h2M20 18h2M19.07 10.93l-1.41 1.41M22 22H2M8 6l4-4 4 4M16 18a4 4 0 0 0-8 0",
  music: "M9 18V5l12-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM21 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z",
  film: "M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM7 3v18M17 3v18M3 7.5h4M3 12h18M3 16.5h4M17 7.5h4M17 16.5h4",
  flame: "M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z",
  rain: "M4 14.9A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.24M16 14v6M8 14v6M12 16v6",
  snow: "M12 2v20M3.34 7l17.32 10M3.34 17 20.66 7M9.5 3.5 12 6l2.5-2.5M9.5 20.5 12 18l2.5 2.5",
  star: "M12 2.5l2.9 5.88 6.5.95-4.7 4.58 1.1 6.47L12 17.33l-5.8 3.05 1.1-6.47-4.7-4.58 6.5-.95z",
  ghost: "M9 10h.01M15 10h.01M12 2a8 8 0 0 0-8 8v12l3-3 2.5 2.5L12 19l2.5 2.5L17 19l3 3V10a8 8 0 0 0-8-8z",
  focus: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM12 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4z",
  bulb: "M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5M9 18h6M10 22h4",
  spark: "M12 3l1.9 5.6a2 2 0 0 0 1.5 1.5L21 12l-5.6 1.9a2 2 0 0 0-1.5 1.5L12 21l-1.9-5.6a2 2 0 0 0-1.5-1.5L3 12l5.6-1.9a2 2 0 0 0 1.5-1.5z",
  plus: "M5 12h14M12 5v14",
  minus: "M5 12h14",
  home: "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
  eye: "M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
};
const SOLID_ICONS = new Set(["stop"]);

/* Icon of a context suggestion, by the phrase key the server sends with it. */
const SUGGESTION_ICONS = {
  all_off: "power", movie: "film", music: "music", party: "music", lights_on: "bulb", wind_down: "moon", night_light: "moon",
  wake: "sunrise", fresh: "sun", gloomy: "sun", focus: "focus", cozy: "flame", rain_cozy: "rain", snow_cozy: "snow",
  advent: "star", halloween: "ghost", bright: "sun",
};

function icon(name) {
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  if (SOLID_ICONS.has(name)) svg.setAttribute("class", "solid");
  const p = document.createElementNS(NS, "path");
  p.setAttribute("d", ICONS[name] || ICONS.spark);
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
    this._lampsOpen = false;
    this._lampData = [];
    this._nowSig = "";
    this._actSig = "";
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
    this.dataset.tone = luma(getComputedStyle(this).color) > 140 ? "dark" : "light";
    // Text on the accent color (send button, primary button): dark on a light accent, else white.
    if (this._elProbe) this.style.setProperty("--lc-on-accent-auto", luma(getComputedStyle(this._elProbe).color) > 150 ? "#1d1500" : "#fff");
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

  /* Rooms and settings load side by side, then the chat and the suggestions: the card is
     ready after two round trips instead of four. */
  async _loadAreas() {
    if (!this._hass) return;
    const [rooms, settings] = await Promise.allSettled([
      this._hass.callWS({ type: "lightcompanion/areas" }),
      this._hass.callWS({ type: "lightcompanion/settings/get" }),
    ]);
    if (rooms.status === "fulfilled") {
      this._areas = Array.isArray(rooms.value?.areas) ? rooms.value.areas : [];
      this._loadError = null;
    } else {
      this._areas = [];
      this._loadError = errorCode(rooms.reason);
      this._scheduleRetry();
    }
    this._areasLoaded = true;
    if (settings.status === "fulfilled") this._defaultArea = settings.value?.settings?.default_area || null; // optional
    await Promise.all([this._loadHistory(), this._loadSuggestions()]);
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

  /* The chat lives on the server for half an hour: bring it back after a reload. With
     `replace` the thread on screen gives way to the server's, but only when that one changed:
     what only the card knows (a failed request, "Done — the lights are back") stays otherwise.
     Resolves to whether the thread changed. */
  async _loadHistory(replace = false) {
    if ((this._thread.length && !replace) || !this._hass || this._loadError) return false;
    try {
      const res = await this._hass.callWS({ type: "lightcompanion/history", area_id: this._hint() });
      const turns = Array.isArray(res?.turns) ? res.turns : [];
      const sig = `${turns.length}:${turns[turns.length - 1]?.at ?? ""}`;
      if (replace ? this._busy || !turns.length || sig === this._histSig : this._thread.length) return false;
      this._histSig = sig;
      const thread = [];
      for (const turn of turns) {
        const applied = turn.outcome === "applied";
        const rooms = Array.isArray(turn.rooms) ? turn.rooms : [];
        thread.push({ role: "user", text: String(turn.user || ""), err: false });
        thread.push({ role: "bot", text: String(turn.reply || "…"), err: turn.outcome === "failed", applied, when: Number(turn.at) * 1000,
          areas: applied ? rooms : [], kind: lookKind(turn.looks), looks: applied ? this._looks(turn.looks, rooms) : [] });
      }
      this._thread = thread;
      const last = turns[turns.length - 1];
      this._quick = last?.outcome === "asked" && Array.isArray(last.suggestions) ? last.suggestions : [];
      if (Array.isArray(res?.areas) && res.areas.length) this._focus = res.areas;
      return true;
    } catch (_e) { return false; /* older backend: no history */ }
  }

  async _reloadHistory() {
    if (this._busy || this._reloading) return;
    this._reloading = true;
    try { if (await this._loadHistory(true)) this._renderAll(); }
    finally { this._reloading = false; }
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

    // stage: orb, room, lamps, what runs
    this._elHalo = h("div", { class: "halo" });
    this._elRing = h("div", { class: "ring" });
    this._elOrb = h("div", { class: "orb", role: "img" });
    this._elOrbWrap = h("div", { class: "orbwrap" }, this._elRing, this._elOrb);
    this._elWhere = h("div", { class: "where" });
    this._elCount = h("span", { class: "count" });
    this._elDots = h("div", { class: "dots", "aria-hidden": "true" });
    this._elLampsBtn = h("button", { class: "lampsbtn", type: "button", "aria-expanded": "false", "aria-controls": "lamps", disabled: true, onclick: () => this._toggleLamps() },
      h("span", { class: "line" }, this._elCount, icon("chevron")), this._elDots);
    this._elLampsBtn.querySelector("svg").setAttribute("class", "chev");
    this._elMeter = h("div", { class: "meter tip-up tip-l", hidden: true });
    const whereBox = h("div", { class: "wherebox" }, this._elWhere);
    tipWhenCut(this._elWhere, whereBox);
    const info = h("div", { class: "info" }, whereBox, this._elLampsBtn, this._elMeter);
    this._elNew = h("button", { class: "iconbtn newchat tip-side", type: "button", hidden: true, onclick: () => this._newChat() }, icon("fresh"));
    this._elGear = h("button", { class: "iconbtn gear-btn tip-side", type: "button", hidden: true, onclick: () => this._openSettings() }, icon("gear"));
    const tools = h("div", { class: "tools" }, this._elNew, this._elGear);
    this._elLamps = h("div", { class: "lamps", id: "lamps", role: "group", hidden: true });
    this._elNow = h("div", { class: "now" }); // no live region: the time left would be read out every minute
    // The glow stays on the stage: its own clip box, so tooltips of the stage are not cut.
    const side = h("div", { class: "side" }, h("div", { class: "glow", "aria-hidden": "true" }, this._elHalo),
      h("div", { class: "head" }, this._elOrbWrap, info, tools), this._elLamps, this._elNow);

    // chat: the log and the composer (one pill: field, voice, send)
    this._elMsgs = h("div", { class: "msgs", role: "log", "aria-live": "polite" });
    // A log that sits at its end stays there when its box changes size (a tile appears on
    // the stage, the keyboard opens): the newest message is never pushed out of view.
    this._pinned = true;
    this._elMsgs.addEventListener("scroll", () => { this._pinned = atEnd(this._elMsgs); }, { passive: true });
    if (window.ResizeObserver) {
      new ResizeObserver(() => {
        if (this._pinned) this._elMsgs.scrollTop = this._elMsgs.scrollHeight;
        this._fitPlaceholder();
      }).observe(this._elMsgs);
    }
    this._elInput = h("input", { type: "text", enterkeyhint: "send", autocomplete: "off", autocapitalize: "sentences",
      oninput: () => this._updateComposer(),
      onkeydown: (e) => this._inputKey(e),
      onfocus: () => this._startKeyboard(), onblur: () => setTimeout(() => { if (this.shadowRoot.activeElement !== this._elInput) this._endKeyboard(); }, 200) });
    this._elMic = h("button", { class: "cbtn mic tip-up", type: "button", onclick: () => this._toggleVoice() }, icon("mic"));
    this._elSend = h("button", { class: "cbtn send tip-up", type: "submit", disabled: true,
      onmousedown: (e) => e.preventDefault() }, icon("send")); // the field keeps the focus, the keyboard stays open
    // mousedown would focus the inline field; the click that follows opens the full-screen chat
    // and focuses the field there, inside the same user gesture, so the keyboard opens with it.
    this._elForm = h("form", { class: "composer",
      onmousedown: (e) => { if (this._opensFullscreen(e)) e.preventDefault(); },
      onclick: (e) => { if (this._opensFullscreen(e)) this._openFullscreen(); },
      onsubmit: (e) => { e.preventDefault(); this._send(this._elInput.value); } },
      h("div", { class: "field" }, this._elInput, this._elMic, this._elSend));

    this._elChat = h("div", { class: "chat" }, this._elMsgs, this._elForm);
    this._elCard = h("ha-card", {}, side, this._elChat);
    this._elModal = h("div", {});
    this._elProbe = h("span", { class: "probe", "aria-hidden": "true" });

    this._elFsOrb = h("div", { class: "fsorb", "aria-hidden": "true" });
    this._elFsCount = h("div", { class: "sub" });
    this._elFsNew = h("button", { class: "iconbtn", type: "button", hidden: true, onclick: () => this._newChat() }, icon("fresh"));
    this._elFsClose = h("button", { class: "iconbtn", type: "button", onclick: () => this._closeFullscreen() }, icon("close"));
    const header = h("header", {}, this._elFsOrb, h("div", { class: "titles" }, h("h2", { text: "Light Companion" }), this._elFsCount), this._elFsNew, this._elFsClose);
    this._fsNative = typeof window.HTMLDialogElement === "function" && typeof HTMLDialogElement.prototype.showModal === "function";
    this._elFs = this._fsNative
      ? h("dialog", { class: "fs", "aria-label": "Light Companion", onclose: () => this._closeFullscreen() }, header)
      : h("div", { class: "fs plain", role: "dialog", "aria-modal": "true", "aria-label": "Light Companion", hidden: true, onkeydown: (e) => this._fsKey(e) }, header);
    root.append(this._elCard, this._elModal, this._elFs, this._elProbe);
  }

  _renderAll() {
    if (!this._built) return;
    const t = makeT(this._hass);
    this._elInput.placeholder = this._placeholder();
    this._elInput.setAttribute("aria-label", this._placeholder(true));
    this._elMic.setAttribute("aria-label", this._voice ? t("micStop") : t("mic"));
    this._elMic.dataset.tip = this._voice ? t("micStop") : t("mic");
    this._elMic.setAttribute("aria-pressed", String(!!this._voice));
    this._elSend.setAttribute("aria-label", t("send"));
    this._elSend.dataset.tip = t("send");
    this._elGear.setAttribute("aria-label", t("settings"));
    this._elGear.dataset.tip = t("settings");
    this._elNew.setAttribute("aria-label", t("newChat"));
    this._elNew.dataset.tip = t("newChat");
    this._elLamps.setAttribute("aria-label", t("lamps"));
    for (const [el, key] of [[this._elFsNew, "newChat"], [this._elFsClose, "closeChat"]]) {
      el.setAttribute("aria-label", t(key));
      el.dataset.tip = t(key);
    }

    this._syncTone();
    this._updateGear();
    this._renderMessages();
    this._nowSig = "";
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

  /* The hint in the field; a narrow composer gets a short one instead of a cut-off sentence. */
  _placeholder(full = false) {
    const t = makeT(this._hass);
    if (this._voice) return t("listening");
    const width = this._elForm?.clientWidth || 0;
    return !full && width && width < SHORT_FIELD ? t("placeholderShort") : t("placeholder");
  }

  _fitPlaceholder() {
    if (this._elMic.classList.contains("rec")) return;
    const text = this._placeholder();
    if (this._elInput.placeholder !== text) this._elInput.placeholder = text;
  }

  /* A part that is drawn anew keeps the focus on the control with the same label. When that
     control is gone, a keyboard user lands on `fallback` instead of on the page. Call before
     the redraw; call what it returns after it. */
  _holdFocus(box) {
    const active = this.shadowRoot.activeElement;
    if (!active || !box.contains(active)) return () => {};
    const label = (el) => el.getAttribute("aria-label") || el.textContent;
    const key = label(active);
    const byKeys = active.matches(":focus-visible");
    return (fallback) => {
      const again = [...box.querySelectorAll("button")].find((b) => label(b) === key);
      const target = again || (byKeys ? fallback : null);
      if (target && !target.disabled && !target.hidden) target.focus({ preventScroll: true });
    };
  }

  /* Send lights up once there is something to send. */
  _updateComposer() {
    if (!this._built) return;
    this._elSend.disabled = this._busy || !this._areas.length || !this._elInput.value.trim();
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
    const states = this._hass?.states || {};
    const data = lights.map((l) => ({ info: l, state: states[l.entity_id], ...lightColor(states[l.entity_id]) }));
    const excluded = new Set(this._areas.flatMap((a) => a.lights || []).filter((l) => l.excluded).map((l) => l.entity_id));
    const on = countLightsOn(lights, states, excluded);
    const sig = makeLang(this._hass) + focus.join(",") + "|" + on + "|" + data.map((d) => `${d.info.entity_id}${d.state?.state}${d.rgb}${d.weight.toFixed(2)}`).join(";");
    if (sig === this._lastSig) return;
    this._lastSig = sig;
    const where = !this._areas.length ? "Light Companion" : focus.length ? focus.map((a) => this._areaName(a)).join(", ") : t("wholeHome");
    this._elWhere.textContent = where;
    const avg = averageColor(data);
    const col = css(avg.rgb);
    this._elOrb.style.backgroundColor = col;
    this._elOrb.style.opacity = avg.anyOn ? "1" : ".45";
    this._elOrb.style.setProperty("--col", col);
    this._elOrb.style.setProperty("--lvl", avg.level.toFixed(2));
    this._elOrb.classList.toggle("off", !avg.anyOn);
    this._elHalo.style.backgroundColor = col;
    this._elHalo.style.opacity = avg.anyOn ? String(0.16 + avg.level * 0.26) : "0";
    this._elFsOrb.style.backgroundColor = col;
    this._elFsOrb.style.opacity = avg.anyOn ? "1" : ".45";
    const count = !this._areas.length ? "" : on === 0 ? t("allOff") : on === 1 ? t("lightsOnOne") : t("lightsOnMany").replace("{n}", String(on));
    this._elCount.textContent = count;
    this._elFsCount.textContent = this._areas.length ? [where, count].filter(Boolean).join(" · ") : "";
    this._elOrb.setAttribute("aria-label", [where, count].filter(Boolean).join(": "));
    // One dot per lamp, in step with the count: a group only shows when it is all there is.
    const lamps = data.filter((d) => !d.info.is_group);
    const shown = lamps.length ? lamps : data;
    this._lampData = shown;
    this._elDots.hidden = shown.length > MAX_DOTS || !shown.length;
    this._elDots.replaceChildren(...shown.slice(0, MAX_DOTS).map((d) => h("span", {
      class: "dot" + (d.on ? "" : " off"),
      style: d.on ? `background-color:${css(d.rgb)};box-shadow:0 0 8px ${css(d.rgb)}` : null,
    })));
    this._elLampsBtn.disabled = !shown.length;
    this._elLampsBtn.setAttribute("aria-label", [count, t("lamps")].filter(Boolean).join(" · "));
    if (!shown.length && this._lampsOpen) this._toggleLamps(false);
    this._renderLamps();
  }

  /* ---- lamps ---- */

  _toggleLamps(open = !this._lampsOpen) {
    this._lampsOpen = !!open && !!this._lampData?.length;
    this._elLampsBtn.setAttribute("aria-expanded", String(this._lampsOpen));
    this._elLamps.hidden = !this._lampsOpen;
    this._lampKeys = null;
    this._renderLamps();
  }

  /* The rows stay while the same lamps are shown, so a focused row keeps the focus when a
     color changes; only swatch and value are updated. */
  _renderLamps() {
    if (!this._built || !this._lampsOpen) return;
    const t = makeT(this._hass);
    const list = this._lampData || [];
    const keys = makeLang(this._hass) + list.map((d) => d.info.entity_id).join(",");
    if (keys !== this._lampKeys) {
      this._lampKeys = keys;
      this._lampRows = new Map();
      this._elLamps.replaceChildren(...list.map((d) => {
        const sw = h("span", { class: "sw" });
        const val = h("span", { class: "val" });
        const id = d.info.entity_id;
        this._lampRows.set(id, { sw, val });
        return h("button", { class: "lamp", type: "button", onclick: () => this._moreInfo(id) },
          sw, h("span", { class: "nm", text: d.info.name || id }), val, icon("right"));
      }));
    }
    for (const d of list) {
      const row = this._lampRows.get(d.info.entity_id);
      if (!row) continue;
      row.sw.classList.toggle("off", !d.on);
      row.sw.style.backgroundColor = d.on ? css(d.rgb) : "";
      row.sw.style.boxShadow = d.on ? `0 0 8px ${css(d.rgb)}` : "";
      const bri = d.state?.attributes?.brightness;
      row.val.textContent = d.on
        ? typeof bri === "number" ? `${Math.max(1, Math.round(bri / 2.55))} %` : t("lampOn")
        : d.state && d.state.state !== "off" ? t("lampGone") : t("lampOff");
    }
  }

  /* Home Assistant's own dialog for one light: brightness, color, on and off. */
  _moreInfo(entityId) {
    this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId }, bubbles: true, composed: true }));
  }

  /* ---- status ---- */

  _leftText(until) {
    if (Number.isNaN(until)) return "";
    const t = makeT(this._hass);
    const min = Math.max(1, Math.ceil((until - Date.now()) / 60000));
    return min >= 120 ? t("leftH").replace("{n}", String(Math.round(min / 60))) : t("left").replace("{n}", String(min));
  }

  /* One running room as a tile: its colors, what plays, what it follows. */
  _tileData(area) {
    const t = makeT(this._hass);
    const eng = this._status.engine[area] || {};
    const off = eng.action === "off";
    const key = `p.${eng.pattern}`;
    const bits = [off ? t("lightsOff") : t(key) !== key ? t(key) : eng.pattern || ""];
    if (!off && typeof eng.brightness_pct === "number") bits.push(`${Math.round(eng.brightness_pct)} %`);
    if (eng.source === "music") {
      const title = this._status.planner?.follow?.[area]?.track?.title;
      bits.push(`${t("sourceMusic")}${title ? ` — ${title}` : ""}`);
    }
    const cols = off ? [] : runColors(eng).slice(0, MAX_SWATCHES);
    return {
      area, off, cols, name: this._areaName(area), bits: bits.filter(Boolean),
      live: !off && !!eng.pattern && eng.pattern !== "static",
      since: eng.since ? Date.parse(eng.since) : NaN, until: eng.until ? Date.parse(eng.until) : NaN,
    };
  }

  _renderStatus() {
    if (!this._built) return;
    const t = makeT(this._hass);
    const running = this._activeAreas();
    const planner = this._status.planner || {};
    const follow = running.map((a) => planner.follow?.[a]).find(Boolean);
    const ai = planner.ai;
    const focus = this._focusAreas();
    const inFocus = running.filter((a) => !focus.length || focus.includes(a));
    this._elOrbWrap.classList.toggle("running", inFocus.length > 0);
    // The ring around the orb carries the colors of what runs in the rooms in focus.
    const ring = inFocus.flatMap((a) => runColors(this._status.engine[a])).slice(0, MAX_SWATCHES).map(css);
    if (ring.length > 1) this._elRing.style.setProperty("--ring", [...ring, ring[0]].join(", "));
    else if (ring.length) this._elRing.style.setProperty("--ring", `${ring[0]}, transparent 72%, ${ring[0]}`);
    else this._elRing.style.removeProperty("--ring");

    const tiles = running.slice(0, MAX_STATUS_ROOMS).map((a) => this._tileData(a));
    const rl = !!(follow && (follow.rate_limited || follow.status === "rate_limited" || follow.error === "rate_limited"));
    const sig = JSON.stringify([makeLang(this._hass), running.length, rl, tiles.map((x) => [x.area, x.name, x.cols, x.off, x.live, Number.isNaN(x.until)])]);
    if (sig !== this._nowSig) {
      // Rebuilt only when what runs changes: a focused stop button keeps its focus between pushes.
      this._nowSig = sig;
      this._tiles = new Map();
      const nodes = tiles.map((x) => {
        const sw = h("div", { class: "sw" + (x.off || !x.cols.length ? " dark" : "") + (x.live ? " live" : ""), "aria-hidden": "true" }, x.off ? icon("power") : !x.cols.length ? icon("spark") : null);
        if (x.cols.length) {
          const stops = x.cols.length > 1 ? x.cols : [x.cols[0], shade(x.cols[0], 0.6)];
          sw.style.backgroundColor = css(x.cols[0]);
          sw.style.backgroundImage = `linear-gradient(135deg, ${stops.map(css).join(", ")})`;
        }
        // What runs, its details, the time left: on a one-line row the details give way first.
        const what = h("span", { class: "what" });
        const more = h("span", { class: "more" });
        const left = h("span", { class: "left" });
        const fill = h("i");
        // The tip opens inside the tile: the stage clips what leaves it.
        const stop = h("button", { class: "iconbtn stop tip-side", type: "button", "aria-label": `${t("stop")}: ${x.name}`, "data-tip": t("stop"), onclick: () => this._stop(x.area) }, icon("stop"));
        this._tiles.set(x.area, { what, more, left, fill });
        const name = h("div", { class: "t1", text: x.name });
        const tx = h("div", { class: "tx" }, name, h("div", { class: "t2" }, what, more, left));
        tipWhenCut(name, tx);
        return h("div", { class: "tile" }, sw, tx, stop,
          Number.isNaN(x.until) ? null : h("div", { class: "bar", "aria-hidden": "true" }, fill));
      });
      if (running.length > 1) {
        const extra = running.length - tiles.length;
        nodes.push(h("div", { class: "foot" }, extra > 0 ? h("span", { text: t("more").replace("{n}", String(extra)) }) : null,
          h("button", { class: "textbtn", type: "button", onclick: () => this._stop() }, t("stopAll"))));
      }
      if (rl) nodes.push(h("div", { class: "warnline", role: "status" }, icon("alert"), h("span", { text: t("rateLimitedNote") })));
      const refocus = this._holdFocus(this._elNow);
      this._elNow.replaceChildren(...nodes);
      refocus(this._elNow.querySelector("button") || this._elInput);
    }
    // Time left and progress move on with every push (the server sends one every 10 s).
    for (const x of tiles) {
      const refs = this._tiles?.get(x.area);
      if (!refs) continue;
      const [first, ...details] = x.bits;
      const rest = this._leftText(x.until);
      refs.what.textContent = first || "";
      refs.more.textContent = details.map((d) => ` · ${d}`).join("");
      refs.more.hidden = !details.length;
      refs.left.textContent = rest ? (first ? " · " : "") + rest : "";
      refs.left.hidden = !rest;
      if (!Number.isNaN(x.until) && !Number.isNaN(x.since) && x.until > x.since) {
        refs.fill.style.width = `${(clamp((Date.now() - x.since) / (x.until - x.since), 0, 1) * 100).toFixed(1)}%`;
      }
    }
    // The follow-ups under the last answer depend on what still runs and on how old it is.
    const last = this._thread[this._thread.length - 1];
    const act = `${running.join(",")}|${last && this._fresh(last) ? 1 : 0}`;
    if (act !== this._actSig) {
      this._actSig = act;
      if (last?.applied && !this._busy) this._renderMessages();
    }
    // The AI budget is a detail: it only shows up when it is nearly used.
    const share = ai && typeof ai.used === "number" && ai.limit > 0 ? ai.used / ai.limit : 0;
    this._elMeter.hidden = share < METER_FROM;
    if (share >= METER_FROM) {
      this._elMeter.textContent = `${t("aiShort")} ${ai.used}/${ai.limit}`;
      this._elMeter.className = `meter tip-up tip-l ${share >= 1 ? "bad" : "warn"}`;
      this._elMeter.dataset.tip = t("aiBudgetTip");
      this._elMeter.setAttribute("aria-label", `${t("aiBudgetTip")}: ${ai.used}/${ai.limit}`);
    }
    // The rooms the orb shows can follow from what runs: keep label and colors in step.
    this._updateColors();
  }

  /* Stop one room, or every running one. */
  async _stop(area) {
    for (const id of area ? [area] : this._activeAreas()) {
      try { await this._hass.callWS({ type: "lightcompanion/stop", area_id: id }); }
      catch (err) { this._push("bot", this._errText(errorCode(err)), true); }
    }
  }

  /* ---- chat ---- */

  _push(role, text, isErr = false, extra = {}) {
    this._thread.push({ role, text, err: isErr, at: performance.now(), when: Date.now(), ...extra });
    this._renderMessages(role === "user");
  }

  /* Whether the server still knows the conversation a message belongs to. */
  _fresh(m) { return Date.now() - m.when < CHAT_MEMORY_MS; }

  async _newChat() {
    if (this._busy) return;
    // The button hides itself: a keyboard user carries on in the field.
    const from = this.shadowRoot.activeElement;
    const byKeys = (from === this._elNew || from === this._elFsNew) && from.matches(":focus-visible");
    this._histSig = "";
    this._thread = [];
    this._quick = [];
    this._focus = [];
    this._renderAll();
    if (byKeys) this._elInput.focus({ preventScroll: true });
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

  _greeting() {
    const t = makeT(this._hass);
    const hour = new Date().getHours();
    const hello = t(hour >= 5 && hour < 11 ? "helloMorning" : hour >= 11 && hour < 17 ? "helloDay" : "helloEvening");
    const name = String(this._hass?.user?.name || "").trim().split(/\s+/)[0] || "";
    return name && name.length <= MAX_NAME ? `${hello}, ${name}` : hello;
  }

  /* One applied look: swatches, a few facts (pattern, brightness, duration). */
  _lookItem(look) {
    const t = makeT(this._hass);
    const bits = [];
    const mins = Number(look.duration_min);
    const span = mins > 0 ? (mins >= 120 ? `${Number((mins / 60).toFixed(1)).toLocaleString(makeLang(this._hass))} h` : `${Math.max(1, Math.round(mins))} min`) : "";
    if (look.action === "stop") return { colors: [], bits: [t("stopped")] };
    if (look.action === "off") return { colors: [], bits: [t("lightsOff"), span].filter(Boolean) };
    if (look.action !== "apply") return null;
    const key = `p.${look.pattern}`;
    if (look.pattern && look.pattern !== "static") bits.push(t(key) !== key ? t(key) : String(look.pattern));
    if (typeof look.brightness_pct === "number") bits.push(`${Math.round(look.brightness_pct)} %`);
    if (look.follow_music) bits.push(t("sourceMusic"));
    if (span) bits.push(span);
    return { colors: runColors(look).slice(0, MAX_SWATCHES).map(css), bits };
  }

  /* What an answer applied, one row per group of rooms that got the same look. */
  _looks(raw, areaIds) {
    const groups = new Map();
    for (const item of Array.isArray(raw) ? raw : []) {
      if (!item || typeof item !== "object") continue;
      const { area, ...look } = item;
      const key = JSON.stringify(look);
      if (!groups.has(key)) groups.set(key, { look, areas: [] });
      if (this._areas.some((x) => x.area_id === area)) groups.get(key).areas.push(area);
    }
    const out = [];
    for (const { look, areas } of groups.values()) {
      const row = this._lookItem(look);
      if (row) out.push({ ...row, rooms: areas.map((a) => this._areaName(a)).join(", ") });
    }
    if (!out.length) {
      // A backend before 1.6 names only the rooms.
      const rooms = (areaIds || []).filter((a) => this._areas.some((x) => x.area_id === a)).map((a) => this._areaName(a)).join(", ");
      if (rooms) out.push({ colors: [], bits: [], rooms });
    }
    return out;
  }

  _lookRow(look) {
    return h("div", { class: "did" },
      look.colors.length ? h("span", { class: "sws", "aria-hidden": "true" }, look.colors.map((c) => h("i", { style: `background:${c}` }))) : null,
      look.bits.map((b) => h("span", { class: "bit", text: b })),
      look.rooms ? h("span", { class: "rooms" }, icon("pin"), h("span", { text: look.rooms })) : null);
  }

  _chip(label, onclick, glyph, cls = "") {
    return h("div", { class: `chip ${glyph ? "" : "plain"} ${cls}`.trim() },
      h("button", { class: "sug", type: "button", onclick }, glyph ? icon(glyph) : null, h("span", { text: label })));
  }

  _emptyState() {
    const t = makeT(this._hass);
    const fallback = STRINGS[makeLang(this._hass)].suggestions || [];
    const sugs = this._sugs?.length ? this._sugs : fallback.map((text, i) => ({ text, kind: "context", key: FALLBACK_KEYS[i] }));
    return h("div", { class: "empty" },
      h("div", { class: "hello", text: this._greeting() }),
      h("div", { class: "hint", text: t("emptyHint") }),
      this._areas.length > 1 ? h("div", { class: "help", text: t("roomsHint") }) : null,
      h("div", { class: "sugs" }, sugs.slice(0, MAX_SUGGESTIONS).map((sg) => {
        const fav = sg.kind === "favorite";
        return h("div", { class: "chip" + (fav ? " fav" : "") },
          h("button", { class: "sug" + (fav ? " tip-up tip-l" : ""), type: "button", "data-tip": fav ? t("favTip") : null,
            onclick: () => this._send(sg.text) }, icon(fav ? "history" : SUGGESTION_ICONS[sg.key] || "spark"), h("span", { text: sg.text })),
          fav ? h("button", { class: "forget tip-up", type: "button", "aria-label": `${t("forget")}: ${sg.text}`, "data-tip": t("forget"),
            onclick: (e) => this._forget(sg.text, e.currentTarget) }, icon("close")) : null);
      })),
      this._sugError ? h("div", { class: "notice", role: "status" }, icon("alert"), h("span", { text: t("forgetFail") })) : null);
  }

  /* Under the last answer: the answers the AI offers to its question, a retry after a failed
     request, or one-tap follow-ups to what was just applied. */
  _followUps() {
    const t = makeT(this._hass);
    const thread = this._thread;
    const last = thread[thread.length - 1];
    if (!last || last.role === "user") return null;
    if (this._quick.length) return h("div", { class: "quick answer" }, this._quick.map((q) => this._chip(q, () => this._send(q))));
    if (last.err) {
      const prev = last.retry && !NO_RETRY.has(last.code) ? [...thread].reverse().find((m) => m.role === "user") : null;
      return prev ? h("div", { class: "quick soft" }, this._chip(t("retry"), () => this._send(prev.text, { remember: prev.remember }), "retry")) : null;
    }
    if (!last.applied || last.kind === "stop") return null;
    // Only while what the answer started still runs: after a stop there is nothing to refine.
    const live = (last.areas || []).filter((a) => this._status.engine?.[a]?.active);
    if (!live.length) return null;
    const chips = [];
    // A tap is a follow-up to this answer, not a wish of its own: it stays out of the suggestions.
    // Offered while the server still knows the conversation, or "brighter" would mean nothing.
    if (last.kind !== "off" && this._fresh(last)) {
      for (const [key, glyph] of [["brighter", "sun"], ["dimmer", "moon"], ["warmer", "flame"]]) {
        chips.push(this._chip(t(key), () => this._send(t(key), { remember: false }), glyph));
      }
    }
    // Back to the lights as they were before Light Companion: the server kept that state, no AI call needed.
    const chip = this._chip(t("reset"), () => this._reset(live), "undo");
    const btn = chip.querySelector("button");
    btn.dataset.tip = t("resetTip");
    btn.classList.add("tip-up", "tip-l");
    chips.push(chip);
    return h("div", { class: "quick soft" }, chips);
  }

  /* Stop what runs in the rooms of the last answer: their lights return to the state from
     before Light Companion touched them. */
  async _reset(areas) {
    if (this._busy) return;
    const t = makeT(this._hass);
    const live = areas.filter((a) => this._status.engine?.[a]?.active);
    if (!live.length) { this._push("bot", t("resetNone")); return; }
    // Busy like a request: no second tap, no message and no new chat in between.
    this._busy = true;
    this._busyAt = performance.now();
    this._renderMessages(true);
    let failed = null;
    for (const id of live) {
      try { await this._hass.callWS({ type: "lightcompanion/stop", area_id: id }); }
      catch (err) { failed = errorCode(err); }
    }
    this._busy = false;
    if (failed) this._push("bot", this._errText(failed), true, { code: failed });
    else this._push("bot", t("resetDone"));
  }

  /* The log follows new messages while it is at its end, or when the user just sent one. */
  _renderMessages(toEnd = false) {
    if (!this._built) return;
    const end = toEnd || this._pinned || atEnd(this._elMsgs);
    const top = this._elMsgs.scrollTop;
    const t = makeT(this._hass);
    const nodes = [];
    const notice = (text) => h("div", { class: "notice" }, icon("alert"), h("span", { text }));
    if (this._loadError) {
      nodes.push(notice(this._loadError === "not_loaded" || this._loadError === "unknown_command" ? t("notLoaded") : this._errText(this._loadError)));
    } else if (this._areasLoaded && !this._areas.length) {
      nodes.push(notice(t("noAreas")));
    } else if (!this._areasLoaded) {
      // Placeholder in the shape of the greeting, so nothing jumps when the data arrives.
      nodes.push(h("div", { class: "skel", "aria-hidden": "true" }, h("i"), h("i"), h("i")));
    }
    const thread = this._thread;
    if (!thread.length && this._areas.length && !this._busy) nodes.push(this._emptyState());
    // A message slides in once. The list is drawn anew on every change, so a message that is
    // still on its way carries on from where it was instead of starting over.
    const now = performance.now();
    const rise = (node, at) => {
      const age = now - (at ?? -Infinity);
      if (age >= 0 && age < RISE_MS) { node.classList.add("new"); node.style.animationDelay = `-${Math.round(age)}ms`; }
      return node;
    };
    for (const m of thread) {
      const cls = `bubble ${m.role === "user" ? "user" : "bot"}${m.err ? " err" : ""}`;
      nodes.push(rise(m.err
        ? h("div", { class: cls }, icon("alert"), h("span", { text: m.text }))
        : h("div", { class: cls }, m.text, (m.looks || []).map((look) => this._lookRow(look))), m.at));
    }
    if (this._busy) {
      nodes.push(rise(h("div", { class: "bubble bot typing", role: "status", "aria-label": t("thinking") }, h("span"), h("span"), h("span")), this._busyAt));
    } else {
      const follow = this._followUps();
      if (follow) nodes.push(rise(follow, thread[thread.length - 1]?.at));
    }
    this._elOrbWrap.classList.toggle("busy", this._busy);
    this._elNew.hidden = this._elFsNew.hidden = !thread.length;
    const refocus = this._holdFocus(this._elMsgs);
    this._elMsgs.replaceChildren(...nodes);
    refocus(this._elInput);
    this._elMsgs.scrollTop = end ? this._elMsgs.scrollHeight : top;
    this._pinned = end;
    this._updateComposer();
  }

  /* Arrow up in the empty field brings the last wish back, to change and send it again. */
  _inputKey(e) {
    if (e.key !== "ArrowUp" || e.isComposing || this._elInput.value) return;
    const prev = [...this._thread].reverse().find((m) => m.role === "user");
    if (!prev) return;
    e.preventDefault();
    this._elInput.value = prev.text;
    this._updateComposer();
  }

  async _send(text, opts = {}) {
    text = String(text || "").trim();
    if (!text || !this._areas.length || this._busy) return;
    const hint = this._hint();
    // A tapped chip leaves a half-typed wish in the field alone.
    if (this._elInput.value.trim() === text) this._elInput.value = "";
    // Send switches itself off: a keyboard user carries on in the field.
    if (this.shadowRoot.activeElement === this._elSend) this._elInput.focus({ preventScroll: true });
    this._quick = [];
    this._sugError = false;
    this._push("user", text, false, opts.remember === false ? { remember: false } : {});
    this._busy = true;
    this._busyAt = performance.now();
    this._renderMessages(true);
    const lang = this._hass?.locale?.language || this._hass?.language;
    const msg = { type: "lightcompanion/chat", area_id: hint || undefined, text, language: lang || undefined };
    if (opts.remember === false) msg.remember = false;
    try {
      let res;
      try {
        res = await this._hass.callWS(msg);
      } catch (err) {
        // Between an update and the restart the backend may not know "remember" yet.
        if (msg.remember === undefined || errorCode(err) !== "invalid_format") throw err;
        delete msg.remember;
        res = await this._hass.callWS(msg);
      }
      this._busy = false;
      if (res?.error) {
        // The server reply already says what went wrong, in the user's language.
        this._push("bot", res.reply || this._errText(res.error), true, { code: res.error, retry: true });
      } else {
        // The AI chose the rooms: show what it did there and point the orb at them.
        const applied = (res?.areas || []).filter((a) => this._areas.some((x) => x.area_id === a));
        const raw = Array.isArray(res?.looks) && res.looks.length ? res.looks : res?.plan?.action ? [{ action: res.plan.action }] : [];
        this._quick = Array.isArray(res?.suggestions) ? res.suggestions : [];
        this._push("bot", res?.reply || "…", false, {
          applied: !!res?.applied, areas: applied, kind: lookKind(raw),
          looks: res?.applied ? this._looks(res?.looks, applied) : [],
        });
        if (applied.length) { this._focus = applied; this._renderAll(); }
        if (res?.applied) this._loadSuggestions();
      }
    } catch (err) {
      this._busy = false;
      this._push("bot", this._errText(errorCode(err)), true, { code: errorCode(err), retry: true });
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
    this._elOrbWrap.classList.toggle("listening", on);
    this._voiceLevel(0);
  }

  /* How loud the microphone hears the user, 0..1: orb and button move with the voice. */
  _voiceLevel(level) {
    this._level = level ? Math.max(level, (this._level || 0) * 0.6) : 0; // rises at once, falls softly
    this.style.setProperty("--voice", this._level.toFixed(2));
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
        const pcm = new Int16Array(ev.data);
        let sum = 0;
        for (let i = 0; i < pcm.length; i += 4) sum += pcm[i] * pcm[i];
        this._voiceLevel(clamp(Math.sqrt(sum / Math.max(1, pcm.length / 4)) / 32768 * 7, 0.01, 1));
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
            // Into the field first: while another request runs, the words wait there instead of getting lost.
            if (text) { this._elInput.value = text; this._updateComposer(); this._send(text); }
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
      this._updateComposer();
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
        h("button", { class: "iconbtn", type: "button", "aria-label": t("sClose"), "data-tip": t("sClose"), onclick: () => this._closeSettings() }, icon("close"))),
      body);
    const backdrop = h("div", { class: "backdrop", onmousedown: (e) => { if (e.target === backdrop) { e.preventDefault(); this._closeSettings(); } } }, dialog);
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

    let uid = 0;
    // The label is tied to its control (for / id), so a click on it focuses the field.
    const field = (label, control, help, warn) => {
      const target = control.matches?.("input, select, textarea") ? control : control.querySelector?.("input, select, textarea");
      const id = `lc-set-${++uid}`;
      if (target) target.id = id;
      return h("div", { class: "field-row" },
        h("label", { text: label, for: target ? id : null }), control,
        help ? h("div", { class: "help", text: help }) : null, warn ? h("div", { class: "warn", text: warn }) : null);
    };
    const sec = (title, glyph, ...rows) => h("section", { class: "sec" }, h("h3", {}, icon(glyph), h("span", { text: title })), rows);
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
      return field(a.name || a.area_id, area);
    });

    f.layout = h("textarea", { maxlength: 3000, rows: 5, placeholder: t("sLayoutPh"), "aria-label": t("sLayout"), disabled: ro });
    f.layout.value = s.home_layout || "";

    const providerFields = h("div", { class: "group" });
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
      ro ? h("div", { class: "notice" }, icon("alert"), h("span", { text: t("sReadOnly") })) : null,
      sec(t("secAi"), "spark",
        field(t("sProvider"), f.provider),
        providerFields,
        field(t("sCalls"), calls.wrap)),
      sec(t("secLights"), "bulb",
        field(t("sRate"), rate.wrap),
        h("div", { class: "field-row" }, checkRow(f.strobe, t("sStrobe")), h("div", { class: "warn", text: t("sStrobeWarn") })),
        h("div", { class: "field-row" }, h("span", { class: "lbl", text: t("sExcluded") }), h("div", { class: "list" }, lightRows), h("div", { class: "help", text: t("sExcludedHelp") })),
        field(t("sKeywords"), f.keywords, t("sKeywordsHelp")),
        h("div", { class: "field-row" }, h("span", { class: "lbl", text: t("sSpecial") }), h("div", { class: "list" }, specialRows), h("div", { class: "help", text: t("sSpecialHelp") }))),
      sec(t("secRooms"), "home",
        field(t("sDefaultArea"), f.defArea),
        h("div", { class: "field-row" }, h("span", { class: "lbl", text: t("sRoomNotes") }), h("div", { class: "help", text: t("sRoomNotesHelp") }), h("div", { class: "notes" }, noteRows)),
        h("div", { class: "field-row" }, h("span", { class: "lbl", text: t("sLayout") }), h("div", { class: "help", text: t("sLayoutHelp") }), f.layout)),
      playerRows.length ? sec(t("secMusic"), "music",
        h("div", { class: "field-row" }, h("span", { class: "lbl", text: t("sPlayers") }), h("div", { class: "notes" }, playerRows))) : null,
      sec(t("secDisplay"), "eye",
        h("div", { class: "field-row" }, checkRow(f.panel, t("sPanel")))),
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
