// ==========================================================================
//  The photo frames in the living room show the photos by themselves: every
//  few seconds the next one fades in, in the big frame above the couch and in
//  the little one on the mantel, and never the same photo in both at once.
//
//  They're the photos she swipes through when she taps a frame (yours, the
//  family's from the watch page and her own prints from the photo game, in
//  that order: js/photos.js). The big frame goes through all of them in
//  order; the little one stays about half the album ahead of it. Tapping a
//  frame zooms in on the photo it shows (js/memories.js), and when she zooms
//  back out the frame keeps the photo she stopped at. Back from a game, the
//  big frame starts with its own photo again and then carries on where it
//  was, so over the evening she sees them all. A photo the family
//  sends goes into the big frame once its polaroid has left her screen (or
//  first thing, if it came while she was in a game), and after the photo
//  game her new prints come by first.
//
//  Like the close-up, a photo that doesn't fit the frame isn't cut off: the
//  sides are a soft, blurred copy of it. Her prints and the family's photos
//  only exist on her phone, so the frames show a smaller copy of those: every
//  change in the frames also goes to the family's watch page, and a smaller
//  copy keeps that quick.
// ==========================================================================

import { roomIsStill } from "./lights.js";
import { albumCandidates, loads, markFamilySeen, familySeenUpTo } from "./photos.js";

const PERIOD = 7000;       // how long each photo stays (the two frames take turns, half of this apart)
const FADE = 1400;         // the fade from one photo to the next (css/room.css: .r-slide)
const SMALL = 400;         // longest side of the frames' copy of a photo that lives on her phone
const FRESH_DELAY = 8400;  // a photo from the family: its polaroid stays on her screen this long first (js/cheers.js)
const PRINTS_KEY = "secret-santa-prints-in-frames"; // the prints the big frame has shown already
const RESUME_KEY = "secret-santa-frames-at";        // where the big frame was in the album (this evening)

