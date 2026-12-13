// ==========================================================================
//  "Bewaar je boek": her book is only on her phone (and browsers clear old
//  website data now and then), so she can keep a copy of her own.
//
//    Download   one .html file with everything inside it: the pages, her
//               photos, the fonts and the page-turning (viewer.js). It opens
//               in any browser, without internet, for as long as she likes.
//    Print      every page on its own sheet (or "Save as PDF").
// ==========================================================================

import { liveEvent } from "../js/live.js";
import { sfx } from "../js/audio.js";

const HERE = new URL("./", import.meta.url);
const FONTS = {
  Grandstander: new URL("../assets/fonts/grandstander.woff2", import.meta.url),
  Caveat: new URL("../assets/fonts/caveat.woff2", import.meta.url),
  Fraunces: new URL("../assets/fonts/fraunces.woff2", import.meta.url),
};

export function setupKeep({ story, sections, demo }) {
  const dialog = document.getElementById("keep-dialog");
  const status = document.getElementById("keep-status");
  const fileButton = document.getElementById("keep-file");
  const printButton = document.getElementById("keep-print");
  const fileName = `Kerstboek ${story.name} ${story.year}.html`.replace(/[^\p{L}\p{N} ._-]/gu, "");

  document.getElementById("keep").addEventListener("click", () => {
    status.textContent = "";
    dialog.showModal();
    sfx("paper");
    liveEvent("book-keep", { step: "open" });
  });

  fileButton.addEventListener("click", async () => {
    fileButton.disabled = true;
    status.textContent = "Even inpakken...";
    try {
      const html = await snapshot({ story, sections });
      const blob = new Blob([html], { type: "text/html" });
      download(blob, fileName);
      status.textContent = "Klaar! Het staat bij je downloads.";
      sfx("chime");
      liveEvent("book-keep", { step: "file", kb: Math.round(blob.size / 1024) });
    } catch (error) {
      console.warn("[keep]", error);
      status.textContent = "Dat lukte niet. Probeer printen of opslaan als PDF.";
    } finally {
      fileButton.disabled = false;
    }
  });

  printButton.addEventListener("click", () => {
    dialog.close();
    liveEvent("book-keep", { step: "print" });
    setTimeout(() => window.print(), 150);
  });

  // printing: every page, in order, flat on its own sheet
  addEventListener("beforeprint", () => preparePrint(sections));
  addEventListener("afterprint", () => document.getElementById("print-copy")?.remove());
  if (demo) document.getElementById("keep-heading").textContent = "Bewaar je boek (voorbeeld)";
}

function preparePrint(sections) {
  document.getElementById("print-copy")?.remove();
  const copy = document.createElement("div");
  copy.id = "print-copy";
  copy.setAttribute("aria-hidden", "true");
  for (const section of sections) {
    const sheet = document.createElement("div");
    sheet.className = "print-sheet";
    const page = clean(section.cloneNode(true));
    page.classList.add("pg--right");
    sheet.append(page);
    copy.append(sheet);
  }
  document.body.append(copy);
}

// a page as it was first drawn: no bubbles, no "inert", nothing found yet
function clean(page) {
  page.removeAttribute("inert");
  page.removeAttribute("aria-hidden");
  page.classList.remove("pg--left");
  page.querySelectorAll(".bk-bubble, .bk-toast").forEach((el) => el.remove());
  page.querySelectorAll(".is-found, .is-open, .is-flipped, .is-wiggling").forEach((el) => el.classList.remove("is-found", "is-open", "is-flipped", "is-wiggling"));
  page.querySelectorAll("[data-said]").forEach((el) => el.removeAttribute("data-said"));
  return page;
}

