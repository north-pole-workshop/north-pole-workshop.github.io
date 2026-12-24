// ==========================================================================
//  Mistletoe, the cat from the armchair, talks to her: instead of notes that
//  pop up with a close button, little speech bubbles at the top of the
//  screen that go away by themselves (or sooner with a tap). Nothing has to
//  be closed, and the room stays playable while Mistletoe talks.
//
//    companion.say("Hoi!")                         one line
//    companion.say(["Hoi!", "Kijk eens..."])       a few lines, one after another
//    await companion.say(lines)                    wait until he's done talking
// ==========================================================================

import { config } from "./config.js";
import { sfx } from "./audio.js";

const FACE = `
<svg class="companion__face" viewBox="0 0 120 124" aria-hidden="true" data-mood="neutral">
  <g class="kat-ear kat-ear--left"><path d="M 18 60 L 22 22 L 50 44 Z" fill="#6b707a"/><path d="M 25 51 L 27 32 L 43 44 Z" fill="#f2b3bf"/></g>
  <g class="kat-ear kat-ear--right"><path d="M 102 60 L 98 22 L 70 44 Z" fill="#6b707a"/><path d="M 95 51 L 93 32 L 77 44 Z" fill="#f2b3bf"/></g>
  <ellipse cx="60" cy="78" rx="46" ry="40" fill="#7c828c"/>
  <ellipse cx="60" cy="94" rx="21" ry="14" fill="#eef0f2"/>
  <circle cx="34" cy="90" r="7" fill="#f2b3bf" opacity="0.65"/>
  <circle cx="86" cy="90" r="7" fill="#f2b3bf" opacity="0.65"/>
  <g class="kat-eyes kat-eyes--open">
    <circle cx="43" cy="74" r="6" fill="#2a2d33"/><circle cx="77" cy="74" r="6" fill="#2a2d33"/>
    <circle cx="45" cy="72" r="2" fill="#fff"/><circle cx="79" cy="72" r="2" fill="#fff"/>
  </g>
  <g class="kat-eyes kat-eyes--happy" fill="none" stroke="#2a2d33" stroke-width="4" stroke-linecap="round">
    <path d="M 36 76 Q 43 66 50 76"/><path d="M 70 76 Q 77 66 84 76"/>
  </g>
  <path d="M 55 86 L 65 86 L 60 92 Z" fill="#e3879a"/>
  <g class="kat-mouth kat-mouth--smile" fill="none" stroke="#2a2d33" stroke-width="2.5" stroke-linecap="round">
    <path d="M 51 95 Q 55.5 101 60 95 Q 64.5 101 69 95"/>
  </g>
  <g class="kat-mouth kat-mouth--open">
    <path d="M 51 95 Q 60 110 69 95 Z" fill="#7a2a3a"/><path d="M 55 102 Q 60 107 65 102" fill="#e3879a"/>
  </g>
  <g stroke="#e9ecef" stroke-width="1.8" stroke-linecap="round">
    <path d="M 38 94 L 14 90"/><path d="M 38 98 L 15 101"/><path d="M 82 94 L 106 90"/><path d="M 82 98 L 105 101"/>
  </g>
  <!-- a Christmas hat -->
  <g class="kat-hat">
  <path d="M 30 44 Q 38 10 74 8 Q 98 8 110 34 Q 102 30 96 32 Q 88 22 74 24 Q 56 26 52 44 Z" fill="#c23048"/>
  <path d="M 30 44 Q 38 10 74 8 Q 84 8 92 12 Q 70 14 58 30 Q 52 38 50 44 Z" fill="#d8404f" opacity="0.7"/>
  <rect x="24" y="38" width="64" height="13" rx="6.5" fill="#f6efe1"/>
  <circle class="kat-hat__bobble" cx="108" cy="36" r="8" fill="#f6efe1"/>
  </g>
</svg>`;

