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

const $ = (id) => document.getElementById(id);

export function setupFinale({ scene, scrollToSceneX, roomLife, runawayTotal, companion }) {
  const frame = $("certificate-frame");
  const frameEdge = frame.querySelector(".r-certificate__frame");
  const wallPicture = $("certificate-picture");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const allUnwrapped = () => config.presents.every((p) => isUnwrapped(p.id));
  const catName = config.catName ?? "Kaneel";
  let canvas = null; // the certificate, drawn once per visit (and again after the celebration)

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
    const painting = paintWall();

    roomLife.setNight(true, { quiet: true });
    sfx("fanfare");
    setTimeout(() => sfx("bells"), 600);
    buzz([40, 60, 40, 60, 80]);
    burst(innerWidth / 2, innerHeight / 3, 200);
    letItSnow(18000);

    const banner = $("finale-banner");
    $("finale-name").textContent = `${config.recipientName}!`;
    banner.hidden = false;
    await wait(4800);
    banner.classList.add("is-leaving");
    await wait(700);
    banner.hidden = true;
    banner.classList.remove("is-leaving");

    // the certificate appears on the wall, and the camera goes to have a look
    await painting;
    scrollToSceneX(1518, true);
    await wait(reducedMotion ? 0 : 600);
    scene.classList.add("is-certified", "is-certifying");
    sfx("chime");
    await wait(reducedMotion ? 0 : 1100);
    companion.say([
      { text: "Kijk! Je diploma hangt aan de muur.", mood: "happy" },
      "Met al je sterren erop. Je kunt hem ook bewaren als foto!",
    ], { interrupt: true });
    await view();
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
    scene.classList.remove("is-certifying");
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
    /** Run the finale if everything is unwrapped and it hasn't happened yet. */
    maybeCelebrate: () => celebrate(),
    hasHappened: () => Boolean(finaleYear()),
  };
}

// ==========================================================================
//  Drawing the certificate as a picture (1080 x 1350, phone-gallery friendly)
// ==========================================================================

async function drawCertificate(d) {
  const W = 1080;
  const H = 1350;
  await Promise.all([
    document.fonts?.load('800 72px "Grandstander"'),
    document.fonts?.load('700 120px "Caveat"'),
  ]).catch(() => {});

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  const display = '"Grandstander", "Trebuchet MS", sans-serif';
  const hand = '"Caveat", "Segoe Print", cursive';

  // paper and borders
  ctx.fillStyle = "#fbf6ea";
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W / 2, 0, 50, W / 2, 0, 900);
  glow.addColorStop(0, "rgba(255,255,255,0.8)");
  glow.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "#e2a73a";
  ctx.lineWidth = 6;
  ctx.strokeRect(36, 36, W - 72, H - 72);
  ctx.strokeStyle = "#b8283f";
  ctx.lineWidth = 3;
  ctx.strokeRect(56, 56, W - 112, H - 112);
  for (const [x, y] of [[56, 56], [W - 56, 56], [56, H - 56], [W - 56, H - 56]]) holly(ctx, x, y);

  const center = (text, y, font, color) => {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillText(text, W / 2, y, W - 200);
  };

  center("De Werkplaats van de Kerstman", 170, `700 36px ${display}`, "#7e1a2b");
  center("Diploma", 270, `800 76px ${display}`, "#9b2639");
  center("Kerstkampioen", 352, `800 76px ${display}`, "#9b2639");
  center("Hierbij verklaren wij dat", 440, `600 34px ${display}`, "#2e1e12");
  center(d.name, 580, `700 132px ${hand}`, "#2e1e12");
  center(`met kerst ${d.year} alle kerstspelletjes`, 660, `500 32px ${display}`, "#2e1e12");
  center("heeft uitgespeeld.", 708, `500 32px ${display}`, "#2e1e12");

  // every game with its stars (closer together when there are many)
  const gap = Math.min(66, 300 / Math.max(1, d.steps.length));
  const size = gap < 56 ? 30 : 34;
  let y = 790;
  for (const step of d.steps) {
    ctx.font = `700 ${size}px ${display}`;
    ctx.fillStyle = "#2e1e12";
    ctx.textAlign = "left";
    ctx.fillText(step.title, 230, y, 420);
    for (let i = 0; i < 3; i++) star(ctx, 720 + i * 46, y - 12, size === 34 ? 19 : 16, i < step.stars);
    ctx.strokeStyle = "rgba(46,30,18,0.18)";
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(230, y + gap * 0.27);
    ctx.lineTo(850, y + gap * 0.27);
    ctx.stroke();
    ctx.setLineDash([]);
    y += gap;
  }
  center(`Ontsnapte koekjes gevangen: ${d.caught} van ${d.total}`, Math.max(y + 26, 1010), `600 32px ${display}`, "#2e1e12");

  // signatures and the seal
  const sigY = 1190;
  for (const [x, name, role] of [[270, d.cat, "Huiskat"], [810, d.from, "Secret Santa"]]) {
    ctx.font = `700 54px ${hand}`;
    ctx.fillStyle = "#2e1e12";
    ctx.textAlign = "center";
    ctx.fillText(name, x, sigY, 330);
    ctx.fillRect(x - 160, sigY + 14, 320, 2.5);
    ctx.font = `600 24px ${display}`;
    ctx.fillText(role, x, sigY + 50);
  }
  seal(ctx, W / 2, sigY - 20);

  return canvas;
}

