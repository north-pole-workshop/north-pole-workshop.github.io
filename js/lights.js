// ==========================================================================
//  The lights in the room twinkle: the string along the ceiling, the lights
//  in the tree and on the mantel, and the star on top.
//
//  They're all in the room drawing (index.html), where they burn low. What
//  twinkles is a little glow over each of them: an element of its own in
//  #lamps, which lies exactly over the drawing. The phone's graphics chip can
//  fade those by itself. A light that twinkles inside the drawing makes an
//  iPhone paint that bit of the room again for every frame, and with seventy
//  of them all over the room that came down to painting the whole room, all
//  evening long: the phone got hot and everything stuttered.
//
//  The sparks of the fire fly in that layer too.
//
//  Each lamp takes its place, colour and rhythm from the light it belongs to,
//  so a change in the drawing needs no change here. The look is in
//  css/room.css (.lamps); at night they're brighter (#scene.is-night).
// ==========================================================================

const WIDTH = 1600; // the drawing's units
const HEIGHT = 1000;

export function setupLights(scene) {
  const layer = document.getElementById("lamps");
  if (!layer || layer.querySelector(".lamp")) return;
  const lamps = [];

  // a lamp with its middle at (x, y), w wide and h high, in the drawing's units
  const add = (kind, x, y, w, h, color, delay) => {
    const lamp = document.createElement("i");
    lamp.className = `lamp lamp--${kind}`;
    lamp.style.left = `${(((x - w / 2) / WIDTH) * 100).toFixed(3)}%`;
    lamp.style.top = `${(((y - h / 2) / HEIGHT) * 100).toFixed(3)}%`;
    lamp.style.width = `${((w / WIDTH) * 100).toFixed(3)}%`;
    lamp.style.height = `${((h / HEIGHT) * 100).toFixed(3)}%`;
    if (color) lamp.style.setProperty("--c", color);
    if (delay) lamp.style.setProperty("--delay", delay);
    lamps.push(lamp);
  };

  for (const bulb of scene.querySelectorAll(".r-lights .r-bulb")) {
    const [, x, y] = /translate\(\s*([-\d.]+)[\s,]+([-\d.]+)/.exec(bulb.getAttribute("transform")) ?? [];
    const beside = x < -26 || x > WIDTH + 26;
    if (y) add(beside ? "bulb lamp--beside" : "bulb", Number(x), Number(y), 52, 52, bulb.querySelector("ellipse")?.getAttribute("fill"), bulb.style.getPropertyValue("--delay"));
  }
  for (const light of scene.querySelectorAll(".r-tree > .r-twinkle, .r-fireplace > .r-twinkle")) {
    add("light", num(light, "cx"), num(light, "cy"), 18, 18, light.getAttribute("fill"), light.style.getPropertyValue("--delay"));
  }
  const star = scene.querySelector(".r-tree > .r-star-glow");
  if (star) {
    add("star", num(star, "cx"), num(star, "cy"), 120, 120);
    add("rays", num(star, "cx"), num(star, "cy"), 124, 124); // near the end of the evening they turn slowly
  }

  // and the firelight, which flickers over that whole side of the room in the dark
  const fire = scene.querySelector(".r-night-fireglow");
  if (fire) add("fire", num(fire, "cx"), num(fire, "cy"), num(fire, "rx") * 2, num(fire, "ry") * 2);

  layer.append(...lamps);
  scene.classList.add("has-lamps"); // the drawn ones burn low and still from now on
}

const num = (el, name) => Number(el.getAttribute(name));

/** Is the room standing still for a moment (behind a dialog, the door or the celebration's confetti)? */
export function roomIsStill() {
  return document.hidden || document.body.matches(".is-still, .is-outdoors") || Boolean(document.querySelector("#scene.is-party"));
}

const between = ([low, high]) => low + Math.random() * (high - low);

/**
 * Sparks fly up from the fire. How many, and in the drawing's units: over what width they
 * start, how low, how big they are, how far they drift sideways, how high they get, and how
 * many seconds that takes.
 */
export function throwSparks(count, { width = 50, from = [712, 732], size = [1.2, 3], drift = 60, rise = [60, 130], time = [0.8, 1.4] } = {}) {
  const layer = document.getElementById("lamps");
  if (!layer) return;
  const sparks = Array.from({ length: count }, () => {
    const spark = document.createElement("i");
    spark.className = "spark";
    spark.style.left = `${(((1300 + (Math.random() - 0.5) * width) / WIDTH) * 100).toFixed(2)}%`;
    spark.style.top = `${((between(from) / HEIGHT) * 100).toFixed(2)}%`;
    spark.style.setProperty("--r", between(size).toFixed(1));
    spark.style.setProperty("--dx", ((Math.random() - 0.5) * drift).toFixed(0));
    spark.style.setProperty("--dy", (-between(rise)).toFixed(0));
    spark.style.setProperty("--d", `${between(time).toFixed(2)}s`);
    spark.style.setProperty("--c", Math.random() < 0.5 ? "#ffd166" : "#ff9b3d");
    return spark;
  });
  layer.append(...sparks);
  setTimeout(() => sparks.forEach((spark) => spark.remove()), 1500);
}
