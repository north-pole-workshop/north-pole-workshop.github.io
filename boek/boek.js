// ==========================================================================
//  Her Christmas book: gather the evening, write the pages, open the book.
//  (What's in which file: see the comment at the top of boek/index.html.)
//
//  ?demo shows the book with a made-up evening (boek/demo.js), so you can
//  look at it before Christmas Eve without playing everything first.
// ==========================================================================

import { config } from "../js/config.js";
import { startLive, liveEvent, liveReady } from "../js/live.js";
import { sfx, soundButton } from "../js/audio.js";
import { leaveTo } from "../js/transition.js";
import { HUB_URL, markBookOpened, bookOpened } from "../js/progress.js";
import { remember } from "../js/journal.js";
import { restUnseen } from "../js/quiet.js";
import { drawCertificate } from "../js/certificate.js";
import "../js/cheers.js"; // the family's cheers pop up here too
import { injectPotDefs } from "../games/potten/art.js";
import { readSources, buildStory } from "./story.js";
import { bookPages } from "./pages.js";
import { bookDefs } from "./art.js";
import { createViewer } from "./viewer.js";
import { demoSources, demoConfig } from "./demo.js";
import { setupKeep } from "./keep.js";

const POSITION_KEY = "secret-santa-book";
const FOUND_KEY = "secret-santa-book-found";
const RESUME_MS = 3 * 3600 * 1000; // back within three hours: open where she was

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const demo = params.has("demo");
const cfg = demo ? demoConfig(config) : config;
const sources = demo ? demoSources() : readSources();
const story = buildStory(sources, cfg);
const bookEl = $("book");

if (demo) document.body.classList.add("is-demo");

// ---------- the drawings' shared parts, then the pages ----------

document.body.insertAdjacentHTML("afterbegin", bookDefs());
injectPotDefs();

const certificate = story.ending.finale ? await certificatePicture() : null;
const { pages, chapters } = bookPages(story, { certificate });
const sections = pages.map((page, i) => {
  const section = document.createElement("section");
  section.className = `pg ${page.cls}`.trim();
  section.id = `p${i}`;
  section.setAttribute("aria-label", page.chapter && i ? `${page.chapter}, bladzijde ${i}` : page.chapter ?? `Bladzijde ${i}`);
  const numbered = i > 1 && i < pages.length - 1 && !/pg--(cover|back|endpaper)/.test(page.cls);
  section.innerHTML = `${page.html}${numbered ? `<p class="pg__num">${i}</p>` : ""}`;
  return section;
});
bookEl.append(...sections);

// long letters get a smaller hand, so they fit their page
await document.fonts?.ready;
// and lists that could run off the bottom of their page lose what doesn't fit
// (data-trim: how far from the bottom of the page they have to stop)
for (const list of bookEl.querySelectorAll("[data-trim]")) {
  const page = list.closest(".pg").getBoundingClientRect();
  const limit = page.bottom - Number(list.dataset.trim || 58);
  const runsOver = () => [...list.children].some((child) => child.getBoundingClientRect().bottom > limit);
  while (list.children.length > 1 && runsOver()) list.lastElementChild.remove();
}
for (const el of bookEl.querySelectorAll("[data-fit]")) {
  let size = parseFloat(getComputedStyle(el).fontSize);
  while (el.scrollHeight > el.clientHeight + 1 && size > 15) {
    size -= 1;
    el.style.fontSize = `${size}px`;
  }
}

// ---------- open the book ----------

const saved = demo ? null : readPosition();
const startAt = saved && Date.now() - saved.t < RESUME_MS ? saved.page : 0;
const viewer = createViewer(bookEl, {
  desk: $("desk"),
  at: startAt,
  foundKey: demo ? null : FOUND_KEY,
  onTurn: ({ page }) => turned(page),
  onSound: (name) => sfx({ open: "paper", flip: "flip", paper: "paper", mrrp: "mrrp", squeak: "squeak", pop: "pop" }[name] ?? name),
  onFind: ({ n, of }) => {
    liveEvent("book-find", { n, of });
    if (n === of) setTimeout(() => sfx("fanfare"), 300);
  },
});

