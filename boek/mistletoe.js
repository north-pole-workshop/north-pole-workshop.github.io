// ==========================================================================
//  Mistletoe, drawn for the book: the same grey cat with the pink cheeks who
//  talks to her all evening (js/companion.js), now in all sorts of poses.
//
//    mistletoe({ pose: "sit", hat: "santa", mood: "happy", say: "Miauw!" })
//
//  pose  sit | write | peek | sleep | wave | sign
//  hat   santa | chef | pilot | scarf | glasses | none (scarf and glasses
//        can go together with a hat: { hat: "santa", scarf: true })
//  mood  open | happy | wink | sleepy | wow
//  say   lines he says when tapped (several: "a|b|c")
//  label what a screen reader says
// ==========================================================================

const GREY = "#7c828c";
const GREY_DARK = "#6b707a";
const GREY_DEEP = "#5f646d";
const PINK = "#f2b3bf";
const NOSE = "#e3879a";
const MUZZLE = "#eef0f2";
const EYE = "#2a2d33";
const RED = "#c23048";
const RED_LIGHT = "#d8404f";
const CREAM = "#f6efe1";

// ---------- the head (same face as the companion's, 120 x 124) ----------

function eyes(mood) {
  if (mood === "happy") {
    return `<g fill="none" stroke="${EYE}" stroke-width="4" stroke-linecap="round"><path d="M 36 76 Q 43 66 50 76"/><path d="M 70 76 Q 77 66 84 76"/></g>`;
  }
  if (mood === "sleepy") {
    return `<g fill="none" stroke="${EYE}" stroke-width="3.6" stroke-linecap="round"><path d="M 36 74 Q 43 80 50 74"/><path d="M 70 74 Q 77 80 84 74"/></g>`;
  }
  if (mood === "wink") {
    return `<circle cx="43" cy="74" r="6" fill="${EYE}"/><circle cx="45" cy="72" r="2" fill="#fff"/>
      <path d="M 70 76 Q 77 66 84 76" fill="none" stroke="${EYE}" stroke-width="4" stroke-linecap="round"/>`;
  }
  if (mood === "wow") {
    return `<circle cx="43" cy="73" r="9" fill="#fff"/><circle cx="77" cy="73" r="9" fill="#fff"/>
      <circle cx="43" cy="74" r="5.5" fill="${EYE}"/><circle cx="77" cy="74" r="5.5" fill="${EYE}"/>
      <circle cx="45" cy="72" r="1.8" fill="#fff"/><circle cx="79" cy="72" r="1.8" fill="#fff"/>`;
  }
  // (open eyes blink now and then: .bk-eyes in boek.css)
  return `<g class="bk-eyes"><circle cx="43" cy="74" r="6" fill="${EYE}"/><circle cx="77" cy="74" r="6" fill="${EYE}"/>
    <circle cx="45" cy="72" r="2" fill="#fff"/><circle cx="79" cy="72" r="2" fill="#fff"/></g>`;
}

function mouth(mood) {
  if (mood === "wow") return `<path d="M 54 95 Q 60 106 66 95 Z" fill="#7a2a3a"/>`;
  if (mood === "sleepy") return `<path d="M 54 96 Q 60 99 66 96" fill="none" stroke="${EYE}" stroke-width="2.4" stroke-linecap="round"/>`;
  return `<path d="M 51 95 Q 55.5 101 60 95 Q 64.5 101 69 95" fill="none" stroke="${EYE}" stroke-width="2.5" stroke-linecap="round"/>`;
}

function hatMarkup(hat) {
  switch (hat) {
    case "santa":
      return `<path d="M 30 44 Q 38 10 74 8 Q 98 8 110 34 Q 102 30 96 32 Q 88 22 74 24 Q 56 26 52 44 Z" fill="${RED}"/>
        <path d="M 30 44 Q 38 10 74 8 Q 84 8 92 12 Q 70 14 58 30 Q 52 38 50 44 Z" fill="${RED_LIGHT}" opacity="0.7"/>
        <rect x="24" y="38" width="64" height="13" rx="6.5" fill="${CREAM}"/>
        <circle cx="108" cy="36" r="8" fill="${CREAM}"/>`;
    case "chef":
      return `<g><circle cx="42" cy="22" r="15" fill="#fff"/><circle cx="60" cy="14" r="17" fill="#fff"/><circle cx="78" cy="22" r="15" fill="#fff"/>
        <rect x="34" y="22" width="52" height="22" rx="5" fill="#fff"/><rect x="34" y="36" width="52" height="8" rx="3" fill="#e6dfd2"/></g>`;
    case "pilot":
      return `<path d="M 24 52 Q 26 14 60 12 Q 94 14 96 52 Q 82 40 60 40 Q 38 40 24 52 Z" fill="#8a5a33"/>
        <path d="M 30 44 Q 40 24 60 22 Q 70 22 78 26 Q 56 28 44 46 Z" fill="#a8743f" opacity="0.8"/>
        <g transform="translate(0 2)"><rect x="34" y="34" width="52" height="7" rx="3.5" fill="#4d5560"/>
        <circle cx="46" cy="37" r="10" fill="#b8dcef" stroke="#4d5560" stroke-width="4"/><circle cx="74" cy="37" r="10" fill="#b8dcef" stroke="#4d5560" stroke-width="4"/>
        <path d="M 41 33 L 46 30" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/><path d="M 69 33 L 74 30" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/></g>`;
    default:
      return "";
  }
}

