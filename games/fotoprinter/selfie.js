// ==========================================================================
//  Step 3: a Christmas selfie, printed.
//
//  "Camera aan" asks for her front camera. The viewfinder becomes a mirror
//  with a Santa hat on top (or antlers, or Rudolf's nose: drag them where
//  they belong, pinch to make them bigger), then 3, 2, 1, click. Out it
//  comes, with her name and the year in the white border.
//
//  The camera's picture never leaves her phone. The family's watch page
//  only sees the selfie once it's printed (or nothing, if she says no).
//  "Liever niet", or no camera at all: the printer prints her photo from
//  config.photos.fotoprinter if there is one, otherwise Mistletoe's own selfie.
// ==========================================================================

import { config } from "../../js/config.js";
import { liveEvent } from "../../js/live.js";
import { sfx, buzz } from "../../js/audio.js";
import { photoFor, loads } from "../../js/photos.js";
import { freeze, selfieShot, catSelfie } from "./capture.js";

const $ = (id) => document.getElementById(id);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// where each sticker starts (as fractions of the viewfinder) and how big it is
const STICKER_START = {
  muts: { cx: 0.5, cy: 0.2, w: 0.66, r: -8 },
  gewei: { cx: 0.5, cy: 0.14, w: 0.78, r: 0 },
  neus: { cx: 0.5, cy: 0.52, w: 0.17, r: 0 },
};

