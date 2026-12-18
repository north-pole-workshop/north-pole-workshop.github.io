// ==========================================================================
//  Little things in the living room that react when she taps them:
//    - the lamp switches the room to cozy evening light
//    - the window: Santa's sleigh flies past the moon (it also does now and then)
//    - the fire roars and throws sparks
//    - the ornaments on the tree each play a note
//    - the music box on the side table switches the music on and off
//    - the stockings carry names (config.stockings)
// ==========================================================================

import { config } from "./config.js";
import { sfx, sfxAt, buzz, setMusic, setSound, soundSettings, onSoundChange, musicPlaying } from "./audio.js";
import { liveEvent } from "./live.js";

const NS = "http://www.w3.org/2000/svg";
const NIGHT_KEY = "secret-santa-night";

export function setupRoomLife({ scene, bubbleAt }) {
  const $ = (id) => document.getElementById(id);
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---------- names on the stockings ----------

  const names = config.stockings ?? ["", "{name}", ""];
  const nameTags = [...scene.querySelectorAll("[data-stocking]")];
  for (const text of nameTags) {
    text.textContent = (names[Number(text.dataset.stocking)] ?? "").replace("{name}", config.recipientName);
  }
  const fitNames = () => nameTags.forEach((text) => squeeze(text, 44));
  fitNames();
  document.fonts?.ready.then(fitNames);

  // ---------- the lamp: evening light ----------

  const lamp = $("lamp");

  function setNight(on, { quiet = false } = {}) {
    scene.classList.toggle("is-night", on);
    lamp.setAttribute("aria-label", on ? "Een lamp, uit. Tik om hem aan te doen" : "Een lamp. Tik om hem uit te doen");
    try {
      if (on) sessionStorage.setItem(NIGHT_KEY, "1");
      else sessionStorage.removeItem(NIGHT_KEY);
    } catch {
      // fine
    }
    if (!quiet) {
      sfxAt(lamp, "click");
      liveEvent("lamp", { on: !on });
    }
  }

  onActivate(lamp, () => setNight(!scene.classList.contains("is-night")));
  try {
    if (sessionStorage.getItem(NIGHT_KEY) === "1") setNight(true, { quiet: true });
  } catch {
    // fine
  }

  // ---------- the window: Santa's sleigh ----------

  const sleigh = $("sleigh");
  const glass = $("window-glass");
  let flying = false;

  function flySleigh(loud) {
    if (flying || reducedMotion) return;
    flying = true;
    sleigh.classList.remove("is-flying");
    void sleigh.getBoundingClientRect();
    sleigh.classList.add("is-flying");
    if (loud) {
      // the sleigh's bells pass by the window
      sfxAt(glass, "bells");
      setTimeout(() => sfxAt(glass, "bells"), 1500);
    }
    setTimeout(() => {
      flying = false;
      sleigh.classList.remove("is-flying");
    }, 4400);
  }

  onActivate(glass, () => {
    if (flying) return;
    flySleigh(true);
    bubbleAt(glass, "Ho ho ho!");
    liveEvent("sleigh", {});
  });
  setTimeout(() => !document.hidden && flySleigh(false), 12000);
  setInterval(() => !document.hidden && flySleigh(false), 50000);

  // ---------- the fire: sparks ----------

  const fireplace = $("fireplace");
  const sparks = $("sparks");
  let roarTimer = null;

  onActivate($("firebox"), () => {
    fireplace.classList.remove("is-roaring");
    void fireplace.getBoundingClientRect();
    fireplace.classList.add("is-roaring");
    scene.classList.add("is-roaring-night");
    clearTimeout(roarTimer);
    roarTimer = setTimeout(() => {
      fireplace.classList.remove("is-roaring");
      scene.classList.remove("is-roaring-night");
    }, 1500);
    if (!reducedMotion) {
      for (let i = 0; i < 16; i++) {
        const spark = document.createElementNS(NS, "circle");
        spark.setAttribute("class", "r-spark");
        spark.setAttribute("cx", (1300 + (Math.random() - 0.5) * 70).toFixed(1));
        spark.setAttribute("cy", (720 + Math.random() * 30).toFixed(1));
        spark.setAttribute("r", (1.5 + Math.random() * 2.5).toFixed(1));
        spark.setAttribute("fill", Math.random() < 0.5 ? "#ffd166" : "#ff9b3d");
        spark.style.setProperty("--dx", `${((Math.random() - 0.5) * 120).toFixed(0)}px`);
        spark.style.setProperty("--dy", `${(-(90 + Math.random() * 120)).toFixed(0)}px`);
        spark.style.setProperty("--d", `${(0.7 + Math.random() * 0.7).toFixed(2)}s`);
        sparks.append(spark);
        setTimeout(() => spark.remove(), 1500);
      }
    }
    sfxAt(fireplace, "crackle");
    buzz(12);
  });

  // ---------- ornaments: a note each ----------

  // (the flamingo among them is a quiet nod to Bonaire: it rings like the rest, no words)
  for (const ornament of scene.querySelectorAll(".r-ornament")) {
    ornament.addEventListener("click", () => {
      ornament.classList.remove("is-ringing");
      void ornament.getBoundingClientRect();
      ornament.classList.add("is-ringing");
      sfxAt(ornament, "note", Number(ornament.dataset.note));
    });
  }

  // ---------- the music box ----------

  const box = $("music-box");
  onActivate(box, () => {
    const settings = soundSettings();
    if (!settings.sound) {
      setSound(true);
      setMusic(true);
    } else {
      setMusic(!settings.music);
    }
    const now = soundSettings();
    // switched on: the key is wound and it starts to play; switched off: just the lid
    sfxAt(box, now.sound && now.music ? "windup" : "click");
    bubbleAt(box, now.sound && now.music ? "Muziek aan" : "Muziek uit");
  });
  onSoundChange(() => scene.classList.toggle("is-music-on", musicPlaying()));

  return { setNight, isNight: () => scene.classList.contains("is-night") };
}

// ---------- helpers ----------

function onActivate(el, fn) {
  el.addEventListener("click", fn);
  el.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      fn();
    }
  });
}

function squeeze(text, max) {
  text.removeAttribute("textLength");
  try {
    if (text.getComputedTextLength() > max) {
      text.setAttribute("textLength", String(max));
      text.setAttribute("lengthAdjust", "spacingAndGlyphs");
    }
  } catch {
    // not rendered yet
  }
}
