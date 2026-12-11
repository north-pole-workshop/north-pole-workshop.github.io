// ==========================================================================
//  The living room's little extras:
//    - the photo frames: tap to open the photo album (swipe through photos)
//    - the snow globe on the windowsill: tap, then shake it
//    - the secret: at the end of the album, the big frame tips crooked and an
//      envelope with your secret note (and video) drops out onto the couch
//      (once the big reveal is done, unless config.secret.afterReveal is false)
//    - the cat on the armchair, who doesn't like being poked awake
// ==========================================================================

import { config } from "./config.js";
import { secretSeen, markSecretSeen, revealedYear } from "./progress.js";
import { albumPhotos, photoFor, loads } from "./photos.js";
import { liveEvent } from "./live.js";
import { burstFrom } from "./confetti.js";
import { sfx, buzz } from "./audio.js";

const $ = (id) => document.getElementById(id);

export function setupMemories({ bubbleAt, scrollToSceneX, onLetterClosed = () => {} }) {
  const frame = $("photo-frame");
  const frameBorder = frame.querySelector(".r-frame__border"); // a steady anchor for speech bubbles
  const secret = $("secret");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const hasSecret = () => Boolean(config.secret?.message || config.secret?.video);
  const secretUnlocked = () => hasSecret() && (config.secret.afterReveal === false || Boolean(revealedYear()));

  // ==========================================================================
  //  Photo album
  // ==========================================================================

  const album = $("album");
  const card = $("album-card");
  const img = $("album-photo");
  let cards = [];
  let index = 0;

  async function openAlbum(startSlot, { atSecret = false } = {}) {
    const photos = await albumPhotos();
    cards = photos.map((p) => ({ kind: "photo", ...p }));
    if (hasSecret()) cards.push({ kind: "secret" });
    if (!cards.length) cards.push({ kind: "empty" });
    const start = cards.findIndex((c) => c.slot === startSlot);
    index = atSecret ? cards.length - 1 : Math.max(0, start);
    show();
    album.showModal();
    liveEvent("album", { photos: photos.length });
    sfx("paper");
  }

  function show() {
    const item = cards[index];
    const isPhoto = item.kind === "photo";
    img.hidden = !isPhoto;
    $("album-secret").hidden = item.kind === "photo";
    if (isPhoto) {
      img.src = item.src;
      img.alt = item.caption || "Een foto";
      $("album-caption").textContent = item.caption;
    } else if (item.kind === "secret") {
      const ready = secretUnlocked();
      const seen = secretSeen();
      $("album-caption").textContent = "";
      $("album-secret-title").textContent = seen ? "Je geheime briefje" : ready ? "Nog één ding..." : "Psst...";
      $("album-secret-text").textContent = seen
        ? "Het ligt op de bank, waar het neerviel."
        : ready
          ? "Er zit iets verstopt achter de grote fotolijst."
          : "Er zit iets verstopt achter de grote fotolijst. Speel eerst al je spelletjes, dan mag je kijken!";
      $("album-peek").textContent = seen ? "Nog eens lezen" : "Kijk achter de lijst";
      $("album-peek").hidden = !ready;
    } else {
      $("album-caption").textContent = "Vrolijk kerstfeest!";
      $("album-secret-title").textContent = "";
      $("album-secret-text").textContent = "";
      $("album-peek").hidden = true;
    }
    $("album-count").textContent = cards.length > 1 ? `${index + 1} / ${cards.length}` : "";
    $("album-prev").disabled = index === 0;
    $("album-next").disabled = index === cards.length - 1;
  }

  function go(step) {
    const next = index + step;
    if (next < 0 || next >= cards.length) return;
    index = next;
    sfx("paper");
    card.classList.remove("is-turning-left", "is-turning-right");
    void card.offsetWidth;
    card.classList.add(step > 0 ? "is-turning-left" : "is-turning-right");
    show();
  }

  $("album-prev").addEventListener("click", () => go(-1));
  $("album-next").addEventListener("click", () => go(1));
  album.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft") go(-1);
    if (event.key === "ArrowRight") go(1);
  });
  album.addEventListener("click", (event) => {
    if (event.target === album) album.close();
  });

  // swipe through the photos
  let swipe = null;
  card.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button")) return;
    swipe = { id: event.pointerId, x: event.clientX };
    card.setPointerCapture(event.pointerId);
  });
  card.addEventListener("pointermove", (event) => {
    if (!swipe || event.pointerId !== swipe.id) return;
    card.style.translate = `${(event.clientX - swipe.x) * 0.6}px 0`;
  });
  const endSwipe = (event) => {
    if (!swipe || event.pointerId !== swipe.id) return;
    const dx = event.clientX - swipe.x;
    swipe = null;
    card.style.translate = "";
    if (dx < -50) go(1);
    else if (dx > 50) go(-1);
  };
  card.addEventListener("pointerup", endSwipe);
  card.addEventListener("pointercancel", endSwipe);

  // ==========================================================================
  //  The secret behind the frame
  // ==========================================================================

  const RESTING = { x: 812, y: 724, r: -9 }; // where the envelope lands, on the couch seat

  async function peekBehindFrame() {
    album.close();
    scrollToSceneX(870, true);
    await wait(reducedMotion ? 0 : 450);
    frame.classList.remove("is-wiggling");
    frame.classList.add("is-swung");
    await wait(reducedMotion ? 0 : 350);
    // it slips out from behind the frame and drops onto the couch
    bringSecretForward();
    await glideSecret({ x: 870, y: 420, r: -4 }, RESTING, reducedMotion ? 0 : 900);
    secret.classList.add("is-revealed");
    secret.setAttribute("tabindex", "0");
    burstFrom(secret, 50);
    sfx("sparkle");
    sfx("land");
    buzz(20);
    bubbleAt(secret, "Er viel iets uit! Tik op de envelop.");
    markSecretSeen();
    liveEvent("secret", {});
  }

  // In front of the furniture (but behind the presents' layers)
  function bringSecretForward() {
    document.getElementById("zone-layer").before(secret);
  }

  function placeSecret({ x, y, r }) {
    secret.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${r.toFixed(1)})`);
  }

  function glideSecret(from, to, duration) {
    return new Promise((resolve) => {
      if (!duration) {
        placeSecret(to);
        resolve();
        return;
      }
      const start = performance.now();
      const step = (now) => {
        const t = Math.min(1, (now - start) / duration);
        const fall = t * t; // speeds up as it drops
        placeSecret({
          x: from.x + (to.x - from.x) * t,
          y: from.y + (to.y - from.y) * fall,
          r: from.r + (to.r - from.r) * t + Math.sin(t * Math.PI * 3) * 14 * (1 - t), // flutters on the way down
        });
        if (t < 1) requestAnimationFrame(step);
        else resolve();
      };
      requestAnimationFrame(step);
    });
  }

  // Already found on an earlier visit: it's still lying on the couch
  if (secretSeen() && hasSecret()) {
    bringSecretForward();
    placeSecret(RESTING);
    secret.classList.add("is-revealed");
    secret.setAttribute("tabindex", "0");
  }

  $("album-peek").addEventListener("click", () => {
    if (secretSeen()) {
      album.close();
      openLetter();
    } else {
      peekBehindFrame();
    }
  });

  function openLetter() {
    letterWasOpen = true;
    sfx("paper");
    const letter = $("letter");
    const video = $("letter-video");
    $("letter-from").textContent = `Van ${config.fromName}`;
    $("letter-heading").textContent = config.secret.heading ?? "Een geheimpje, alleen voor jou";
    $("letter-message").textContent = config.secret.message ?? "";
    const clip = config.secret.video ? photoFor({ src: config.secret.video }) : null;
    video.hidden = !clip;
    if (clip && video.getAttribute("src") !== clip.src) video.src = clip.src;
    letter.showModal();
    liveEvent("letter", {});
  }

  let letterWasOpen = false;
  $("letter").addEventListener("close", () => {
    $("letter-video").pause();
    if (letterWasOpen) onLetterClosed();
  });

  // ==========================================================================
  //  Snow globe
  // ==========================================================================

  const globeView = $("globe-view");
  const globeSvg = $("globe-svg");
  buildFlakes();

  async function openGlobe() {
    const photo = photoFor("globe");
    if (photo && (await loads(photo.src))) $("globe-photo").setAttribute("href", photo.src);
    $("globe-caption").textContent = photo?.caption ?? "";
    const plaque = $("globe-plaque");
    plaque.textContent = `Fijne kerst, ${config.recipientName}`;
    globeView.showModal();
    // squeeze a long name onto the plaque
    plaque.removeAttribute("textLength");
    if (plaque.getComputedTextLength() > 140) {
      plaque.setAttribute("textLength", "140");
      plaque.setAttribute("lengthAdjust", "spacingAndGlyphs");
    }
    shakeGlobe();
    liveEvent("globe", {});
  }

  function shakeGlobe() {
    sfx("shake");
    setTimeout(() => sfx("sparkle"), 250);
    buzz(15);
    globeSvg.classList.remove("is-shaken");
    void globeSvg.getBoundingClientRect();
    globeSvg.classList.add("is-shaken");
  }

  function buildFlakes() {
    const holder = $("globe-flakes");
    let markup = "";
    for (let i = 0; i < 46; i++) {
      const x = 50 + Math.random() * 260;
      const y = 40 + Math.random() * 270;
      const r = (1.6 + Math.random() * 2.6).toFixed(1);
      const sx = ((Math.random() - 0.5) * 220).toFixed(0);
      const sy = (-(80 + Math.random() * 200)).toFixed(0);
      markup += `<circle class="flake" cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${r}" fill="#fff"
        style="--d: ${(5 + Math.random() * 5).toFixed(1)}s; --delay: ${(-Math.random() * 10).toFixed(1)}s; --sx: ${sx}px; --sy: ${sy}px"/>`;
    }
    holder.innerHTML = markup;
  }

  $("globe-shake").addEventListener("click", shakeGlobe);
  globeSvg.addEventListener("click", shakeGlobe);
  globeView.addEventListener("click", (event) => {
    if (event.target === globeView) globeView.close();
  });

  // ==========================================================================
  //  The cat
  // ==========================================================================

  const cat = $("cat");
  const catName = config.catName ?? "Kaneel";
  const CAT_LINES = [
    `Mrrp? Ik ben ${catName}. Vrolijk kerstfeest!`,
    "Prrr... nog vijf minuutjes.",
    "Miauw! Heb je de ontsnapte koekjes al gevangen?",
    "Heb je de speeldoos al geprobeerd?",
    "Zzz... ik droom van peperkoek.",
  ];
  let catLine = 0;

  function pokeCat() {
    if (cat.classList.contains("is-awake")) return;
    cat.classList.add("is-awake");
    bubbleAt(cat, CAT_LINES[catLine++ % CAT_LINES.length]);
    sfx("mrrp");
    setTimeout(() => sfx("purr"), 350);
    liveEvent("cat", {});
    setTimeout(() => cat.classList.remove("is-awake"), 2600);
  }

  // ==========================================================================
  //  Taps and keys on the room's extras
  // ==========================================================================

  const actions = {
    "photo-frame": () => {
      if (frame.classList.contains("is-swung")) {
        frame.classList.remove("is-swung"); // straighten it again
      } else if (secretUnlocked() && !secretSeen()) {
        openAlbum(null, { atSecret: true }); // the big moment: straight to the surprise
      } else {
        openAlbum("wall");
      }
    },
    "mantel-frame": () => openAlbum("mantel"),
    "snow-globe": openGlobe,
    secret: () => secret.classList.contains("is-revealed") && openLetter(),
    cat: pokeCat,
  };

  for (const [id, action] of Object.entries(actions)) {
    const el = $(id);
    el.addEventListener("click", action);
    el.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        action();
      }
    });
  }

  return {
    hasSecret,
    /** After the celebration: point her at the frame, once. */
    nudgeSecret() {
      if (!secretUnlocked() || secretSeen()) return;
      scrollToSceneX(870, true);
      setTimeout(() => {
        frame.classList.add("is-wiggling");
        bubbleAt(frameBorder, "Psst... er zit nog iets achter deze lijst!");
      }, 500);
    },
  };
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