async function pngFile(canvas) {
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) return null;
  return new File([blob], "Kerstdiploma.png", { type: "image/png" });
}

function star(ctx, x, y, r, filled) {
  ctx.beginPath();
  for (let k = 0; k < 10; k++) {
    const a = -Math.PI / 2 + (k * Math.PI) / 5;
    const rr = k % 2 ? r * 0.45 : r;
    ctx.lineTo(x + rr * Math.cos(a), y + rr * Math.sin(a));
  }
  ctx.closePath();
  if (filled) {
    ctx.fillStyle = "#e2a73a";
    ctx.fill();
  }
  ctx.strokeStyle = "#c48a22";
  ctx.lineWidth = 3;
  ctx.stroke();
}

function seal(ctx, x, y) {
  ctx.fillStyle = "#9b2235";
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(x + dir * 14, y + 50);
    ctx.lineTo(x + dir * 34, y + 110);
    ctx.lineTo(x + dir * 18, y + 100);
    ctx.lineTo(x + dir * 8, y + 116);
    ctx.lineTo(x, y + 50);
    ctx.fill();
  }
  ctx.beginPath();
  for (let k = 0; k < 32; k++) {
    const a = (k * Math.PI) / 16;
    const rr = k % 2 ? 66 : 74;
    ctx.lineTo(x + rr * Math.cos(a), y + rr * Math.sin(a));
  }
  ctx.closePath();
  ctx.fillStyle = "#b8283f";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, y, 54, 0, Math.PI * 2);
  ctx.strokeStyle = "#f3b6c0";
  ctx.setLineDash([6, 6]);
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.setLineDash([]);
  // a little gingerbread person in gold
  ctx.fillStyle = "#f2c14e";
  ctx.save();
  ctx.translate(x, y + 4);
  ctx.scale(0.8, 0.8);
  ctx.beginPath();
  ctx.arc(0, -31, 17, 0, Math.PI * 2);
  ctx.fill();
  roundRect(ctx, -17, -19, 34, 43, 13);
  roundRect(ctx, -43, -15, 86, 19, 9.5);
  ctx.save();
  ctx.rotate((14 * Math.PI) / 180);
  roundRect(ctx, -19 + 2, 8 - 2, 16, 40, 8);
  ctx.restore();
  ctx.save();
  ctx.rotate((-14 * Math.PI) / 180);
  roundRect(ctx, 3 - 2, 8 - 2, 16, 40, 8);
  ctx.restore();
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  ctx.fill();
}

function holly(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = "#2f7a55";
  for (const angle of [-0.7, 0.7]) {
    ctx.save();
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.ellipse(0, -22, 10, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = "#c23048";
  for (const [bx, by] of [[-6, 4], [6, 4], [0, -6]]) {
    ctx.beginPath();
    ctx.arc(bx, by, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
