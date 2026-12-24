// ==========================================================================
//  The hint after a game, right there in the room: the question mark in the
//  opened present grows into a little card she can read. No popup and no
//  close button: after a moment (or a tap) the card flies to her wish list
//  on the wall and its line writes itself. Tapping an opened present later
//  shows its card again.
// ==========================================================================

import { starsOf, knownReal, firstGift } from "./progress.js";
import { liveEvent } from "./live.js";
import { sfx } from "./audio.js";
import { giftNameOf } from "./wishes.js";

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

export function setupHints({ room, wishlist, companion, scrollToSceneX, onReplay = () => {} }) {
  let current = null; // { card, finish }

  /**
   * Show a present's hint card. fresh: just won, so it flies to the wish list after.
   * Resolves when the card has gone.
   */
  async function show(gift, { fresh = false } = {}) {
    // tapping the present again while its card is out puts the card away
    if (current?.gift === gift && !fresh) {
      current.finish("tap");
      return;
    }
    current?.finish("replaced");
    companion.hush(); // the card has the floor
    const { present } = gift;
    const card = build(present);
    // straight after her game the card is only there to read: a lone button on it looks like the way
    // on, and it would take her back into the game she just finished. It's there when she taps the
    // opened present later.
    if (fresh) card.querySelector(".hint-card__foot").remove();
    room.append(card);
    place(card, gift.box);
    requestAnimationFrame(() => card.classList.add("is-in"));
    sfx("paper");
    liveEvent("hint", { id: present.id, title: present.title, wish: present.wish ?? "", heading: present.hint?.heading ?? "" });

    const words = (present.wish ?? "").length + (present.hint?.message ?? "").length + (present.hint?.heading ?? "").length;
    const time = reducedMotion ? 9000 : Math.min(12000, Math.max(5500, 3000 + words * 45));
    card.style.setProperty("--read", `${time}ms`);

    const how = await new Promise((resolve) => {
      const finish = (why) => {
        clearTimeout(timer);
        document.removeEventListener("pointerdown", outside, true);
        if (current?.card === card) current = null;
        resolve(why);
      };
      const timer = setTimeout(() => finish("time"), time);
      // a tap anywhere else carries on too (and still does what it tapped);
      // a tap on the present itself is handled by show() above
      const outside = (event) => {
        if (card.contains(event.target)) return;
        if (!fresh && gift.el.contains(event.target)) return;
        finish("outside");
      };
      document.addEventListener("pointerdown", outside, true);
      card.addEventListener("click", (event) => {
        if (event.target.closest(".hint-card__chip")) return;
        finish("tap");
      });
      const shownAt = performance.now();
      card.querySelector(".hint-card__chip")?.addEventListener("click", () => {
        if (performance.now() - shownAt < 600) return; // a double tap on the present, not on the button that grew under it
        finish("replay");
        onReplay(gift);
      });
      current = { card, finish, gift };
    });

    if (how === "replay") return; // she's off to play it again
    if (how === "replaced") {
      card.remove();
      return;
    }
    if (fresh) await flyToList(card, present);
    else await shrinkInto(card, gift.box);
  }

  function build(present) {
    const card = document.createElement("div");
    card.className = "hint-card";
    card.setAttribute("role", "status");
    const stars = starsOf(present.id);
    card.innerHTML = `
      <p class="hint-card__label">Van je verlanglijstje</p>
      <p class="hint-card__wish"><span class="hint-card__wish-text"></span><span class="hint-card__q" aria-hidden="true">?</span></p>
      <p class="hint-card__teaser"></p>
      <p class="hint-card__stars" ${stars ? "" : "hidden"}></p>
      <div class="hint-card__foot">
        ${present.game ? '<button class="hint-card__chip" type="button"></button>' : ""}
      </div>
      <span class="hint-card__timer" aria-hidden="true"></span>`;
    // once she knows it's real (her first present, or after the reveal), the question mark becomes
    // an exclamation mark, and the wish says what she really gets (js/config.js: giftName)
    const real = knownReal(present.id);
    card.querySelector(".hint-card__wish-text").textContent = real ? giftNameOf(present) : present.wish || present.title;
    const teaser = real
      ? firstGift()?.present?.id === present.id ? "Echt! Dit was je eerste cadeau." : "Echt! Dit krijg je."
      : [present.hint?.heading, present.hint?.message].filter(Boolean).join("\n");
    card.querySelector(".hint-card__teaser").textContent = teaser;
    if (real) {
      card.classList.add("is-real");
      card.querySelector(".hint-card__q").textContent = "!";
    }
    card.querySelector(".hint-card__stars").textContent = stars ? `${present.title}: ${"★".repeat(stars)}${"☆".repeat(3 - stars)}` : "";
    const chip = card.querySelector(".hint-card__chip");
    if (chip) chip.textContent = stars && stars < 3 ? "Ga voor drie sterren" : "Nog een keer spelen";
    return card;
  }

  // Just above the present, inside the part of the room she can see
  function place(card, anchor) {
    const box = anchor.getBoundingClientRect();
    const roomBox = room.getBoundingClientRect();
    const width = card.offsetWidth;
    const height = card.offsetHeight;
    const hud = document.querySelector(".room-hud h1")?.getBoundingClientRect();
    const minTop = (hud ? hud.bottom - roomBox.top : 0) + 12;
    const x = box.left - roomBox.left + room.scrollLeft + box.width / 2;
    const left = Math.min(Math.max(x, room.scrollLeft + width / 2 + 10), room.scrollLeft + room.clientWidth - width / 2 - 10);
    const top = Math.max(minTop, box.top - roomBox.top - height - 6);
    card.style.left = `${left - width / 2}px`;
    card.style.top = `${top}px`;
    // grow out of the present's question mark
    card.style.transformOrigin = `${x - (left - width / 2)}px ${Math.min(height, box.top - roomBox.top - top)}px`;
  }

  async function flyToList(card, present) {
    companion.say("Die zet ik op je verlanglijstje!", { mood: "happy" });
    // lift the card out of the room, so it stays put while the room scrolls to the list
    const from = card.getBoundingClientRect();
    card.classList.add("is-flying");
    Object.assign(card.style, { position: "fixed", left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, margin: "0" });
    document.body.append(card);
    scrollToSceneX(1076, true);
    await scrollSettled(room);

    const to = wishlist.lineRect(present.id);
    const dx = to.left + to.width / 2 - (from.left + from.width / 2);
    const dy = to.top + to.height / 2 - (from.top + from.height / 2);
    const k = Math.max(0.08, Math.min(1, to.width / from.width));
    sfx("whoosh");
    if (!reducedMotion) {
      // a CSS animation (not element.animate), so the family's watch page shows the flight too
      card.style.setProperty("--dx", `${dx.toFixed(1)}px`);
      card.style.setProperty("--dy", `${dy.toFixed(1)}px`);
      card.style.setProperty("--k", k.toFixed(3));
      card.style.setProperty("--k-mid", ((1 + k) / 2).toFixed(3));
      card.classList.add("is-to-list");
      await wait(800);
    }
    card.remove();
    wishlist.write(present.id);
    await wait(reducedMotion ? 0 : 1300);
  }

  async function shrinkInto(card, anchor) {
    if (!reducedMotion) {
      card.classList.remove("is-in");
      card.classList.add("is-out");
      await wait(320);
    }
    card.remove();
    void anchor;
  }

  return {
    show,
    /** Put any card away at once (e.g. before leaving the page). */
    hide: () => current?.finish("replaced"),
    isShowing: () => Boolean(current),
  };
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Resolves once the room has stopped gliding (or after a second and a bit)
function scrollSettled(room) {
  return new Promise((resolve) => {
    const start = performance.now();
    let last = room.scrollLeft;
    let still = 0;
    const check = () => {
      const now = room.scrollLeft;
      still = now === last ? still + 1 : 0;
      last = now;
      if ((still >= 4 && performance.now() - start > 120) || performance.now() - start > 1300) resolve();
      else requestAnimationFrame(check);
    };
    requestAnimationFrame(check);
  });
}

