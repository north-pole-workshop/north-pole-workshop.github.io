// ==========================================================================
//  Sound: music-box carols and little sound effects, all generated in the
//  browser with the Web Audio API. There are no sound files to download.
//
//    import { sfx } from "./audio.js";
//    sfx("pop");
//
//  Browsers only allow sound after the first tap, so nothing plays before
//  that. The speaker button turns all sound (and vibration) off; the music
//  can be switched off on its own (the music box in the living room).
//  Settings are remembered on the device.
//
//  The carols are traditional melodies from the 1800s and earlier, so
//  they're free to use: Jingle Bells, We Wish You a Merry Christmas and
//  Silent Night.
// ==========================================================================

const options = {
  key: "secret-santa-sound",
  defaults: { sound: true, music: true },
  allowMusic: true,
};

const POS_KEY = "secret-santa-music-pos";
const MUSIC_LEVEL = 0.15;

let ac = null; // the AudioContext, created on the first tap
let out;
let sfxBus;
let musicBus;
let verb;
let noiseBuf;
let unlocked = false;
let musicHeld = false; // held back during the flight at the start, until she's inside
const listeners = new Set();

/** Change the defaults before the first tap (the watch page uses this). */
export function configureAudio(changes) {
  Object.assign(options, changes);
}

// ==========================================================================
//  Settings
// ==========================================================================

export function soundSettings() {
  try {
    return { ...options.defaults, ...JSON.parse(localStorage.getItem(options.key) ?? "{}") };
  } catch {
    return { ...options.defaults };
  }
}

function saveSettings(settings) {
  try {
    localStorage.setItem(options.key, JSON.stringify(settings));
  } catch {
    // not remembered, but still works for this visit
  }
}

export function setSound(on) {
  saveSettings({ ...soundSettings(), sound: on });
  apply();
}

export function setMusic(on) {
  saveSettings({ ...soundSettings(), music: on });
  apply();
}

/** fn(settings) runs now and whenever the settings change. */
export function onSoundChange(fn) {
  listeners.add(fn);
  fn(soundSettings());
}

export function musicPlaying() {
  return Boolean(music.timer);
}

let ducked = false;
const musicLevel = () => (ducked ? MUSIC_LEVEL * 0.12 : MUSIC_LEVEL);

/** Turn the music right down for a big moment (a drumroll), and back up after. */
/** Holds the music back (true) or lets it play (false), e.g. until she's inside the house. */
export function holdMusic(hold) {
  if (musicHeld === hold) return;
  musicHeld = hold;
  if (ac) apply();
}

export function duckMusic(on) {
  ducked = on;
  if (!ac || !music.timer) return;
  musicBus.gain.cancelScheduledValues(ac.currentTime);
  musicBus.gain.setTargetAtTime(musicLevel(), ac.currentTime, on ? 0.12 : 0.8);
}

function apply() {
  const settings = soundSettings();
  if (ac) out.gain.setTargetAtTime(settings.sound ? 1 : 0, ac.currentTime, 0.05);
  if (unlocked && settings.sound && settings.music && options.allowMusic && !musicHeld) music.start();
  else music.stop();
  for (const fn of listeners) fn(settings);
}

// ==========================================================================
//  Starting up (on the first tap anywhere)
// ==========================================================================

function init() {
  if (ac) return true;
  const Context = window.AudioContext || window.webkitAudioContext;
  if (!Context) return false;
  try {
    ac = new Context({ latencyHint: "interactive" });
  } catch {
    return false;
  }
  out = ac.createGain();
  out.gain.value = soundSettings().sound ? 1 : 0;
  out.connect(ac.destination);

  // a soft room reverb shared by everything
  verb = ac.createConvolver();
  verb.buffer = makeImpulse(2.4, 3);
  const wet = ac.createGain();
  wet.gain.value = 0.32;
  verb.connect(wet);
  wet.connect(out);

  sfxBus = ac.createGain();
  sfxBus.gain.value = 0.85;
  sfxBus.connect(out);
  const sfxSend = ac.createGain();
  sfxSend.gain.value = 0.22;
  sfxBus.connect(sfxSend);
  sfxSend.connect(verb);

  musicBus = ac.createGain();
  musicBus.gain.value = 0;
  musicBus.connect(out);
  const musicSend = ac.createGain();
  musicSend.gain.value = 0.7;
  musicBus.connect(musicSend);
  musicSend.connect(verb);

  noiseBuf = makeNoise(2);
  return true;
}