export function setupSlideshow({ onNewPrints = () => {} } = {}) {
  const frames = [...document.querySelectorAll("[data-slides]")].map((holder) => {
    const own = holder.parentElement.querySelector("image[data-photo]");
    return {
      slot: holder.dataset.slides,
      slides: [...holder.querySelectorAll(".r-slide")], // [underneath, on top]
      ratio: Number(own.getAttribute("width")) / Number(own.getAttribute("height")),
      top: -1,        // which slide shows (-1: neither yet, so the frame's own photo or the painted scene)
      photo: null,    // the photo it shows (the one coming in, once it starts to fade in)
      pos: -1,        // ...and where that is in the album
      leaving: null,  // the photo fading out meanwhile
      held: false,    // she's looking at it up close
      busy: false,    // a photo is coming in
      pending: null,  // a change asked for while busy: it comes right after
      queued: null,   // a photo to show next (one the family sent while she was busy elsewhere)
      notBefore: 0,   // don't change before this (Date.now()), after a change out of turn
    };
  });
  const wall = frames.find((f) => f.slot === "wall");
  const mantel = frames.find((f) => f.slot === "mantel");
  const otherOf = (f) => (f === wall ? mantel : wall);
  const bySlot = (slot) => frames.find((f) => f.slot === slot);

  let list = [];             // the album
  const failed = new Set();  // photos that don't load: skipped
  let printsFirst = false;   // new prints from the photo game: the big frame goes to them next

  // ---------- which photo comes next ----------

  /** peek: just to get it ready (warm), so a queued photo stays queued. */
  async function nextFor(f, { peek = false } = {}) {
    const n = list.length;
    if (!n) return null;
    const other = otherOf(f);
    const free = (photo) => photo && !failed.has(photo.src) && photo.src !== f.photo?.src
      && photo.src !== other?.photo?.src && photo.src !== other?.leaving?.src;
    if (f.queued) {
      const wanted = f.queued;
      if (!peek) f.queued = null;
      const pos = list.findIndex((p) => p.src === wanted.src);
      const seen = wanted.family && wanted.t <= familySeenUpTo(); // (she saw it up close meanwhile)
      if (pos >= 0 && !seen && free(list[pos]) && (await loads(wanted.src))) return { photo: list[pos], pos };
    }
    let start = f.pos + 1;
    if (f === wall && printsFirst) {
      const first = list.findIndex((p) => p.print);
      if (first >= 0) start = first;
    } else if (f === mantel && wall?.pos >= 0) {
      start = wall.pos + Math.max(1, Math.floor(n / 2)); // about half the album ahead of the big frame
    }
    for (let step = 0; step < n; step++) {
      const pos = (((start + step) % n) + n) % n;
      const photo = list[pos];
      if (!free(photo)) continue;
      if (!(await loads(photo.src))) {
        failed.add(photo.src);
        continue;
      }
      if (free(photo)) return { photo, pos }; // (still: the other frame may have changed meanwhile)
    }
    return null;
  }

  /** Read the album again (a photo came in); each frame finds its place in it again. */
  function refresh() {
    list = albumCandidates();
    for (const f of frames) {
      if (f.top === -1 && f.photo?.slot === f.slot) continue; // still its own photo: keep its place (see begin)
      f.pos = f.photo ? list.findIndex((p) => p.src === f.photo.src) : -1;
    }
  }

  // ---------- changing the photo in a frame ----------

  async function change(f, to = null, { instant = false } = {}) {
    if (!f) return false;
    if (f.busy) {
      if (to) f.pending = { to, instant }; // right after the one that's coming in now
      return false;
    }
    f.busy = true;
    try {
      const next = to ?? (await nextFor(f));
      if (!next || (f.held && !instant)) return false;
      const shown = await show(f, next, instant);
      if (shown) afterShown(f);
      return shown;
    } finally {
      f.busy = false;
      const pending = f.pending;
      f.pending = null;
      if (pending) change(f, pending.to, { instant: pending.instant });
    }
  }

  async function show(f, { photo, pos }, instant) {
    const look = await lookFor(photo);
    if (!look) {
      failed.add(photo.src);
      return false;
    }
    const [under, over] = f.slides;
    // the new photo comes in on top of the one that shows, if that one is underneath; if it's
    // on top, the new one goes underneath (at once, it's hidden) and the top one fades away
    const incoming = f.top === 1 ? under : over;
    await dress(incoming, look, f.ratio);
    // from here on it's the photo in this frame (a tap during the fade opens the close-up at it)
    f.leaving = f.photo;
    f.photo = photo;
    f.pos = pos;
    if (f === wall) remember(pos); // (back from a game it carries on from here)
    if (incoming === over) {
      setOn(over, true, instant);
      await wait(instant ? 0 : FADE);
      setOn(under, false, true);
    } else {
      setOn(under, true, true);
      setOn(over, false, instant);
      await wait(instant ? 0 : FADE);
    }
    f.top = incoming === over ? 1 : 0;
    f.leaving = null;
    return true;
  }

  function afterShown(f) {
    const photo = f.photo;
    if (f === wall) {
      if (photo.family) markFamilySeen(photo.t); // seen in the big frame: the close-up needn't show it first
      if (photo.print && printsFirst) {
        printsFirst = false;
        try {
          localStorage.setItem(PRINTS_KEY, printsSignature());
        } catch {
          // fine: they'd come first once more next time
        }
        onNewPrints();
      }
    }
    warm(otherOf(f)); // the other frame changes next: get its photo ready
  }

  /** The slide's photo, its blurred sides, and whether the photo fills the frame or fits inside it. */
  async function dress(slide, look, frameRatio) {
    const [back, img] = slide.querySelectorAll("image");
    setAttr(back, "href", look.back);
    // close enough to the frame's shape: it fills the frame; otherwise the whole photo, on its blurred copy
    setAttr(img, "preserveAspectRatio", Math.abs(Math.log(look.ratio / frameRatio)) < 0.2 ? "xMidYMid slice" : "xMidYMid meet");
    await setHref(img, look.src);
  }

  // ---------- turns ----------

  let turn = 0;
  function tick() {
    turn += 1;
    if (roomIsStill()) return; // (behind the pause, say: nobody would see it)
    const f = turn % 2 ? mantel : wall; // the little frame, then the big one, and so on
    if (!f || f.held || f.busy || Date.now() < f.notBefore) return;
    change(f);
  }

  function warm(f) {
    if (!f || !list.length) return;
    nextFor(f, { peek: true }).then((next) => next && lookFor(next.photo));
  }

  // ---------- a photo from the family ----------

  let freshTimer = 0;
  addEventListener("photos-changed", (event) => {
    refresh();
    const sent = event.detail?.family;
    if (!sent || !wall) return;
    clearTimeout(freshTimer);
    freshTimer = setTimeout(() => {
      const pos = list.findIndex((p) => p.src === sent.src);
      if (pos < 0) return;
      if (wall.held) {
        wall.queued = list[pos]; // after she's done looking closely
        return;
      }
      wall.notBefore = Date.now() + PERIOD * 1.5; // it stays a little longer than the others
      change(wall, { photo: list[pos], pos });
    }, FRESH_DELAY);
  });

  // ---------- off we go ----------

  async function begin() {
    list = albumCandidates();
    const prints = printsSignature();
    printsFirst = Boolean(prints) && prints !== storedPrints();
    // a photo the family sent while she was in a game: the big frame shows it first
    const fresh = list.find((p) => p.family && p.t > familySeenUpTo());
    if (wall && fresh) wall.queued = fresh;
    // to start with each frame shows its own photo, if it has one (put in by js/photos.js)...
    await Promise.all(frames.map(async (f) => {
      const pos = list.findIndex((p) => p.slot === f.slot);
      if (pos >= 0 && (await loads(list[pos].src))) Object.assign(f, { photo: list[pos], pos });
    }));
    // back from a game: the big frame carries on where it was (after its own photo), and the
    // little one half the album ahead of that
    const at = resumePosition();
    if (wall && at >= 0 && at < list.length) wall.pos = at;
    // ...and otherwise one from the album, so a frame doesn't wait empty while there are photos
    if (wall && !wall.photo) await change(wall);
    if (mantel && !mantel.photo) await change(mantel);
    frames.forEach(warm);
    setInterval(tick, PERIOD / 2);
  }
  begin();

  return {
    /** The photo a frame shows right now (null: none yet, the painted scene). */
    current: (slot) => bySlot(slot)?.photo ?? null,

    /** She's looking at it up close: it stays as it is meanwhile. */
    hold(slot) {
      const f = bySlot(slot);
      if (f) f.held = true;
      refresh();
    },

    /**
     * Back out: the frame keeps the photo she stopped at (straight away: the close-up still
     * covers it), and carries on from there a little later.
     */
    release(slot, photo = null) {
      const f = bySlot(slot);
      if (!f) return;
      f.held = false;
      f.notBefore = Date.now() + PERIOD;
      if (!photo || photo.src === f.photo?.src) return;
      change(f, { photo, pos: list.findIndex((p) => p.src === photo.src) }, { instant: true });
      // the other frame moves on if it happens to show the same photo
      const other = otherOf(f);
      if (other?.photo?.src === photo.src) setTimeout(() => change(other), 1500);
    },
  };
}

