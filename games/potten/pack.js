// Step 3, Inpakken: the lid clicks shut, a gingham cloth on top, a red bow
// round the neck with the topping tucked in, and a tag that writes itself:
// "Voor Mare". No stars here: it's the finishing touch.

import { sfx, buzz, sleep, NS, glide, flash, SPARKLE } from "../kitchen/kitchen.js";
import { config } from "../../js/config.js";
import { liveEvent } from "../../js/live.js";
import { layersOf } from "./recipes.js";
import { giftJarMarkup, layerScale, GIFT, EDGE, TOPPINGS, clothMarkup, bowMarkup, tagMarkup } from "./art.js";

export const name = "Inpakken";

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const NW = (GIFT.w * 0.82) / 2;
const TOP = -GIFT.h;

/** Resolves with { heading, detail } when the jar is wrapped. */
export function play({ chef, meter, full, recipe, weighed }) {
  return new Promise((resolve) => {
    const stage = document.getElementById("stage");
    const gift = document.getElementById("gift");
    gift.innerHTML = `<ellipse class="gift-glow" cx="0" cy="-118" rx="128" ry="150"/>${giftJarMarkup()}`;
    gift.classList.add("gift");
    drawLayers(document.getElementById("layers"), weighed?.length ? weighed : layersOf(recipe, full));
    const wrap = gift.querySelector(".gift-wrap");
    const items = document.getElementById("pack-items");
    const topping = TOPPINGS[recipe.topping] ?? TOPPINGS.zuurstok;

    // ---------- the things to wrap it with, on the counter ----------

    items.innerHTML = `
      <g id="item-cloth" class="pack-item" role="button" tabindex="0" aria-label="Het geruite lapje" transform="translate(96 512) scale(1.35)">
        <circle class="pack-item__glow" r="66"/>
        <rect x="-56" y="-50" width="112" height="100" fill="transparent"/>
        <path d="M -48 -14 L 6 -40 L 52 -10 L -2 18 Z" fill="url(#pot-gingham)" stroke="#a82438" stroke-width="1.5"/>
        <path d="M -48 -14 L -2 18 L -2 30 L -48 -2 Z" fill="#c23048" opacity="0.85"/>
        <path d="M -2 18 L 52 -10 L 52 2 L -2 30 Z" fill="#a82438" opacity="0.85"/>
        <text class="pack-item__label" x="0" y="58">lapje</text>
      </g>
      <g id="item-ribbon" class="pack-item" role="button" tabindex="0" aria-label="Het rode lint" transform="translate(506 508) scale(1.35)">
        <circle class="pack-item__glow" r="66"/>
        <rect x="-56" y="-50" width="112" height="100" fill="transparent"/>
        <ellipse cx="0" cy="12" rx="40" ry="14" fill="#9e1d2f"/>
        <rect x="-40" y="-14" width="80" height="26" fill="#c23048"/>
        <ellipse cx="0" cy="-14" rx="40" ry="14" fill="#d6283e"/>
        <ellipse cx="0" cy="-14" rx="12" ry="4.5" fill="#f3e6cf"/>
        <path d="M 38 0 Q 54 18 40 38" stroke="#c23048" stroke-width="10" fill="none" stroke-linecap="round"/>
        <text class="pack-item__label" x="0" y="58">lint</text>
      </g>
      <g id="item-topping" class="pack-item" role="button" tabindex="0" aria-label="${topping.name}" transform="translate(524 404) rotate(12) scale(0.8)">
        <ellipse class="pack-item__glow" cx="-10" cy="-75" rx="95" ry="125"/>
        <rect x="-70" y="-170" width="120" height="190" fill="transparent"/>
        ${topping.markup}
      </g>`;

    const steps = [
      { el: gift, say: "Eerst het deksel dicht: tik op de pot!", run: closeLid },
      { el: items.querySelector("#item-cloth"), say: "Nu een geruit lapje erop. Tik op het lapje!", run: addCloth },
      { el: items.querySelector("#item-ribbon"), say: "En een strik erom! Tik op het lint.", run: addBow },
      { el: items.querySelector("#item-topping"), say: `Steek ${topping.name} achter de strik!`, run: addTopping },
    ];
    let at = 0;
    let busy = false;

    function next() {
      steps.forEach((step, i) => step.el.classList.toggle("is-next", i === at));
      meter(at / (steps.length + 1));
      if (at < steps.length) chef.say(steps[at].say, at === 0 ? "happy" : "neutral");
    }

    async function act(index) {
      if (busy || index !== at) return;
      busy = true;
      steps[at].el.classList.remove("is-next");
      await steps[at].run();
      liveEvent("pot-pack", { step: at + 1 });
      at += 1;
      busy = false;
      if (at < steps.length) next();
      else finish();
    }

    steps.forEach((step, i) => {
      step.el.addEventListener("click", () => act(i));
      step.el.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          act(i);
        }
      });
    });
    gift.setAttribute("role", "button");
    gift.setAttribute("tabindex", "0");
    gift.setAttribute("aria-label", "De pot");

    // ---------- each finishing touch ----------

    async function closeLid() {
      gift.classList.add("is-closed");
      await sleep(reducedMotion ? 0 : 260);
      sfx("clack");
      buzz(25);
      await sleep(reducedMotion ? 0 : 300);
      chef.say("Klik! Dicht.", "happy");
      await sleep(reducedMotion ? 0 : 500);
    }

    async function addCloth() {
      const cloth = items.querySelector("#item-cloth");
      cloth.classList.add("is-used");
      sfx("swish");
      const g = document.createElementNS(NS, "g");
      g.setAttribute("class", "gift-cloth");
      g.innerHTML = clothMarkup(NW, TOP);
      wrap.append(g);
      await sleep(reducedMotion ? 0 : 600);
    }

    async function addBow() {
      items.querySelector("#item-ribbon").classList.add("is-used");
      sfx("swish");
      const g = document.createElementNS(NS, "g");
      g.setAttribute("class", "gift-bow");
      g.innerHTML = bowMarkup(0, TOP + 22, 168);
      wrap.append(g);
      await sleep(reducedMotion ? 0 : 350);
      sfx("pop");
      buzz(15);
      await sleep(reducedMotion ? 0 : 450);
    }

    async function addTopping() {
      const item = items.querySelector("#item-topping");
      item.classList.remove("is-next");
      // it flies from the counter into the bow
      const g = document.createElementNS(NS, "g");
      g.setAttribute("class", "gift-topping");
      g.innerHTML = topping.markup;
      const tucked = topping.tucked;
      item.classList.add("is-used");
      // where it lands, in stage coordinates: the jar sits at 300,570, 1.22 times as big
      const m = /translate\(([-\d.]+) ([-\d.]+)\) rotate\(([-\d.]+)\) scale\(([-\d.]+)\)/.exec(tucked);
      const flyer = document.createElementNS(NS, "g");
      flyer.innerHTML = topping.markup;
      stage.append(flyer);
      await glide(flyer, { x: 524, y: 404, r: 12, s: 0.8 },
        { x: 300 + Number(m[1]) * 1.22, y: 570 + Number(m[2]) * 1.22, r: Number(m[3]), s: Number(m[4]) * 1.22 }, reducedMotion ? 1 : 520, 60);
      flyer.remove();
      g.setAttribute("transform", tucked);
      wrap.insertBefore(g, wrap.querySelector(".gift-bow"));
      sfx("clink");
      buzz(15);
      await sleep(reducedMotion ? 0 : 300);
    }

    // ---------- the tag, and done ----------

    async function finish() {
      gift.classList.add("is-done");
      gift.removeAttribute("role");
      gift.removeAttribute("tabindex");
      const tag = document.createElementNS(NS, "g");
      tag.setAttribute("class", "gift-tag");
      tag.setAttribute("transform", `translate(18 ${TOP + 30})`);
      const name = config.recipientName;
      tag.innerHTML = tagMarkup([`Voor ${name}`, ...tagTitle(recipe.title)]);
      wrap.append(tag);
      sfx("scribble");
      chef.say(`En een kaartje: voor ${config.recipientName}!`, "happy");
      await sleep(reducedMotion ? 300 : 1300);
      document.getElementById("pack-light").classList.add("is-on");
      for (const [x, y] of [[230, 300], [380, 340], [300, 250], [200, 420], [410, 460]]) flash(stage, SPARKLE, x, y, 900);
      sfx("sparkle");
      meter(1);
      chef.say(`Kerst in een pot! Zelf gemaakt en op de gram afgewogen.`, "wow");
      liveEvent("pot-done", { title: recipe.title });
      await sleep(reducedMotion ? 400 : 1800);
      resolve({
        heading: "Kerst in een pot!",
        detail: `${recipe.title}, met een strik en een kaartje. ${recipe.howto}`,
      });
    }

    next();
  });
}

