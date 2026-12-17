// ==========================================================================
//  Step 2: Fotojacht. Photos in the snowy village square: three in the full
//  version, the first two (the robin and Mistletoe) in the short one she plays
//  the first time.
//
//  The viewfinder shows part of a wide village (an SVG, 2400 x 1000): she
//  drags to look around and pinches (or taps 1x 2x 3x, or scrolls on a
//  laptop) to zoom. Three things to photograph, each with its moment:
//    1. the robin, hopping between perches: best while it sings
//    2. Mistletoe playing hide and seek: best while he waves
//    3. Santa's sleigh in front of the moon: best right when it crosses
//  A photo gets a star for each of: zoomed in close enough, in the middle,
//  the right moment. Moving the camera while clicking makes it blurry (one
//  star less). The brackets in the middle turn gold when the subject is
//  framed well. She can retake it, or print it.
// ==========================================================================

import { liveEvent } from "../../js/live.js";
import { sfx, buzz } from "../../js/audio.js";
import { freeze, develop } from "./capture.js";
import { chefName } from "../kitchen/kitchen.js";

const $ = (id) => document.getElementById(id);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const rand = (lo, hi) => lo + Math.random() * (hi - lo);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

export const SCENE_W = 2400;
export const SCENE_H = 1000;
const MAX_ZOOM = 4;

// where the robin likes to sit (its feet), in village coordinates
const PERCHES = [
  { x: 144, y: 764 },  // the fence
  { x: 445, y: 468 },  // the oliebollen sign
  { x: 905, y: 452 },  // the lamppost
  { x: 1532, y: 608 }, // the snowman's hat
  { x: 2214, y: 808 }, // the bench by the ice rink
];

// Mistletoe's hiding spots, and how he says where he was
const SPOTS = {
  stall: "bij de oliebollenkraam",
  presents: "achter de cadeautjes",
  snowman: "achter de sneeuwpop",
  window: "achter een raam",
  chimney: "in een schoorsteen",
  bush: "in de struik",
};

// ==========================================================================
//  The camera: look around and zoom
// ==========================================================================