export function unlockAudio() {
  if (!init()) return;
  try {
    // iPhone: play even when the ring/silent switch is on silent (Safari 17+)
    if (navigator.audioSession && navigator.audioSession.type !== "playback") navigator.audioSession.type = "playback";
  } catch {
    // older Safari: sound follows the silent switch
  }
  if (ac.state === "suspended") ac.resume().catch(() => {});
  if (!unlocked) {
    unlocked = true;
    apply();
  }
}

for (const type of ["pointerdown", "pointerup", "touchend", "keydown", "click"]) {
  addEventListener(type, unlockAudio, { capture: true, passive: true });
}

// Pause while she's in another app or tab, carry on when she's back
document.addEventListener("visibilitychange", () => {
  if (!ac || !unlocked) return;
  if (document.hidden) ac.suspend().catch(() => {});
  else ac.resume().catch(() => {});
});

// ==========================================================================
//  Building blocks
// ==========================================================================

function makeNoise(seconds) {
  const buffer = ac.createBuffer(1, Math.floor(ac.sampleRate * seconds), ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

function makeImpulse(seconds, decay) {
  const length = Math.floor(ac.sampleRate * seconds);
  const buffer = ac.createBuffer(2, length, ac.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** decay;
  }
  return buffer;
}

function envelope(param, start, { attack = 0.005, peak = 0.3, hold = 0, decay = 0.3 }) {
  param.setValueAtTime(0.0001, start);
  param.exponentialRampToValueAtTime(Math.max(peak, 0.0002), start + attack);
  if (hold) param.setValueAtTime(Math.max(peak, 0.0002), start + attack + hold);
  param.exponentialRampToValueAtTime(0.0001, start + attack + hold + decay);
  return start + attack + hold + decay;
}

/** One oscillator note. `t` is seconds from now (or an absolute time with `at`). */
function tone(freq, { t = 0, at = null, type = "sine", attack = 0.005, hold = 0, decay = 0.25, gain = 0.2, to = null, glide = 0.1, vibrato = 0, dest = sfxBus } = {}) {
  const start = at ?? ac.currentTime + t;
  const osc = ac.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, start + glide);
  const amp = ac.createGain();
  const end = envelope(amp.gain, start, { attack, peak: gain, hold, decay });
  if (vibrato) {
    const lfo = ac.createOscillator();
    lfo.frequency.value = 5.5;
    const depth = ac.createGain();
    depth.gain.value = vibrato;
    lfo.connect(depth);
    depth.connect(osc.frequency);
    lfo.start(start);
    lfo.stop(end + 0.05);
  }
  osc.connect(amp);
  amp.connect(dest);
  osc.start(start);
  osc.stop(end + 0.05);
}

/** Filtered noise: rustles, thumps, whooshes. */
function noise({ t = 0, type = "bandpass", freq = 1200, to = null, q = 1, attack = 0.004, hold = 0, decay = 0.2, gain = 0.2, dest = sfxBus } = {}) {
  const start = ac.currentTime + t;
  const src = ac.createBufferSource();
  src.buffer = noiseBuf;
  const filter = ac.createBiquadFilter();
  filter.type = type;
  filter.frequency.setValueAtTime(freq, start);
  filter.Q.value = q;
  const amp = ac.createGain();
  const end = envelope(amp.gain, start, { attack, peak: gain, hold, decay });
  if (to) filter.frequency.exponentialRampToValueAtTime(to, end);
  src.connect(filter);
  filter.connect(amp);
  amp.connect(dest);
  src.start(start, Math.random() * 1.5);
  src.stop(end + 0.05);
}

/** A music-box tine: a sine with a quieter, quickly fading overtone. */
function bell(freq, { t = 0, at = null, decay = 1.2, gain = 0.18, dest = sfxBus } = {}) {
  tone(freq, { t, at, decay, gain, dest });
  tone(freq * 2, { t, at, decay: decay * 0.45, gain: gain * 0.22, dest });
  tone(freq * 3.01, { t, at, decay: decay * 0.2, gain: gain * 0.1, dest });
}

const SEMITONES = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 };

