// ==========================================================================
//  Wrapping paper between the living room and the games.
//
//  Leaving a page, the present's own wrapping paper closes over the screen
//  (growing from the present she tapped); on the next page it tears open
//  again. So going into a game feels like opening that present, and coming
//  back feels like the room being unwrapped.
//
//    leaveTo(url, { color: "cranberry", from: element, to: "Kerstbakkerij" })
//    (`to` is only for the family's watch page: where she's going)
//
//  Every page has a tiny script in its <head> that covers the page in the
//  paper before anything is drawn (so nothing flashes in between). If this
//  file didn't load for some reason, the paper fades away by itself.
//
//  On a game page (and her book) the paper waits for her tap before it tears
//  open ("Tik om open te scheuren"). A phone only lets a page make sound once
//  it has been tapped, and on an iPhone dragging doesn't count: the first
//  thing most games ask (and the book's pages turn with a swipe). This tap
//  gives the whole page its sound, from the first ingredient on. The page
//  itself waits for it too (`arrived`). If such a page reloads (a phone does
//  that to a page left in the background), it's wrapped again and waits for
//  her tap again, for the same reason.
// ==========================================================================

import { WRAPS } from "./room.js";
import { liveEvent } from "./live.js";
import { sfx } from "./audio.js";

const KEY = "secret-santa-wrap";
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const root = document.documentElement;
const TAP_TO_OPEN = /\/(games|boek)\//.test(location.pathname);

let arrive = () => {};
/** Resolves once the paper is out of the way (at once, without paper). */
export const arrived = new Promise((resolve) => (arrive = resolve));

let leaving = false;

/** Go to `url`, wrapped in the paper of a present with this color. */
export function leaveTo(url, { color = "cranberry", from = null, to = "" } = {}) {
  if (leaving) return; // a second tap while the paper closes
  leaving = true;
  const [wrap, ribbon] = WRAPS[color] ?? WRAPS.cranberry;
  // the family's watch page keeps the paper up until the next page arrives, then tears it open too
  liveEvent("leave", { wrap, ribbon, to });
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ wrap, ribbon, t: Date.now() }));
  } catch {
    // no paper on the other side, that's all
  }
  sfx("wrap");
  if (reducedMotion) {
    location.href = url;
    return;
  }
  const box = from?.getBoundingClientRect?.();
  const cover = paper(wrap, ribbon, "wrap-cover");
  cover.style.setProperty("--x", `${box ? box.left + box.width / 2 : innerWidth / 2}px`);
  cover.style.setProperty("--y", `${box ? box.top + box.height / 2 : innerHeight / 2}px`);
  document.body.append(cover);
  void cover.offsetWidth;
  cover.classList.add("is-closing");
  setTimeout(() => (location.href = url), 560);
}

function paper(wrap, ribbon, className) {
  const el = document.createElement("div");
  el.className = className;
  el.setAttribute("aria-hidden", "true");
  el.style.setProperty("--wrap", wrap);
  el.style.setProperty("--ribbon", ribbon);
  return el;
}

// ---------- Arriving: tear the paper open ----------

function unwrap() {
  if (!root.classList.contains("is-arriving")) {
    arrive();
    return;
  }
  const wrap = root.style.getPropertyValue("--wrap") || WRAPS.cranberry[0];
  const ribbon = root.style.getPropertyValue("--ribbon") || WRAPS.cranberry[1];
  try {
    // a game (or the book) keeps its paper for a reload: the page then waits for her tap again (for its sound)
    if (TAP_TO_OPEN) sessionStorage.setItem(KEY, JSON.stringify({ wrap, ribbon, t: 0, page: location.pathname }));
    else sessionStorage.removeItem(KEY);
  } catch {
    // fine
  }
  if (reducedMotion && !TAP_TO_OPEN) {
    root.classList.remove("is-arriving");
    arrive();
    return;
  }
  // two halves of paper (and the bow) take over from the cover, then part
  const reveal = paper(wrap, ribbon, "wrap-reveal");
  reveal.innerHTML = `
    <span class="wrap-reveal__half wrap-reveal__half--left"></span>
    <span class="wrap-reveal__half wrap-reveal__half--right"></span>
    <svg class="wrap-reveal__bow" viewBox="-60 -40 120 80"><g fill="none" stroke="${ribbon}" stroke-width="14">
      <ellipse cx="-27" cy="-6" rx="25" ry="15" transform="rotate(-20 -27 -6)"/>
      <ellipse cx="27" cy="-6" rx="25" ry="15" transform="rotate(20 27 -6)"/></g>
      <path d="M -6 4 L -22 34 M 6 4 L 22 34" stroke="${ribbon}" stroke-width="11" stroke-linecap="round"/>
      <rect x="-11" y="-17" width="22" height="22" rx="7" fill="${ribbon}"/></svg>`;
  document.body.append(reveal);
  root.classList.remove("is-arriving");
  const open = () => {
    arrive();
    if (reducedMotion) {
      reveal.remove();
      return;
    }
    requestAnimationFrame(() => requestAnimationFrame(() => reveal.classList.add("is-open")));
    setTimeout(() => reveal.remove(), 1300);
  };
  if (!TAP_TO_OPEN) {
    open();
    return;
  }
  // a game or the book: the paper waits for her tap (and that tap lets the page make sound)
  const tag = document.createElement("span");
  tag.className = "wrap-reveal__tap";
  tag.textContent = "Tik om open te scheuren";
  reveal.append(tag);
  reveal.classList.add("is-waiting");
  reveal.setAttribute("role", "button");
  reveal.setAttribute("tabindex", "0");
  reveal.setAttribute("aria-label", "Tik om open te scheuren");
  reveal.removeAttribute("aria-hidden");
  const tear = (event) => {
    if (event.type === "keydown" && event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    reveal.removeEventListener("click", tear);
    removeEventListener("keydown", tear);
    reveal.classList.remove("is-waiting");
    sfx("rip");
    open();
  };
  reveal.addEventListener("click", tear);
  addEventListener("keydown", tear);
}

if (document.body) unwrap();
else addEventListener("DOMContentLoaded", unwrap, { once: true });

// Back to a page from the browser's memory (the back button): no paper left over
addEventListener("pageshow", (event) => {
  if (!event.persisted) return;
  leaving = false;
  root.classList.remove("is-arriving");
  // (paper that still waits for her tap stays: the game starts on that tap)
  document.querySelectorAll(".wrap-cover, .wrap-reveal:not(.is-waiting)").forEach((el) => el.remove());
});
