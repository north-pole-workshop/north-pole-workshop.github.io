// ==========================================================================
//  Turning what she sees into a photo (a JPEG made in a <canvas>).
//
//  The village is one big SVG. A photo copies it, with everything that
//  moves frozen where it is at that moment (anything marked data-live gets
//  its current position written into the copy), crops it to what the
//  viewfinder shows, and paints it into a canvas, with a few snowflakes.
//  Photos stay on her phone; nothing is uploaded anywhere.
// ==========================================================================

const NS = "http://www.w3.org/2000/svg";
export const PHOTO_W = 600;
export const PHOTO_H = 900;

/** A copy of the village as it is right now, cropped to `view` ({ x, y, w, h }), as SVG text. Call it in the moment. */
export function freeze(svg, view) {
  const clone = svg.cloneNode(true);
  const live = svg.querySelectorAll("[data-live]");
  const copies = clone.querySelectorAll("[data-live]");
  live.forEach((el, i) => {
    const copy = copies[i];
    const style = getComputedStyle(el);
    copy.removeAttribute("style");
    copy.removeAttribute("class");
    copy.removeAttribute("data-live");
    if (style.display === "none") {
      copy.setAttribute("display", "none");
      return;
    }
    if (style.transform && style.transform !== "none") copy.setAttribute("transform", style.transform);
    else copy.removeAttribute("transform");
    copy.setAttribute("opacity", style.opacity);
  });
  for (const attr of ["class", "style", "hidden", "id", "aria-label"]) clone.removeAttribute(attr);
  clone.setAttribute("xmlns", NS);
  clone.setAttribute("viewBox", `${view.x.toFixed(2)} ${view.y.toFixed(2)} ${view.w.toFixed(2)} ${view.h.toFixed(2)}`);
  clone.setAttribute("width", String(PHOTO_W));
  clone.setAttribute("height", String(PHOTO_H));
  clone.setAttribute("preserveAspectRatio", "xMidYMid slice");
  return new XMLSerializer().serializeToString(clone);
}

/** Paint frozen SVG text into a photo. blur: { dx, dy } in photo pixels when the camera was moving. */
export async function develop(svgText, { blur = null, snow = true } = {}) {
  const img = await loadImage(svgUrl(svgText));
  const { canvas, ctx } = makeCanvas();
  ctx.drawImage(img, 0, 0, PHOTO_W, PHOTO_H);
  if (blur) {
    // a wobbly camera: the picture smeared along the way it moved
    ctx.globalAlpha = 0.2;
    for (let k = -3; k <= 3; k++) {
      if (k) ctx.drawImage(img, (blur.dx * k) / 3, (blur.dy * k) / 3, PHOTO_W, PHOTO_H);
    }
    ctx.globalAlpha = 1;
  }
  if (snow) sprinkleSnow(ctx);
  return canvas.toDataURL("image/jpeg", 0.84);
}

