// ==========================================================================
//  The celebration after the big reveal, and the keepsake certificate.
//
//  Once the big present is open (js/question.js) and she closes it, the lamp
//  goes off, snow falls inside the room, a banner says "Vrolijk kerstfeest",
//  and a framed "Diploma Kerstkampioen" appears on the wall above the
//  armchair: the real certificate, with every game and her stars, painted
//  right into the frame. The camera comes close so she can read it, and she
//  can save it to her phone as a picture. No popup: it hangs in the room.
// ==========================================================================

import { config } from "./config.js";
import { isUnwrapped, starsOf, finaleYear, markFinale, revealedYear, loadProgress } from "./progress.js";
import { sfx, buzz } from "./audio.js";
import { liveEvent } from "./live.js";
import { burst } from "./confetti.js";
import { camera } from "./camera.js";
import { drawCertificate } from "./certificate.js";

const $ = (id) => document.getElementById(id);

export function setupFinale({ scene, scrollToSceneX, roomLife, runawayTotal, companion }) {
  const frame = $("certificate-frame");
  const frameEdge = frame.querySelector(".r-certificate__frame");
  const wallPicture = $("certificate-picture");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const allUnwrapped = () => config.presents.every((p) => isUnwrapped(p.id));
  const catName = config.catName ?? "Mistletoe";
  let canvas = null;   // the certificate, drawn once per visit (and again after the celebration)
  let prepared = null; // the certificate for the celebration, painted beforehand

  if (finaleYear()) {
    scene.classList.add("is-certified");
    paintWall();
  }

  // ---------- the celebration ----------

  /** Resolves once she has looked at the certificate on the wall (or straight away if it already happened). */
  async function celebrate() {
    if (finaleYear() || !allUnwrapped() || !revealedYear()) return;
    markFinale();
    liveEvent("finale", {});
    // painting the certificate is a lot of work for the phone, which would make the confetti
    // stutter: it was done while she looked at her presents (prepare), or else it waits until the
    // confetti has come down
    const painting = prepared ?? wait(reducedMotion ? 0 : 2800).then(paintWall);

    scene.classList.add("is-party"); // (css/room.css: the dark comes down without painting the room again)
    roomLife.setNight(true, { quiet: true });
    sfx("fanfare");
    setTimeout(() => sfx("bells"), 600);
    buzz([40, 60, 40, 60, 80]);
    burst(innerWidth / 2, innerHeight / 3, 200);
    setTimeout(() => letItSnow(16600), 1400); // (after the first bang)

    const banner = $("finale-banner");
    $("finale-name").textContent = `${config.recipientName}!`;
    banner.hidden = false;
    await wait(4800);
    banner.classList.add("is-leaving");
    await wait(700);
    banner.hidden = true;
    banner.classList.remove("is-leaving");

    // the certificate appears on the wall, and the camera goes to have a look
    // (once she isn't looking closely at something else: a photo she tapped meanwhile, say)
    await painting;
    await camera.whenFree();
    scrollToSceneX(1518, true);
    await wait(reducedMotion ? 0 : 600);
    scene.classList.add("is-certified", "is-certifying");
    sfx("chime");
    setTimeout(() => sfx("seal"), reducedMotion ? 0 : 420);
    await wait(reducedMotion ? 0 : 1100);
    const looking = view();
    // (Mistletoe speaks up when the camera is there: the two together are a lot for a phone)
    setTimeout(() => companion.say([
      { text: "Kijk! Je diploma hangt aan de muur.", mood: "happy" },
      "Met al je sterren erop. Je kunt hem ook bewaren als foto!",
    ], { interrupt: true }), reducedMotion ? 0 : 750);
    await looking;
  }

  function letItSnow(ms) {
    if (reducedMotion) return;
    const snow = $("indoor-snow");
    snow.replaceChildren(...Array.from({ length: 70 }, () => {
      const flake = document.createElement("span");
      flake.style.left = `${Math.random() * 100}%`;
      flake.style.setProperty("--s", `${3 + Math.random() * 6}px`);
      flake.style.setProperty("--d", `${5 + Math.random() * 6}s`);
      flake.style.setProperty("--delay", `${-Math.random() * 8}s`);
      flake.style.setProperty("--drift", `${(Math.random() - 0.5) * 120}px`);
      return flake;
    }));
    snow.hidden = false;
    snow.classList.remove("is-fading");
    setTimeout(() => snow.classList.add("is-fading"), ms);
    setTimeout(() => {
      snow.hidden = true;
      snow.replaceChildren();
    }, ms + 2200);
  }

  // ---------- the certificate on the wall ----------

  function details() {
    const caught = Object.keys(loadProgress().runaways ?? {}).length;
    return {
      name: config.recipientName,
      year: finaleYear() ?? new Date().getFullYear(),
      steps: config.presents.map((p) => ({ title: p.title, stars: starsOf(p.id) })),
      caught: Math.min(caught, runawayTotal),
      total: runawayTotal,
      cat: catName,
      from: config.fromName.charAt(0).toUpperCase() + config.fromName.slice(1),
    };
  }

  // Paint the real certificate into the little frame (a JPEG is plenty for the wall,
  // and it reaches the family's watch page too)
  async function paintWall() {
    try {
      canvas = await drawCertificate(details());
      const small = document.createElement("canvas");
      small.width = 720;
      small.height = 900;
      small.getContext("2d").drawImage(canvas, 0, 0, small.width, small.height);
      wallPicture.setAttribute("href", small.toDataURL("image/jpeg", 0.86));
      frame.classList.add("has-picture");
    } catch {
      // the little sketch stays in the frame
    }
  }

  /** Come close to the certificate. Resolves when the camera leaves it again. */
  async function view() {
    liveEvent("certificate", {});
    let left;
    const gone = new Promise((resolve) => (left = resolve));
    const arrived = await camera.focus(frame, { measure: frameEdge, maxScale: 7, pad: 0.05, onRelease: () => left() });
    scene.classList.remove("is-certifying", "is-party");
    if (arrived) camera.setChips([{ label: "Opslaan als foto", onClick: save }]);
    return gone;
  }

  async function save() {
    if (!canvas) await paintWall();
    const file = await pngFile(canvas);
    if (!file) return;
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: "Mijn kerstdiploma" });
        liveEvent("certificate-saved", {});
        companion.say("Bewaard! Mooi voor in je fotoalbum.", { mood: "happy", interrupt: true });
        return;
      } catch (error) {
        if (error?.name === "AbortError") return;
      }
    }
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = file.name;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    liveEvent("certificate-saved", {});
    companion.say("Gedownload! Hij staat bij je foto's of downloads.", { mood: "happy", interrupt: true });
  }

  const open = () => {
    if (!camera.focusedOn(frame)) view();
  };
  frame.addEventListener("click", open);
  frame.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      open();
    }
  });

  return {
    /** Everything is open and nothing moves: a good moment to paint what the celebration needs. */
    prepare() {
      if (finaleYear() || !allUnwrapped()) return;
      scene.classList.add("is-party"); // the darkness, still see-through
      prepared ??= paintWall();
    },
    /** Run the finale if everything is unwrapped and it hasn't happened yet. */
    maybeCelebrate: () => celebrate(),
    hasHappened: () => Boolean(finaleYear()),
  };
}

async function pngFile(canvas) {
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) return null;
  return new File([blob], "Kerstdiploma.png", { type: "image/png" });
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
