// ==========================================================================
//  Her wish list ("Je verlanglijstje"), opened from the list button in the
//  top bar. Every game she has played shows the thing on her list it was
//  about, with a question mark: does she really get it? After the big reveal
//  the real ones get a gold "Echt!" and her guesses are marked.
// ==========================================================================

import { config } from "./config.js";
import { isUnwrapped, presentState, starsOf, revealedYear, savedGuess } from "./progress.js";
import { liveEvent } from "./live.js";
import { sfx } from "./audio.js";

const $ = (id) => document.getElementById(id);

export function setupWishlist({ onBigQuestion = () => {}, onRevealAgain = () => {} } = {}) {
  const dialog = $("wishlist");
  const action = $("wishlist-action");
  let actionKind = null;

  function render() {
    const revealed = Boolean(revealedYear());
    const guess = new Set(savedGuess() ?? []);
    const played = config.presents.filter((p) => isUnwrapped(p.id));
    const total = config.presents.length;

    $("wishlist-intro").textContent = revealed
      ? "Het geheim is eruit! Dit stond op je lijstje, en dit krijg je écht:"
      : "Elk spelletje gaat over iets van je lijstje. Maar wat krijg je écht? Dat hoor je aan het eind.";

    $("wishlist-items").replaceChildren(...config.presents.map((p) => {
      const item = document.createElement("li");
      const wish = document.createElement("span");
      wish.className = "wishlist__wish";
      const game = document.createElement("span");
      game.className = "wishlist__game";

      if (isUnwrapped(p.id)) {
        item.className = "is-played";
        wish.textContent = p.wish || p.title;
        const stars = starsOf(p.id);
        game.textContent = stars ? `${p.title} ${"★".repeat(stars)}${"☆".repeat(3 - stars)}` : p.title;
        if (revealed && p.real) item.classList.add("is-real");
        if (revealed && guess.has(p.id)) item.classList.add("is-guessed");
      } else {
        item.className = "is-unknown";
        wish.textContent = "? ? ?";
        game.textContent = presentState(p.id) === "wrapping" ? "Wordt nog ingepakt" : "Nog niet gespeeld";
      }
      // a question mark while it's still a mystery; "Echt!" on the real ones after the reveal
      const mark = document.createElement("span");
      mark.className = "wishlist__mark";
      if (isUnwrapped(p.id)) mark.textContent = revealed ? (p.real ? "Echt!" : "") : "?";
      item.append(wish, mark, game);

      if (revealed && guess.has(p.id)) {
        const guessed = document.createElement("span");
        guessed.className = "wishlist__guess";
        guessed.textContent = "jouw gok";
        item.append(guessed);
      }
      return item;
    }));

    $("wishlist-count").textContent = revealed ? "" : `${played.length} van ${total} spelletjes gespeeld`;

    // the button at the bottom: on to the big question, or see the reveal again
    if (revealed) {
      actionKind = "again";
      action.textContent = "Bekijk de onthulling nog eens";
    } else if (played.length === total) {
      actionKind = "question";
      action.textContent = "Naar de grote vraag";
    } else {
      actionKind = null;
    }
    action.hidden = !actionKind;
  }

  action.addEventListener("click", () => {
    dialog.close();
    if (actionKind === "question") onBigQuestion();
    else if (actionKind === "again") onRevealAgain();
  });

  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });

  return {
    open() {
      render();
      dialog.showModal();
      sfx("paper");
      liveEvent("list", {});
    },
  };
}