export function svgUrl(svgText) {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgText)}`;
}

export function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Kon de foto niet maken"));
    img.src = src;
  });
}

function makeCanvas(width = PHOTO_W, height = PHOTO_H) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return { canvas, ctx: canvas.getContext("2d") };
}

function sprinkleSnow(ctx, count = 34) {
  for (let i = 0; i < count; i++) {
    const r = 1.4 + Math.random() * 3.6;
    ctx.globalAlpha = 0.55 + Math.random() * 0.4;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(Math.random() * PHOTO_W, Math.random() * PHOTO_H, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// ==========================================================================
//  Mistletoe's face (for the test print and his own selfie)
// ==========================================================================

const KANEEL = `<svg xmlns="${NS}" viewBox="0 0 120 124" width="480" height="496">
  <path d="M 18 60 L 22 22 L 50 44 Z" fill="#6b707a"/><path d="M 25 51 L 27 32 L 43 44 Z" fill="#f2b3bf"/>
  <path d="M 102 60 L 98 22 L 70 44 Z" fill="#6b707a"/><path d="M 95 51 L 93 32 L 77 44 Z" fill="#f2b3bf"/>
  <ellipse cx="60" cy="78" rx="46" ry="40" fill="#7c828c"/><ellipse cx="60" cy="94" rx="21" ry="14" fill="#eef0f2"/>
  <circle cx="34" cy="90" r="7" fill="#f2b3bf" opacity="0.65"/><circle cx="86" cy="90" r="7" fill="#f2b3bf" opacity="0.65"/>
  <circle cx="43" cy="74" r="6" fill="#2a2d33"/><circle cx="45" cy="72" r="2" fill="#fff"/>
  <path d="M 70 76 Q 77 66 84 76" fill="none" stroke="#2a2d33" stroke-width="4" stroke-linecap="round"/>
  <path d="M 55 86 L 65 86 L 60 92 Z" fill="#e3879a"/>
  <path d="M 51 95 Q 60 110 69 95 Z" fill="#7a2a3a"/><path d="M 55 102 Q 60 107 65 102" fill="#e3879a"/>
  <g stroke="#e9ecef" stroke-width="1.8" stroke-linecap="round"><path d="M 38 94 L 14 90"/><path d="M 38 98 L 15 101"/><path d="M 82 94 L 106 90"/><path d="M 82 98 L 105 101"/></g>
  <path d="M 30 44 Q 38 10 74 8 Q 98 8 110 34 Q 102 30 96 32 Q 88 22 74 24 Q 56 26 52 44 Z" fill="#c23048"/>
  <path d="M 30 44 Q 38 10 74 8 Q 84 8 92 12 Q 70 14 58 30 Q 52 38 50 44 Z" fill="#d8404f" opacity="0.7"/>
  <rect x="24" y="38" width="64" height="13" rx="6.5" fill="#f6efe1"/><circle cx="108" cy="36" r="8" fill="#f6efe1"/>
