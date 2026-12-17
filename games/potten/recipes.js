// ==========================================================================
//  Kerst in een pot: the recipes and the ingredients, and nothing else
//  (no drawing), so they're easy to change.
//
//  A recipe is a present in a jar: layers she weighs on the precision scale,
//  bottom to top. `short` are the layers of the first play (Christmas
//  evening, everyone watching); "Nog een keer spelen" plays all `layers`.
//  `decoys` are the other jars on the pantry shelf: lookalikes first.
// ==========================================================================

/**
 * Every jar in the pantry.
 *   label     what the jar's label says (\n: a second line)
 *   name      how Mistletoe says it ("de cacao")
 *   kind      powder, grains or pieces (how it pours and looks)
 *   flow      grams per second at full pour
 *   pinch     [min, max] grams for one little tap (pieces: one piece weighs this)
 *   spoon     grams one spoonful takes back out
 *   small     a little spice jar
 *   wrong     what Mistletoe says when she picks it and it isn't on the recipe
 */
export const INGREDIENTS = {
  cacao: { label: "Cacao", name: "cacao", kind: "powder", flow: 26, pinch: [0.5, 1.2], spoon: [1.5, 3] },
  suiker: { label: "Suiker", name: "suiker", kind: "grains", flow: 38, pinch: [0.6, 1.4], spoon: [1.5, 3] },
  marshmallows: { label: "Marsh-\nmallows", name: "marshmallows", kind: "pieces", flow: 9, pinch: [0.5, 0.7], spoon: [1.2, 2.4] },
  choco: { label: "Choco-\ndruppels", name: "chocoladedruppels", kind: "pieces", flow: 16, pinch: [0.45, 0.55], spoon: [1, 2] },
  kaneel: { label: "Kaneel", name: "kaneel", kind: "powder", flow: 1.6, pinch: [0.15, 0.35], spoon: [0.2, 0.4], small: true },
  havermout: { label: "Haver-\nmout", name: "havermout", kind: "grains", flow: 42, pinch: [1.2, 2.6], spoon: [3, 5] },
  noten: { label: "Noten", name: "noten", kind: "pieces", flow: 18, pinch: [2.2, 2.8], spoon: [2.2, 2.8] },
  cranberries: { label: "Cran-\nberries", name: "cranberries", kind: "pieces", flow: 14, pinch: [1, 1.4], spoon: [1, 2.6] },
  pitten: { label: "Pompoen-\npitten", name: "pompoenpitten", kind: "pieces", flow: 12, pinch: [0.25, 0.35], spoon: [0.8, 1.6] },
  bloem: { label: "Bloem", name: "bloem", kind: "powder", flow: 36, pinch: [0.7, 1.6], spoon: [2, 4] },
  bruin: { label: "Bruine\nsuiker", name: "bruine suiker", kind: "grains", flow: 34, pinch: [0.6, 1.4], spoon: [1.5, 3] },
  zout: { label: "Zout", name: "zout", kind: "grains", flow: 1.4, pinch: [0.12, 0.28], spoon: [0.15, 0.3], small: true,
    wrong: "Zout? Dat is geen suiker, hoor!" },
  snoepjes: { label: "Kerst-\nsnoepjes", name: "kerstsnoepjes", kind: "pieces", flow: 14, pinch: [0.9, 1.1], spoon: [1, 2] },
  // only on the shelf to look alike
  koffie: { label: "Koffie", name: "koffie", kind: "powder", decoy: true, wrong: "Dat is koffie! Lijkt op cacao, maar daar slaap je niet van." },
  rijst: { label: "Rijst", name: "rijst", kind: "grains", decoy: true, wrong: "Rijst! Die bewaren we voor de rijstepap." },
  rozijnen: { label: "Rozijnen", name: "rozijnen", kind: "pieces", decoy: true, wrong: "Rozijnen... lekker, maar die staan niet in het recept." },
  macaroni: { label: "Macaroni", name: "macaroni", kind: "pieces", decoy: true, wrong: "Macaroni in een kerstpot? Haha, nee!" },
  linzen: { label: "Linzen", name: "linzen", kind: "pieces", decoy: true, wrong: "Linzen! Voor de soep, niet voor dit recept." },
  paprika: { label: "Paprika", name: "paprikapoeder", kind: "powder", decoy: true, small: true, wrong: "Paprikapoeder! Rood, maar heel anders dan kaneel." },
  koffiebonen: { label: "Koffie-\nbonen", name: "koffiebonen", kind: "pieces", decoy: true, wrong: "Koffiebonen! Die lijken op noten, maar knabbel er maar niet op." },
};

