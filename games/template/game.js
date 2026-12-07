// ==========================================================================
//  Starter for a new game. To make your own:
//    1. Copy this whole folder, e.g. to games/snowball/
//    2. Set GAME_ID below to the matching present id in js/config.js
//    3. In config.js, set that present's game to "games/snowball/"
//    4. Replace the demo below with your game and call game.win() at the end
//
//  Open it with ?dev in the URL to get a "Win now" button while testing.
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
      heading: "Opened!",
      message: "Ten taps, and it gave in.",
    });
  }
});
