// ==========================================================================
//  Starter for a new game. To make your own:
//    1. Copy this whole folder, e.g. to games/sneeuwbal/
//    2. Set GAME_ID below to the matching present id in js/config.js
//    3. In config.js, set that present's game to "games/sneeuwbal/" (and fill
//       in its title, wish and hint)
//    4. Replace the demo below with your game and call game.win() at the end
//
//  Winning shows a ribbon with her score that carries on by itself: back in
//  the living room the present unwraps and its hint card comes out (no
//  popups to close anywhere). Give game.win() stars: 1 to 3 for a rating.
//  Open it with ?dev in the URL to get a "Nu winnen" button while testing.
//
//  The game starts under its wrapping paper, which waits for her tap. If
//  something in your game starts by itself (a timer, someone talking), start
//  it after `await game.arrived`: then the paper is open, and that tap has
//  also given the page its sound.
// ==========================================================================

import { setupGame } from "../../js/game-kit.js";

const GAME_ID = "my-game"; // change to your present's id
const game = setupGame(GAME_ID);

// ---- Demo game: tap the present 10 times ----

const GOAL = 10;
let taps = 0;

const target = document.getElementById("target");
const score = document.getElementById("score");

target.addEventListener("click", () => {
  taps += 1;
  score.textContent = `${taps} / ${GOAL}`;

  if (taps === GOAL) {
    target.disabled = true;
    game.win({
      heading: "Open!",
      stars: 3, // optional: 1, 2 or 3
      message: "Tien tikken, en hij ging open.",
    });
  }
});