function glassesMarkup() {
  return `<g fill="none" stroke="#3b2a1f" stroke-width="2.6"><circle cx="43" cy="74" r="11"/><circle cx="77" cy="74" r="11"/><path d="M 54 73 Q 60 69 66 73"/><path d="M 32 72 L 22 68 M 88 72 L 98 68"/></g>
    <path d="M 36 68 L 40 65" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity="0.8"/>`;
}

/** The head on its own, 120 x 124 (what the companion looks like). */
export function head({ mood = "open", hat = "santa", glasses = false } = {}) {
  const ears = hat === "pilot" ? "" : `<path d="M 18 60 L 22 22 L 50 44 Z" fill="${GREY_DARK}"/><path d="M 25 51 L 27 32 L 43 44 Z" fill="${PINK}"/>
    <path d="M 102 60 L 98 22 L 70 44 Z" fill="${GREY_DARK}"/><path d="M 95 51 L 93 32 L 77 44 Z" fill="${PINK}"/>`;
  return `${ears}
    <ellipse cx="60" cy="78" rx="46" ry="40" fill="${GREY}"/>
    <ellipse cx="60" cy="94" rx="21" ry="14" fill="${MUZZLE}"/>
    <circle cx="34" cy="90" r="7" fill="${PINK}" opacity="0.65"/><circle cx="86" cy="90" r="7" fill="${PINK}" opacity="0.65"/>
    ${eyes(mood)}
    <path d="M 55 86 L 65 86 L 60 92 Z" fill="${NOSE}"/>
    ${mouth(mood)}
    <g stroke="#e9ecef" stroke-width="1.8" stroke-linecap="round"><path d="M 38 94 L 14 90"/><path d="M 38 98 L 15 101"/><path d="M 82 94 L 106 90"/><path d="M 82 98 L 105 101"/></g>
    ${glasses ? glassesMarkup() : ""}
    ${hatMarkup(hat)}`;
}

function scarfMarkup(x, y) {
  return `<g transform="translate(${x} ${y})">
    <path d="M -40 0 Q 0 16 40 0 L 42 14 Q 0 30 -42 14 Z" fill="${RED}"/>
    <path d="M -40 0 Q 0 16 40 0" fill="none" stroke="${CREAM}" stroke-width="3" stroke-dasharray="7 7"/>
    <path d="M 16 14 L 30 54 L 14 56 L 6 20 Z" fill="${RED_LIGHT}"/>
    <path d="M 17 50 L 31 48 M 15 42 L 28 40" stroke="${CREAM}" stroke-width="3"/>
    <path d="M 14 56 l 2 6 M 20 55 l 2 7 M 26 54 l 2 6" stroke="${RED}" stroke-width="2.4" stroke-linecap="round"/>
  </g>`;
}

// ---------- the poses ----------

