// Memory: flip two cards at a time, find all the pairs to win.

import { setupGame, shuffle } from "../../js/game-kit.js";

const game = setupGame("memory");

const PAIRS = [
  ["🎄", "Kerstboom"],
  ["⛄", "Sneeuwpop"],
  ["🦌", "Rendier"],
  ["🔔", "Bel"],
  ["🍪", "Koekje"],
  ["⭐", "Ster"],
];

const board = document.getElementById("board");
const movesText = document.getElementById("moves");

let firstCard = null;
let busy = false;
let moves = 0;
let pairsFound = 0;

function setMoves(n) {
  moves = n;
  movesText.textContent = `${n} ${n === 1 ? "beurt" : "beurten"}`;
}

function faceDown(card) {
  card.classList.remove("is-flipped");
  card.setAttribute("aria-label", `Kaart ${card.dataset.position}, omgedraaid`);
}

function faceUp(card) {
  card.classList.add("is-flipped");
  card.setAttribute("aria-label", `Kaart ${card.dataset.position}, ${card.dataset.name}`);
}

function onCardClick(card) {
  if (busy || card === firstCard || card.classList.contains("is-matched")) return;

  faceUp(card);

  if (!firstCard) {
    firstCard = card;
    return;
  }

  setMoves(moves + 1);
  const a = firstCard;
  const b = card;
  firstCard = null;

  if (a.dataset.symbol === b.dataset.symbol) {
    for (const c of [a, b]) {
      c.classList.add("is-matched");
      c.setAttribute("aria-disabled", "true");
    }
    pairsFound += 1;
    if (pairsFound === PAIRS.length) {
      setTimeout(() => {
        game.win({ heading: "Alle paren gevonden!", message: `Het is je gelukt in ${moves} beurten.` });
      }, 700);
    }
  } else {
    busy = true;
    setTimeout(() => {
      faceDown(a);
      faceDown(b);
      busy = false;
    }, 850);
  }
}

function deal() {
  const deck = shuffle([...PAIRS, ...PAIRS]);
  board.replaceChildren(
    ...deck.map(([symbol, name], i) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "card";
      card.dataset.symbol = symbol;
      card.dataset.name = name;
      card.dataset.position = String(i + 1);
      card.innerHTML = `
        <span class="card__inner">
          <span class="card__face card__back"></span>
          <span class="card__face card__front" aria-hidden="true">${symbol}</span>
        </span>`;
      faceDown(card);
      card.addEventListener("click", () => onCardClick(card));
      return card;
    }),
  );
  setMoves(0);
}

deal();
