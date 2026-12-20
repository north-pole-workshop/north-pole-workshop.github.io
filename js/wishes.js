// ==========================================================================
//  The things on her wish list, one by one, and what she really gets.
//
//  js/config.js gives every present its `items` (each with a `key`, a `name`
//  and whether it's `real`) and a `giftName`: what she really gets from it.
//  Her guess at the end is a list of item keys. These helpers are shared by
//  the guess and the reveal (js/question.js, js/unwrap.js), her wish list,
//  the hint cards and her Christmas book.
// ==========================================================================

import { config } from "./config.js";

const presentOf = (key) => config.presents.find((p) => p.id === key || p.items?.some((item) => item.key === key)) ?? null;

/** The item with this key (or null). */
export function itemOf(key) {
  for (const present of config.presents) {
    const item = present.items?.find((it) => it.key === key);
    if (item) return item;
  }
  return null;
}

/** What a guessed key is called: the item's name (a present's id: its wish). */
export function nameOf(key) {
  const item = itemOf(key);
  if (item) return item.name;
  const present = presentOf(key);
  return present ? present.wish || present.title : String(key);
}

/** What she really gets from this present, by name ("Keer op Keer 3"). */
export function giftNameOf(present) {
  return present?.giftName || present?.wish || present?.title || "";
}

/**
 * Whether her guess got (part of) what she really gets from this present.
 * (A guess saved as a present's id, from before items, counts for the whole present.)
 */
export function guessedPresent(present, guess) {
  if (!present?.real) return false;
  const picked = new Set(guess ?? []);
  if (picked.has(present.id)) return true;
  return (present.items ?? []).some((item) => item.real && picked.has(item.key));
}

/** The things she can tick when she guesses: every item, except what she already knows is real. */
export function guessOptions(known = null) {
  return config.presents
    .filter((p) => p.wish || p.items?.length)
    .flatMap((p) => (p.items ?? []).filter((item) => !(known && p.id === known.id && item.real)));
}

/**
 * Her score for these presents: how many of the real ones she guessed (right, of),
 * and how many things she ticked that she doesn't get (wrong).
 */
export function guessScore(presents, guess) {
  const real = presents.filter((p) => p.real);
  const realKeys = new Set(real.flatMap((p) => [p.id, ...(p.items ?? []).filter((item) => item.real).map((item) => item.key)]));
  const picked = guess ?? [];
  return {
    right: real.filter((p) => guessedPresent(p, picked)).length,
    of: real.length,
    wrong: picked.filter((key) => !realKeys.has(key)).length,
  };
}

/** The score in words, for the reveal and her book. */
export function scoreWords(presents, guess) {
  const { right, of, wrong } = guessScore(presents, guess);
  if (!of) return "";
  if (!(guess ?? []).length) return "Je had geen idee... en nu weet je het!";
  if (right === 0) return "Niet geraden... verrassing!";
  if (right === of) {
    if (!wrong) return "Helemaal goed gegokt!";
    return of === 1 ? "Goed gegokt, het zat erbij!" : "Goed gegokt, ze zaten er allemaal bij!";
  }
  return `Je had er ${right} van de ${of} goed!`;
}