export function setupViewfinder() {
  const vf = $("viewfinder");
  const scene = $("scene");
  const zoomText = $("zoom-text");
  const chips = [...document.querySelectorAll(".zoom-chip")];
  const state = { cx: 905, cy: 560, z: 1 };
  let lastMoved = -1e9;
  let motion = { dx: 1, dy: 0 };
  let enabled = false;
  let zoomAnim = null;

  const aspect = () => {
    const r = vf.getBoundingClientRect();
    return r.width && r.height ? r.width / r.height : 2 / 3;
  };

  function view() {
    const h = SCENE_H / state.z;
    const w = Math.min(SCENE_W, h * aspect());
    return { x: clamp(state.cx - w / 2, 0, SCENE_W - w), y: clamp(state.cy - h / 2, 0, SCENE_H - h), w, h };
  }

  function render() {
    const v = view();
    state.cx = v.x + v.w / 2;
    state.cy = v.y + v.h / 2;
    scene.setAttribute("viewBox", `${v.x.toFixed(1)} ${v.y.toFixed(1)} ${v.w.toFixed(1)} ${v.h.toFixed(1)}`);
    zoomText.textContent = `${state.z.toFixed(1).replace(".", ",").replace(",0", "")}×`;
    for (const chip of chips) chip.setAttribute("aria-pressed", String(Math.abs(Number(chip.dataset.zoom) - state.z) < 0.08));
  }

  function moved(dx, dy) {
    lastMoved = performance.now();
    if (dx || dy) motion = { dx, dy };
  }

  // keep the village point under (clientX, clientY) in place while zooming
  function zoomAt(clientX, clientY, z) {
    const rect = vf.getBoundingClientRect();
    const v = view();
    const fx = (clientX - rect.left) / rect.width;
    const fy = (clientY - rect.top) / rect.height;
    const sx = v.x + fx * v.w;
    const sy = v.y + fy * v.h;
    state.z = clamp(z, 1, MAX_ZOOM);
    const h = SCENE_H / state.z;
    const w = h * aspect();
    state.cx = sx - fx * w + w / 2;
    state.cy = sy - fy * h + h / 2;
  }

  // ---------- fingers and mouse ----------
  const pointers = new Map();
  vf.addEventListener("pointerdown", (event) => {
    if (!enabled || event.target.closest("button")) return;
    vf.setPointerCapture?.(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    vf.classList.add("is-dragging");
    stopZoomAnim();
  });
  vf.addEventListener("pointermove", (event) => {
    const prev = pointers.get(event.pointerId);
    if (!prev || !enabled) return;
    const now = { x: event.clientX, y: event.clientY };
    if (pointers.size === 1) {
      const unit = view().w / vf.getBoundingClientRect().width;
      state.cx -= (now.x - prev.x) * unit;
      state.cy -= (now.y - prev.y) * unit;
      moved(now.x - prev.x, now.y - prev.y);
    } else {
      // pinch: zoom by how much the fingers spread, around the point between them
      const others = [...pointers.entries()].filter(([id]) => id !== event.pointerId).map(([, p]) => p);
      const other = others[0];
      const before = Math.hypot(prev.x - other.x, prev.y - other.y);
      const after = Math.hypot(now.x - other.x, now.y - other.y);
      if (before > 10) {
        zoomAt((now.x + other.x) / 2, (now.y + other.y) / 2, state.z * (after / before));
        moved(now.x - prev.x, now.y - prev.y);
      }
    }
    pointers.set(event.pointerId, now);
    render();
  });
  const lift = (event) => {
    pointers.delete(event.pointerId);
    if (!pointers.size) vf.classList.remove("is-dragging");
  };
  vf.addEventListener("pointerup", lift);
  vf.addEventListener("pointercancel", lift);
  vf.addEventListener("wheel", (event) => {
    if (!enabled) return;
    event.preventDefault();
    stopZoomAnim();
    zoomAt(event.clientX, event.clientY, state.z * (event.deltaY < 0 ? 1.12 : 1 / 1.12));
    moved(0, event.deltaY < 0 ? -1 : 1);
    render();
  }, { passive: false });

  // ---------- 1x 2x 3x ----------
  function stopZoomAnim() {
    if (zoomAnim) cancelAnimationFrame(zoomAnim);
    zoomAnim = null;
  }

  function zoomTo(target) {
    stopZoomAnim();
    const from = state.z;
    const start = performance.now();
    const rect = vf.getBoundingClientRect();
    const step = (now) => {
      const t = Math.min(1, (now - start) / 280);
      const eased = 1 - (1 - t) ** 3;
      zoomAt(rect.left + rect.width / 2, rect.top + rect.height / 2, from + (target - from) * eased);
      moved(0, 0);
      render();
      zoomAnim = t < 1 ? requestAnimationFrame(step) : null;
    };
    zoomAnim = requestAnimationFrame(step);
  }

  for (const chip of chips) {
    chip.addEventListener("click", () => {
      if (!enabled) return;
      zoomTo(Number(chip.dataset.zoom));
      sfx("tick");
    });
  }

  // ---------- keys, on a laptop ----------
  addEventListener("keydown", (event) => {
    if (!enabled || event.target.closest?.("input, textarea")) return;
    const step = 60 / state.z;
    const keys = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (keys[event.key]) {
      event.preventDefault();
      state.cx += keys[event.key][0];
      state.cy += keys[event.key][1];
      moved(-keys[event.key][0], -keys[event.key][1]);
      render();
    } else if (event.key === "+" || event.key === "=") {
      zoomTo(clamp(Math.round(state.z) + 1, 1, MAX_ZOOM));
    } else if (event.key === "-") {
      zoomTo(clamp(Math.round(state.z) - 1, 1, MAX_ZOOM));
    }
  });

  addEventListener("resize", () => render());
  render();

  return {
    el: vf,
    scene,
    view,
    render,
    enable(on) {
      enabled = on;
      if (!on) {
        pointers.clear();
        vf.classList.remove("is-dragging");
      }
    },
    isEnabled: () => enabled,
    lookAt(x, y, z = state.z) {
      state.cx = x;
      state.cy = y;
      state.z = z;
      render();
    },
    /** Held still for a moment? */
    isSteady: () => performance.now() - lastMoved > 180,
    /** Which way the picture smears when she clicks while moving (in photo pixels). */
    smear() {
      const length = Math.hypot(motion.dx, motion.dy) || 1;
      return { dx: (motion.dx / length) * 16, dy: (motion.dy / length) * 16 };
    },
    get zoom() {
      return state.z;
    },
  };
}

/** Snow falling in front of the lens. */
export function letItSnow() {
  const box = $("snow");
  if (box.childElementCount) return;
  box.append(...Array.from({ length: 26 }, () => {
    const flake = document.createElement("span");
    flake.style.left = `${Math.random() * 100}%`;
    flake.style.setProperty("--s", `${2 + Math.random() * 4}px`);
    flake.style.setProperty("--d", `${5 + Math.random() * 6}s`);
    flake.style.setProperty("--delay", `${-Math.random() * 10}s`);
    flake.style.setProperty("--drift", `${(Math.random() - 0.5) * 60}px`);
    return flake;
  }));
}

// ==========================================================================
//  The things that move in the village
// ==========================================================================

function setupRobin(camera) {
  const el = $("robin");
  const body = $("robin-body");
  let at = 2;
  let singing = false;
  let flying = false;
  let running = false;

  el.style.transform = `translate(${PERCHES[at].x}px, ${PERCHES[at].y}px)`;

  function flyTo(i) {
    const from = PERCHES[at];
    const to = PERCHES[i];
    el.classList.toggle("is-left", to.x < from.x);
    el.classList.add("is-flying");
    flying = true;
    el.style.transform = `translate(${to.x}px, ${to.y}px)`;
    at = i;
    setTimeout(() => {
      el.classList.remove("is-flying");
      flying = false;
    }, 1150);
  }

  async function sing() {
    singing = true;
    el.classList.add("is-singing");
    if (inView(camera, body)) sfx("tweet");
    await sleep(1800);
    el.classList.remove("is-singing");
    singing = false;
  }

  async function life() {
    while (running) {
      await sleep(rand(900, 1700));
      if (!running) break;
      await sing();
      await sleep(rand(900, 1600));
      if (!running) break;
      if (Math.random() < 0.7) await sing();
      await sleep(rand(700, 1400));
      if (!running) break;
      const others = PERCHES.map((_, k) => k).filter((k) => k !== at && Math.abs(k - at) <= 2);
      flyTo(pick(others));
      await sleep(1250);
    }
  }

  return {
    body,
    start() {
      if (running) return;
      running = true;
      life();
    },
    stop() {
      running = false;
    },
    isSinging: () => singing && !flying,
    isFlying: () => flying,
  };
}

function setupHidingCat({ hint }) {
  let current = null;
  let running = false;
  let last = null;
  let caught = false;
  let lastHint = 0;

  async function life() {
    await sleep(900);
    while (running) {
      const spot = pick(Object.keys(SPOTS).filter((s) => s !== last));
      last = spot;
      const el = $(`peek-${spot}`);
      current = { el, cat: el.querySelector(".peek__cat"), spot, out: true, waving: false };
      caught = false;
      el.classList.add("is-out");
      await sleep(520);
      if (!running) break;
      el.classList.add("is-waving");
      current.waving = true;
      await sleep(1800);
      el.classList.remove("is-waving");
      if (current) current.waving = false;
      await sleep(650);
      el.classList.remove("is-out");
      if (current) current.out = false;
      await sleep(420);
      current = null;
      // every now and then he gives away where he was
      if (running && !caught && performance.now() - lastHint > 9000 && Math.random() < 0.6) {
        lastHint = performance.now();
        hint(`Hihi! Ik zat net ${SPOTS[spot]}!`);
      }
      await sleep(rand(1100, 2100));
    }
    document.querySelectorAll(".peek").forEach((p) => p.classList.remove("is-out", "is-waving"));
    current = null;
  }

  return {
    start() {
      if (running) return;
      running = true;
      life();
    },
    stop() {
      running = false;
    },
    current: () => current,
    caught: () => (caught = true),
  };
}

function setupSleigh() {
  const el = $("sleigh");
  const body = $("sleigh-body");
  const moon = $("moon-disc");
  let flying = false;
  let running = false;
  let gap = () => rand(18000, 26000);

  async function life() {
    while (running) {
      await sleep(gap());
      if (!running) break;
      sfx("bells");
      el.classList.remove("is-flying");
      void el.getBoundingClientRect();
      el.classList.add("is-flying");
      flying = true;
      liveEvent("photo-sleigh", {});
      await sleep(1600);
      sfx("bells");
      await sleep(5500);
      el.classList.remove("is-flying");
      flying = false;
    }
  }

  return {
    body,
    moon,
    start() {
      if (running) return;
      running = true;
      life();
    },
    stop() {
      running = false;
    },
    often(on) {
      gap = on ? () => rand(1800, 2600) : () => rand(18000, 26000);
    },
    /** Is the sleigh right in front of the moon? */
    overMoon() {
      if (!flying) return false;
      const s = body.getBoundingClientRect();
      const m = moon.getBoundingClientRect();
      const r = m.width / 2;
      return Math.abs(s.left + s.width / 2 - (m.left + r)) < r * 0.85 && Math.abs(s.top + s.height / 2 - (m.top + r)) < r * 0.95;
    },
  };
}

function inView(camera, el) {
  const r = el.getBoundingClientRect();
  const f = camera.el.getBoundingClientRect();
  return r.right > f.left && r.left < f.right && r.bottom > f.top && r.top < f.bottom;
}

// ==========================================================================
//  The hunt
// ==========================================================================

/**
 * Plays the photo hunt. `done` is the photos she has already printed (after a reload).
 * Resolves with { stars, photos: [{ id, src, caption, stars }], heading, detail }.
 */
export async function playHunt({ camera, printer, say, talk, full = true, done = [], onPrinted }) {
  const vf = camera.el;
  const brackets = $("brackets");
  const taskText = $("task");
  const review = $("review");
  const shot = $("shot");
  const shotStars = $("shot-stars");
  const flash = $("flash");
  const zoomChips = $("zoom-chips");
  const shutterRow = document.querySelector(".shutter-row");
  const reviewButtons = $("review-buttons");
  const shutter = $("shutter");

  const robin = setupRobin(camera);
  const sleigh = setupSleigh();
  const hidingCat = setupHidingCat({ hint: (text) => say(text, "happy") });

  const ALL_TASKS = [
    {
      id: "roodborstje",
      title: "Het roodborstje",
      caption: "Het roodborstje",
      intro: [{ text: "Opdracht 1: maak een foto van het roodborstje!", mood: "wow" }, "Hij zit graag ergens hoog. Zoom in, en klik als hij zingt."],
      subject: () => robin.body,
      present: () => true,
      size: 0.15,
      moment: () => robin.isSinging(),
      missing: "Geen roodborstje te zien! Hij zit graag op een paal, een bord of een hoed.",
      notMoment: "Mooi! Maar het allermooist is hij als hij zingt. Wacht op de muzieknootjes!",
      start() {
        robin.start();
      },
      stop() {},
    },
    {
      id: "cat",
      title: `${chefName}!`,
      caption: `${chefName}!`,
      intro: [{ text: "Opdracht 2: verstoppertje!", mood: "happy" }, "Ik verstop me in het dorp. Vind mij, en klik als ik zwaai!"],
      subject: () => hidingCat.current()?.cat ?? null,
      present: () => Boolean(hidingCat.current()?.out),
      size: 0.13,
      moment: () => Boolean(hidingCat.current()?.waving),
      missing: "Hihi, ik sta er niet op! Zoek me nog eens.",
      notMoment: "Gevonden! Maar klik als ik zwaai, dat staat veel leuker.",
      start() {
        hidingCat.start();
      },
      stop() {
        hidingCat.stop();
      },
    },
    {
      id: "slee",
      title: "De slee voor de maan",
      caption: "De slee voor de maan",
      intro: [{ text: "Opdracht 3: de slee van de Kerstman!", mood: "wow" }, "Hij vliegt zo langs de maan. Hoor je de belletjes? Klik als hij precies voor de maan vliegt!"],
      subject: () => sleigh.moon,
      present: () => true,
      size: 0.36,
      moment: () => sleigh.overMoon(),
      missing: "Waar is de maan? Die staat hoog boven de huizen, rechts van de kerk.",
      notMoment: "De maan staat er mooi op! Nu de slee er nog voor... wacht op de belletjes.",
      start() {
        sleigh.often(true);
      },
      stop() {
        sleigh.often(false);
      },
    },
  ];

  // the short version: the robin and Mistletoe (the sleigh flies past now and then anyway)
  const TASKS = full ? ALL_TASKS : ALL_TASKS.slice(0, 2);
  const introFor = (task, k) => task.intro.map((line, n) => (n === 0 && typeof line === "object"
    ? { ...line, text: line.text.replace(/^Opdracht \d+/, `Opdracht ${k + 1}${TASKS.length < ALL_TASKS.length ? ` van ${TASKS.length}` : ""}`) }
    : line));

  // ---------- judging a photo ----------
  function judge(task) {
    const el = task.subject();
    if (!el || !task.present()) return { stars: 0, missing: true };
    const r = el.getBoundingClientRect();
    const f = vf.getBoundingClientRect();
    const overlapW = Math.max(0, Math.min(r.right, f.right) - Math.max(r.left, f.left));
    const overlapH = Math.max(0, Math.min(r.bottom, f.bottom) - Math.max(r.top, f.top));
    const visible = (overlapW * overlapH) / Math.max(1, r.width * r.height);
    if (visible < 0.6) return { stars: 0, missing: true };
    const sizeOk = r.width / f.width >= task.size;
    const dx = (r.left + r.width / 2 - f.left) / f.width - 0.5;
    const dy = (r.top + r.height / 2 - f.top) / f.height - 0.5;
    const centerOk = Math.abs(dx) <= 0.2 && Math.abs(dy) <= 0.2;
    const momentOk = task.moment();
    const blurry = !camera.isSteady();
    const points = Number(sizeOk) + Number(centerOk) + Number(momentOk) - Number(blurry);
    return { stars: clamp(points, 1, 3), sizeOk, centerOk, momentOk, blurry };
  }

  function feedback(task, j) {
    if (j.missing) return [task.missing, "oops"];
    if (j.stars === 3) return [pick(["Wauw, perfect plaatje!", "Prachtig! Die gaat zo de printer in.", "Drie sterren! Jij bent een echte fotograaf."]), "wow"];
    if (j.blurry) return ["Oei, wazig! Hou je camera even stil als je klikt.", "oops"];
    if (!j.momentOk) return [task.notMoment, "neutral"];
    if (!j.sizeOk) return ["Mooi, maar wel heel klein... zoom eens in!", "neutral"];
    return ["Bijna! Zet hem iets meer in het midden.", "neutral"];
  }

  // the brackets turn gold when the subject is framed well (checked a few times a second)
  let task = null;
  let wasLocked = false;
  const lockTimer = setInterval(() => {
    if (!task || !camera.isEnabled()) return;
    const j = judge(task);
    const locked = !j.missing && j.sizeOk && j.centerOk;
    brackets.classList.toggle("is-locked", locked);
    if (locked && !wasLocked) sfx("focus");
    wasLocked = locked;
  }, 140);

  function setControls(mode) {
    // "shoot": zoom + shutter; "review": Opnieuw / Printen; "none": nothing
    zoomChips.hidden = mode !== "shoot";
    shutterRow.hidden = mode !== "shoot";
    reviewButtons.hidden = mode !== "review";
    shutter.disabled = mode !== "shoot";
    camera.enable(mode === "shoot");
  }

  function waitForChoice() {
    return new Promise((resolve) => {
      const retake = $("retake");
      const print = $("print");
      const choose = (choice) => () => {
        retake.onclick = null;
        print.onclick = null;
        resolve(choice);
      };
      retake.onclick = choose("retake");
      print.onclick = choose("print");
    });
  }

  function waitForShutter() {
    return new Promise((resolve) => {
      const go = () => {
        if (shutter.disabled) return;
        shutter.removeEventListener("click", go);
        removeEventListener("keydown", key);
        resolve();
      };
      const key = (event) => {
        if (event.key === " " && !event.target.closest?.("button, a")) {
          event.preventDefault();
          go();
        }
      };
      shutter.addEventListener("click", go);
      addEventListener("keydown", key);
    });
  }

  // ---------- go ----------
  const photos = [...done];
  $("scene").hidden = false;
  $("video").hidden = true;
  brackets.hidden = false;
  $("zoom-text").hidden = false;
  $("sticker-chips").hidden = true;
  $("ask").hidden = true;
  review.hidden = true;
  letItSnow();
  robin.start();
  sleigh.start();

  for (let k = photos.length; k < TASKS.length; k++) {
    task = TASKS[k];
    taskText.textContent = `📷 ${k + 1}/${TASKS.length} · ${task.title}`;
    liveEvent("photo-task", { n: k + 1, total: TASKS.length, title: task.title });
    task.start();
    setControls("shoot");
    talk(introFor(task, k));

    // shoot until she prints one
    for (;;) {
      await waitForShutter();
      setControls("none");
      const j = judge(task);
      const frozen = freeze(camera.scene, camera.view());
      const smear = j.blurry ? camera.smear() : null;
      sfx("shutter");
      buzz(15);
      flash.classList.remove("is-on");
      void flash.offsetWidth;
      flash.classList.add("is-on");
      if (task.id === "cat" && !j.missing) hidingCat.caught();
      let src;
      try {
        src = await develop(frozen, { blur: smear });
      } catch {
        say("Oeps, dat lukte niet. Probeer het nog eens!", "oops");
        setControls("shoot");
        continue;
      }
      shot.src = src;
      shotStars.innerHTML = j.stars
        ? [1, 2, 3].map((n) => `<span class="${n <= j.stars ? "is-on" : ""}" style="animation-delay: ${250 + n * 150}ms">${n <= j.stars ? "★" : "☆"}</span>`).join("")
        : "";
      review.hidden = false;
      const [line, mood] = feedback(task, j);
      say(line, mood);
      liveEvent("photo", { title: task.title, stars: j.stars });
      if (j.stars) sfx(j.stars === 3 ? "sparkle" : "pop");

      if (!j.stars) {
        await sleep(2000);
        review.hidden = true;
        setControls("shoot");
        continue;
      }
      setControls("review");
      const choice = await waitForChoice();
      if (choice === "retake") {
        review.hidden = true;
        say("Nog een keer! Jij kunt dit.", "happy");
        setControls("shoot");
        continue;
      }
      // print it
      setControls("none");
      review.hidden = true;
      say("Hup, naar de printer!", "happy");
      liveEvent("print", { caption: task.caption });
      await printer.print({ src, caption: task.caption });
      const photo = { id: task.id, src, caption: task.caption, stars: j.stars };
      photos.push(photo);
      onPrinted?.(photo);
      task.stop();
      break;
    }
  }

  clearInterval(lockTimer);
  task = null;
  robin.stop();
  sleigh.stop();
  hidingCat.stop();
  brackets.classList.remove("is-locked");
  setControls("none");

  const stars = Math.round(photos.reduce((sum, p) => sum + p.stars, 0) / photos.length);
  const names = photos.map((p) => p.caption.replace(/!$/, ""));
  const last = (names[names.length - 1] ?? "").replace(/^(De|Het) /, (word) => word.toLowerCase());
  const listed = names.length > 1 ? `${names.slice(0, -1).join(", ")} en ${last}` : names[0] ?? "";
  return {
    stars,
    photos,
    heading: stars === 3 ? "Wat een plaatjes!" : `${photos.length} foto's geprint!`,
    detail: `${listed}.`,
  };
}