// ---------- how a photo looks in the frames ----------

/** { src, back, ratio } for a photo: what goes in the frame (a smaller copy of a photo that
 *  lives on her phone), its blurred copy for the sides, and its shape. null if it won't load. */
function lookFor(photo) {
  if (!lookCache.has(photo.src)) lookCache.set(photo.src, makeLook(photo.src));
  return lookCache.get(photo.src);
}
const lookCache = new Map();

async function makeLook(src) {
  const img = await decoded(src);
  if (!img) return null;
  const ratio = img.naturalWidth / img.naturalHeight || 1;
  let back = null;
  let shown = src;
  try {
    back = blurredCopy(img, ratio);
    if (src.startsWith("data:")) shown = smallCopy(img, SMALL) ?? src;
  } catch {
    // (a photo from another website can't be copied: it sits on a dark mat instead)
  }
  return { src: shown, back, ratio };
}

function decoded(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      if (img.decode) img.decode().then(() => resolve(img), () => resolve(img));
      else resolve(img);
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/** A tiny, soft, slightly darker copy: stretched over the frame, it's the blurred sides. */
function blurredCopy(img, ratio) {
  const w = ratio >= 1 ? 32 : Math.max(6, Math.round(32 * ratio));
  const h = ratio >= 1 ? Math.max(6, Math.round(32 / ratio)) : 32;
  // in two steps, so the tiny copy keeps the photo's colours (not a few stray pixels)
  const mid = canvasOf(w * 4, h * 4);
  mid.ctx.drawImage(img, 0, 0, w * 4, h * 4);
  const out = canvasOf(w, h);
  out.ctx.drawImage(mid.canvas, 0, 0, w, h);
  soften(out.ctx, w, h);
  out.ctx.fillStyle = "rgba(0, 0, 0, 0.3)";
  out.ctx.fillRect(0, 0, w, h);
  const url = out.canvas.toDataURL("image/jpeg", 0.8);
  release(mid.canvas, out.canvas);
  return url;
}

/** A smaller copy of a photo (null if it's small enough already). */
function smallCopy(img, longest) {
  const scale = longest / Math.max(img.naturalWidth, img.naturalHeight);
  if (scale >= 1) return null;
  const { canvas, ctx } = canvasOf(Math.round(img.naturalWidth * scale), Math.round(img.naturalHeight * scale));
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const url = canvas.toDataURL("image/jpeg", 0.8);
  release(canvas);
  return url;
}

/** Give a canvas's memory back straight away (older iPhones have little of it for canvases). */
function release(...canvases) {
  for (const canvas of canvases) {
    canvas.width = 0;
    canvas.height = 0;
  }
}

function canvasOf(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingQuality = "high";
  return { canvas, ctx };
}

/** Blur a tiny picture a little more: twice across and down with a 1-2-1 blend. */
function soften(ctx, w, h) {
  const image = ctx.getImageData(0, 0, w, h);
  const d = image.data;
  const copy = new Uint8ClampedArray(d.length);
  for (let pass = 0; pass < 2; pass++) {
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
      copy.set(d);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const a = (y * w + x) * 4;
          const b = (Math.max(0, y - dy) * w + Math.max(0, x - dx)) * 4;
          const c = (Math.min(h - 1, y + dy) * w + Math.min(w - 1, x + dx)) * 4;
          for (let k = 0; k < 3; k++) d[a + k] = (copy[a + k] * 2 + copy[b + k] + copy[c + k]) / 4;
        }
      }
    }
  }
  ctx.putImageData(image, 0, 0);
}

