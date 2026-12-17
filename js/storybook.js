// ==========================================================================
//  Mistletoe's notebook, and Mare's Christmas book.
//
//  All evening Mistletoe sleeps on the armchair with his notebook tucked under
//  his chin: he's writing everything down (tap him, and now and then he
//  says so: js/memories.js). Once the evening is over (after the family's
//  letter, or after the celebration if there is no letter) the notebook
//  becomes Mare's own Christmas book (boek/): it appears on the armrest and
//  Mistletoe gives it to her. It stays there, and the book button in the top
//  bar opens it too.
// ==========================================================================

import { config } from "./config.js";
import { bookGiven, markBookGiven, bookOpened, finaleYear, letterRead } from "./progress.js";
import { sfx, buzz } from "./audio.js";
import { liveEvent } from "./live.js";
import { burstFrom } from "./confetti.js";
import { leaveTo } from "./transition.js";
import { warmUp } from "./warmup.js";
import { camera } from "./camera.js";

const BOOK_URL = new URL("../boek/", import.meta.url);

export function setupStorybook({ companion, scrollToSceneX, hasSecret }) {
  const book = document.getElementById("storybook");
  const notebook = document.getElementById("notebook");
  const button = document.getElementById("hud-book");
  const scene = document.getElementById("scene");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  function show() {
    const given = Boolean(bookGiven());
    const fresh = given && !bookOpened();
    book.classList.toggle("is-done", given);
    book.classList.toggle("is-new", fresh);
    // (in the dark, a pool of light on the armrest: css/room.css)
    scene?.classList.toggle("has-book", given);
    scene?.classList.toggle("has-new-book", fresh);
    book.setAttribute("tabindex", given ? "0" : "-1");
    notebook?.classList.toggle("is-gone", given);
    button.hidden = !given;
    button.classList.toggle("is-new", fresh);
  }
  show();
  if (bookGiven()) warmUp("boek/", { delay: 3000 });

  function open(from) {
    if (!bookGiven()) return;
    sfx("paper");
    leaveTo(BOOK_URL.href, { color: "cranberry", from, to: "haar kerstboek" });
  }

  book.addEventListener("click", () => open(book));
  book.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      open(book);
    }
  });
  button.addEventListener("click", () => open(button));

  /** The evening is over: the celebration happened, and she has opened the letter (if there is one). */
  const ready = () => Boolean(finaleYear()) && (!hasSecret() || letterRead());

  /** The notebook becomes her book, and Mistletoe gives it to her. Resolves true if that happened now. */
  async function give() {
    if (bookGiven() || !ready()) return false;
    markBookGiven();
    liveEvent("book-given", {});
    warmUp("boek/");
    scrollToSceneX(1420, true);
    await wait(reducedMotion ? 0 : 800);
    book.classList.add("is-becoming");
    show();
    burstFrom(book, 70);
    sfx("sparkle");
    setTimeout(() => sfx("chime"), 280);
    buzz([20, 40, 20]);
    setTimeout(() => book.classList.remove("is-becoming"), 1300);
    await wait(reducedMotion ? 0 : 900);
    // she started looking at something else meanwhile (a photo): first that, then over to the book
    if (camera.isFocused()) {
      await camera.whenFree();
      scrollToSceneX(1420, true);
      await wait(reducedMotion ? 0 : 700);
    }
    companion.say([
      { text: "Psst... ik heb ook nog iets voor jou gemaakt.", mood: "happy" },
      `Een boek over jouw kerstavond, ${config.recipientName}. Alles staat erin!`,
      { text: "Tik maar op het boek, op de stoel.", mood: "happy" },
    ], { interrupt: true });
    return true;
  }

  /** Given but not opened yet: point at it (once a visit). */
  let nudged = false;
  function nudge() {
    if (nudged || !bookGiven() || bookOpened()) return;
    nudged = true;
    scrollToSceneX(1420, true);
    setTimeout(() => companion.say({ text: "Je kerstboek ligt nog op de stoel. Tik er maar op!", mood: "happy" }, { interrupt: true }), 600);
  }

  return { give, nudge, ready, isGiven: () => Boolean(bookGiven()) };
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