const POSES = {
  // sitting up straight, tail curled round her paws (200 x 250)
  sit: ({ mood, hat, glasses, scarf }) => ({
    box: "0 0 200 250",
    art: `
      <path class="bk-tail" d="M 150 222 Q 196 214 186 170 Q 180 146 160 150" fill="none" stroke="${GREY_DARK}" stroke-width="17" stroke-linecap="round"/>
      <path d="M 52 236 Q 40 160 74 120 L 126 120 Q 160 160 148 236 Z" fill="${GREY}"/>
      <ellipse cx="62" cy="224" rx="22" ry="17" fill="${GREY_DARK}"/><ellipse cx="138" cy="224" rx="22" ry="17" fill="${GREY_DARK}"/>
      <path d="M 84 130 Q 100 124 116 130 Q 120 158 100 182 Q 80 158 84 130 Z" fill="${MUZZLE}"/>
      <ellipse cx="82" cy="236" rx="15" ry="10" fill="${MUZZLE}"/><ellipse cx="118" cy="236" rx="15" ry="10" fill="${MUZZLE}"/>
      <path d="M 76 238 l 0 -5 M 82 239 l 0 -6 M 88 238 l 0 -5 M 112 238 l 0 -5 M 118 239 l 0 -6 M 124 238 l 0 -5" stroke="#c9ccd1" stroke-width="1.6" stroke-linecap="round"/>
      ${scarf ? scarfMarkup(100, 124) : ""}
      <g transform="translate(40 8)">${head({ mood, hat, glasses })}</g>`,
  }),

  // sitting at her notebook with a pencil, glasses on (240 x 220)
  write: ({ mood, hat }) => ({
    box: "0 0 240 220",
    art: `
      <path d="M 170 150 Q 214 150 210 112 Q 206 92 190 96" fill="none" stroke="${GREY_DARK}" stroke-width="15" stroke-linecap="round"/>
      <path d="M 66 200 Q 56 140 90 112 L 150 112 Q 182 140 172 200 Z" fill="${GREY}"/>
      <g transform="translate(60 2)">${head({ mood, hat, glasses: true })}</g>
      <!-- the notebook -->
      <path d="M 20 178 L 120 164 L 220 178 L 220 214 L 120 204 L 20 214 Z" fill="#fffaf0" stroke="#3b2a1f" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M 120 164 L 120 204" stroke="#3b2a1f" stroke-width="2"/>
      <path d="M 36 184 L 106 175 M 36 194 L 96 186 M 36 204 L 104 195 M 134 176 L 204 185 M 134 186 L 190 193" stroke="#7a8aa6" stroke-width="2" stroke-linecap="round" opacity="0.7"/>
      <path d="M 20 214 L 120 204 L 220 214 L 220 218 L 120 209 L 20 218 Z" fill="${RED}"/>
      <!-- paws, one with the pencil -->
      <ellipse cx="88" cy="176" rx="15" ry="10" fill="${MUZZLE}"/>
      <g transform="translate(160 168) rotate(-32)">
        <rect x="-4" y="-46" width="8" height="46" fill="#f2c14e"/><path d="M -4 0 L 4 0 L 0 9 Z" fill="#e8c9a0"/><path d="M -1.4 6 L 1.4 6 L 0 9 Z" fill="#3b2a1f"/>
        <rect x="-4" y="-52" width="8" height="7" fill="#e3879a"/><rect x="-4" y="-46" width="8" height="3" fill="#b8b8b8"/>
      </g>
      <ellipse cx="156" cy="176" rx="15" ry="10" fill="${MUZZLE}"/>`,
  }),

  // just the head and two paws over an edge (150 x 120; the edge is at y 112)
  peek: ({ mood, hat }) => ({
    box: "0 0 150 120",
    art: `<g transform="translate(15 0)">${head({ mood, hat })}</g>
      <ellipse cx="44" cy="112" rx="17" ry="11" fill="${MUZZLE}"/><ellipse cx="106" cy="112" rx="17" ry="11" fill="${MUZZLE}"/>
      <path d="M 37 116 l 0 -5 M 44 117 l 0 -6 M 51 116 l 0 -5 M 99 116 l 0 -5 M 106 117 l 0 -6 M 113 116 l 0 -5" stroke="#c9ccd1" stroke-width="1.6" stroke-linecap="round"/>`,
  }),

  // curled up asleep, tail round her nose (220 x 130)
  sleep: ({ hat }) => ({
    box: "0 0 220 130",
    art: `
      <ellipse cx="112" cy="118" rx="92" ry="10" fill="#000" opacity="0.12"/>
      <path d="M 30 96 Q 26 40 100 36 Q 186 34 192 88 Q 196 118 150 118 L 60 118 Q 32 118 30 96 Z" fill="${GREY}"/>
      <path d="M 70 112 Q 120 120 188 98 Q 200 118 164 122 Q 110 128 70 112 Z" fill="${GREY_DARK}"/>
      <path d="M 150 56 Q 176 60 180 84" fill="none" stroke="${GREY_DARK}" stroke-width="5" stroke-linecap="round" opacity="0.5"/>
      <g transform="translate(4 30) scale(0.72)">${head({ mood: "sleepy", hat })}</g>
      <ellipse cx="62" cy="112" rx="18" ry="9" fill="${MUZZLE}"/>
      <path d="M 20 118 Q 60 132 104 116" fill="none" stroke="${GREY_DARK}" stroke-width="14" stroke-linecap="round"/>`,
  }),

  // sitting, one paw up: hallo! (200 x 250)
  wave: ({ mood, hat, glasses, scarf }) => ({
    box: "0 0 210 250",
    art: `
      <path class="bk-tail" d="M 150 222 Q 196 214 186 170 Q 180 146 160 150" fill="none" stroke="${GREY_DARK}" stroke-width="17" stroke-linecap="round"/>
      <path d="M 52 236 Q 40 160 74 120 L 126 120 Q 160 160 148 236 Z" fill="${GREY}"/>
      <ellipse cx="62" cy="224" rx="22" ry="17" fill="${GREY_DARK}"/><ellipse cx="138" cy="224" rx="22" ry="17" fill="${GREY_DARK}"/>
      <path d="M 84 130 Q 100 124 116 130 Q 120 158 100 182 Q 80 158 84 130 Z" fill="${MUZZLE}"/>
      <ellipse cx="82" cy="236" rx="15" ry="10" fill="${MUZZLE}"/>
      <g class="bk-cat-wave"><path d="M 132 150 Q 160 130 168 96" fill="none" stroke="${GREY}" stroke-width="22" stroke-linecap="round"/>
      <ellipse cx="170" cy="90" rx="14" ry="12" fill="${MUZZLE}"/><path d="M 164 82 l -2 -5 M 170 80 l 0 -6 M 176 82 l 2 -5" stroke="#c9ccd1" stroke-width="1.6" stroke-linecap="round"/></g>
      ${scarf ? scarfMarkup(100, 124) : ""}
      <g transform="translate(40 8)">${head({ mood, hat, glasses })}</g>`,
  }),

  // holding up a sign (220 x 260); the sign's words go in sign
  sign: ({ mood, hat, sign = "" }) => ({
    box: "0 0 220 260",
    art: `
      <path class="bk-tail" d="M 160 236 Q 206 228 196 184 Q 190 160 170 164" fill="none" stroke="${GREY_DARK}" stroke-width="17" stroke-linecap="round"/>
      <path d="M 62 250 Q 50 174 84 134 L 136 134 Q 170 174 158 250 Z" fill="${GREY}"/>
      <ellipse cx="72" cy="238" rx="22" ry="17" fill="${GREY_DARK}"/><ellipse cx="148" cy="238" rx="22" ry="17" fill="${GREY_DARK}"/>
      <g transform="translate(50 22)">${head({ mood, hat })}</g>
      <rect x="20" y="150" width="180" height="70" rx="8" fill="#fffaf0" stroke="#8a6a44" stroke-width="3" transform="rotate(-3 110 185)"/>
      <text x="110" y="196" text-anchor="middle" font-family="Caveat, cursive" font-weight="700" font-size="34" fill="${RED}" transform="rotate(-3 110 185)">${sign}</text>
      <ellipse cx="40" cy="168" rx="14" ry="11" fill="${MUZZLE}"/><ellipse cx="180" cy="162" rx="14" ry="11" fill="${MUZZLE}"/>`,
  }),
};