/** The layers of the finished jar, as they were weighed (newest behind, like on the scale). */
export function drawLayers(el, layers) {
  const perGram = layerScale(layers.map(({ id, target, grams }) => ({ id, grams: target ?? grams })));
  const { left, right, bottom, top: inside } = GIFT.inner;
  let y = bottom;
  const shapes = layers.map(({ id, grams }) => {
    const top = Math.max(inside + 6, y - grams * perGram[id]);
    const edge = `M ${left - 4} ${top.toFixed(1)} Q ${(left / 2 - 10).toFixed(1)} ${(top - 0.8).toFixed(1)} -21 ${(top - 2.5).toFixed(1)} Q ${(right / 2 - 10).toFixed(1)} ${(top - 0.8).toFixed(1)} ${right + 4} ${top.toFixed(1)}`;
    y = top;
    return `<g class="layer"><path class="layer__fill" fill="url(#p-${id})" d="${edge} L ${right + 4} ${bottom + 12} L ${left - 4} ${bottom + 12} Z"/><path class="layer__edge" stroke="${EDGE[id]}" d="${edge}"/></g>`;
  });
  el.innerHTML = shapes.reverse().join("");
}

function tagTitle(title) {
  if (title.length <= 12) return [title];
  const dash = title.indexOf("-");
  if (dash > 0) return [title.slice(0, dash + 1), title.slice(dash + 1)];
  const space = title.indexOf(" ");
  return space > 0 ? [title.slice(0, space), title.slice(space + 1)] : [title];
}