/**
 * The recipes in the cookbook. `layers`: [ingredient, grams], bottom to top.
 * `full` recipes only show up in the full version.
 */
export const RECIPES = [
  {
    id: "chocolademelk",
    title: "Warme chocolademelk",
    layers: [["cacao", 50], ["suiker", 75], ["choco", 60], ["kaneel", 2], ["marshmallows", 25]],
    short: ["cacao", "suiker", "marshmallows"],
    decoys: ["koffie", "zout", "rijst", "paprika", "rozijnen"],
    topping: "zuurstok",
    howto: "3 eetlepels in een beker warme melk. Roeren maar!",
    note: "Met slagroom nog lekkerder!",
  },
  {
    id: "granola",
    title: "Kerstgranola",
    layers: [["havermout", 150], ["noten", 60], ["pitten", 30], ["kaneel", 3], ["cranberries", 40]],
    short: ["havermout", "noten", "cranberries"],
    decoys: ["rijst", "koffiebonen", "rozijnen", "paprika", "linzen"],
    topping: "kaneelstok",
    howto: "Rooster 20 minuten op 160° met 3 eetlepels honing.",
    note: "Lekker met yoghurt!",
  },
  {
    id: "koekjes",
    title: "Kerstkoekjes-mix",
    full: true,
    layers: [["bloem", 125], ["bruin", 75], ["zout", 1], ["choco", 50], ["snoepjes", 40]],
    decoys: ["suiker", "koffie", "macaroni", "rijst"],
    topping: "vormpje",
    howto: "Kneed er 100 g boter en 1 ei door, en bak 12 minuten op 180°.",
    note: "Net als in de Kerstbakkerij!",
  },
];

/** The recipes in the book this time. */
export function recipesFor(full) {
  return RECIPES.filter((recipe) => full || !recipe.full);
}

/** The layers she weighs: [{ id, grams }], bottom to top. */
export function layersOf(recipe, full) {
  const all = recipe.layers.map(([id, grams]) => ({ id, grams }));
  return full || !recipe.short ? all : all.filter((layer) => recipe.short.includes(layer.id));
}

/** The jars on the pantry shelf: the ones she needs plus lookalikes (6 the first time, 9 in the full version). */
export function shelfOf(recipe, full) {
  const needed = [...new Set(layersOf(recipe, full).map((layer) => layer.id))];
  const size = full ? 9 : 6;
  return { needed, decoys: recipe.decoys.filter((id) => !needed.includes(id)).slice(0, Math.max(0, size - needed.length)) };
}

// ---------- How close is close enough ----------

/**
 * 3 stars within `perfect` grams, 2 within `good`, otherwise 1. Pieces (nuts,
 * cranberries) come one at a time, so for those half a piece either way is perfect.
 */
export function tolerance(target, id = null) {
  const ing = INGREDIENTS[id];
  const piece = ing?.kind === "pieces" ? (ing.pinch[0] + ing.pinch[1]) / 2 : 0;
  return { perfect: Math.max(0.3, target * 0.01, piece * 0.6), good: Math.max(1, target * 0.05, piece * 1.5) };
}

export function starsForWeight(grams, target, id = null) {
  const error = Math.abs(grams - target);
  const { perfect, good } = tolerance(target, id);
  return error <= perfect + 1e-9 ? 3 : error <= good + 1e-9 ? 2 : 1;
}

/** Stars for the pantry: no wrong jars 3, one or two 2, more 1. */
export function starsForPantry(mistakes) {
  return mistakes === 0 ? 3 : mistakes <= 2 ? 2 : 1;
}

/** "50,2 g" */
export function grams(value, decimals = 1) {
  return `${value.toFixed(decimals).replace(".", ",")} g`;
}
