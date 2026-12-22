// ==========================================================================
//  The pages of her book, chapter by chapter, in the order it happened.
//  Every page is plain HTML at 480 x 680 (boek/viewer.js turns them).
//  A chapter only comes in if it happened; the words follow what she did.
//
//    const { pages, chapters } = bookPages(story, { certificate })
//    pages:    [{ html, cls, chapter }]  chapter: its name in the top bar
//    chapters: [{ title, page }]         for the contents page
// ==========================================================================

import { mistletoe, mistletoeHead, pawPrint, escapeText as t, escapeAttr as attr } from "./mistletoe.js";
import * as art from "./art.js";
import { clock, dayName } from "./story.js";
import { cookieMarkup, decorationsMarkup } from "../games/kitchen/kitchen.js";
import { miniJarMarkup, TOPPINGS } from "../games/potten/art.js";
import { RECIPES, INGREDIENTS } from "../games/potten/recipes.js";
import { WRAPS } from "../js/room.js";

const WORDS = ["nul", "één", "twee", "drie", "vier", "vijf", "zes", "zeven", "acht", "negen", "tien", "elf", "twaalf"];
const word = (n) => WORDS[n] ?? String(n);
const Word = (n) => {
  const w = word(n);
  return w.charAt(0).toUpperCase() + w.slice(1);
};
const cap = (text) => String(text).charAt(0).toUpperCase() + String(text).slice(1);
const nl = (n, digits = 0) => Number(n).toLocaleString("nl-NL", { minimumFractionDigits: digits, maximumFractionDigits: digits });

// the cat, drawn (boek/mistletoe.js), with his name from js/config.js for screen readers
let catName = "Mistletoe";
const drawCat = (options) => mistletoe({ label: catName, ...options });

function note(text, { side = "left", mood = "happy", hat = "santa", style = "", className = "" } = {}) {
  return `<p class="bk-note${side === "right" ? " bk-note--right" : ""} ${className}" style="${style}">${mistletoeHead({ mood, hat })}${text}</p>`;
}

function chapterHead(n, title, { small = false } = {}) {
  return `<header class="bk-head"><p class="bk-kicker">Hoofdstuk ${n}</p><h2 class="bk-title${small ? " bk-title--small" : ""}">${t(title)}</h2></header>`;
}

function seconds(ms) {
  const s = Math.max(1, Math.round(ms / 1000));
  if (s < 90) return `${s} ${s === 1 ? "seconde" : "seconden"}`;
  const m = Math.round(s / 60);
  return `${m} minuten`;
}

function duration(ms) {
  const min = Math.max(1, Math.round(ms / 60000));
  if (min < 60) return `${min} minuten`;
  const h = Math.floor(min / 60);
  const rest = min % 60;
  return `${h} uur${rest ? ` en ${rest} ${rest === 1 ? "minuut" : "minuten"}` : ""}`;
}

