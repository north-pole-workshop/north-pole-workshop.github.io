// Rest the animations nobody can see.
//
// The living room has a few hundred little looping animations: bulbs that
// twinkle, ornaments that sway, snow, the fire, the village's builders. At any
// moment most of them can't be seen: they're off the edge of her screen,
// behind the flight or the front door, or on something that isn't there yet
// (the sleigh's sparkles before it flies, the builders before she catches a
// cookie, the bigger flames before the fire grows). A phone still works on
// many of them, frame after frame, and that's part of what makes it warm.
//
// This switches a looping animation off while it can't be seen (the class
// below, see css/style.css) and on again as soon as it can: checked about once
// a second, and straight after she swipes or the camera moves. A quarter screen
// beyond each edge counts as on screen, so whatever she swipes to is already
// moving. An element with an animation that plays once is never touched, so
// nothing she does or sees changes; only the work nobody sees is skipped.
//
// (Switched off, not paused: in Chrome a paused animation makes the phone
// redo the page's styles on every frame, which costs more than it saves.)

const REST = "is-resting";
const EVERY_MS = 1000;
const AROUND = 0.25; // a margin around the screen, in screens

const rested = new Map(); // element -> whether its animation fades the element itself
const fades = new WeakMap(); // animation -> whether it animates its own opacity
let started = false;
let queued = 0;

/** Start resting unseen animations on this page. */
export function restUnseen() {
  if (started) return;
  started = true;
  setInterval(check, EVERY_MS);
  // straight after a swipe (scroll events of any scroller reach a capturing listener)
  addEventListener("scroll", checkSoon, { capture: true, passive: true });
  addEventListener("resize", checkSoon);
  document.addEventListener("visibilitychange", checkSoon);
  checkSoon();
}

/** Look again in a moment: something may have come into view (or gone out of it). */
export function checkSoon() {
  if (!started || queued) return;
  queued = setTimeout(() => {
    queued = 0;
    check();
  }, 120);
}

function check() {
  if (document.hidden) return; // the browser doesn't animate a hidden page anyway
  const view = { w: innerWidth, h: innerHeight, mx: innerWidth * AROUND, my: innerHeight * AROUND, alpha: new Map(), frames: new Map() };

  // what's resting and can be seen again: on with it
  for (const [el, fadesItself] of rested) {
    // (gone, or its class was set anew by the page: then it's just looked at again below)
    if (!el.isConnected || !el.classList.contains(REST)) rested.delete(el);
    else if (canBeSeen(el, fadesItself, view)) {
      el.classList.remove(REST);
      rested.delete(el);
    }
  }

  // the looping animations, by element (an element with a one-off animation going is left alone)
  const elements = new Map();
  for (const animation of document.getAnimations()) {
    if (!(animation instanceof CSSAnimation)) continue; // the page's own scripted animations are left alone
    const el = animation.effect?.target;
    if (!el) continue;
    let info = elements.get(el);
    if (!info) elements.set(el, (info = { loops: false, once: false, fades: false }));
    if (animation.effect.getTiming().iterations === Infinity) {
      info.loops = true;
      if (fadesSelf(animation)) info.fades = true;
    } else if (animation.playState !== "finished") {
      info.once = true;
    }
  }
  for (const [el, info] of elements) {
    if (!info.loops || info.once || rested.has(el)) continue;
    if (!canBeSeen(el, info.fades, view)) {
      el.classList.add(REST);
      rested.set(el, info.fades);
    }
  }
}

function canBeSeen(el, fadesItself, view) {
  const box = boxOf(el);
  if (!box.width && !box.height) return false;
  if (box.right < -view.mx || box.left > view.w + view.mx || box.bottom < -view.my || box.top > view.h + view.my) return false;
  // a part of a drawing that's moved outside it (the clouds below the plane's window, say)
  const svg = el.ownerSVGElement;
  if (svg) {
    let frame = view.frames.get(svg);
    if (!frame) view.frames.set(svg, (frame = svg.getBoundingClientRect()));
    if (box.right < frame.left || box.left > frame.right || box.bottom < frame.top || box.top > frame.bottom) return false;
  }
  const style = getComputedStyle(el);
  if (style.visibility !== "visible" || style.display === "none") return false;
  // (an animation that fades its own element in and out is judged by the rest)
  if (!fadesItself && parseFloat(style.opacity) < 0.01) return false;
  return opacity(el.parentElement, view.alpha) >= 0.01;
}

// Where it is on screen, leaving out its own animation: a snowflake that has
// fallen out of sight is still "on screen" if it falls within sight, or it
// would be switched off out there and never come back
function boxOf(el) {
  const parent = el.parentElement;
  if (el.ownerSVGElement && parent instanceof SVGGraphicsElement && el instanceof SVGGraphicsElement) {
    try {
      const b = el.getBBox();
      const m = parent.getScreenCTM();
      if (m) {
        let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
        for (const x of [b.x, b.x + b.width]) {
          for (const y of [b.y, b.y + b.height]) {
            const px = m.a * x + m.c * y + m.e;
            const py = m.b * x + m.d * y + m.f;
            left = Math.min(left, px);
            right = Math.max(right, px);
            top = Math.min(top, py);
            bottom = Math.max(bottom, py);
          }
        }
        return { left, right, top, bottom, width: right - left, height: bottom - top };
      }
    } catch {
      // not drawn: fall back to the box below
    }
  }
  return el.getBoundingClientRect();
}

function fadesSelf(animation) {
  let value = fades.get(animation);
  if (value === undefined) {
    try {
      value = animation.effect.getKeyframes().some((frame) => "opacity" in frame);
    } catch {
      value = true;
    }
    fades.set(animation, value);
  }
  return value;
}

// how see-through an element is, with all its ancestors
function opacity(el, memo) {
  if (!el || el === document.documentElement) return 1;
  let value = memo.get(el);
  if (value === undefined) {
    value = parseFloat(getComputedStyle(el).opacity) * opacity(el.parentElement, memo);
    memo.set(el, value);
  }
  return value;
}