// ---------- small helpers ----------

/** Fade a slide in or out; instant: no fade (and the watch page's copy skips it too). */
function setOn(slide, on, instant) {
  if (slide.classList.contains("is-on") === on) return;
  if (instant) {
    slide.classList.add("is-instant");
    clearTimeout(slide.instantTimer);
    slide.instantTimer = setTimeout(() => slide.classList.remove("is-instant"), 300);
  }
  slide.classList.toggle("is-on", on);
}

/** Only touch an attribute that changes: every change is also sent to the watch page. */
function setAttr(el, name, value) {
  if (value == null) {
    if (el.hasAttribute(name)) el.removeAttribute(name);
  } else if (el.getAttribute(name) !== value) {
    el.setAttribute(name, value);
  }
}

/** Put a photo in an <image>; resolves once it's there (it was loaded beforehand, so that's quick). */
function setHref(img, src) {
  return new Promise((resolve) => {
    if (img.getAttribute("href") === src) return resolve(true);
    let timer = 0;
    const done = (ok) => {
      img.removeEventListener("load", onLoad);
      img.removeEventListener("error", onError);
      clearTimeout(timer);
      resolve(ok);
    };
    const onLoad = () => done(true);
    const onError = () => done(false);
    img.addEventListener("load", onLoad);
    img.addEventListener("error", onError);
    timer = setTimeout(() => done(true), 4000); // never wait forever on a browser that stays quiet
    img.setAttribute("href", src);
  });
}

function printsSignature() {
  return albumCandidates()
    .filter((p) => p.print)
    .map((p) => `${p.src.length}${p.src.slice(-12)}`)
    .join("|");
}

function remember(pos) {
  try {
    sessionStorage.setItem(RESUME_KEY, String(pos));
  } catch {
    // fine: it starts from the beginning next time
  }
}

function resumePosition() {
  try {
    const at = sessionStorage.getItem(RESUME_KEY);
    return at === null ? -1 : Number(at);
  } catch {
    return -1;
  }
}

function storedPrints() {
  try {
    return localStorage.getItem(PRINTS_KEY) ?? "";
  } catch {
    return "";
  }
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