export async function playSelfie({ camera, printer, say, talk }) {
  const vf = camera.el;
  const video = $("video");
  const ask = $("ask");
  const review = $("review");
  const shot = $("shot");
  const shotStars = $("shot-stars");
  const flash = $("flash");
  const countdown = $("countdown");
  const shutter = $("shutter");
  const shutterRow = document.querySelector(".shutter-row");
  const reviewButtons = $("review-buttons");
  const chips = $("sticker-chips");
  const layer = $("stickers");
  const year = new Date().getFullYear();
  const caption = `${config.recipientName} · Kerst ${year}`;
  let stream = null;

  // the village stays behind the question, a little blurred
  camera.enable(false);
  camera.lookAt(1150, 520, 1.5);
  $("brackets").hidden = true;
  $("zoom-text").hidden = true;
  $("task").textContent = "📷 Selfie";
  $("zoom-chips").hidden = true;
  shutterRow.hidden = true;
  reviewButtons.hidden = true;
  review.hidden = true;
  chips.hidden = true;
  ask.hidden = false;
  talk([{ text: "Laatste foto: een kerst-selfie!", mood: "wow" }, "Met je echte camera, en een kerstmuts erop."]);

  // ---------- the stickers ----------
  const stickers = {};
  for (const [name, start] of Object.entries(STICKER_START)) {
    const el = document.createElement("div");
    el.className = "sticker";
    el.dataset.sticker = name;
    el.append($(`sticker-${name}`).content.cloneNode(true));
    el.hidden = name !== "muts";
    stickers[name] = { el, ...start, on: name === "muts" };
    layer.append(el);
    place(stickers[name]);
    dragSticker(stickers[name]);
  }

  function place(s) {
    Object.assign(s.el.style, { left: `${s.cx * 100}%`, top: `${s.cy * 100}%`, width: `${s.w * 100}%` });
    s.el.style.setProperty("--r", `${s.r}deg`);
  }

  function dragSticker(s) {
    const held = new Map();
    s.el.addEventListener("pointerdown", (event) => {
      event.stopPropagation();
      s.el.setPointerCapture?.(event.pointerId);
      held.set(event.pointerId, { x: event.clientX, y: event.clientY });
      s.el.classList.add("is-held");
    });
    s.el.addEventListener("pointermove", (event) => {
      const prev = held.get(event.pointerId);
      if (!prev) return;
      const box = vf.getBoundingClientRect();
      const now = { x: event.clientX, y: event.clientY };
      if (held.size === 1) {
        s.cx = clamp(s.cx + (now.x - prev.x) / box.width, 0.02, 0.98);
        s.cy = clamp(s.cy + (now.y - prev.y) / box.height, 0.02, 0.98);
      } else {
        const other = [...held.entries()].find(([id]) => id !== event.pointerId)?.[1];
        const before = Math.hypot(prev.x - other.x, prev.y - other.y);
        const after = Math.hypot(now.x - other.x, now.y - other.y);
        if (before > 10) s.w = clamp(s.w * (after / before), 0.08, 1.2);
      }
      held.set(event.pointerId, now);
      place(s);
    });
    const lift = (event) => {
      held.delete(event.pointerId);
      if (!held.size) s.el.classList.remove("is-held");
    };
    s.el.addEventListener("pointerup", lift);
    s.el.addEventListener("pointercancel", lift);
    // a mouse wheel resizes it on a laptop
    s.el.addEventListener("wheel", (event) => {
      event.preventDefault();
      s.w = clamp(s.w * (event.deltaY < 0 ? 1.08 : 1 / 1.08), 0.08, 1.2);
      place(s);
    }, { passive: false });
  }

  for (const button of chips.querySelectorAll(".sticker-btn")) {
    button.addEventListener("click", () => {
      const s = stickers[button.dataset.sticker];
      s.on = !s.on;
      s.el.hidden = !s.on;
      button.setAttribute("aria-pressed", String(s.on));
      sfx(s.on ? "pop" : "swish");
    });
  }

  // ---------- the camera ----------
  async function cameraOn() {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error("no camera");
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 1280 } },
      audio: false,
    });
    video.srcObject = stream;
    video.hidden = false;
    await video.play();
    camera.scene.hidden = true;
    layer.hidden = false;
  }

  function cameraOff() {
    stream?.getTracks().forEach((track) => track.stop());
    stream = null;
    video.pause();
    video.srcObject = null;
  }
  addEventListener("pagehide", cameraOff);

  function askFirst() {
    return new Promise((resolve) => {
      $("camera-on").onclick = () => resolve(true);
      $("camera-no").onclick = () => resolve(false);
    });
  }

  function countDown() {
    return new Promise(async (resolve) => {
      for (const n of [3, 2, 1]) {
        countdown.innerHTML = `<span>${n}</span>`;
        sfx("tick");
        buzz(10);
        await sleep(900);
      }
      countdown.innerHTML = "";
      resolve();
    });
  }

  function waitFor(button) {
    return new Promise((resolve) => {
      button.addEventListener("click", () => resolve(), { once: true });
    });
  }

  const wantsCamera = await askFirst();
  ask.hidden = true;

  let picture = null;
  if (wantsCamera) {
    try {
      await cameraOn();
      liveEvent("selfie", { state: "camera" });
    } catch {
      say("Hmm, je camera wil niet meedoen. Geen probleem!", "oops");
      liveEvent("selfie", { state: "no-camera" });
      await sleep(1600);
      picture = await fallback();
    }
  } else {
    liveEvent("selfie", { state: "skip" });
    say("Geen probleem! Dan print ik iets anders...", "happy");
    await sleep(1400);
    picture = await fallback();
  }

  // ---------- with the camera: stickers, 3-2-1, click ----------
  while (!picture) {
    chips.hidden = false;
    shutterRow.hidden = false;
    shutter.disabled = false;
    reviewButtons.hidden = true;
    say("Sleep de muts op je hoofd (knijp om groter te maken), en klik!", "happy");
    await waitFor(shutter);
    shutter.disabled = true;
    chips.hidden = true;
    await countDown();
    sfx("shutter");
    flash.classList.remove("is-on");
    void flash.offsetWidth;
    flash.classList.add("is-on");
    const box = vf.getBoundingClientRect();
    const placed = Object.values(stickers).filter((s) => s.on).map((s) => {
      const svg = s.el.querySelector("svg").cloneNode(true);
      svg.setAttribute("width", "300");
      svg.setAttribute("height", "220");
      return {
        svg: new XMLSerializer().serializeToString(svg),
        cx: s.cx,
        cy: s.cy,
        w: s.w,
        h: (s.w * box.width * (220 / 300)) / box.height,
        r: s.r,
      };
    });
    const src = await selfieShot(video, placed);
    cameraOff();
    shot.src = src;
    shotStars.innerHTML = "";
    review.hidden = false;
    shutterRow.hidden = true;
    reviewButtons.hidden = false;
    say("Wat een plaatje! Printen?", "wow");
    const choice = await new Promise((resolve) => {
      $("retake").onclick = () => resolve("retake");
      $("print").onclick = () => resolve("print");
    });
    $("retake").onclick = null;
    $("print").onclick = null;
    review.hidden = true;
    if (choice === "print") {
      picture = { src, caption, kind: "selfie" };
      break;
    }
    try {
      await cameraOn();
    } catch {
      picture = { src, caption, kind: "selfie" }; // the camera won't come back: print this one
    }
  }

  // ---------- print it ----------
  cameraOff();
  chips.hidden = true;
  shutterRow.hidden = true;
  reviewButtons.hidden = true;
  layer.hidden = true;
  video.hidden = true;
  camera.scene.hidden = false;
  if (picture.kind !== "selfie") {
    shot.src = picture.src;
    shotStars.innerHTML = "";
    review.hidden = false;
    await sleep(1200);
  }
  review.hidden = true;
  liveEvent("print", { caption: picture.caption });
  await printer.print(picture);
  return picture;

  // her own photo from the photos folder, or else Mistletoe's selfie
  async function fallback() {
    const own = photoFor("fotoprinter");
    if (own && (await loads(own.src))) {
      say("Ik had nog een foto van jou! Die print ik.", "happy");
      return { src: own.src, caption: own.caption || caption, kind: "photo" };
    }
    say("Dan maak ik wel een selfie. Cheese!", "happy");
    const village = freeze(camera.scene, { x: 860, y: 260, w: 560, h: 840 });
    return { src: await catSelfie(village), caption: `Selfie van ${config.catName ?? "Mistletoe"}`, kind: "cat" };
  }
}