function download(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

// ==========================================================================
//  The copy: one self-contained page
// ==========================================================================

async function snapshot({ story, sections }) {
  const [css, viewer, fonts] = await Promise.all([
    text(new URL("boek.css", HERE)),
    text(new URL("viewer.js", HERE)),
    Promise.all(Object.entries(FONTS).map(async ([family, url]) => [family, await dataUrl(url)])),
  ]);
  const fontFaces = fonts.map(([family, src]) => `@font-face{font-family:"${family}";src:url("${src}") format("woff2");font-weight:100 900;font-display:block}`).join("\n");
  const bookCss = css.replace(/@font-face\s*{[^}]*}/g, ""); // already above, with the font inside

  // the pages as they were drawn, with every picture inside them
  const holder = document.createElement("div");
  for (const section of sections) holder.append(clean(section.cloneNode(true)));
  for (const img of holder.querySelectorAll("img")) {
    const src = img.getAttribute("src") ?? "";
    if (!src.startsWith("data:")) {
      try {
        img.setAttribute("src", await dataUrl(new URL(src, location.href)));
      } catch {
        img.closest(".bk-polaroid")?.remove();
      }
    }
    img.removeAttribute("loading");
  }
  const defs = [...document.querySelectorAll("svg.bk-defs, #pot-defs")].map((svg) => svg.outerHTML).join("\n");
  const title = `Een bijzondere kerstavond voor ${story.name}`;

  return `<!DOCTYPE html>
<html lang="nl" class="no-js">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${escapeHtml(title)}</title>
<meta name="description" content="${escapeHtml(`Het kerstboek van ${story.name}, kerst ${story.year}. Opgeschreven door ${story.cat}.`)}">
<style>
${fontFaces}
:root{--cranberry:#b8283f;--gold:#e2a73a;--snow:#f3f6f2;--gutter:16px;--font-display:"Grandstander","Trebuchet MS",system-ui,sans-serif;--font-hand:"Caveat","Segoe Print","Bradley Hand",cursive;color-scheme:dark}
*,*::before,*::after{box-sizing:border-box}
html{-webkit-text-size-adjust:100%;text-size-adjust:100%}
body{margin:0;font-family:var(--font-display);color:var(--snow);-webkit-tap-highlight-color:transparent}
.visually-hidden{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
img,svg{display:block;max-width:100%}
button{font:inherit}
${bookCss}
.book-top{grid-template-columns:1fr}
.book-top__title{max-width:90vw;justify-self:center}
/* opened somewhere that doesn't run scripts (a file preview): the pages one under the other */
html.no-js:has(> body.book-page){height:auto;overflow:visible}
.no-js body.book-page{position:static;display:block;height:auto;overflow:visible;padding-bottom:24px}
.no-js .desk{margin:0}
.no-js #book{position:static;transform:none;width:auto;height:auto}
.no-js #book>.pg{position:relative;width:480px;height:680px;margin:20px auto;box-shadow:0 8px 24px rgb(0 0 0 / .45)}
.no-js #book>.pg::after{display:none}
.no-js .book-nav,.no-js .book-glow,.no-js .bk-flap,.no-js .bk-seal,.no-js .bk-flip-hint,.no-js .bk-pass__back{display:none}
.no-js .bk-envelope__letter{transform:translateY(-90px)}
.no-js .bk-envelope__flap{transform:rotateX(180deg)}
@media (max-width:470px){.no-js #book>.pg{zoom:.9}}
@media (max-width:430px){.no-js #book>.pg{zoom:.8}}
@media (max-width:390px){.no-js #book>.pg{zoom:.74}}
@media (max-width:350px){.no-js #book>.pg{zoom:.66}}
</style>
</head>
<body class="book-page keepsake">
${defs}
<header class="book-top"><p class="book-top__title" id="chapter-name">${escapeHtml(title)}</p></header>
<main class="desk" id="desk"><div class="book-glow" aria-hidden="true"></div><div id="book" aria-roledescription="boek" aria-label="${escapeHtml(title)}">
${holder.innerHTML}
</div></main>
<nav class="book-nav" aria-label="Bladeren">
<button class="book-nav__btn" id="prev" type="button" aria-label="Vorige bladzijde"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5 L8 12 L15 19" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
<p class="book-nav__where" id="where"></p>
<button class="book-nav__btn" id="next" type="button" aria-label="Volgende bladzijde"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5 L16 12 L9 19" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
</nav>
<script type="module">
document.documentElement.classList.remove("no-js");
${viewer}

// ---------- the copy she keeps: the same book, offline ----------
const ctx = (() => { try { return new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } })();
function rustle() {
  if (!ctx) return;
  if (ctx.state === "suspended") ctx.resume();
  const length = Math.floor(ctx.sampleRate * 0.28);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 2) * Math.sin((i / length) * Math.PI);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = 2600;
  const gain = ctx.createGain();
  gain.gain.value = 0.22;
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start();
}
const pages = [...document.querySelectorAll("#book > .pg")];
const names = pages.map((p) => p.getAttribute("aria-label") ?? "");
const viewer = createViewer(document.getElementById("book"), {
  desk: document.getElementById("desk"),
  foundKey: ${JSON.stringify(`kerstboek-${story.name}-${story.year}-gevonden`)},
  onSound: (name) => name === "flip" && rustle(),
  onTurn: () => show(),
});
function show() {
  const shown = viewer.visible();
  const right = shown.at(-1) ?? 0;
  const last = pages.length - 1;
  document.getElementById("where").textContent = right === 0 ? "Voorkant" : right === last ? "Achterkant" : shown.length > 1 ? shown[0] + "–" + shown[1] : right + " / " + last;
  document.getElementById("chapter-name").textContent = (names[right] || "").replace(/, bladzijde \\d+$/, "") || ${JSON.stringify(title)};
  document.getElementById("prev").disabled = right === 0 && shown.length === 1;
  document.getElementById("next").disabled = viewer.atEnd();
}
show();
document.getElementById("prev").addEventListener("click", () => viewer.prev());
document.getElementById("next").addEventListener("click", () => viewer.next());
</script>
</body>
</html>`;
}

async function text(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return response.text();
}

async function dataUrl(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  const blob = await response.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

function escapeHtml(text) {
  return String(text).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
}