</svg>`;

async function fontsReady() {
  try {
    await Promise.all([document.fonts.load('700 80px "Caveat"'), document.fonts.load('800 60px "Grandstander"')]);
  } catch {
    // the fallback fonts will do
  }
}

/** The printer's test page: "Hallo Mare!" with a winking Mistletoe. */
export async function testCard(name) {
  await fontsReady();
  const { canvas, ctx } = makeCanvas();
  const bg = ctx.createLinearGradient(0, 0, 0, PHOTO_H);
  bg.addColorStop(0, "#fdf3e7");
  bg.addColorStop(1, "#f6d6d6");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, PHOTO_W, PHOTO_H);
  // a dotted frame and some stars
  ctx.strokeStyle = "#e2a73a";
  ctx.lineWidth = 6;
  ctx.setLineDash([2, 16]);
  ctx.lineCap = "round";
  roundRect(ctx, 34, 34, PHOTO_W - 68, PHOTO_H - 68, 40);
  ctx.stroke();
  ctx.setLineDash([]);
  for (const [x, y, r] of [[110, 150, 18], [500, 120, 14], [480, 640, 16], [120, 600, 12], [300, 92, 10]]) star(ctx, x, y, r, "#e2a73a");
  const face = await loadImage(svgUrl(KANEEL));
  ctx.drawImage(face, 120, 170, 360, 372);
  ctx.fillStyle = "#b8283f";
  ctx.textAlign = "center";
  ctx.font = '700 120px "Caveat", cursive';
  ctx.fillText(`Hallo ${name}!`, PHOTO_W / 2, 680, PHOTO_W - 90);
  ctx.fillStyle = "#2e1e12";
  ctx.font = '800 34px "Grandstander", sans-serif';
  ctx.fillText("Je printer doet het!", PHOTO_W / 2, 760, PHOTO_W - 110);
  heart(ctx, PHOTO_W / 2, 812, 18, "#b8283f");
  return canvas.toDataURL("image/jpeg", 0.88);
}

/** No selfie? Then Mistletoe takes one of himself, in front of the Christmas tree. */
export async function catSelfie(villageSvgText) {
  await fontsReady();
  const { canvas, ctx } = makeCanvas();
  try {
    ctx.drawImage(await loadImage(svgUrl(villageSvgText)), 0, 0, PHOTO_W, PHOTO_H);
  } catch {
    ctx.fillStyle = "#25316b";
    ctx.fillRect(0, 0, PHOTO_W, PHOTO_H);
  }
  ctx.fillStyle = "rgba(10, 16, 40, 0.18)";
  ctx.fillRect(0, 0, PHOTO_W, PHOTO_H);
  const face = await loadImage(svgUrl(KANEEL));
  ctx.save();
  ctx.translate(PHOTO_W / 2 + 30, PHOTO_H - 250);
  ctx.rotate(-0.12);
  ctx.drawImage(face, -260, -268, 520, 537);
  ctx.restore();
  // a paw making a peace sign
  ctx.fillStyle = "#7c828c";
  ctx.beginPath();
  ctx.ellipse(110, 640, 46, 40, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(110, 610);
  for (const angle of [-0.35, 0.15]) {
    ctx.save();
    ctx.rotate(angle);
    roundRect(ctx, -12, -96, 24, 96, 12);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
  sprinkleSnow(ctx, 26);
  return canvas.toDataURL("image/jpeg", 0.86);
}

/**
 * Her selfie: the front camera's picture (mirrored, as she saw it) with the stickers on top.
 * stickers: [{ svg, cx, cy, w, h }] with positions as fractions of the viewfinder.
 */
export async function selfieShot(video, stickers) {
  const { canvas, ctx } = makeCanvas();
  const vw = video.videoWidth || PHOTO_W;
  const vh = video.videoHeight || PHOTO_H;
  const target = PHOTO_W / PHOTO_H;
  let sx = 0;
  let sy = 0;
  let sw = vw;
  let sh = vh;
  if (vw / vh > target) {
    sw = vh * target;
    sx = (vw - sw) / 2;
  } else {
    sh = vw / target;
    sy = (vh - sh) / 2;
  }
  ctx.save();
  ctx.translate(PHOTO_W, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(video, sx, sy, sw, sh, 0, 0, PHOTO_W, PHOTO_H);
  ctx.restore();
  // a warm Christmas glow
  ctx.fillStyle = "rgba(255, 190, 120, 0.08)";
  ctx.fillRect(0, 0, PHOTO_W, PHOTO_H);
  for (const sticker of stickers) {
    try {
      const img = await loadImage(svgUrl(sticker.svg));
      const w = sticker.w * PHOTO_W;
      const h = sticker.h * PHOTO_H;
      ctx.save();
      ctx.translate(sticker.cx * PHOTO_W, sticker.cy * PHOTO_H);
      ctx.rotate(((sticker.r ?? 0) * Math.PI) / 180);
      ctx.drawImage(img, -w / 2, -h / 2, w, h);
      ctx.restore();
    } catch {
      // a sticker that won't draw is left off
    }
  }
  sprinkleSnow(ctx, 22);
  return canvas.toDataURL("image/jpeg", 0.86);
}

// ---------- little drawing helpers ----------

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function star(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let k = 0; k < 10; k++) {
    const a = -Math.PI / 2 + (k * Math.PI) / 5;
    const rr = k % 2 ? r * 0.45 : r;
    ctx.lineTo(x + rr * Math.cos(a), y + rr * Math.sin(a));
  }
  ctx.closePath();
  ctx.fill();
}

function heart(ctx, x, y, s, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.9);
  ctx.bezierCurveTo(x - s * 1.6, y - s * 0.2, x - s * 0.8, y - s * 1.3, x, y - s * 0.4);
  ctx.bezierCurveTo(x + s * 0.8, y - s * 1.3, x + s * 1.6, y - s * 0.2, x, y + s * 0.9);
  ctx.fill();
}