function turned(page) {
  const shown = viewer.visible();
  const right = shown.at(-1) ?? page;
  const chapterName = pages[right]?.chapter ?? pages[shown[0]]?.chapter ?? "Mijn kerstboek";
  $("chapter-name").textContent = chapterName;
  const last = pages.length - 1;
  $("where").textContent = right === 0 ? "Voorkant" : right === last ? "Achterkant" : shown.length > 1 ? `${shown[0]}–${shown[1]}` : `${right} / ${last}`;
  $("prev").disabled = right === 0 && shown.length === 1;
  $("next").disabled = viewer.atEnd();
  if (!demo) {
    try {
      localStorage.setItem(POSITION_KEY, JSON.stringify({ page: right, t: Date.now() }));
    } catch {
      // fine
    }
  }
  liveEvent("book-page", { page: right, of: last, chapter: pages[right]?.chapter ?? null });
}

turned(startAt);
$("prev").addEventListener("click", () => viewer.prev());
$("next").addEventListener("click", () => viewer.next());

// first time: how to turn the pages (and on a phone on its side: it's bigger upright)
const sideways = () => matchMedia("(orientation: landscape) and (max-height: 520px)").matches && matchMedia("(pointer: coarse)").matches;
function hint(text) {
  const el = $("hint");
  el.textContent = text;
  el.hidden = false;
  el.style.animation = "none";
  void el.offsetWidth;
  el.style.animation = "";
  clearTimeout(hint.timer);
  hint.timer = setTimeout(() => (el.hidden = true), 6000);
}
if (sideways()) hint("Tip: houd je telefoon rechtop, dan is de bladzijde groter");
else if (!readPosition() || demo) hint("Veeg of tik op de rand om te bladeren");
let toldSideways = sideways();
addEventListener("resize", () => {
  if (!toldSideways && sideways()) {
    toldSideways = true;
    hint("Tip: houd je telefoon rechtop, dan is de bladzijde groter");
  }
});

// ---------- back to the living room, sound, live view, keeping it ----------

for (const link of document.querySelectorAll("[data-back]")) {
  link.href = HUB_URL.href;
  link.addEventListener("click", (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    leaveTo(HUB_URL.href, { color: "cranberry", from: link, to: "de woonkamer" });
  });
}
const back = document.querySelector(".book-top [data-back]");
const left = document.createElement("div");
left.className = "game-bar__left";
back.replaceWith(left);
left.append(back, soundButton());

setupKeep({ story, sections, demo });

if (!demo) {
  startLive({ page: "haar kerstboek", kind: "book" });
  if (!bookOpened()) {
    markBookOpened();
    remember("book", {});
    // the family's watch page should hear this one, so wait for it to be connected
    liveReady().then(() => liveEvent("book-open", { pages: pages.length, chapters: chapters.length }));
  }
}

// ---------- helpers ----------

function readPosition() {
  try {
    const saved = JSON.parse(localStorage.getItem(POSITION_KEY));
    return saved && Number.isFinite(saved.page) ? saved : null;
  } catch {
    return null;
  }
}

// Her certificate from the living room wall, small enough for a page
async function certificatePicture() {
  try {
    const progress = sources.progress ?? {};
    const canvas = await drawCertificate({
      name: story.name,
      year: progress.finale ?? story.year,
      steps: (cfg.presents ?? []).map((p) => ({ title: p.title, stars: progress.stars?.[p.id] ?? 0 })),
      caught: Math.min(story.runaways.caught, story.runaways.total),
      total: story.runaways.total,
      cat: story.cat,
      from: story.from.charAt(0).toUpperCase() + story.from.slice(1),
    });
    const small = document.createElement("canvas");
    small.width = 540;
    small.height = 675;
    small.getContext("2d").drawImage(canvas, 0, 0, small.width, small.height);
    return small.toDataURL("image/jpeg", 0.86);
  } catch {
    return null;
  }
}

// for tests: a look inside
if (window.__BOOK_TEST) window.__book = { viewer, story, pages, chapters };

// looping animations rest while nobody can see them (js/quiet.js)
restUnseen();

// Now and then a glint runs over the gold letters of the title: every seven
// seconds, while the cover can be seen (boek.css)
function glintTitle() {
  const title = document.querySelector(".bk-cover__title");
  if (!title || document.hidden) return;
  const box = title.getBoundingClientRect();
  if (!box.width || box.right < 0 || box.left > innerWidth || box.bottom < 0 || box.top > innerHeight) return;
  if (title.checkVisibility && !title.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return;
  title.classList.remove("is-glinting");
  void title.offsetWidth; // (so it runs again)
  title.classList.add("is-glinting");
}
setTimeout(() => {
  glintTitle();
  setInterval(glintTitle, 7000);
}, 1500);