/** "E5" -> 659.25 Hz, "F#4", "Bb3" */
function hz(name) {
  const match = /^([A-G])([#b]?)(\d)$/.exec(name);
  if (!match) return 440;
  const n = SEMITONES[match[1]] + (match[2] === "#" ? 1 : match[2] === "b" ? -1 : 0) + (Number(match[3]) - 4) * 12;
  return 440 * 2 ** (n / 12);
}

// ==========================================================================
//  Sound effects
// ==========================================================================

const SFX = {
  tick() {
    tone(1500, { decay: 0.035, gain: 0.05 });
  },
  pop() {
    tone(900, { to: 220, glide: 0.12, decay: 0.16, gain: 0.32 });
    noise({ freq: 3000, q: 0.8, decay: 0.05, gain: 0.12 });
    bell(1568, { t: 0.07, decay: 0.7, gain: 0.12 });
  },
  tug() {
    tone(260, { to: 390, glide: 0.08, decay: 0.16, gain: 0.16, type: "triangle" });
    tone(390, { t: 0.1, to: 260, glide: 0.1, decay: 0.2, gain: 0.14, type: "triangle" });
  },
  stuck() {
    tone(120, { to: 70, glide: 0.15, decay: 0.2, gain: 0.4 });
    noise({ type: "lowpass", freq: 420, decay: 0.12, gain: 0.25 });
    bell(392, { t: 0.13, decay: 0.3, gain: 0.07 });
    bell(330, { t: 0.25, decay: 0.45, gain: 0.07 });
  },
  land() {
    tone(150, { to: 60, glide: 0.1, decay: 0.14, gain: 0.32 });
    noise({ type: "lowpass", freq: 600, decay: 0.07, gain: 0.14 });
  },
  rip() {
    for (let i = 0; i < 8; i++) {
      noise({ t: i * 0.042 + Math.random() * 0.02, freq: 2400 + Math.random() * 2600, q: 2.2, decay: 0.06, gain: 0.2 });
    }
    noise({ freq: 1500, to: 5000, q: 0.7, attack: 0.02, decay: 0.4, gain: 0.08 });
  },
  // one piece of wrapping paper ripping off (a shorter, livelier rip)
  tear() {
    const crackles = 4 + Math.floor(Math.random() * 3);
    for (let i = 0; i < crackles; i++) {
      noise({ t: i * 0.028 + Math.random() * 0.015, freq: 2200 + Math.random() * 3200, q: 2.4, decay: 0.045, gain: 0.18 });
    }
    noise({ freq: 1600 + Math.random() * 600, to: 4800, q: 0.7, attack: 0.01, decay: 0.2, gain: 0.07 });
  },
  chime() {
    [1046.5, 1318.5, 1568, 2093].forEach((f, i) => bell(f, { t: i * 0.085, decay: 1.3, gain: 0.12 }));
  },
  fanfare() {
    [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568, 2093].forEach((f, i) => bell(f, { t: i * 0.075, decay: 1.5, gain: 0.13 }));
    SFX.sparkle(0.55);
  },
  sparkle(t = 0) {
    for (let i = 0; i < 7; i++) bell(2100 + Math.random() * 2400, { t: t + i * 0.05 + Math.random() * 0.03, decay: 0.45, gain: 0.05 });
  },
  knock() {
    for (const t of [0, 0.24]) {
      tone(160, { t, to: 70, glide: 0.08, decay: 0.12, gain: 0.45 });
      noise({ t, type: "lowpass", freq: 900, decay: 0.05, gain: 0.32 });
    }
  },
  door() {
    tone(92, { type: "sawtooth", to: 150, glide: 0.6, attack: 0.08, hold: 0.25, decay: 0.35, gain: 0.035, vibrato: 9 });
    SFX.bells(0.25);
    SFX.whoosh(0.4);
  },
  bells(t = 0) {
    for (let i = 0; i < 16; i++) {
      const at = t + i * 0.05 + Math.random() * 0.03;
      for (const f of [2637, 3520, 4699]) tone(f * (0.97 + Math.random() * 0.06), { t: at, decay: 0.1 + Math.random() * 0.1, gain: 0.025 });
    }
  },
  whoosh(t = 0) {
    noise({ t, freq: 300, to: 2600, q: 0.8, attack: 0.12, decay: 0.35, gain: 0.12 });
  },
  purr() {
    const start = ac.currentTime;
    const src = ac.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const filter = ac.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 170;
    const am = ac.createGain();
    am.gain.value = 0.5;
    const lfo = ac.createOscillator();
    lfo.frequency.value = 23;
    const depth = ac.createGain();
    depth.gain.value = 0.5;
    lfo.connect(depth);
    depth.connect(am.gain);
    const amp = ac.createGain();
    const end = envelope(amp.gain, start, { attack: 0.15, peak: 0.9, hold: 1.1, decay: 0.4 });
    src.connect(filter);
    filter.connect(am);
    am.connect(amp);
    amp.connect(sfxBus);
    src.start(start);
    lfo.start(start);
    src.stop(end + 0.05);
    lfo.stop(end + 0.05);
  },
  mrrp() {
    tone(430, { type: "triangle", to: 760, glide: 0.12, attack: 0.02, hold: 0.04, decay: 0.12, gain: 0.1 });
    tone(760, { t: 0.17, type: "triangle", to: 560, glide: 0.16, decay: 0.2, gain: 0.08 });
  },
  squeak() {
    tone(1400, { to: 2100, glide: 0.08, decay: 0.08, gain: 0.08 });
    tone(1500, { t: 0.13, to: 2300, glide: 0.08, decay: 0.1, gain: 0.08 });
  },
  crackle() {
    for (let i = 0; i < 20; i++) {
      noise({ t: Math.random() * 1.2, type: "highpass", freq: 1500 + Math.random() * 3000, decay: 0.015 + Math.random() * 0.02, gain: 0.1 + Math.random() * 0.15 });
    }
    noise({ type: "lowpass", freq: 500, attack: 0.05, decay: 1, gain: 0.1 });
  },
  shake() {
    for (let i = 0; i < 6; i++) noise({ t: i * 0.09, type: "highpass", freq: 5200, decay: 0.06, gain: 0.045 });
  },
  note(index = 0) {
    const scale = ["C5", "D5", "E5", "G5", "A5", "C6", "D6", "E6", "G6", "A6", "C7"];
    bell(hz(scale[Math.max(0, Math.min(scale.length - 1, index))]), { decay: 1.6, gain: 0.14 });
  },
  plop() {
    tone(330, { to: 110, glide: 0.12, decay: 0.12, gain: 0.3 });
    noise({ type: "lowpass", freq: 700, decay: 0.06, gain: 0.12 });
  },
  poof() {
    noise({ type: "lowpass", freq: 1200, to: 300, attack: 0.01, decay: 0.25, gain: 0.16 });
  },
  swish() {
    noise({ freq: 650 + Math.random() * 350, q: 1.2, attack: 0.03, decay: 0.12, gain: 0.07 });
  },
  roll() {
    noise({ type: "lowpass", freq: 260, attack: 0.03, decay: 0.15, gain: 0.22 });
  },
  stamp() {
    tone(190, { to: 90, glide: 0.06, decay: 0.1, gain: 0.35 });
    noise({ type: "highpass", freq: 2500, decay: 0.03, gain: 0.1 });
  },
  ding() {
    bell(1760, { decay: 2.2, gain: 0.22 });
    bell(2637, { t: 0.01, decay: 1.4, gain: 0.08 });
  },
  sad() {
    [[392, 370], [370, 349], [349, 330], [330, 294]].forEach(([from, to], i) =>
      tone(from, { t: i * 0.3, to, glide: 0.28, type: "triangle", attack: 0.03, hold: 0.12, decay: i === 3 ? 0.6 : 0.14, gain: 0.12, vibrato: i === 3 ? 6 : 0 }));
  },
  scrape() {
    noise({ type: "highpass", freq: 1800, attack: 0.04, decay: 0.2, gain: 0.08 });
  },
  squeeze() {
    noise({ type: "lowpass", freq: 480, attack: 0.03, decay: 0.12, gain: 0.08 });
  },
  paper() {
    noise({ freq: 2600, q: 0.6, attack: 0.02, decay: 0.16, gain: 0.08 });
  },
  hug() {
    ["C5", "E5", "G5", "C6"].forEach((n, i) => bell(hz(n), { t: i * 0.06, decay: 1.8, gain: 0.1 }));
    SFX.whoosh(0);
  },
  blip() {
    tone(880, { decay: 0.08, gain: 0.07 });
    tone(1320, { t: 0.08, decay: 0.12, gain: 0.07 });
  },
  click() {
    noise({ type: "highpass", freq: 3000, decay: 0.02, gain: 0.22 });
    tone(2000, { decay: 0.02, gain: 0.04 });
  },
  // a pencil writing a few words
  scribble() {
    for (let i = 0; i < 9; i++) {
      noise({ t: i * 0.1 + Math.random() * 0.03, type: "bandpass", freq: 3200 + Math.random() * 1800, q: 3, attack: 0.01, decay: 0.07, gain: 0.05 });
    }
  },
  // a curious "hmm?": two notes up and a little bend, like a question
  wonder(t = 0) {
    bell(hz("G5"), { t, decay: 0.9, gain: 0.11 });
    bell(hz("C6"), { t: t + 0.13, decay: 0.9, gain: 0.11 });
    tone(hz("E6"), { t: t + 0.28, to: hz("A6"), glide: 0.3, type: "triangle", attack: 0.02, hold: 0.12, decay: 0.5, gain: 0.06, vibrato: 7 });
  },
  // ---------- the photo printer game ----------
  // a camera shutter: a quick double clack
  shutter() {
    noise({ type: "highpass", freq: 2600, decay: 0.03, gain: 0.3 });
    tone(220, { to: 90, glide: 0.04, decay: 0.05, gain: 0.25 });
    noise({ t: 0.07, type: "bandpass", freq: 1800, q: 1.2, decay: 0.04, gain: 0.22 });
    tone(160, { t: 0.07, to: 80, glide: 0.04, decay: 0.05, gain: 0.18 });
  },
  // the camera has found focus: two soft beeps
  focus() {
    tone(2200, { decay: 0.05, gain: 0.04 });
    tone(2200, { t: 0.09, decay: 0.06, gain: 0.04 });
  },
  // the little printer at work: a motor hum and the paper stepping out
  printer(seconds = 3.4) {
    tone(112, { type: "sawtooth", attack: 0.1, hold: Math.max(0.1, seconds - 0.25), decay: 0.15, gain: 0.022, vibrato: 10 });
    for (let t = 0; t < seconds; t += 0.45) noise({ t, type: "bandpass", freq: 700, q: 1.6, attack: 0.04, hold: 0.4, decay: 0.06, gain: 0.04 });
    for (let t = 0.12; t < seconds; t += 0.1) tone(1700 + Math.random() * 200, { t, decay: 0.012, gain: 0.016 });
  },
  // Bluetooth connected
  connect() {
    ["E5", "G#5", "B5", "E6"].forEach((n, i) => bell(hz(n), { t: i * 0.08, decay: 1.1, gain: 0.11 }));
  },
  // the printer's coloured light (and her keys): one note per colour
  led(index = 0) {
    bell(hz(["C5", "E5", "G5", "C6"][index] ?? "C5"), { decay: 0.6, gain: 0.16 });
  },
  // not that one
  nope() {
    tone(220, { type: "triangle", decay: 0.12, gain: 0.12 });
    tone(185, { t: 0.13, type: "triangle", decay: 0.2, gain: 0.12 });
  },
  // a robin singing a few notes
  tweet() {
    [0, 0.11, 0.22, 0.42, 0.5, 0.58].forEach((t, i) =>
      tone(3000 + (i % 3) * 450, { t, to: 4300 - (i % 2) * 900, glide: 0.06, attack: 0.004, decay: 0.07, gain: 0.035 }));
  },
  // the cabin chime: bing... bong
  cabin() {
    bell(hz("C6"), { decay: 1.5, gain: 0.12 });
    bell(hz("A5"), { t: 0.5, decay: 1.9, gain: 0.12 });
  },
  // wheels on the runway
  touchdown() {
    noise({ type: "lowpass", freq: 320, attack: 0.004, decay: 0.45, gain: 0.5 });
    tone(72, { to: 36, glide: 0.3, decay: 0.45, gain: 0.42 });
    noise({ t: 0.02, type: "bandpass", freq: 2300, q: 3, decay: 0.14, gain: 0.07 });
    noise({ t: 0.16, type: "bandpass", freq: 2100, q: 3, decay: 0.18, gain: 0.06 });
  },
  // a snare roll that gets faster and louder, then a crash (2.4 seconds)
  drumroll(t = 0) {
    const length = 2.4;
    let at = 0;
    while (at < length) {
      const k = at / length;
      noise({ t: t + at, freq: 1700 + Math.random() * 500, q: 0.9, decay: 0.05, gain: 0.05 + 0.15 * k });
      tone(170, { t: t + at, to: 120, glide: 0.04, decay: 0.05, gain: 0.03 + 0.07 * k });
      at += 0.075 - 0.04 * k;
    }
    noise({ t: t + length, type: "highpass", freq: 3800, attack: 0.004, decay: 1.6, gain: 0.24 });
    tone(95, { t: t + length, to: 48, glide: 0.25, decay: 0.6, gain: 0.45 });
  },
  // ---------- the dice game ----------
  // dice landing on the felt of the dice tray, and knocking into each other
  dice(count = 6) {
    const hits = 4 + Math.round(Math.min(6, count) * 1.5);
    let t = 0.04;
    for (let i = 0; i < hits; i++) {
      const k = 1 - i / hits;
      noise({ t, type: "lowpass", freq: 700 + Math.random() * 600, decay: 0.05, gain: 0.05 + 0.14 * k });
      if (Math.random() < 0.65) noise({ t: t + 0.004, type: "bandpass", freq: 2400 + Math.random() * 1800, q: 5, decay: 0.025, gain: 0.03 + 0.05 * k });
      t += 0.03 + i * 0.011 + Math.random() * 0.03;
    }
  },
  // a felt-tip marker on a wipe-clean board: two squeaky strokes per cross
  marker(strokes = 1) {
    for (let i = 0; i < Math.min(5, strokes); i++) {
      noise({ t: i * 0.1, type: "bandpass", freq: 3400 + Math.random() * 1000, q: 7, attack: 0.012, decay: 0.07, gain: 0.05 });
      noise({ t: i * 0.1 + 0.065, type: "bandpass", freq: 3000 + Math.random() * 1000, q: 7, attack: 0.012, decay: 0.06, gain: 0.045 });
    }
  },
  // the eraser rubbing over the board
  wipe(seconds = 0.3) {
    for (let t = 0; t < Math.min(3, seconds); t += 0.12) noise({ t, freq: 1200 + Math.random() * 600, q: 0.8, attack: 0.03, decay: 0.08, gain: 0.05 });
  },
  // ---------- the jar game (Kerst in een pot) ----------
  // a moment of pouring (played over and over while she pours): powder hisses, grains rustle, pieces tick
  pour(kind = "powder", level = 1) {
    const k = Math.max(0.2, Math.min(1, level));
    if (kind === "pieces") {
      const ticks = 1 + Math.round(k * 3);
      for (let i = 0; i < ticks; i++) {
        noise({ t: i * 0.035 + Math.random() * 0.02, type: "bandpass", freq: 1800 + Math.random() * 2200, q: 4, decay: 0.03, gain: 0.05 + 0.05 * k });
      }
    } else {
      noise({ type: kind === "grains" ? "highpass" : "bandpass", freq: kind === "grains" ? 4200 : 2400, q: 0.7, attack: 0.03, hold: 0.06, decay: 0.08, gain: 0.025 + 0.05 * k });
    }
  },
  // the scale: one short electronic beep
  beep() {
    tone(2700, { decay: 0.09, hold: 0.04, gain: 0.07 });
  },
  // a glass jar, tink
  clink() {
    bell(2637, { decay: 0.35, gain: 0.08 });
    bell(3951, { t: 0.012, decay: 0.22, gain: 0.04 });
  },
  // the jar's clip snapping shut
  clack() {
    noise({ type: "highpass", freq: 2600, decay: 0.025, gain: 0.25 });
    tone(320, { to: 140, glide: 0.05, decay: 0.08, gain: 0.22 });
    bell(2093, { t: 0.04, decay: 0.3, gain: 0.05 });
  },
  // a page of the cookbook turning
  flip() {
    noise({ freq: 1200, to: 3800, q: 0.6, attack: 0.04, decay: 0.2, gain: 0.07 });
  },
};

/**
 * The plane's engines, for the flight at the start: a rumble and a whine.
 * Returns { set(level 0..1, seconds), stop(seconds) }, or null before the first tap.
 */
export function engineSound() {
  if (!ac || !unlocked) return null;
  try {
    const t0 = ac.currentTime;
    const amp = ac.createGain();
    amp.gain.value = 0.0001;
    amp.connect(sfxBus);

    const rumble = ac.createBufferSource();
    rumble.buffer = noiseBuf;
    rumble.loop = true;
    const low = ac.createBiquadFilter();
    low.type = "lowpass";
    low.frequency.value = 260;
    low.Q.value = 0.6;
    rumble.connect(low);
    low.connect(amp);

    const hum = ac.createOscillator();
    hum.type = "sawtooth";
    hum.frequency.value = 58;
    const humFilter = ac.createBiquadFilter();
    humFilter.type = "lowpass";
    humFilter.frequency.value = 170;
    const humAmp = ac.createGain();
    humAmp.gain.value = 0.22;
    hum.connect(humFilter);
    humFilter.connect(humAmp);
    humAmp.connect(amp);

    const whine = ac.createOscillator();
    whine.type = "sine";
    whine.frequency.value = 1500;
    const whineAmp = ac.createGain();
    whineAmp.gain.value = 0;
    whine.connect(whineAmp);
    whineAmp.connect(amp);

    rumble.start(t0);
    hum.start(t0);
    whine.start(t0);

    const set = (level, seconds = 1) => {
      const t = ac.currentTime;
      const k = Math.max(0.05, seconds / 3);
      amp.gain.cancelScheduledValues(t);
      amp.gain.setTargetAtTime(Math.max(0.0001, level * 0.24), t, k);
      low.frequency.setTargetAtTime(200 + level * 900, t, k);
      hum.frequency.setTargetAtTime(52 + level * 34, t, k);
      whine.frequency.setTargetAtTime(1300 + level * 1500, t, k);
      whineAmp.gain.setTargetAtTime(level * 0.018, t, k);
    };
    return {
      set,
      stop(seconds = 1) {
        set(0, seconds);
        setTimeout(() => {
          try {
            rumble.stop();
            hum.stop();
            whine.stop();
            amp.disconnect();
          } catch {
            // already stopped
          }
        }, seconds * 1000 + 400);
      },
    };
  } catch {
    return null;
  }
}

const sfxListeners = new Set();

/**
 * fn(name, args) runs for every sound effect she could hear (after her first
 * tap), so the family's watch page can play it too.
 */
export function onSfx(fn) {
  sfxListeners.add(fn);
}

/** Play a sound effect by name (see SFX above). Silent until the first tap or when sound is off. */
export function sfx(name, ...args) {
  if (!ac || !unlocked) return;
  sfxListeners.forEach((fn) => {
    try {
      fn(name, args);
    } catch {
      // the live view never breaks a sound
    }
  });
  if (!soundSettings().sound) return;
  try {
    SFX[name]?.(...args);
  } catch {
    // never let a sound break the game
  }
}

/** A short vibration on phones that support it (Android), unless sound is off. */
export function buzz(pattern = 15) {
  if (!soundSettings().sound) return;
  try {
    navigator.vibrate?.(pattern);
  } catch {
    // not supported
  }
}

// ==========================================================================
//  Music box
// ==========================================================================

// Notes as "pitch:beats" (a dash is a rest), and one chord per bar for the bass
const SONGS = [
  {
    title: "Jingle Bells",
    bpm: 108,
    beats: 4,
    melody: `E5:1 E5:1 E5:2 | E5:1 E5:1 E5:2 | E5:1 G5:1 C5:1.5 D5:.5 | E5:4 |
      F5:1 F5:1 F5:1.5 F5:.5 | F5:1 E5:1 E5:1 E5:.5 E5:.5 | E5:1 D5:1 D5:1 E5:1 | D5:2 G5:2 |
      E5:1 E5:1 E5:2 | E5:1 E5:1 E5:2 | E5:1 G5:1 C5:1.5 D5:.5 | E5:4 |
      F5:1 F5:1 F5:1.5 F5:.5 | F5:1 E5:1 E5:1 E5:.5 E5:.5 | G5:1 G5:1 F5:1 D5:1 | C5:4`,
    chords: "C C C C F C D G C C C C F C G C",
  },
  {
    title: "We Wish You a Merry Christmas",
    bpm: 120,
    beats: 3,
    pickup: 1,
    melody: `G4:1 | C5:1 C5:.5 D5:.5 C5:.5 B4:.5 | A4:1 A4:1 A4:1 | D5:1 D5:.5 E5:.5 D5:.5 C5:.5 | B4:1 G4:1 G4:1 |
      E5:1 E5:.5 F5:.5 E5:.5 D5:.5 | C5:1 A4:1 G4:.5 G4:.5 | A4:1 D5:1 B4:1 | C5:3`,
    chords: "C F D G C F G C",
    transpose: 12,
  },
  {
    title: "Silent Night",
    bpm: 150,
    beats: 6,
    melody: `G4:3 A4:1 G4:2 | E4:6 | G4:3 A4:1 G4:2 | E4:6 | D5:4 D5:2 | B4:6 | C5:4 C5:2 | G4:6 |
      A4:4 A4:2 | C5:3 B4:1 A4:2 | G4:3 A4:1 G4:2 | E4:6 | A4:4 A4:2 | C5:3 B4:1 A4:2 | G4:3 A4:1 G4:2 | E4:6 |
      D5:4 D5:2 | F5:3 D5:1 B4:2 | C5:6 | E5:6 | C5:2 G4:2 E4:2 | G4:3 F4:1 D4:2 | C4:12`,
    chords: "C C C C G G C C F F C C F F C C G G C C C G C C",
    transpose: 12,
  },
];

const CHORD_ROOTS = { C: "C3", D: "D3", E: "E3", F: "F3", G: "G3", A: "A3", Am: "A3" };

function compile(song) {
  const events = [];
  const shift = 2 ** ((song.transpose ?? 0) / 12);
  let beat = 0;
  for (const token of song.melody.split(/\s+/)) {
    if (!token || token === "|") continue;
    const [name, length] = token.split(":");
    if (name !== "-") events.push({ beat, freq: hz(name) * shift, kind: "melody" });
    beat += Number(length);
  }
  const total = beat;
  song.chords.split(/\s+/).forEach((chord, bar) => {
    const at = (song.pickup ?? 0) + bar * song.beats;
    if (at >= total) return;
    const root = hz(CHORD_ROOTS[chord] ?? "C3");
    events.push({ beat: at, freq: root, kind: "bass" });
    if (song.beats >= 4) events.push({ beat: at + song.beats / 2, freq: root * 1.5, kind: "bass" });
  });
  events.sort((a, b) => a.beat - b.beat);
  return { events, total, secondsPerBeat: 60 / song.bpm };
}

const COMPILED = SONGS.map(compile);

const music = {
  timer: null,
  song: 0,
  index: 0,
  songStart: 0,

  start() {
    if (this.timer || !ac) return;
    // carry on where the last page left off
    try {
      const saved = JSON.parse(sessionStorage.getItem(POS_KEY));
      if (saved && COMPILED[saved.song]) {
        this.song = saved.song;
        this.index = Math.min(saved.index, COMPILED[saved.song].events.length - 1);
      }
    } catch {
      // start from the top
    }
    const { events, secondsPerBeat } = COMPILED[this.song];
    this.songStart = ac.currentTime + 0.3 - (events[this.index]?.beat ?? 0) * secondsPerBeat;
    musicBus.gain.cancelScheduledValues(ac.currentTime);
    musicBus.gain.setValueAtTime(0.0001, ac.currentTime);
    musicBus.gain.exponentialRampToValueAtTime(musicLevel(), ac.currentTime + 1.5);
    this.timer = setInterval(() => this.schedule(), 60);
    this.schedule();
  },

  stop() {
    if (!this.timer) return;
    clearInterval(this.timer);
    this.timer = null;
    if (ac) {
      musicBus.gain.cancelScheduledValues(ac.currentTime);
      musicBus.gain.setTargetAtTime(0, ac.currentTime, 0.15);
    }
  },

  schedule() {
    const horizon = ac.currentTime + 0.3;
    for (;;) {
      const song = COMPILED[this.song];
      const event = song.events[this.index];
      if (!event) {
        // next carol after a short pause
        this.songStart += song.total * song.secondsPerBeat + 2.5;
        this.song = (this.song + 1) % COMPILED.length;
        this.index = 0;
        continue;
      }
      const at = this.songStart + event.beat * song.secondsPerBeat;
      if (at > horizon) break;
      if (at > ac.currentTime - 0.05) {
        if (event.kind === "melody") bell(event.freq, { at, decay: 1.5, gain: 0.32, dest: musicBus });
        else tone(event.freq, { at, decay: 1.3, gain: 0.16, dest: musicBus });
      }
      this.index += 1;
    }
    try {
      sessionStorage.setItem(POS_KEY, JSON.stringify({ song: this.song, index: this.index }));
    } catch {
      // fine
    }
  },
};

// ==========================================================================
//  The speaker button
// ==========================================================================

const ICON_ON = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;
const ICON_OFF = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16.5 9.5l5 5M21.5 9.5l-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;

/** A button that turns all sound on and off. */
export function soundButton(className = "sound-btn") {
  const button = document.createElement("button");
  button.type = "button";
  button.className = className;
  button.addEventListener("click", () => {
    const on = !soundSettings().sound;
    setSound(on);
    if (on) sfx("blip");
  });
  onSoundChange(({ sound }) => {
    button.innerHTML = sound ? ICON_ON : ICON_OFF;
    button.setAttribute("aria-pressed", String(sound));
    button.setAttribute("aria-label", sound ? "Geluid aan. Tik om het uit te zetten" : "Geluid uit. Tik om het aan te zetten");
    button.title = sound ? "Geluid aan" : "Geluid uit";
  });
  return button;
}