export function bookPages(story, { certificate = null } = {}) {
  catName = story.cat;
  const pages = [];
  const chapters = [];
  const name = t(story.name);
  const cat = t(story.cat);
  const home = (time) => clock(time, story.zones.home);
  const her = (time) => clock(time, story.zones.her);
  const at = (time) => (time && time > 0 ? `<span class="bk-time">${home(time)}</span>` : "");
  // "om 20:15" when we know the time, nothing when we don't
  const om = (time) => (time && time > 0 ? `Om ${home(time)}` : "Toen");
  let chapterNo = 0;
  let cookieNo = 0;
  const hide = (spot) => art.hiddenCookie(`k${++cookieNo}`, spot);

  const add = (page) => {
    pages.push({ cls: "", chapter: null, ...page });
    return pages.length - 1;
  };
  const chapter = (title, page) => {
    chapterNo += 1;
    chapters.push({ title, page: pages.length, n: chapterNo });
    return add({ chapter: title, ...page });
  };

  // ======================================================================
  //  The cover
  // ======================================================================

  add({
    cls: "pg--cover",
    chapter: "Mijn kerstboek",
    html: `
      <div class="bk-cover">
        <svg class="bk-cover__corners" viewBox="0 0 480 680" aria-hidden="true">
          ${[[34, 34, 0], [446, 34, 90], [446, 646, 180], [34, 646, 270]].map(([x, y, r]) => `<g transform="translate(${x} ${y}) rotate(${r})"><path d="M 0 40 V 6 Q 0 0 6 0 H 40" fill="none" stroke="url(#bk-foil)" stroke-width="3"/><circle cx="12" cy="12" r="4" fill="url(#bk-foil)"/></g>`).join("")}
        </svg>
        <p class="bk-cover__kicker">${t(dayName(story.start, story.zones.home))}</p>
        <h1 class="bk-cover__title"><span>Een bijzondere</span> <span>kerstavond</span> <span class="bk-cover__name">voor ${name}</span></h1>
        <div class="bk-cover__frame">${art.coverPlate()}${drawCat({ pose: "sit", mood: "happy", className: "bk-cover__cat", say: "Doe maar open!|Het gaat over jou!|Ik heb het zelf geschreven." })}</div>
        <p class="bk-cover__by">Opgeschreven door ${cat}</p>
      </div>`,
  });

  // ======================================================================
  //  Endpaper with her bookplate, Mistletoe's foreword, the contents
  // ======================================================================

  add({
    cls: "pg--endpaper",
    html: `
      <div class="bk-bookplate">
        <p class="bk-bookplate__small">Dit boek is van</p>
        <p class="bk-bookplate__name">${name}</p>
        ${art.holly("bk-rule")}
        <p class="bk-bookplate__small">Kerst ${t(story.year)}</p>
        ${pawPrint("#b8283f")}
      </div>
      ${hide({ x: 380, y: 590, rotate: 16, size: 30 })}`,
  });

  const foreword = add({
    chapter: "Voorwoord",
    html: `
      <p class="bk-kicker">Voorwoord</p>
      ${drawCat({ pose: "write", mood: "happy", className: "bk-foreword__cat", say: "Ik schrijf alles op!|Pootje voor pootje.|Niet kijken, hoor. Oké, wel kijken." })}
      <div class="bk-letter-hand">
        <p>Lieve ${name},</p>
        <p>Vanavond was je ver weg${story.flight ? `, op ${t(story.flight.from)}` : ""}. En toch was je hier, bij ons in de woonkamer.</p>
        <p>Ik heb alles gezien. Nou ja, bijna alles: ik sliep soms een beetje.</p>
        <p>Alles wat er gebeurde, heb ik voor je opgeschreven. Zodat je het nooit vergeet.</p>
        ${story.games.length > 4 ? "<p>O ja: er zijn peperkoekmannetjes in dit boek verstopt. Vind jij ze?</p>" : ""}
        <p class="bk-sign">Een kopje van ${cat} ${pawPrint("#2c5282")}</p>
      </div>`,
  });

  // the contents come back here once we know where every chapter starts
  const contents = add({ chapter: "Inhoud", html: "" });

  // ======================================================================
  //  1. The journey
  // ======================================================================

  const f = story.flight;
  if (f && (f.takeoff || f.gate || f.landed || story.door.inside)) {
    const temps = f.temperature ?? { from: 29, to: 4 };
    const both = (time) => {
      if (!time || !story.zones.her || her(time) === home(time)) return `om ${home(time)}`;
      return `om ${her(time)} (in ${t(f.to)} was het al ${home(time)})`;
    };
    chapter("De reis", {
      html: `
        ${chapterHead(chapterNo + 1, `Van ${f.from} naar ${f.to}`, { small: String(f.from + f.to).length > 16 })}
        <div class="bk-figure bk-figure--map">${art.flightMap({ from: f.from, to: f.to, km: f.km, temperature: temps })}</div>
        ${hide({ x: 70, y: 310, rotate: -18, size: 26 })}
        <div class="bk-story">
          <p class="bk-dropcap">Op ${t(f.from)} was het ${temps.from} graden. Geen sneeuw, geen ijs, wel een flamingo of twee. En toch was het ${dayName(story.start, story.zones.home).toLowerCase().startsWith("kerstavond") ? "kerstavond" : "bijna kerst"}.</p>
          <p>${f.gate ? `${cap(both(f.gate))} stond ${name} bij de gate` : `${name} stond bij de gate`}, met haar instapkaart in de hand.</p>
        </div>`,
    });
    const flightTime = f.takeoff && f.landed ? f.landed - f.takeoff : null;
    add({
      chapter: "De reis",
      html: `
        <div class="bk-pass-wrap">
          <button class="bk-pass" type="button" data-flip aria-label="Haar instapkaart. Tik om hem om te draaien">
            <span class="bk-pass__front">
              <span class="bk-pass__head"><b>Kerstvlucht</b><i>Instapkaart</i></span>
              <span class="bk-pass__route"><span><small>Van</small><b>${t(f.fromCode ?? f.from)}</b><em>${t(f.from)}</em></span><span class="bk-pass__plane">✈</span><span><small>Naar</small><b>NL</b><em>${t(f.to)}</em></span></span>
              <span class="bk-pass__grid"><span><small>Passagier</small><b>${name}</b></span><span><small>Vlucht</small><b>${t(f.number ?? "")}</b></span><span><small>Stoel</small><b>${t(f.seat ?? "")}</b></span><span><small>Klasse</small><b>Familie</b></span></span>
            </span>
            <span class="bk-pass__back">
              <span class="bk-pass__head"><b>Bagage</b><i>Achterkant</i></span>
              <span class="bk-pass__list">1 kerstmuts<br>2 handen vol zin in kerst<br>1 koffer vol heimwee (mag mee)<br>Reist samen met: de hele familie</span>
            </span>
          </button>
          ${art.tape({ x: 18, y: -10, rotate: -8, width: 80 })}${art.tape({ x: 330, y: 150, rotate: 10, width: 70, kind: "red" })}
          ${hide({ x: 350, y: -16, rotate: 22, size: 30, z: 1 })}
        </div>
        <p class="bk-flip-hint bk-hand">tik op de kaart om hem om te draaien</p>
        <div class="bk-story">
          <p>Het vliegtuig steeg op en vloog over de oceaan, ${nl(f.km ?? 7750)} kilometer lang. Normaal duurt dat ${Math.round((f.minutes ?? 540) / 60)} uur. ${flightTime ? `Vanavond duurde het ${seconds(flightTime)}.` : "Vanavond ging het een stuk sneller."}</p>
          <p>${f.landed ? `Om ${home(f.landed)} landde ze in ${t(f.to)}` : `Toen landde ze in ${t(f.to)}`}. Daar was het ${temps.to} graden, en het rook er naar dennennaalden en warme chocolademelk.</p>
        </div>
        ${note(flightTime ? `Negen uur vliegen in ${seconds(flightTime)}. Ik doe langer over de weg van de bank naar mijn bakje.` : "Ik vlieg nooit. Ik blijf liever op de stoel bij het vuur.", { style: "position:absolute;left:42px;right:42px;bottom:64px" })}`,
    });
  }

  // ======================================================================
  //  2. The front door
  // ======================================================================

  if (story.door.inside || story.door.knock) {
    const welcome = t(f?.welcome ?? "Welkom");
    const knock = story.door.knock ?? story.door.inside;
    chapter("Klop, klop!", {
      html: `
        ${chapterHead(chapterNo + 1, "Klop, klop!")}
        <div class="bk-figure bk-figure--door">${art.doorScene()}</div>
        ${note(f?.welcome ? `Ik heb de hele middag geoefend. ${welcome}! ${welcome}! ${welcome}!` : "Ik heb niet zelf opengedaan. Katten hebben geen sleutels.", { side: "right", className: "bk-note--door" })}
        ${hide({ x: 404, y: 322, rotate: 12, size: 28 })}
        <div class="bk-story bk-small">
          <p class="bk-dropcap">${om(knock)} stond ${name} voor een groene deur met een krans erop, huisnummer 5. Ze klopte: klop, klop!</p>
          <p>De deur ging open, de warmte kwam naar buiten, en ${cat} zei: <span class="bk-hand bk-big bk-quote">“${welcome}!”</span>${f?.welcome ? ` (Dat is ${welcomeLanguage(f.welcome)} voor welkom.)` : ""}</p>
          ${story.family.watching ? `<p>Achter de laptop zat de hele familie al klaar om mee te kijken.</p>` : ""}
        </div>
`,
    });
  }

  // ======================================================================
  //  3. The living room: hide and seek
  // ======================================================================

  if (story.found.length) {
    const inside = story.door.inside;
    const firstFound = story.found[0]?.t;
    const quick = inside && firstFound && firstFound - inside < 90000 ? ` Het eerste vond ze al na ${seconds(firstFound - inside)}!` : "";
    const r = story.runaways;
    const runawayIcons = Array.from({ length: r.total }, (_, i) =>
      `<svg viewBox="-52 -56 104 110" class="bk-runaway${i < r.caught ? "" : " is-missing"}" aria-hidden="true">${art.gingerMarkup()}</svg>`).join("");
    chapter("Verstoppertje", {
      html: `
        ${chapterHead(chapterNo + 1, "Verstoppertje")}
        <div class="bk-figure bk-figure--room">${art.roomSketch(story.found)}</div>
        <div class="bk-story bk-small">
          <p>In de woonkamer knetterde het vuur en twinkelden de lampjes. Maar waar waren de cadeaus? Verstopt! ${name} vond ${story.found.length >= story.presentCount ? "ze allemaal" : `er ${word(story.found.length)}`}.${quick}</p>
        </div>
        <ol class="bk-found${story.found.length > 4 ? " bk-found--long" : ""}">
          ${story.found.map((p) => `<li><b>${t(p.title)}</b> <span>${t(p.where || art.spotLabel(p.spot))}</span> ${at(p.t)}</li>`).join("")}
        </ol>
        ${r.total ? `<div class="bk-runaways">
          <p class="bk-small">${r.caught ? `En er waren ${word(r.total)} peperkoekmannetjes ontsnapt uit de keuken! ${name} ving ${r.caught === r.total ? "ze allemaal" : `er ${word(r.caught)}`}.${villageLine(story.village)}` : `En er waren ${word(r.total)} peperkoekmannetjes ontsnapt uit de keuken...`}</p>
          <div class="bk-runaways__row">${runawayIcons}<span class="bk-runaways__note">${r.caught >= r.total ? "écht stoute koekjes!" : `er lopen er nog ${word(r.total - r.caught)} rond...`}</span></div>
        </div>` : ""}`,
    });
  }

  // ======================================================================
  //  The games, in the order she won them (and her first real present in
  //  between, where it came: after her first two)
  // ======================================================================

  let earlyTold = !story.firstGift;
  for (const game of story.games) {
    if (!earlyTold && (game.t ?? 0) > (story.firstGift.t ?? Infinity)) {
      firstGiftPages();
      earlyTold = true;
    }
    const builder = GAMES[game.id] ?? genericGame;
    builder(game, { story, chapter, add, chapterHead, nextNo: () => chapterNo + 1, name, cat, home, at, om, hide });
  }
  if (!earlyTold) firstGiftPages();

  // her first real present, and the pause after it (everyone at home opened theirs)
  function firstGiftPages() {
    const g = story.firstGift;
    const [paper, ribbon] = WRAPS[g.color] ?? WRAPS.cranberry;
    const home2 = t(f?.to ?? "Rozenburg");
    chapter("Het eerste cadeau", {
      html: `
        ${chapterHead(chapterNo + 1, "Het eerste cadeau")}
        <div class="bk-figure bk-figure--present">${art.bigPresent({ open: true, paper, lid: paper, ribbon, label: "Haar eerste cadeau, open" })}</div>
        ${note("Ik had het papier graag gehouden. Om mee te spelen.", { side: "right", className: "bk-note--beside" })}
        ${hide({ x: 96, y: 556, rotate: -14, size: 28, z: 1 })}
        <div class="bk-story bk-small">
          <p class="bk-dropcap">Na ${word(g.gamesBefore || 2)} spelletjes ritselde er ineens iets. Er viel een cadeau de kamer in, in hetzelfde papier als ${t(g.title)}. Geen vraagteken dit keer: een écht cadeau!</p>
          <p>${g.sign ? `Om ${home(g.sign)} gaf de familie het teken. ` : ""}Strik eraf, papier eraf, deksel eraf. En daarin zat...</p>
        </div>
        <ul class="bk-gifts"><li class="bk-gift" style="--r:-2deg"><span class="bk-gift__tag">${t(g.wish)}</span></li></ul>
        ${art.stamp("Echt!", { x: 318, y: 520, rotate: 12, size: 92 })}`,
    });
    const minutes = g.pauseStart && g.pauseEnd && g.pauseEnd > g.pauseStart ? g.pauseEnd - g.pauseStart : null;
    const sent = g.sent.slice(0, 4).map((s) => `<span class="bk-react"><span>${t(s.emoji)}</span><b>× ${s.n}</b></span>`).join("");
    const photo = g.photo ? new URL(g.photo, new URL("../", import.meta.url)).href : null;
    add({
      chapter: "Het eerste cadeau",
      cls: "pg--pause",
      html: `
        <p class="bk-kicker">${g.pause ? "Pauze!" : "Het eerste cadeau"}</p>
        ${g.message ? `<div class="bk-card bk-card--small" data-fit><p>${t(g.message).replace(/\n/g, "<br>")}</p><p class="bk-card__from">${t(cap(story.from))}</p></div>` : ""}
        ${photo ? art.polaroid({ src: photo, caption: "Het echte cadeau!", x: 52, y: g.message ? 214 : 70, width: 176, rotate: -5, tapeKind: "green", alt: "Een foto van haar eerste cadeau" }) : ""}
        ${g.pause ? `
          ${drawCat({ pose: "sign", sign: "Pauze!", mood: "happy", className: `bk-pause__cat${photo ? " is-beside" : ""}`, style: photo ? `top:${g.message ? 224 : 80}px` : "", say: "Even pauze!|Mrrr... zijn ze al klaar?|Zoveel cadeaupapier. Mijn favoriete avond." })}
          <div class="bk-story bk-small bk-pause__story${photo ? " is-below" : ""}" data-trim="58"${photo ? ` style="top:${g.message ? 444 : 302}px"` : ""}>
            <p>Toen was ${home2} aan de beurt. Iedereen pakte zijn eigen cadeaus uit${minutes ? `, ${duration(minutes)} lang` : ""}, en ${name} wachtte.${g.sentTotal ? ` Ze stuurde ${g.sentTotal === 1 ? "een hartje" : `${nl(g.sentTotal)} keer iets liefs`} naar huis:` : ""}</p>
            ${sent ? `<div class="bk-reacts">${sent}</div>` : ""}
            <p>${g.pauseBy === "self" ? "Daarna speelde ze weer verder." : g.pauseEnd ? `${g.pauseEnd > 0 ? `Om ${home(g.pauseEnd)}` : "Toen"} zei de familie: je mag weer verder!` : "En daarna speelde ze weer verder."}</p>
          </div>
          ${photo && g.message ? "" : note("Ik heb de hele pauze geslapen. Op het cadeaupapier.", { side: "right", style: "position:absolute;left:42px;right:42px;bottom:62px" })}` : `
          ${drawCat({ pose: "wave", mood: "happy", scarf: true, className: "bk-reveal__cat", say: "Gefeliciteerd!|Wat een cadeau!" })}`}`,
    });
  }

  // ======================================================================
  //  The family, watching from Rozenburg
  // ======================================================================

  const fam = story.family;
  if (fam.watching || fam.cheers.length || fam.photos.length || fam.hearts || fam.hugs) {
    const hearts = fam.reactions.slice(0, 4).map((r) => `<span class="bk-react"><span>${t(r.emoji)}</span><b>× ${r.n}</b></span>`).join("");
    // short notes: four fit on the page; long ones take more room
    const fits = (list, room) => {
      const taken = [];
      let used = 0;
      for (const cheer of list) {
        const size = 28 + Math.ceil(cheer.text.length / 18) * 22;
        if (taken.length && used + size > room) break;
        taken.push(cheer);
        used += size;
      }
      return taken;
    };
    // up to four on the first page (long ones take more room); a page of their own only for more
    const cheers = fam.cheers.length > 4 ? fits(fam.cheers, 260).slice(0, 4) : fam.cheers;
    const moreCheers = fam.cheers.length > 4 ? fam.cheers.slice(cheers.length, cheers.length + 12) : [];
    const photos = fam.photos.slice(-2);
    chapter("De familie keek mee", {
      html: `
        ${chapterHead(chapterNo + 1, "De familie keek mee", { small: true })}
        <div class="bk-figure bk-figure--laptop">${art.laptopScene({ hearts: fam.reactions.map((r) => r.emoji) })}</div>
        <div class="bk-story bk-small">
          <p>Ver weg, en toch dichtbij: ${fam.watching ? `vanaf ${home(fam.watching)} ` : ""}keek de familie de hele avond mee, op de laptop in ${t(f?.to ?? "Rozenburg")}.${fam.hearts ? ` Ze juichten, lachten en stuurden ${nl(fam.hearts)} keer iets liefs:` : ""}${fam.hugs ? ` ${name} stuurde ${fam.hugs === 1 ? "een dikke knuffel" : `${word(fam.hugs)} dikke knuffels`} terug.` : ""}</p>
        </div>
        ${hearts ? `<div class="bk-reacts">${hearts}</div>` : ""}
        <div class="bk-cheers" data-trim="58">
          ${cheers.map((c, i) => `<p class="bk-cheer" style="--r:${[-3, 2.5, -1.5, 3][i % 4]}deg"><small>De familie zegt</small>${t(c.text)}</p>`).join("")}
        </div>
        ${!cheers.length && !photos.length && !moreCheers.length ? note("Er werd zo hard gejuicht dat ik er wakker van werd. Twee keer.", { style: "position:absolute;left:42px;right:42px;bottom:62px" }) : ""}`,
    });
    if (photos.length) {
      add({
        chapter: "De familie keek mee",
        cls: "pg--photos",
        html: `
          <p class="bk-kicker">Foto's uit ${t(f?.to ?? "Rozenburg")}</p>
          ${photos.map((p, i) => art.polaroid({ src: p.src, caption: p.caption || "Vanuit de woonkamer", x: i ? 214 : 52, y: i ? 250 : 92, width: i ? 210 : 220, rotate: i ? 4 : -4, tapeKind: i ? "blue" : "red", alt: "Een foto van de familie" })).join("")}
          ${hide({ x: photos.length > 1 ? 196 : 300, y: photos.length > 1 ? 236 : 300, rotate: -20, size: 30, z: 1 })}
          ${note("Er werd zo hard gejuicht dat ik er wakker van werd. Twee keer.", { side: "right", style: "position:absolute;left:42px;right:42px;bottom:64px" })}`,
      });
    }
    if (moreCheers.length) {
      add({
        chapter: "De familie keek mee",
        html: `
          <p class="bk-kicker">De familie zegt</p>
          <div class="bk-cheers bk-cheers--more" data-trim="${photos.length ? 58 : 132}">${moreCheers.map((c, i) => `<p class="bk-cheer" style="--r:${[-3, 2.5, -1.5, 3][i % 4]}deg"><small>${home(c.t)}</small>${t(c.text)}</p>`).join("")}</div>
          ${!photos.length ? note("Er werd zo hard gejuicht dat ik er wakker van werd. Twee keer.", { side: "right", style: "position:absolute;left:42px;right:42px;bottom:64px" }) : ""}`,
      });
    }
  }

  // ======================================================================
  //  The big question
  // ======================================================================

  const end = story.ending;
  if (end.question || end.guess) {
    const guess = end.guessWishes;
    chapter("De grote vraag", {
      html: `
        ${chapterHead(chapterNo + 1, "De grote vraag")}
        <div class="bk-figure bk-figure--present">${art.bigPresent({ open: false })}</div>
        ${note("Ik wist het al de hele tijd. Maar ik zeg nooit iets. Ik ben een kat.", { side: "right", className: "bk-note--beside" })}
        ${hide({ x: 196, y: 254, rotate: 16, size: 28, z: 1 })}
        <div class="bk-story bk-small">
          <p class="bk-dropcap">Toen alle spelletjes gespeeld waren, viel er ineens een groot cadeau de kamer in. Met een vraagteken. Wat zou ${name} ${story.firstGift ? "nog meer" : "écht"} krijgen?</p>
          <p>Ze dacht diep na en deed een gok.${end.sign ? ` Om ${home(end.sign)} gaf de familie het teken: het mocht open!` : ""} Maar eerst... wat had ze gegokt?</p>
        </div>
        <div class="bk-flap-wrap">
          <div class="bk-under bk-hand">${guess.length ? guess.map((w) => `<span>${t(w)}</span>`).join("") : "<span>Ik heb geen idee!</span>"}</div>
          <button class="bk-flap" type="button" data-flap aria-label="Til het flapje op: wat gokte ze?"><span>Til het flapje op</span></button>
        </div>`,
    });
  }

  // ======================================================================
  //  Unwrapping
  // ======================================================================

  if (end.revealed) {
    const real = end.real;
    const reveal = story.reveal;
    chapter("Uitpakken!", {
      html: `
        ${chapterHead(chapterNo + 1, "Uitpakken!")}
        <div class="bk-figure bk-figure--open">${art.bigPresent({ open: true })}</div>
        <div class="bk-story bk-small">
          <p>Eerst de strik. Dan het papier: scheur, scheur! Dan de deksel. ${real.length ? "En daarin zat..." : `En toen vertelde ${t(story.from)} het haar zelf.`}</p>
        </div>
        <ul class="bk-gifts">
          ${real.map((g, i) => `<li class="bk-gift" style="--r:${[-3, 2, -2, 3][i % 4]}deg"><span class="bk-gift__tag">${t(g.wish)}</span>${g.guessed ? `<span class="bk-gift__ok">goed gegokt!</span>` : ""}</li>`).join("")}
        </ul>
        ${end.score ? `<p class="bk-score bk-hand">${t(end.score)}</p>` : ""}
        ${real.some((g) => g.guessed) ? art.stamp("Goed gegokt", { x: 340, y: 150, rotate: 14, size: 96 }) : ""}
        ${note("Het mooiste was natuurlijk de doos. Daar ben ik meteen in gaan zitten.", { style: "position:absolute;left:42px;right:42px;bottom:60px" })}`,
    });
    if (reveal.message || reveal.photo || real.some((g) => g.photo)) {
      const shots = [reveal.photo, ...real.map((g) => g.photo)].filter(Boolean).slice(0, 2);
      add({
        chapter: "Uitpakken!",
        html: `
          <p class="bk-kicker">${t(reveal.heading || "Dit krijg je écht!")}</p>
          ${reveal.message ? `<div class="bk-card" data-fit><p>${t(reveal.message).replace(/\n/g, "<br>")}</p><p class="bk-card__from">${t(cap(story.from))}</p></div>` : ""}
          ${shots.map((src, i) => art.polaroid({ src: new URL(src, new URL("../", import.meta.url)).href, caption: i ? "" : "Het echte cadeau!", x: i ? 238 : 60, y: reveal.message ? 330 + i * 30 : 120 + i * 60, width: 180, rotate: i ? 5 : -5, tapeKind: "green", alt: "Een foto van het echte cadeau" })).join("")}
          ${shots.length ? "" : `${drawCat({ pose: "wave", mood: "happy", scarf: true, className: "bk-reveal__cat", say: "Gefeliciteerd!|Wat een cadeau!|Pak jij het straks echt uit?" })}${art.doodle("heart", { x: 98, y: 452, size: 34, rotate: -14, color: "#c23048" })}${art.doodle("sparkle", { x: 360, y: 400, size: 26, color: "#e2a73a" })}${art.doodle("star", { x: 330, y: 560, size: 30, rotate: 12, color: "#2f7a55" })}`}`,
      });
    }
  }

  // ======================================================================
  //  The party, and her certificate on the wall
  // ======================================================================

  if (end.finale) {
    chapter("Feest!", {
      html: `
        ${chapterHead(chapterNo + 1, "Feest!")}
        <div class="bk-figure bk-figure--party">${art.partyScene()}</div>
        ${hide({ x: 380, y: 186, rotate: 14, size: 26 })}
        <div class="bk-story bk-small">
          <p>De lamp ging uit. En toen begon het te sneeuwen. Binnen! Midden in de woonkamer!</p>
          <p>En aan de muur hing ineens een diploma, met al haar sterren erop: ${story.totalStars} van de ${story.maxStars}.</p>
        </div>
        ${certificate ? `<figure class="bk-diploma" data-zoom role="button" tabindex="0" aria-label="Haar diploma Kerstkampioen. Tik om te vergroten"><img src="${certificate}" alt="Diploma Kerstkampioen"><figcaption>Diploma Kerstkampioen</figcaption></figure>` : ""}
        ${note("Ik heb hem zelf opgehangen. Met mijn pootjes. Vraag maar niet hoe.", { className: "bk-note--narrow", style: "position:absolute;left:42px;width:210px;bottom:70px" })}`,
    });
  }

  // ======================================================================
  //  The letter: the family's last message
  // ======================================================================

  if (story.secret && end.letterRead && story.secret.message) {
    const message = String(story.secret.message);
    const long = message.length > 420;
    chapter("Een geheimpje", {
      html: `
        ${chapterHead(chapterNo + 1, "Een geheimpje")}
        <div class="bk-story bk-small">
          <p class="bk-dropcap">En toen gebeurde er nog iets. De grote fotolijst boven de bank hing ineens scheef... en er viel een envelop uit. Alleen voor ${name}.</p>
        </div>
        <div class="bk-envelope" data-flap role="button" tabindex="0" aria-label="De envelop. Tik om hem open te maken">
          ${art.envelopeBack()}
          <div class="bk-envelope__letter"><p class="bk-envelope__heading">${t(story.secret.heading)}</p><p class="bk-envelope__peek">${t(message.slice(0, 90))}${message.length > 90 ? "..." : ""}</p></div>
          <span class="bk-envelope__pocket" aria-hidden="true"></span>
          <svg class="bk-envelope__flap" viewBox="0 0 300 120" preserveAspectRatio="none" aria-hidden="true"><path d="M 0 0 H 300 L 150 118 Z" fill="#e6d3ae" stroke="#cdb894" stroke-width="1.5" vector-effect="non-scaling-stroke"/></svg>
          ${art.waxSeal()}
        </div>
        <p class="bk-flip-hint bk-flip-hint--below bk-hand">tik op de envelop</p>
        ${hide({ x: 352, y: 282, rotate: 18, size: 28, z: 1 })}
        ${note("Wat er in de brief staat, lees je op de volgende bladzijde.", { style: "position:absolute;left:42px;right:42px;bottom:60px" })}`,
    });
    // the letter itself; a long one goes over two pages (split between paragraphs)
    const lines = message.split(/\n+/).filter((line) => line.trim());
    // a letter that signs off by itself ("Liefs, jouw Secret Santa") gets no second signature under it
    const signer = String(story.from ?? "").replace(/^\s*(je|jouw|jullie)\s+/i, "").trim().toLowerCase();
    const signed = Boolean(signer) && String(lines.at(-1) ?? "").toLowerCase().includes(signer);
    const parts = [lines];
    if (message.length > 1000 && lines.length > 1) {
      let count = 0;
      const half = message.length / 2;
      const at = lines.findIndex((line) => (count += line.length) >= half);
      const cut = Math.min(Math.max(1, at + 1), lines.length - 1);
      parts.splice(0, 1, lines.slice(0, cut), lines.slice(cut));
    }
    parts.forEach((part, i) => {
      const last = i === parts.length - 1;
      add({
        chapter: "Een geheimpje",
        cls: "pg--letter",
        html: `
          <div class="bk-letter${long ? " bk-letter--long" : ""}${last ? "" : " bk-letter--first"}" data-fit>
            ${i === 0 ? `<p class="bk-letter__heading">${t(story.secret.heading)}</p>` : ""}
            ${part.map((line) => `<p>${t(line)}</p>`).join("")}
            ${last ? (signed ? "" : `<p class="bk-letter__from">${t(cap(story.from))}</p>`) : `<p class="bk-letter__more">(lees verder)</p>`}
          </div>
          ${last ? note("Dit stuk heb ik niet geschreven. Het is van hen. Ik heb wel heel even meegelezen.", { side: "right", className: "bk-note--small", style: "position:absolute;left:42px;right:42px;bottom:58px" }) : ""}`,
      });
    });
  }

  // ======================================================================
  //  Mistletoe's notepad: everything he counted
  // ======================================================================

  const c = story.counts;
  const tally = (n) => {
    if (n > 12) return `<b>${n}</b>`;
    const groups = [];
    for (let i = 0; i < n; i += 5) groups.push(Math.min(5, n - i));
    return groups.map((g) => `<span class="bk-tally bk-tally--${g}" aria-hidden="true">${"|".repeat(Math.min(4, g))}</span>`).join(" ") + `<span class="visually-hidden">${n}</span>`;
  };
  const facts = [
    c.cat && [`${cat} wakker gemaakt`, tally(c.cat)],
    c.globe && ["Sneeuwbol geschud", tally(c.globe)],
    c.lamp && ["Lamp uit en weer aan", tally(c.lamp)],
    c.sleigh && ["De slee van de Kerstman gezien", tally(c.sleigh)],
    c.album && ["Naar de foto's aan de muur gekeken", tally(c.album)],
    story.family.hearts && ["Hartjes en applaus van de familie", `<b>${nl(story.family.hearts)}</b>`],
    story.firstGift?.sentTotal && ["Hartjes naar huis (in de pauze)", tally(story.firstGift.sentTotal)],
    story.family.hugs && ["Knuffels gestuurd", tally(story.family.hugs)],
    c["bake:burnt"] && ["Verbrande koekjes (opgegeten door mij)", tally(c["bake:burnt"])],
    story.games.some((g) => g.plays > 1) && ["Spelletjes nog een keer gespeeld", tally(story.games.filter((g) => g.plays > 1).length)],
  ].filter(Boolean).slice(0, 7);
  if (story.maxStars) facts.push(["Sterren verdiend", `<b>${story.totalStars} van de ${story.maxStars}</b>`]);
  if (story.end - story.start > 60000) facts.push(["Speeltijd", `<b>${duration(story.end - story.start)}</b>`]);

  if (facts.length) add({
    chapter: `Het kladblok van ${story.cat}`,
    cls: "pg--notepad",
    html: `
      <div class="bk-notepad">
        <p class="bk-notepad__title">Het kladblok van ${cat}</p>
        <p class="bk-notepad__sub">Dingen die ik heb geteld</p>
        <ul class="bk-facts">${facts.map(([label, value]) => `<li><span>${label}</span><span class="bk-facts__value">${value}</span></li>`).join("")}</ul>
        <p class="bk-notepad__sign">Klopt allemaal precies. Denk ik. ${pawPrint("#2c5282")}</p>
      </div>
      ${drawCat({ pose: "sit", mood: "wink", hat: "santa", glasses: true, className: "bk-notepad__cat", say: "Ik ben heel goed in tellen.|Eén, twee, veel.|Tel jij de peperkoekmannetjes?" })}`,
  });

  // ======================================================================
  //  The end (or, if she opens it before the evening is over: to be continued)
  // ======================================================================

  if (!story.done) {
    add({
      chapter: "Wordt vervolgd",
      html: `
        <div class="bk-tbc">
          ${drawCat({ pose: "write", mood: "open", className: "bk-tbc__cat", say: "Nog even geduld!|Ik ben nog niet klaar.|Ik schrijf zo snel als ik kan." })}
          <p class="bk-title bk-center">Wordt vervolgd...</p>
          <p class="bk-center">De avond is nog niet voorbij. ${cat} schrijft gewoon verder.</p>
        </div>`,
    });
  } else {
    add({
      chapter: "Einde",
      cls: "pg--end",
      html: `
        <p class="bk-end__title">Einde</p>
        <div class="bk-figure bk-figure--fire">${art.fireplace()}${drawCat({ pose: "sleep", hat: "santa", className: "bk-end__cat", say: "Zzz...|Mrrr... nog vijf minuutjes.|Zzz... peperkoek... zzz" })}</div>
        <div class="bk-story bk-center">
          <p>Zo eindigde een bijzondere kerstavond. ${name} was ver weg${story.flight ? `, op ${t(story.flight.from)}` : ""}. En toch was ze de hele avond thuis.</p>
          <p class="bk-hand bk-end__wish">Welterusten, ${name}. Fijne kerst!</p>
        </div>
        <p class="bk-end__found">Je vond <b data-found-count>0</b> van de <b data-found-count="total">0</b> verstopte peperkoekmannetjes in dit boek.</p>`,
    });
  }

  // inside of the back cover (so the back cover is on the back of the last leaf)
  if (pages.length % 2 === 0) add({ cls: "pg--endpaper", html: "" });

  add({
    cls: "pg--back",
    chapter: "Mijn kerstboek",
    html: `
      <div class="bk-back">
        ${pawPrint("url(#bk-foil)")}
        <p class="bk-back__line">Met liefde gemaakt</p>
        <p class="bk-back__year">Kerst ${t(story.year)}</p>
        <p class="bk-back__isbn">Prijs: onbetaalbaar</p>
      </div>`,
  });

  // ---------- the contents page, now that we know the page numbers ----------
  pages[contents].html = `
    <h2 class="bk-title bk-center">Inhoud</h2>
    ${art.holly("bk-rule")}
    ${chapters.length ? "" : `<p class="bk-note bk-note--plain bk-center" style="margin-top:60px;transform:rotate(-2deg)">Nog niets... de avond moet nog beginnen!</p>`}
    <ol class="bk-toc">
      ${chapters.map((ch) => `<li><a href="#p${ch.page}" data-goto="${ch.page}"><span class="bk-toc__n">${ch.n}</span><span class="bk-toc__title">${t(ch.title)}</span><span class="bk-toc__dots"></span><span class="bk-toc__page">${ch.page}</span></a></li>`).join("")}
    </ol>
    ${hide({ x: 412, y: 70, rotate: 14, size: 30 })}
    ${chapters.length <= 12 ? note("Pas op: er zijn weer peperkoekmannetjes ontsnapt. Ze hebben zich in dit boek verstopt! Vind jij ze?", { style: "position:absolute;left:42px;right:42px;bottom:60px" }) : ""}`;

  return { pages, chapters, foreword };
}