export function setupCompanion({ cat = null } = {}) {
  const root = document.getElementById("companion");
  root.innerHTML = `${FACE}<p class="companion__bubble"><span class="companion__name"></span><span class="companion__text"></span></p>`;
  const face = root.querySelector(".companion__face");
  const bubble = root.querySelector(".companion__bubble");
  const text = root.querySelector(".companion__text");
  root.querySelector(".companion__name").textContent = config.catName ?? "Mistletoe";

  let queue = [];
  let timer = null;
  let talkTimer = null;
  let waiters = [];

  let lastTrill = -1e9;

  function show(line) {
    const fresh = root.hidden || root.classList.contains("is-leaving");
    root.hidden = false;
    root.classList.remove("is-leaving");
    text.textContent = line.text;
    face.dataset.mood = line.mood ?? "neutral";
    bubble.dataset.more = String(queue.length > 0);
    root.classList.remove("is-new");
    void root.offsetWidth;
    root.classList.add("is-new", "is-talking");
    cat?.classList.add("is-awake");
    // his "mrrp?" when he starts talking (or gets excited), then just the soft pop of each new bubble
    const excited = (line.mood === "happy" || line.mood === "wow") && performance.now() - lastTrill > 8000;
    if (fresh || excited) {
      lastTrill = performance.now();
      sfx("mrrp");
    } else {
      sfx("bubble");
    }
    placeBelowTopBar();
    clearTimeout(talkTimer);
    talkTimer = setTimeout(() => root.classList.remove("is-talking"), Math.min(1800, 300 + line.text.length * 35));
    clearTimeout(timer);
    timer = setTimeout(next, readingTime(line.text, line.hold));
  }

  function next() {
    clearTimeout(timer);
    const line = queue.shift();
    if (line) {
      show(line);
      return;
    }
    // done talking
    root.classList.add("is-leaving");
    cat?.classList.remove("is-awake");
    timer = setTimeout(() => {
      root.hidden = true;
      root.classList.remove("is-leaving");
    }, 320);
    const done = waiters;
    waiters = [];
    done.forEach((resolve) => resolve());
  }

  // a tap on the bubble: next line now
  bubble.addEventListener("click", (event) => {
    event.stopPropagation();
    next();
  });

  // Keep clear of the greeting, the buttons and the "Live" badge at the top (only the
  // ones above her; while the camera is close the greeting and the badge fade, so she can go higher)
  function placeBelowTopBar() {
    const focused = document.body.classList.contains("is-focused");
    const left = root.getBoundingClientRect().left || 10;
    const right = left + Math.min(440, innerWidth - 20);
    const parts = [focused ? null : ".room-hud h1", "#hud-tools", focused ? null : ".live-badge.is-on", ".game-bar"]
      .filter(Boolean)
      .map((selector) => document.querySelector(selector)?.getBoundingClientRect())
      .filter((r) => r && r.height && r.right > left && r.left < right);
    const hud = document.querySelector(".room-hud");
    const edge = hud ? parseFloat(getComputedStyle(hud).paddingTop) || 12 : 12; // clear of a notch
    const bottom = Math.max(edge - 10, ...parts.map((r) => r.bottom));
    root.style.top = `${Math.round(bottom + 10)}px`;
  }

  return {
    /** Say one line or several. Resolves when he's finished talking. */
    say(lines, { mood = "neutral", hold = 0, interrupt = false } = {}) {
      const list = (Array.isArray(lines) ? lines : [lines]).filter(Boolean).map((line) =>
        typeof line === "string" ? { text: line, mood, hold } : { mood, hold, ...line });
      if (!list.length) return Promise.resolve();
      const talking = !root.hidden && !root.classList.contains("is-leaving");
      if (interrupt || !talking) {
        queue = list;
        next();
      } else {
        queue.push(...list);
        bubble.dataset.more = "true";
      }
      return new Promise((resolve) => waiters.push(resolve));
    },
    /** Stop talking straight away. */
    hush() {
      queue = [];
      next();
    },
    isTalking: () => !root.hidden && !root.classList.contains("is-leaving"),
    /** Find his place again (after the camera moves, for instance). */
    reposition: () => !root.hidden && placeBelowTopBar(),
  };
}

/** Long enough to read comfortably, never too long. */
function readingTime(text, hold = 0) {
  return Math.min(9000, Math.max(2600, 1400 + text.length * 55)) + hold;
}
