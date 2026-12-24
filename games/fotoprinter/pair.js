// ==========================================================================
//  Step 1: Koppelen. Pair the pocket printer over Bluetooth.
//
//  She switches the printer on (a tap), and her phone's Bluetooth list fills
//  up with everything nearby: three MiniPrints, Santa's sleigh, Rudolf's
//  nose... Which MiniPrint is hers? The name is on a label underneath, so
//  she turns the printer over to read it. Then the printer's light blinks a
//  colour code and she taps it back, like on a real printer. Last, a test
//  print: "Hallo Mare!".
//
//  Stars: fewer wrong taps and a quick pairing is more stars.
//  The short version (the first time): fewer devices nearby, a quicker list
//  and a code of three colours instead of four.
// ==========================================================================

import { config } from "../../js/config.js";
import { liveEvent } from "../../js/live.js";
import { sfx, buzz } from "../../js/audio.js";
import { testCard } from "./capture.js";

const $ = (id) => document.getElementById(id);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const shuffle = (list) => list.map((v) => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map(([, v]) => v);

const COLORS = ["red", "green", "blue", "gold"];
const COLOR_NAMES = ["rood", "groen", "blauw", "goud"];

// Other things nearby with Bluetooth, and what happens when she picks them
const OTHERS = [
  { name: "Kerstman's slee", icon: "sleigh", line: "Ho ho ho! Dat is de slee van de Kerstman. Die vliegt wel, maar printen? Nee.", sound: "bells" },
  { name: "Rudolf's rode neus", icon: "nose", line: "Rudolf's neus knippert even... maar printen kan hij niet." },
  { name: "Oma's breimachine", icon: "knit", line: "Oma's breimachine begint te breien! Snel weer los, dat is geen printer." },
  { name: "Slimme kerstboom", icon: "tree", line: "De kerstboom knippert vrolijk. Mooi, maar geen printer!" },
  { name: "Sneeuwpop Henk", icon: "snowman", line: "Een sneeuwpop met bluetooth? Henk is lief, maar hij print niks." },
];
const CODES = ["3K", "7Q", "9X", "5B", "2M", "8T", "4R"];
const SHOW_AGAIN = 10000; // no colour tapped for this long: the lamp shows the code again

export async function playPair({ printer, say, talk, full = true }) {
  const started = performance.now();
  let mistakes = 0;
  const list = $("bt-list");
  const sub = $("bt-sub");
  const codeBox = $("bt-code");

  // the name on her printer, and two others like it
  const codes = shuffle(CODES).slice(0, 3);
  const mine = `MiniPrint-${codes[0]}`;
  printer.setName(mine);
  printer.flip(false);
  printer.led("off");
  list.replaceChildren();
  codeBox.hidden = true;
  sub.hidden = false;
  sub.firstChild.textContent = "Zoeken naar apparaten";
  await printer.show();

  // ---------- switch it on ----------
  await talk([{ text: "Kijk, een mini fotoprinter! Met bluetooth.", mood: "wow" }]);
  say("Zet hem eerst aan: tik op de printer!");
  printer.tappable(true);
  await new Promise((resolve) => printer.onTap(function on() {
    if (!printer.el.classList.contains("is-tappable") || printer.el.dataset.led !== "off") return;
    resolve();
  }));
  printer.led("blink");
  sfx("blip");
  buzz(20);
  printer.tappable(false);

  // ---------- what's around ----------
  say("Hij staat aan! Je telefoon zoekt naar apparaten...");
  const devices = shuffle([
    ...codes.map((code, k) => ({ name: `MiniPrint-${code}`, icon: "printer", mine: k === 0 })),
    ...shuffle(OTHERS).slice(0, full ? 3 : 2),
  ]);
  for (const device of devices) {
    await sleep(full ? 420 : 300);
    list.append(row(device));
    sfx("tick");
  }
  sub.firstChild.textContent = "Apparaten in de buurt";
  sub.querySelector(".bt-dots").hidden = true;

  say("Welke is van jou? Draai je printer eens om: tik erop!");
  printer.tappable(true);
  let lookedUnder = false;
  printer.onTap(() => {
    if (!printer.el.classList.contains("is-tappable")) return;
    printer.flip(!printer.isFlipped());
    sfx("swish");
    if (printer.isFlipped() && !lookedUnder) {
      lookedUnder = true;
      say(`Daar staat het: ${mine}. Tik die aan in de lijst!`, "happy");
      liveEvent("pair-label", { name: mine });
    }
  });

  // ---------- she picks one ----------
  const chosen = await new Promise((resolve) => {
    list.addEventListener("click", function pick(event) {
      const item = event.target.closest(".bt-item");
      if (!item || item.classList.contains("is-busy")) return;
      const device = devices[Number(item.dataset.index)];
      if (device.mine) {
        list.removeEventListener("click", pick);
        resolve(item);
        return;
      }
      mistakes += 1;
      item.classList.remove("is-wrong");
      void item.offsetWidth;
      item.classList.add("is-wrong");
      setStatus(item, "Mislukt");
      sfx(device.sound ?? "nope");
      buzz(30);
      if (device.icon === "printer") {
        say(lookedUnder ? `Dat is de MiniPrint van iemand anders! Die van jou is ${mine}.` : "Dat is de MiniPrint van iemand anders! Kijk eens onder je printer.", "oops");
      } else {
        say(device.line, "oops");
      }
    });
  });

  printer.tappable(false);
  printer.flip(false);
  chosen.classList.add("is-busy");
  setStatus(chosen, "Verbinden");
  sfx("blip");
  await sleep(1100);
  chosen.classList.remove("is-busy");
  chosen.classList.add("is-mine");
  setStatus(chosen, "Koppelen...");

  // ---------- the colour code ----------
  for (const other of list.querySelectorAll(".bt-item")) {
    if (other !== chosen) other.remove();
  }
  sub.firstChild.textContent = "Koppelen";
  codeBox.hidden = false;
  const keys = [...codeBox.querySelectorAll(".code-key")];
  const dots = [...$("bt-dots").children];
  const code = Array.from({ length: full ? 4 : 3 }, () => Math.floor(Math.random() * 4));
  // no colour three times in a row, that's no fun
  for (let k = 2; k < code.length; k++) if (code[k] === code[k - 1] && code[k] === code[k - 2]) code[k] = (code[k] + 1) % 4;
  dots.forEach((dot, k) => (dot.hidden = k >= code.length)); // a dot for each colour

  const setKeys = (on) => keys.forEach((key) => (key.disabled = !on));
  async function showCode() {
    setKeys(false);
    dots.forEach((dot) => dot.classList.remove("is-done"));
    printer.led("off");
    await sleep(600);
    for (const c of code) {
      printer.led(COLORS[c]);
      sfx("led", c);
      await sleep(560);
      printer.led("off");
      await sleep(220);
    }
    setKeys(true);
  }

  say("Kijk naar het lampje op je printer...");
  await showCode();
  say("Tik nu dezelfde kleuren na!");
  liveEvent("pair-code", {});

  await new Promise((resolve) => {
    let at = 0;
    let quiet = null;
    // she was just looking at the family: after a quiet while the lamp shows it once more
    const againLater = () => {
      clearTimeout(quiet);
      quiet = setTimeout(async () => {
        at = 0;
        say("Nog een keer! Kijk naar het lampje op je printer...");
        await showCode();
        say("Tik nu dezelfde kleuren na!");
        againLater();
      }, SHOW_AGAIN);
    };
    againLater();
    codeBox.addEventListener("click", async function tap(event) {
      const key = event.target.closest(".code-key");
      if (!key || key.disabled) return;
      againLater();
      const c = Number(key.dataset.color);
      sfx("led", c);
      printer.led(COLORS[c]);
      setTimeout(() => printer.el.dataset.led === COLORS[c] && printer.led("off"), 260);
      if (c === code[at]) {
        dots[at].classList.add("is-done");
        at += 1;
        if (at === code.length) {
          clearTimeout(quiet);
          codeBox.removeEventListener("click", tap);
          setKeys(false);
          resolve();
        }
        return;
      }
      // wrong colour: show it again
      mistakes += 1;
      at = 0;
      sfx("nope");
      buzz(30);
      say(`Oeps, dat was ${COLOR_NAMES[c]}. Kijk nog eens goed!`, "oops");
      clearTimeout(quiet);
      await showCode();
      say("Jij weer!");
      againLater();
    });
  });

  // ---------- connected! ----------
  sfx("connect");
  buzz([20, 40, 20]);
  printer.led("blue");
  codeBox.hidden = true;
  sub.firstChild.textContent = "Mijn apparaten";
  chosen.classList.remove("is-mine");
  chosen.classList.add("is-connected");
  setStatus(chosen, "Verbonden");
  liveEvent("paired", { name: mine });
  await talk([{ text: "Verbonden! Even een testje...", mood: "happy" }]);

  const seconds = Math.round((performance.now() - started) / 1000);
  const card = await testCard(config.recipientName);
  await printer.print({ src: card, caption: "Testprint" });

  const stars = mistakes === 0 ? 3 : mistakes <= 2 ? 2 : 1;
  return {
    stars,
    heading: stars === 3 ? "Meteen verbonden!" : "Verbonden!",
    detail: mistakes === 0 ? `Gekoppeld zonder één foutje.` : `Gekoppeld met ${mistakes} ${mistakes === 1 ? "foutje" : "foutjes"}.`,
    seconds,
    test: { src: card, caption: "Testprint" },
  };

  function setStatus(item, text) {
    const status = item.querySelector(".bt-item__status");
    status.textContent = text;
    status.classList.remove("is-idle");
  }

  function row(device) {
    const item = document.createElement("li");
    item.className = "bt-item is-new";
    item.dataset.index = String(devices.indexOf(device));
    const button = document.createElement("button");
    button.type = "button";
    const icon = document.createElement("span");
    icon.className = "bt-item__icon";
    icon.append(document.getElementById(`icon-${device.icon}`).content.cloneNode(true));
    const name = document.createElement("span");
    name.className = "bt-item__name";
    name.textContent = device.name;
    const status = document.createElement("span");
    status.className = "bt-item__status is-idle";
    status.textContent = "Niet verbonden";
    button.append(icon, name, status);
    item.append(button);
    return item;
  }
}
