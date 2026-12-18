// ==========================================================================
//  The living room's little extras, all without popups: the camera zooms in
//  on the thing she taps (js/camera.js) and it comes alive right there.
//    - the photo frames: the photos come by in them by themselves
//      (js/slideshow.js); tapped, the camera comes close and she changes them
//      right inside the frame (swipe, tap, or the arrows beside it)
//    - the snow globe on the windowsill: tap it to shake it
//    - the secret: once the big reveal is done, a peek behind the big frame
//      drops an envelope onto the couch; tapped, it opens and the letter
//      slides out of it (unless config.secret.afterReveal is false)
//    - the cat on the armchair, who doesn't like being poked awake
// ==========================================================================

import { config } from "./config.js";
import { secretSeen, markSecretSeen, revealedYear, bookGiven, bookOpened, markLetterRead } from "./progress.js";
import { albumPhotos, photoFor, loads, familySeenUpTo, markFamilySeen } from "./photos.js";
import { liveEvent } from "./live.js";
import { burstFrom } from "./confetti.js";
import { sfx, buzz } from "./audio.js";
import { camera } from "./camera.js";
import { setupSlideshow } from "./slideshow.js";

const $ = (id) => document.getElementById(id);

export function setupMemories({ bubbleAt, scrollToSceneX, companion, onLetterClosed = () => {} }) {
  const frame = $("photo-frame");
  const frameBorder = frame.querySelector(".r-frame__border"); // a steady anchor for speech bubbles
  const mantel = $("mantel-frame");
  const secret = $("secret");
  const secretBody = secret.querySelector(".r-secret__body");
  const globe = $("snow-globe");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const hasSecret = () => Boolean(config.secret?.message || config.secret?.video);
  const secretUnlocked = () => hasSecret() && (config.secret.afterReveal === false || Boolean(revealedYear()));
  const told = new Set(); // things Mistletoe already said this visit

  // ==========================================================================
  //  Photo frames: the photos change inside the frame
  // ==========================================================================

  const viewer = $("frame-viewer");
  const windowEl = $("frame-window");
  const shots = [...windowEl.querySelectorAll(".frame-shot")]; // two, to crossfade between photos
  const caption = $("frame-caption");
  const count = $("frame-count");
  let photos = [];
  let index = 0;
  let showing = 0;     // which of the two <img>s is on top
  let frameOpen = null; // { el, photoEl, slot, photo (the one she's looking at) }

  // the photos come by in both frames by themselves; her own new prints get a word from Mistletoe
  // (he promised in the photo game that they'd go in the frames)
  const slideshow = setupSlideshow({
    onNewPrints: () => {
      const r = frameBorder.getBoundingClientRect();
      const inView = r.right > 0 && r.left < innerWidth && r.bottom > 0 && r.top < innerHeight;
      if (!inView || companion.isTalking() || camera.isFocused() || document.querySelector("dialog[open]")) return;
      companion.say("Kijk, je geprinte foto's zitten nu in de grote fotolijst!", { mood: "happy" });
    },
  });

  async function openFrame(slot) {
    const el = slot === "mantel" ? mantel : frame;
    if (el === frame && frame.classList.contains("is-wiggling")) {
      frame.classList.remove("is-wiggling"); // she found it
    }
    const photoEl = el.querySelector(`image[data-photo="${slot}"]`);
    const listing = albumPhotos(); // checked while the camera moves, so the tap feels instant
    liveEvent("album", {});
    // the frame stays on the photo it shows while she looks, and the close-up starts from that one
    slideshow.hold(slot);
    const inFrame = slideshow.current(slot);
    frameOpen = { el, photoEl, slot, photo: null };
    const arrived = await camera.focus(el, {
      measure: slot === "mantel" ? el : frameBorder,
      maxScale: slot === "mantel" ? 6 : 3.6,
      pad: 0.03,
      onRelease: () => closeFrame(el),
      onLayout: placeViewer,
    });
    photos = await listing;
    if (!arrived || frameOpen?.el !== el || !camera.focusedOn(el)) return;
    index = inFrame ? photos.findIndex((p) => p.src === inFrame.src) : -1;
    if (index < 0) index = Math.max(0, photos.findIndex((p) => p.slot === slot));
    // a photo the family sent that she hasn't looked at in a frame yet: that one first
    const fresh = photos.findIndex((p) => p.family && p.t > familySeenUpTo());
    if (fresh >= 0) index = fresh;

    if (photos.length) {
      shots.forEach((shot) => shot.classList.remove("is-on"));
      setShot(photos[index], true);
      viewer.hidden = false;
      viewer.classList.toggle("is-single", photos.length < 2);
      placeViewer();
      requestAnimationFrame(() => viewer.classList.add("is-open"));
    }

    // the secret, behind the big frame
    if (slot === "wall" && secretUnlocked() && !secretSeen()) {
      camera.setChips([{ label: "Kijk achter de lijst", onClick: peekBehindFrame }]);
      companion.say("Psst... er zit iets achter deze lijst!", { interrupt: true });
    } else if (fresh >= 0) {
      markFamilySeen(photos[fresh].t);
      companion.say("Kijk, de foto die je familie stuurde!", { interrupt: true });
    } else if (slot === "wall" && hasSecret() && !secretUnlocked() && !told.has("locked")) {
      told.add("locked");
      companion.say(["Hmm, er zit iets achter deze lijst...", "Maar eerst alle spelletjes spelen!"], { interrupt: true });
    } else if (photos.some((p) => p.src.startsWith("data:") && !p.family) && !told.has("prints")) {
      told.add("prints");
      companion.say("Je geprinte foto's zitten er nu ook tussen!", { interrupt: true });
    } else if (!photos.length && !told.has("nophoto")) {
      told.add("nophoto");
      companion.say("Hier komt nog een foto van jou!", { interrupt: true });
    } else if (photos.length > 1 && !told.has("swipe")) {
      told.add("swipe");
      companion.say("Veeg of tik op de foto voor de volgende.", { interrupt: true });
    }
  }

  function placeViewer() {
    if (!frameOpen) return;
    const r = frameOpen.photoEl.getBoundingClientRect();
    Object.assign(windowEl.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
    const frameBox = (frameOpen.el === frame ? frameBorder : frameOpen.el).getBoundingClientRect();
    viewer.style.setProperty("--frame-left", `${frameBox.left}px`);
    viewer.style.setProperty("--frame-right", `${innerWidth - frameBox.right}px`);
    viewer.style.setProperty("--frame-mid", `${frameBox.top + frameBox.height / 2}px`);
    viewer.style.setProperty("--frame-bottom", `${frameBox.bottom}px`);
    viewer.style.setProperty("--frame-x", `${frameBox.left + frameBox.width / 2}px`);
  }

  function setShot(photo, instant = false) {
    if (frameOpen) frameOpen.photo = photo;
    const next = shots[instant ? showing : 1 - showing];
    const [blur, img] = next.querySelectorAll("img");
    blur.src = photo.src;
    img.src = photo.src;
    img.alt = photo.caption || "Een foto";
    if (!instant) {
      shots[showing].classList.remove("is-on");
      showing = 1 - showing;
    }
    next.classList.add("is-on");
    caption.textContent = photo.caption ?? "";
    caption.hidden = !photo.caption;
    count.textContent = photos.length > 1 ? `${index + 1} / ${photos.length}` : "";
  }

  function go(step) {
    if (photos.length < 2) return;
    index = (index + step + photos.length) % photos.length;
    setShot(photos[index]);
    sfx("paper");
  }

  function closeFrame(el) {
    // the frame keeps the photo she stopped at (and carries on by itself a little later)
    slideshow.release(el === mantel ? "mantel" : "wall", frameOpen?.el === el ? frameOpen.photo : null);
    if (!frameOpen || frameOpen.el !== el) return;
    frameOpen = null;
    viewer.classList.remove("is-open");
    setTimeout(() => {
      if (!frameOpen) viewer.hidden = true;
    }, 250);
  }

  $("frame-prev").addEventListener("click", () => go(-1));
  $("frame-next").addEventListener("click", () => go(1));
  addEventListener("keydown", (event) => {
    if (!frameOpen) return;
    if (event.key === "ArrowLeft") go(-1);
    if (event.key === "ArrowRight") go(1);
  });

  // swipe, or tap for the next photo
  let swipe = null;
  windowEl.addEventListener("pointerdown", (event) => {
    swipe = { id: event.pointerId, x: event.clientX, y: event.clientY };
    windowEl.setPointerCapture?.(event.pointerId);
  });
  windowEl.addEventListener("pointermove", (event) => {
    if (!swipe || event.pointerId !== swipe.id) return;
    windowEl.style.setProperty("--drag", `${(event.clientX - swipe.x) * 0.35}px`);
  });
  const endSwipe = (event, cancelled) => {
    if (!swipe || event.pointerId !== swipe.id) return;
    const dx = event.clientX - swipe.x;
    const dy = event.clientY - swipe.y;
    swipe = null;
    windowEl.style.setProperty("--drag", "0px");
    if (cancelled) return;
    if (dx < -40) go(1);
    else if (dx > 40) go(-1);
    else if (Math.hypot(dx, dy) < 10) go(1);
  };
  windowEl.addEventListener("pointerup", (event) => endSwipe(event, false));
  windowEl.addEventListener("pointercancel", (event) => endSwipe(event, true));

  // ==========================================================================
  //  The secret behind the frame
  // ==========================================================================

  const RESTING = { x: 812, y: 724, r: -9 }; // where the envelope lands, on the couch seat

  let peeking = false;
  async function peekBehindFrame() {
    if (peeking || secretSeen()) return;
    peeking = true;
    frame.classList.remove("is-wiggling");
    companion.hush(); // ("Tik erop!": she just did)
    await camera.release();
    scrollToSceneX(870, true);
    await wait(reducedMotion ? 0 : 250);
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
    // the frame straightens itself again after a while
    setTimeout(() => frame.classList.remove("is-swung"), 6000);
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

  // ---------- The letter slides out of the envelope ----------

  const letter = $("letter");
  const letterVideo = $("letter-video");
  let letterOpen = false;

  async function openLetter() {
    if (letterOpen) {
      camera.release();
      return;
    }
    letterOpen = true;
    markLetterRead(); // (her book comes after the letter: js/storybook.js)
    liveEvent("letter", {});
    $("letter-from").textContent = `Van ${config.fromName}`;
    $("letter-heading").textContent = config.secret.heading ?? "Een geheimpje, alleen voor jou";
    $("letter-message").textContent = config.secret.message ?? "";
    const clip = config.secret.video ? photoFor({ src: config.secret.video }) : null;
    letterVideo.hidden = !clip;
    if (clip && letterVideo.getAttribute("src") !== clip.src) letterVideo.src = clip.src;

    // the envelope low on the screen, so the letter has room to come out above it
    const arrived = await camera.focus(secret, { measure: secretBody, maxScale: 2.4, alignY: 0.84, onRelease: closeLetter, onLayout: placeLetter });
    if (!arrived || !letterOpen) return;
    secret.classList.add("is-open");
    sfx("paper");
    await wait(reducedMotion ? 0 : 520);
    if (!letterOpen) return;
    letter.hidden = false;
    placeLetter();
    sfx("slide");
    requestAnimationFrame(() => letter.classList.add("is-open"));
  }

  // It comes out of the top of the envelope; on a short screen it may cover the envelope instead
  function placeLetter() {
    const r = secretBody.getBoundingClientRect();
    const width = Math.min(innerWidth - 24, 440);
    const left = Math.min(Math.max(12, r.left + r.width / 2 - width / 2), innerWidth - width - 12);
    const top = 10;
    const bar = 72; // the camera's buttons at the bottom
    let bottomEdge = r.top + r.height * 0.3;
    const needed = Math.min(letter.scrollHeight, innerHeight - top - bar);
    if (bottomEdge - top < needed) bottomEdge = Math.min(innerHeight - bar, top + needed);
    Object.assign(letter.style, {
      width: `${width}px`,
      left: `${left}px`,
      bottom: `${innerHeight - bottomEdge}px`,
      maxHeight: `${bottomEdge - top}px`,
      transformOrigin: `${r.left + r.width / 2 - left}px 100%`,
    });
  }

  function closeLetter() {
    if (!letterOpen) return;
    letterOpen = false;
    onLetterClosed(); // the hub: now Mistletoe gives her the book
    letterVideo.pause();
    letter.classList.remove("is-open");
    setTimeout(() => {
      if (!letterOpen) letter.hidden = true;
      secret.classList.remove("is-open");
    }, reducedMotion ? 0 : 320);
  }

  // ==========================================================================
  //  Snow globe: the camera comes close, she taps to shake it
  // ==========================================================================

  const plaque = $("globe-plaque");
  plaque.textContent = `Fijne kerst, ${config.recipientName}`;
  const squeezePlaque = () => {
    plaque.removeAttribute("textLength");
    try {
      if (plaque.getComputedTextLength() > 36) {
        plaque.setAttribute("textLength", "36");
        plaque.setAttribute("lengthAdjust", "spacingAndGlyphs");
      }
    } catch {
      // not rendered yet
    }
  };
  squeezePlaque();
  document.fonts?.ready.then(squeezePlaque);

  async function openGlobe() {
    liveEvent("globe", {});
    const arrived = await camera.focus(globe, { maxScale: 7.5, onRelease: () => hideCaption() });
    if (!arrived) return;
    shakeGlobe();
    const photo = photoFor("globe");
    if (photo?.caption && (await loads(photo.src))) showCaption(photo.caption, globe);
    if (!told.has("globe")) {
      told.add("globe");
      companion.say("Tik op de sneeuwbol om hem te schudden!", { interrupt: true });
    }
  }

  function shakeGlobe() {
    sfx("shake");
    setTimeout(() => sfx("sparkle"), 250);
    buzz(15);
    globe.classList.remove("is-shaken");
    void globe.getBoundingClientRect();
    globe.classList.add("is-shaken");
  }

  // a caption under something the camera is close to (the globe's photo)
  function showCaption(text, under) {
    const r = under.getBoundingClientRect();
    caption.textContent = text;
    caption.hidden = false;
    viewer.hidden = false;
    viewer.classList.add("is-open", "is-caption-only");
    viewer.style.setProperty("--frame-bottom", `${r.bottom}px`);
    viewer.style.setProperty("--frame-x", `${r.left + r.width / 2}px`);
  }

  function hideCaption() {
    viewer.classList.remove("is-open", "is-caption-only");
    setTimeout(() => {
      if (!frameOpen) viewer.hidden = true;
    }, 250);
  }

  // ==========================================================================
  //  The cat
  // ==========================================================================

  const cat = $("cat");
  const catName = config.catName ?? "Mistletoe";
  const CAT_LINES = [
    `Mrrp? Ik ben ${catName}. Vrolijk kerstfeest!`,
    "Prrr... nog vijf minuutjes.",
    // mistletoe is maretak in Dutch: Mare-tak (the third time she wakes him)
    /^mistletoe$/i.test(catName) ? "Mare... maretak... Toeval? Ik denk het niet." : "Miauw! Heb je de ontsnapte koekjes al gevangen?",
    "Heb je de speeldoos al geprobeerd?",
    "Zzz... ik droom van peperkoek.",
  ];
  let catLine = 0;
  let poked = false;

  // his notebook (js/storybook.js): before the end he's still writing in it, after it, it's Mare's book
  const NOTEBOOK_LINES = ["Ssst... ik schrijf alles op in mijn schriftje. Niet spieken!", "Wat er in mijn schriftje staat? Dat zie je straks!"];
  let notebookLine = 0;

  function pokeCat() {
    if (poked) return;
    poked = true;
    cat.classList.add("is-awake");
    const n = catLine++;
    let line = CAT_LINES[n % CAT_LINES.length];
    if (n % 2 === 1) line = bookGiven() ? (bookOpened() ? "Vond je je boek mooi? Ik heb er heel hard aan gewerkt." : "Heb je je kerstboek al gelezen? Het ligt naast me!") : NOTEBOOK_LINES[notebookLine++ % NOTEBOOK_LINES.length];
    bubbleAt(cat, line);
    sfx("mrrp");
    setTimeout(() => sfx("purr"), 350);
    liveEvent("cat", {});
    setTimeout(() => {
      poked = false;
      if (!companion.isTalking()) cat.classList.remove("is-awake"); // still awake while she's talking up top
    }, 2600);
  }

  // ==========================================================================
  //  Taps and keys on the room's extras
  // ==========================================================================

  const actions = {
    "photo-frame": () => {
      if (camera.focusedOn(frame)) return; // taps on the photo itself are handled by the viewer
      // it wiggles because something is behind it (after the celebration): the tap tips it
      // straight away, no detour past the photos first
      if (frame.classList.contains("is-wiggling") && secretUnlocked() && !secretSeen()) {
        peekBehindFrame();
        return;
      }
      if (frame.classList.contains("is-swung")) {
        // still crooked from the peek: let it swing back first, then come close
        frame.classList.remove("is-swung");
        setTimeout(() => openFrame("wall"), reducedMotion ? 0 : 950);
        return;
      }
      openFrame("wall");
    },
    "mantel-frame": () => {
      if (!camera.focusedOn(mantel)) openFrame("mantel");
    },
    "snow-globe": () => {
      if (camera.focusedOn(globe)) shakeGlobe();
      else openGlobe();
    },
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
        companion.say(["Psst... de grote fotolijst wiebelt!", "Er zit nog iets achter. Tik erop!"], { interrupt: true });
      }, 500);
    },
  };
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