/**
 * Mistletoe as an <svg>. className: extra classes (for placing him on the page).
 * Tapping him says the `say` lines (boek/viewer.js), if any.
 */
export function mistletoe({ pose = "sit", mood = "open", hat = "santa", glasses = false, scarf = false, say = "", sign = "", label = "", className = "", style = "" } = {}) {
  const drawn = (POSES[pose] ?? POSES.sit)({ mood, hat, glasses, scarf, sign: escapeText(sign) });
  const tap = say ? ` data-say="${escapeAttr(say)}" role="button" tabindex="0"` : ` aria-hidden="true"`;
  const name = label || (say ? "Mistletoe" : "");
  return `<svg class="bk-cat bk-cat--${pose} ${className}" viewBox="${drawn.box}"${tap}${name && say ? ` aria-label="${escapeAttr(name)}"` : ""}${style ? ` style="${style}"` : ""}>${drawn.art}</svg>`;
}

/** A little Mistletoe head for next to his notes in the margins. */
export function mistletoeHead({ mood = "happy", hat = "santa", className = "" } = {}) {
  return `<svg class="bk-cat-head ${className}" viewBox="0 0 120 124" aria-hidden="true">${head({ mood, hat })}</svg>`;
}

/** His paw print, for signing. */
export function pawPrint(color = "#3b2a1f") {
  return `<svg class="paw" viewBox="0 0 60 60" aria-hidden="true"><g fill="${color}">
    <ellipse cx="30" cy="40" rx="14" ry="12"/><ellipse cx="14" cy="24" rx="6" ry="8"/><ellipse cx="25" cy="15" rx="6" ry="8"/>
    <ellipse cx="37" cy="15" rx="6" ry="8"/><ellipse cx="47" cy="24" rx="6" ry="8"/></g></svg>`;
}

export function escapeText(text) {
  return String(text ?? "").replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
}

export function escapeAttr(text) {
  return escapeText(text).replace(/"/g, "&quot;");
}