function welcomeLanguage(word) {
  return /^bon bini$/i.test(word.trim()) ? "Papiaments" : "hun taal";
}

// ==========================================================================
//  The games: one chapter each (two for the ones with a lot to show)
// ==========================================================================

function wishTag(game) {
  return game.wish ? `<p class="bk-wish"><small>Op het lijstje:</small> ${t(game.wish)}</p>` : "";
}

function starRow(game, label = "") {
  return game.stars ? `<div class="bk-starrow">${art.stars(game.stars)}${label ? `<span class="bk-hand">${label}</span>` : ""}</div>` : "";
}

const GAMES = {
  // ---------- Kerstbakkerij: her own gingerbread man, and her six cookies ----------
  bakken(game, h) {
    const { story, chapter, add, chapterHead, nextNo, name, cat, om, hide } = h;
    const keep = game.keep.at(-1) ?? {};
    const c = story.counts;
    const golden = c["bake:golden"] ?? 0;
    const dark = c["bake:dark"] ?? 0;
    const burnt = c["bake:burnt"] ?? 0;
    const baked = golden + dark + burnt;
    const ovenLine = baked
      ? `${Word(golden)} ${golden === 1 ? "koekje kwam" : "koekjes kwamen"} goudbruin uit de oven${dark ? `, ${word(dark)} een tikje donker` : ""}${burnt ? ` en ${word(burnt)} ${burnt === 1 ? "was" : "waren"} verbrand` : ""}.`
      : "Ze kwamen precies op tijd uit de oven.";
    chapter(game.title, {
      html: `
        ${chapterHead(nextNo(), game.title)}
        <div class="bk-story bk-small">
          <p class="bk-dropcap">${om(game.t)} deed ${name} een schort voor. Chef ${cat} had het recept: kneden, uitrollen, uitsteken, bakken en versieren. En dit is hem: haar eigen peperkoekmannetje, precies zoals ze hem versierde.</p>
        </div>
        ${keep.cookie ? `<div class="bk-figure bk-figure--cookie">${art.cookiePlate(keep.cookie)}</div>` : `<div class="bk-figure bk-figure--cookie">${art.cookiePlate(`<g transform="translate(300 330) scale(3.4)">${cookieMarkup("person", { fill: "#c47c3c", edge: "#7a4318" })}${decorationsMarkup("person")}</g>`)}</div>`}
        ${drawCat({ pose: "sit", hat: "chef", mood: "happy", className: "bk-cookie__chef", say: `Mmm! Die is het mooist.|Mag ik een hapje? Een klein hapje?|Chef ${story.cat} keurt hem goed!` })}
        ${starRow(game)}
        ${wishTag(game)}`,
    });
    if (keep.shapes?.length) {
      add({
        chapter: game.title,
        html: `
          <p class="bk-kicker">Uit de oven</p>
          <h3 class="bk-title bk-title--small">Zes zelfgebakken koekjes</h3>
          <div class="bk-figure bk-figure--tray">${art.cookieTray(keep.shapes, { cookieMarkup, decorationsMarkup })}</div>
          ${hide({ x: 400, y: 214, rotate: 24, size: 32, z: 1 })}
          <div class="bk-story bk-small"><p>${shapeLine(keep.shapes, cat)}</p><p>${ovenLine}</p></div>
          ${note(burnt ? `Er ${burnt === 1 ? "was er één" : `waren er ${word(burnt)}`} verbrand. Die heb ik opgegeten. Voor de zekerheid.` : "Er was er niet één verbrand. Jammer. Voor mij dan.", { style: "position:absolute;left:42px;right:42px;bottom:62px" })}`,
      });
    }
  },

  // ---------- Klik & Print: her prints, as polaroids ----------
  fotoprinter(game, h) {
    const { story, chapter, add, chapterHead, nextNo, name, cat, om, hide } = h;
    const keep = game.keep.at(-1) ?? {};
    const prints = story.prints.slice(-6);
    const selfie = keep.selfie ?? (prints.some((p) => /selfie/i.test(p.caption)) ? "selfie" : null);
    // "Het roodborstje", "Mistletoe!" -> "het roodborstje", "Mistletoe"
    const shots = [...new Set(story.shots.map((s) => s.title).filter(Boolean))]
      .map((title) => title.replace(/[!.]+$/, "").replace(/^(Het|De|Een) /, (article) => article.toLowerCase()));
    const huntLine = shots.length ? ` Op fotojacht door het besneeuwde dorp fotografeerde ze ${listOf(shots.slice(0, 4))}.` : " Daarna ging ze op fotojacht door het besneeuwde dorp.";
    const catSelfie = selfie === "cat" || selfie === "kaneel"; // (his old name, on a phone that played before)
    const selfieNote = catSelfie ? "Ja, dat ben ik. Van mijn goede kant." : selfie === "photo" ? "Wat een mooie foto van jou!" : "Mooiste kerstmuts van de hele avond.";
    const first = prints.slice(0, 2);
    chapter(game.title, {
      html: `
        ${chapterHead(nextNo(), game.title)}
        <div class="bk-story bk-small">
          <p class="bk-dropcap">${om(game.t)} koppelde ${name} een mini-fotoprinter. Bzzz... daar kwam de eerste testprint al uit.${huntLine} ${catSelfie ? `En als allerlaatste maakte ${cat} een selfie. Natuurlijk.` : selfie === "photo" ? "En als allerlaatste printte ze een foto van zichzelf." : "En als allerlaatste: een kerst-selfie, met muts."}</p>
        </div>
        <div class="bk-garland" aria-hidden="true"><svg viewBox="0 0 400 60" preserveAspectRatio="none"><path d="M 0 10 Q 200 70 400 10" fill="none" stroke="#5a4a3a" stroke-width="2"/>${[40, 110, 200, 290, 360].map((x, i) => `<circle cx="${x}" cy="${10 + 60 * (x / 400) * (1 - x / 400) * 2}" r="5" fill="${["#ffd166", "#c23048", "#7fc8f8", "#2f7a55", "#ffd166"][i]}"/>`).join("")}</svg></div>
        ${first.map((p, i) => art.polaroid({ src: p.src, caption: p.caption, x: i ? 238 : 56, y: i ? 330 : 310, width: 176, rotate: i ? 5 : -6, tapeKind: i ? "blue" : "" })).join("")}
        ${!first.length ? `<p class="bk-small bk-center" style="margin-top:80px">(De foto's hangen in de fotolijstjes in de woonkamer.)</p>` : ""}
        ${starRow(game)}
        ${wishTag(game)}`,
    });
    if (prints.length > 2 || prints.length) {
      const rest = prints.slice(2, 6);
      add({
        chapter: game.title,
        html: `
          <p class="bk-kicker">De fotomuur</p>
          ${rest.map((p, i) => art.polaroid({ src: p.src, caption: p.caption, x: [56, 250, 64, 246][i], y: [70, 92, 310, 330][i], width: 170, rotate: [-5, 4, 3, -4][i], tapeKind: ["red", "", "green", "blue"][i] })).join("")}
          ${hide({ x: rest.length > 1 ? 222 : 300, y: rest.length > 1 ? 286 : 140, rotate: 12, size: 28, z: 1 })}
          ${!rest.length ? `<div class="bk-story" style="margin-top:40px"><p>${prints.length} foto's kwamen er uit het printertje rollen. Ze hangen nu in de fotolijstjes in de woonkamer.</p></div>` : ""}
          ${note(selfieNote, { side: "right", style: "position:absolute;left:42px;right:42px;bottom:64px" })}`,
      });
    }
  },

  // ---------- Dobbelavond: the score sheets ----------
  dobbelen(game, h) {
    const { story, chapter, chapterHead, nextNo, name, cat, om, hide } = h;
    const keep = game.keep.at(-1) ?? {};
    const worp = keep.worp ?? story.dice.find((d) => /worp/i.test(d.name ?? "")) ?? null;
    const pienter = keep.pienter ?? (story.dice.find((d) => /pienter/i.test(d.name ?? "")) ? { points: story.dice.find((d) => /pienter/i.test(d.name ?? "")).total } : null);
    chapter(game.title, {
      html: `
        ${chapterHead(nextNo(), game.title)}
        <div class="bk-figure bk-figure--dice">${art.diceScene({ worp: worp && { throws: worp.throws ?? worp.total }, pienter })}</div>
        ${hide({ x: 196, y: 330, rotate: -16, size: 28, z: 1 })}
        <div class="bk-story bk-small">
          <p class="bk-dropcap">${om(game.t)} haalde ${name} de dobbelstenen tevoorschijn. Gooien, kiezen, afkruisen, samen met ${cat}.</p>
          <p>${worp ? `Bij Worp op Worp haalde ze alle missies in ${worp.throws ?? "een paar"} worpen.` : ""} ${pienter ? `Bij Pienter scoorde ze ${pienter.points} punten.` : ""}</p>
        </div>
        ${starRow(game)}
        ${note("Ik heb ook meegegooid. Ik zeg niet wie er won. (Niet ik.)", { side: "right", className: "bk-note--corner" })}
        ${wishTag(game)}`,
    });
  },

  // ---------- Kerst in een pot: her jar, layer by layer ----------
  potten(game, h) {
    const { chapter, chapterHead, nextNo, name, cat, om, hide } = h;
    const keep = game.keep.at(-1);
    const recipe = RECIPES.find((r) => r.id === keep?.recipe) ?? RECIPES[0];
    const layers = keep?.layers?.length ? keep.layers : recipe.layers.slice(0, 3).map(([id, grams]) => ({ id, grams, target: grams }));
    const topping = TOPPINGS[recipe.topping];
    const off = layers.reduce((sum, l) => sum + Math.abs((l.grams ?? 0) - (l.target ?? l.grams ?? 0)), 0) / Math.max(1, layers.length);
    const jar = `<svg class="bk-art bk-art--jar" viewBox="-130 -300 260 330" role="img" aria-label="Haar pot ${attr(recipe.title)}">
      ${miniJarMarkup(layers.map(({ id, grams, target }) => ({ id, grams: target ?? grams })), "book")}
      ${topping ? `<g transform="${topping.tucked}">${topping.markup}</g>` : ""}
    </svg>`;
    chapter(game.title, {
      html: `
        ${chapterHead(nextNo(), game.title)}
        <div class="bk-story bk-small">
          <p class="bk-dropcap">${om(game.t)} sloeg ${name} het kookboek van ${cat} open en koos: ${t(recipe.title.toLowerCase())}. Ze haalde de goede potten uit de voorraadkast, en woog elke laag af op de precisieweegschaal. Tot op de gram.</p>
        </div>
        <div class="bk-jar">${jar}</div>
        ${hide({ x: 118, y: 470, rotate: -12, size: 28, z: 1 })}
        <div class="bk-recipe">
          <p class="bk-recipe__title">${t(recipe.title)}</p>
          <ul>${layers.map((l) => {
            const info = INGREDIENTS[l.id];
            const exact = Math.abs((l.grams ?? 0) - (l.target ?? 0)) < 0.05;
            return `<li><span>${t(cap(info?.name ?? l.id))}</span><span>${nl(l.grams ?? l.target, 1)} g${exact ? " ★" : ""}</span></li>`;
          }).join("")}</ul>
          <p class="bk-recipe__howto">${t(recipe.howto)}</p>
        </div>
        ${starRow(game)}
        ${note(off < 0.5 ? "Op de gram nauwkeurig! Ik weeg zelf 4,2 kilo. Ongeveer." : `Gemiddeld maar ${nl(off, 1)} gram ernaast. Ik weeg zelf 4,2 kilo. Ongeveer.`, { side: "right", className: "bk-note--corner" })}
        ${wishTag(game)}`,
    });
  },
};

// Any other game: what the win said, the stars, the wish
function genericGame(game, h) {
  const { chapter, chapterHead, nextNo, name, om } = h;
  chapter(game.title, {
    html: `
      ${chapterHead(nextNo(), game.title)}
      ${drawCat({ pose: "sign", sign: "Gelukt!", mood: "happy", className: "bk-generic__cat", say: "Goed gedaan!|Dat was knap!" })}
      <div class="bk-story">
        <p class="bk-dropcap">${om(game.t)} speelde ${name} ${t(game.title)}. ${t(game.heading)}</p>
        ${game.message ? `<p>${t(game.message)}</p>` : ""}
      </div>
      ${starRow(game)}
      ${wishTag(game)}`,
  });
}

// what became of the cookies she caught: the gingerbread village (js/village.js)
function villageLine(v) {
  if (!v) return "";
  if (v.done) return " En samen bouwden ze een heel peperkoekdorp!";
  if (v.built) return " Ze begonnen samen aan een peperkoekdorp.";
  return "";
}

const SHAPE_WORDS = { person: "peperkoekmannetje", star: "ster", tree: "kerstboom", heart: "hartje", bell: "klokje", moon: "maantje", snowflake: "sneeuwvlok", mitten: "want", stocking: "kerstsok", candycane: "zuurstok" };
const SHAPE_PLURAL = { person: "peperkoekmannetjes", star: "sterren", tree: "kerstbomen", heart: "hartjes", bell: "klokjes", moon: "maantjes", snowflake: "sneeuwvlokken", mitten: "wanten", stocking: "kerstsokken", candycane: "zuurstokken" };

function shapeLine(shapes, cat) {
  const counts = {};
  for (const shape of shapes) counts[shape] = (counts[shape] ?? 0) + 1;
  const parts = Object.entries(counts).map(([shape, n]) => `${word(n)} ${n === 1 ? SHAPE_WORDS[shape] ?? shape : SHAPE_PLURAL[shape] ?? shape}`);
  return `Ze stak ${listOf(parts)} uit. Allemaal zelf. En allemaal heel lekker (zegt ${cat}).`;
}

function listOf(items) {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} en ${items.at(-1)}`;
}
