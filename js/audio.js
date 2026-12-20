// ==========================================================================
//  Sound: music-box carols, a crackling fire and little sound effects, all
//  made in the browser with the Web Audio API. There are no sound files to
//  download.
//
//    import { sfx } from "./audio.js";
//    sfx("pop");
//    sfxAt(element, "note", 3);   // the same, from where that thing is (left/right)
//
//  Browsers only allow sound after the first tap, so nothing plays before
//  that. The speaker button turns all sound (and vibration) off; the music
//  can be switched off on its own (the music box in the living room).
//  Settings are remembered on the device.
//
//  How it's mixed: every effect has its own level (LEVELS below), measured
//  so they're all about as loud as they should be on a phone speaker, which
//  plays almost nothing below ~250 Hz (so every thud also has some knock in
//  the middle). Everyday sounds (ticks, pops, swishes) come out a little
//  different every time, so repeats never sound copy-pasted. The music dips
//  for a moment under each sound, and a gentle compressor at the end keeps a
//  big moment from ever distorting. renderSfx() and its friends at the end
//  record any sound offline, for measuring.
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
const MUSIC_LEVEL = 0.1; // about as loud as the old music box (the new one has more voices: bass, chords, bells)

let ac = null; // the AudioContext, created on the first tap
let out; // everything (the speaker button turns this down to silence)
let sfxBus;
let musicBus; // the music box (on/off, and ducked for big moments)
let musicDip; // a quick dip under every sound effect
let ambBus; // the fire in the living room
let verb;
let noiseBuf;
let unlocked = false;
let musicHeld = false; // held back during the flight at the start, until she's inside
const listeners = new Set();

// while one sound effect is being put together: where its notes go (its own
// level and place left/right), and a little variation in pitch
let callDest = null;
let pitch = 1;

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

/** Holds the music (and the fire) back (true) or lets it play (false), e.g. until she's inside the house. */
export function holdMusic(hold) {
  if (musicHeld === hold) return;
  musicHeld = hold;
  if (ac) apply();
}

/** Turn the music right down for a big moment (a drumroll), and back up after. */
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
  fire.sync();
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

  // a gentle compressor at the very end: it evens out the loudest moments and
  // keeps a fanfare over the music from ever distorting on a phone speaker.
  // (It also lifts everything a few dB by itself, its "makeup gain": LEVELS
  // and MUSIC_LEVEL are set with that in mind.)
  const glue = ac.createDynamicsCompressor();
  glue.threshold.value = -16;
  glue.knee.value = 12;
  glue.ratio.value = 3;
  glue.attack.value = 0.004;
  glue.release.value = 0.25;
  out.connect(glue);
  glue.connect(ac.destination);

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
  musicDip = ac.createGain();
  musicBus.connect(musicDip);
  musicDip.connect(out);
  const musicSend = ac.createGain();
  musicSend.gain.value = 0.7;
  musicDip.connect(musicSend);
  musicSend.connect(verb);

  ambBus = ac.createGain();
  ambBus.gain.value = 1; // the fire: well under the music box
  ambBus.connect(out);
  const ambSend = ac.createGain();
  ambSend.gain.value = 0.25;
  ambBus.connect(ambSend);
  ambSend.connect(verb);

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
  fire.sync();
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

function makeImpulse(seconds, decay, channels = 2) {
  const length = Math.floor(ac.sampleRate * seconds);
  const buffer = ac.createBuffer(channels, length, ac.sampleRate);
  for (let channel = 0; channel < channels; channel++) {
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

const here = () => callDest ?? sfxBus;

/** One oscillator note. `t` is seconds from now (or an absolute time with `at`). */
function tone(freq, { t = 0, at = null, type = "sine", attack = 0.005, hold = 0, decay = 0.25, gain = 0.2, to = null, glide = 0.1, vibrato = 0, dest = here() } = {}) {
  const start = at ?? ac.currentTime + t;
  const osc = ac.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq * pitch, start);
  if (to) osc.frequency.exponentialRampToValueAtTime(to * pitch, start + glide);
  const amp = ac.createGain();
  amp.gain.value = 0; // (silent until it starts: no click on its first sample)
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
function noise({ t = 0, at = null, type = "bandpass", freq = 1200, to = null, q = 1, attack = 0.004, hold = 0, decay = 0.2, gain = 0.2, dest = here() } = {}) {
  const start = at ?? ac.currentTime + t;
  const src = ac.createBufferSource();
  src.buffer = noiseBuf;
  const filter = ac.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = freq * pitch;
  filter.frequency.setValueAtTime(freq * pitch, start);
  filter.Q.value = q;
  const amp = ac.createGain();
  amp.gain.value = 0; // (silent until it starts: no click on its first sample)
  const end = envelope(amp.gain, start, { attack, peak: gain, hold, decay });
  if (to) filter.frequency.exponentialRampToValueAtTime(to * pitch, end);
  src.connect(filter);
  filter.connect(amp);
  amp.connect(dest);
  src.start(start, Math.random() * 1.5);
  src.stop(end + 0.05);
}

/** A bell: a sine with a quieter, quickly fading overtone. */
function bell(freq, { t = 0, at = null, decay = 1.2, gain = 0.18, dest = here() } = {}) {
  tone(freq, { t, at, decay, gain, dest });
  tone(freq * 2, { t, at, decay: decay * 0.45, gain: gain * 0.22, dest });
  tone(freq * 3.01, { t, at, decay: decay * 0.2, gain: gain * 0.1, dest });
}

/**
 * A music-box tine: a steel tooth of the comb, plucked by a pin. The note, a
 * soft octave for warmth, the comb's bright slightly-off overtones that die
 * away quickly, and the tiny click of the pin.
 */
// (simple: for the soft notes under the tune, which don't need the highest
// overtone and the click of the pin: nobody hears those there, and fewer parts
// are less work for the phone)
function tine(freq, { t = 0, at = null, decay = 1.6, gain = 0.2, dest = here(), simple = false } = {}) {
  const start = at ?? ac.currentTime + t;
  tone(freq, { at: start, decay, gain, dest });
  tone(freq * 2.003, { at: start, decay: decay * 0.4, gain: gain * 0.12, dest });
  tone(freq * 2.756, { at: start, decay: decay * 0.2, gain: gain * 0.14, dest });
  if (simple) return;
  if (freq < 1800) tone(freq * 5.404, { at: start, decay: decay * 0.07, gain: gain * 0.05, dest });
  noise({ at: start, type: "highpass", freq: 5200, decay: 0.008, gain: gain * 0.16, dest });
}

/** A low thud that a phone speaker can still play: the deep part, plus a knock in the middle. */
function thud(freq, { t = 0, gain = 0.3, knock = 520, decay = 0.12 } = {}) {
  tone(freq, { t, to: freq * 0.45, glide: 0.08, decay, gain });
  tone(freq * 2, { t, type: "triangle", to: freq * 1.1, glide: 0.06, decay: decay * 0.7, gain: gain * 0.5 });
  noise({ t, freq: knock, q: 1.4, decay: decay * 0.6, gain: gain * 0.6 });
}

/** Play the sounds `fn` makes a bit louder or softer (factor) than written. */
function louder(factor, fn) {
  const node = ac.createGain();
  node.gain.value = factor;
  node.connect(here());
  const before = callDest;
  callDest = node;
  try {
    fn();
  } finally {
    callDest = before;
  }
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
  // ---------- everyday ----------
  // a small wooden tick (picking something up, a tap)
  tick() {
    noise({ freq: 2600, q: 3, decay: 0.018, gain: 0.22 });
    tone(1700, { decay: 0.03, gain: 0.06, type: "triangle" });
  },
  pop(t = 0) {
    tone(900, { t, to: 220, glide: 0.12, decay: 0.16, gain: 0.32 });
    noise({ t, freq: 3000, q: 0.8, decay: 0.05, gain: 0.12 });
    bell(1568, { t: t + 0.07, decay: 0.7, gain: 0.12 });
  },
  // boing-boing: pull it!
  tug() {
    tone(260, { to: 390, glide: 0.08, decay: 0.16, gain: 0.16, type: "triangle" });
    tone(390, { t: 0.1, to: 260, glide: 0.1, decay: 0.2, gain: 0.14, type: "triangle" });
    tone(520, { to: 780, glide: 0.08, decay: 0.1, gain: 0.04 });
  },
  // it won't budge: a dull knock and two notes going down
  stuck() {
    thud(140, { gain: 0.32, knock: 420, decay: 0.18 });
    bell(392, { t: 0.13, decay: 0.3, gain: 0.08 });
    bell(330, { t: 0.25, decay: 0.45, gain: 0.08 });
  },
  // something landing on the floor or a shelf
  land() {
    thud(150, { gain: 0.3, knock: 480, decay: 0.12 });
    noise({ t: 0.01, freq: 1800, q: 1, decay: 0.03, gain: 0.05 });
  },
  rip() {
    for (let i = 0; i < 9; i++) {
      noise({ t: i * 0.04 + Math.random() * 0.02, freq: 2200 + Math.random() * 2800, q: 2.2, decay: 0.06, gain: 0.2 });
    }
    noise({ freq: 1400, to: 5000, q: 0.7, attack: 0.02, decay: 0.42, gain: 0.09 });
    noise({ type: "lowpass", freq: 900, decay: 0.08, gain: 0.08 });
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
  // stars: the win tag's stars are about to ting one by one (the ribbon sound), so no
  // sparkle on top of them then
  fanfare(stars = 0) {
    [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568, 2093].forEach((f, i) => bell(f, { t: i * 0.075, decay: 1.5, gain: 0.13 }));
    // a warm chord under the run, and a shimmer of sparkles at the top
    for (const f of [261.63, 329.63, 392]) tine(f * 2, { t: 0.5, decay: 1.8, gain: 0.05 });
    if (!stars) SFX.sparkle(0.55);
  },
  // a twinkle of high notes, picked from a scale that always sounds sweet together
  sparkle(t = 0) {
    const notes = ["C7", "D7", "E7", "G7", "A7", "C8", "G6", "A6"];
    for (let i = 0; i < 7; i++) {
      const f = hz(notes[Math.floor(Math.random() * notes.length)]);
      bell(f, { t: t + i * 0.05 + Math.random() * 0.03, decay: 0.45 + Math.random() * 0.25, gain: 0.045 + Math.random() * 0.015 });
    }
  },
  // knock knock: knuckles on a wooden door
  knock() {
    for (const t of [0, 0.24]) {
      thud(170, { t, gain: 0.36, knock: 640, decay: 0.1 });
      noise({ t, freq: 1400, q: 2, decay: 0.025, gain: 0.1 });
    }
  },
  // the front door: a creak, the bell on the door, and the warm air of the house
  door() {
    tone(92, { type: "sawtooth", to: 150, glide: 0.6, attack: 0.08, hold: 0.25, decay: 0.35, gain: 0.03, vibrato: 9 });
    noise({ freq: 900, to: 1400, q: 6, attack: 0.1, hold: 0.2, decay: 0.3, gain: 0.03 });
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
    noise({ t: t + 0.04, type: "highpass", freq: 2400, to: 5200, attack: 0.1, decay: 0.3, gain: 0.03 });
  },
  // ---------- Mistletoe ----------
  // a purr: rumbling in and out, low in the chest and higher in the throat
  purr() {
    const start = ac.currentTime;
    const src = ac.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const lfo = ac.createOscillator();
    lfo.frequency.value = 24;
    const am = ac.createGain();
    am.gain.value = 0.5;
    const depth = ac.createGain();
    depth.gain.value = 0.5;
    lfo.connect(depth);
    depth.connect(am.gain);
    const low = ac.createBiquadFilter();
    low.type = "lowpass";
    low.frequency.value = 180;
    const throat = ac.createBiquadFilter();
    throat.type = "bandpass";
    throat.frequency.value = 460;
    throat.Q.value = 1.6;
    const throatAmp = ac.createGain();
    throatAmp.gain.value = 0.55;
    src.connect(am);
    am.connect(low);
    am.connect(throat);
    throat.connect(throatAmp);
    const amp = ac.createGain();
    amp.gain.value = 0;
    // breathing: in (softer), out (stronger), in, out
    amp.gain.setValueAtTime(0.0001, start);
    amp.gain.exponentialRampToValueAtTime(0.45, start + 0.12);
    amp.gain.exponentialRampToValueAtTime(0.3, start + 0.45);
    amp.gain.exponentialRampToValueAtTime(0.9, start + 0.62);
    amp.gain.exponentialRampToValueAtTime(0.5, start + 1.05);
    amp.gain.exponentialRampToValueAtTime(0.85, start + 1.2);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + 1.75);
    low.connect(amp);
    throatAmp.connect(amp);
    amp.connect(here());
    src.start(start);
    lfo.start(start);
    src.stop(start + 1.8);
    lfo.stop(start + 1.8);
  },
  // "mrrp?": a cat's little trill, rolling at the start, rising like a question
  mrrp() {
    const start = ac.currentTime;
    const osc = ac.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(410 * pitch, start);
    osc.frequency.exponentialRampToValueAtTime(760 * pitch, start + 0.14);
    osc.frequency.exponentialRampToValueAtTime(600 * pitch, start + 0.34);
    const mouth = ac.createBiquadFilter();
    mouth.type = "bandpass";
    mouth.frequency.setValueAtTime(1100, start);
    mouth.frequency.exponentialRampToValueAtTime(1700, start + 0.16);
    mouth.frequency.exponentialRampToValueAtTime(1300, start + 0.34);
    mouth.Q.value = 2.2;
    const soft = ac.createBiquadFilter();
    soft.type = "lowpass";
    soft.frequency.value = 3200;
    const trill = ac.createGain();
    trill.gain.value = 0.6;
    const lfo = ac.createOscillator();
    lfo.frequency.value = 27;
    const depth = ac.createGain();
    depth.gain.setValueAtTime(0.4, start);
    depth.gain.setValueAtTime(0.4, start + 0.12);
    depth.gain.linearRampToValueAtTime(0, start + 0.18); // the "rr" rolls, then the "p?" is clean
    lfo.connect(depth);
    depth.connect(trill.gain);
    const amp = ac.createGain();
    amp.gain.value = 0;
    const end = envelope(amp.gain, start, { attack: 0.025, peak: 0.5, hold: 0.2, decay: 0.14 });
    osc.connect(mouth);
    mouth.connect(soft);
    soft.connect(trill);
    trill.connect(amp);
    amp.connect(here());
    osc.start(start);
    lfo.start(start);
    osc.stop(end + 0.05);
    lfo.stop(end + 0.05);
    tone(410, { type: "triangle", to: 760, glide: 0.14, attack: 0.03, hold: 0.1, decay: 0.16, gain: 0.04 });
  },
  squeak() {
    tone(1400, { to: 2100, glide: 0.08, decay: 0.08, gain: 0.08 });
    tone(1500, { t: 0.13, to: 2300, glide: 0.08, decay: 0.1, gain: 0.08 });
  },
  // the fire flaring up
  crackle() {
    for (let i = 0; i < 20; i++) {
      noise({ t: Math.random() * 1.2, type: "highpass", freq: 1500 + Math.random() * 3000, decay: 0.015 + Math.random() * 0.02, gain: 0.1 + Math.random() * 0.15 });
    }
    noise({ type: "lowpass", freq: 500, attack: 0.05, decay: 1, gain: 0.1 });
    noise({ freq: 900, q: 0.7, attack: 0.08, decay: 0.8, gain: 0.05 }); // the whoomph of the flames
  },
  // the snow globe being shaken: water and glitter
  shake() {
    for (let i = 0; i < 6; i++) {
      noise({ t: i * 0.09, type: "highpass", freq: 5200, decay: 0.06, gain: 0.045 });
      noise({ t: i * 0.09 + 0.02, freq: 900, q: 1.2, decay: 0.07, gain: 0.04 });
    }
    for (let i = 0; i < 4; i++) bell(3200 + Math.random() * 1800, { t: 0.15 + i * 0.12, decay: 0.3, gain: 0.02 });
  },
  // a music-box note (the baubles on the tree, one each)
  note(index = 0) {
    const scale = ["C5", "D5", "E5", "G5", "A5", "C6", "D6", "E6", "G6", "A6", "C7"];
    tine(hz(scale[Math.max(0, Math.min(scale.length - 1, index))]), { decay: 1.8, gain: 0.16 });
  },
  // ---------- in the kitchen ----------
  // into the bowl: a soft, thick plop
  plop() {
    tone(330, { to: 110, glide: 0.12, decay: 0.12, gain: 0.28 });
    tone(620, { to: 300, glide: 0.06, decay: 0.07, gain: 0.08, type: "triangle" });
    noise({ type: "lowpass", freq: 700, decay: 0.06, gain: 0.12 });
  },
  // a puff of flour
  poof() {
    noise({ type: "lowpass", freq: 1200, to: 300, attack: 0.01, decay: 0.25, gain: 0.16 });
    noise({ freq: 800, q: 0.8, attack: 0.02, decay: 0.2, gain: 0.08 });
  },
  swish() {
    noise({ freq: 650 + Math.random() * 350, q: 1.2, attack: 0.03, decay: 0.12, gain: 0.07 });
  },
  // the rolling pin over the dough
  roll() {
    noise({ type: "lowpass", freq: 300, attack: 0.04, decay: 0.18, gain: 0.2 });
    noise({ freq: 700, q: 0.9, attack: 0.05, decay: 0.16, gain: 0.07 });
  },
  // a cookie cutter pressed into the dough
  stamp() {
    thud(190, { gain: 0.3, knock: 560, decay: 0.1 });
    noise({ type: "highpass", freq: 2500, decay: 0.03, gain: 0.1 });
  },
  // the oven's bell
  ding() {
    bell(1760, { decay: 2.2, gain: 0.22 });
    bell(2637, { t: 0.01, decay: 1.4, gain: 0.08 });
  },
  // a little "oh no" (burnt cookies): four notes sliding down
  sad() {
    [[392, 370], [370, 349], [349, 330], [330, 294]].forEach(([from, to], i) =>
      tone(from, { t: i * 0.3, to, glide: 0.28, type: "triangle", attack: 0.03, hold: 0.12, decay: i === 3 ? 0.6 : 0.14, gain: 0.12, vibrato: i === 3 ? 6 : 0 }));
  },
  // the spatula under a cookie
  scrape() {
    noise({ type: "highpass", freq: 1800, attack: 0.04, decay: 0.2, gain: 0.08 });
    noise({ freq: 1100, q: 3, attack: 0.03, decay: 0.15, gain: 0.04 });
  },
  // the piping bag
  squeeze() {
    noise({ type: "lowpass", freq: 520, attack: 0.03, decay: 0.12, gain: 0.08 });
    noise({ freq: 950, q: 3, attack: 0.02, decay: 0.1, gain: 0.06 });
  },
  paper() {
    noise({ freq: 2600, q: 0.6, attack: 0.02, decay: 0.16, gain: 0.08 });
    noise({ t: 0.03, freq: 1300, q: 1, attack: 0.01, decay: 0.08, gain: 0.04 });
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
    noise({ freq: 1200, q: 2, decay: 0.03, gain: 0.08 });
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
    noise({ freq: 900, q: 1.5, decay: 0.04, gain: 0.12 });
    noise({ t: 0.07, type: "bandpass", freq: 1800, q: 1.2, decay: 0.04, gain: 0.22 });
    tone(160, { t: 0.07, to: 80, glide: 0.04, decay: 0.05, gain: 0.18 });
  },
  // the camera has found focus: two soft beeps
  focus() {
    tone(2200, { decay: 0.05, gain: 0.04 });
    tone(2200, { t: 0.09, decay: 0.06, gain: 0.04 });
  },
  // the little printer at work: a motor whirring and the paper stepping out
  printer(seconds = 3.4) {
    tone(112, { type: "sawtooth", attack: 0.1, hold: Math.max(0.1, seconds - 0.25), decay: 0.15, gain: 0.022, vibrato: 10 });
    noise({ freq: 620, q: 2, attack: 0.1, hold: Math.max(0.1, seconds - 0.25), decay: 0.15, gain: 0.025 });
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
  // not that one: a soft "uh-uh"
  nope() {
    tone(220, { type: "triangle", decay: 0.12, gain: 0.12 });
    tone(185, { t: 0.13, type: "triangle", decay: 0.2, gain: 0.12 });
    tone(440, { type: "square", decay: 0.06, gain: 0.012 });
    tone(370, { t: 0.13, type: "square", decay: 0.09, gain: 0.012 });
  },
  // a robin singing a few notes
  tweet() {
    [0, 0.11, 0.22, 0.42, 0.5, 0.58].forEach((t, i) =>
      tone(3000 + (i % 3) * 450, { t, to: 4300 - (i % 2) * 900, glide: 0.06, attack: 0.004, decay: 0.07, gain: 0.035 }));
  },
  // ---------- the flight ----------
  // the cabin chime: bing... bong
  cabin() {
    bell(hz("C6"), { decay: 1.5, gain: 0.12 });
    bell(hz("A5"), { t: 0.5, decay: 1.9, gain: 0.12 });
  },
  // wheels on the runway: a bump, a squeal of rubber, the rumble
  touchdown() {
    noise({ type: "lowpass", freq: 320, attack: 0.004, decay: 0.45, gain: 0.45 });
    tone(72, { to: 36, glide: 0.3, decay: 0.45, gain: 0.38 });
    thud(110, { gain: 0.22, knock: 380, decay: 0.2 });
    // the tyres: chirp... chirp, as the wheels spin up (what a phone speaker mostly plays)
    noise({ t: 0.02, type: "bandpass", freq: 2300, to: 1900, q: 2.5, decay: 0.2, gain: 0.6 });
    noise({ t: 0.17, type: "bandpass", freq: 2100, to: 1800, q: 2.5, decay: 0.24, gain: 0.46 });
    // and rolling along the runway
    noise({ t: 0.05, freq: 600, q: 0.8, attack: 0.02, decay: 0.8, gain: 0.16 });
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
    tone(95, { t: t + length, to: 48, glide: 0.25, decay: 0.6, gain: 0.4 });
    noise({ t: t + length, freq: 400, q: 0.8, decay: 0.35, gain: 0.14 });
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
    noise({ freq: 900, q: 2, decay: 0.04, gain: 0.1 });
    bell(2093, { t: 0.04, decay: 0.3, gain: 0.05 });
  },
  // a page of the cookbook turning
  // a page turning over: the edge lifting under her finger, then the page sweeping across
  // (settle, below, is it lying down on the other side)
  flip() {
    for (let i = 0; i < 3; i++) noise({ t: i * 0.022 + Math.random() * 0.008, freq: 3200 + Math.random() * 2400, q: 2.5, decay: 0.02, gain: 0.05 });
    noise({ t: 0.03, freq: 800, to: 2600, q: 0.7, attack: 0.14, decay: 0.3, gain: 0.08 });
    noise({ t: 0.06, type: "highpass", freq: 4500, attack: 0.12, decay: 0.2, gain: 0.012 });
  },
  settle() {
    noise({ freq: 520, q: 0.9, attack: 0.008, decay: 0.08, gain: 0.2 });
    noise({ t: 0.01, freq: 2000, q: 1.4, decay: 0.035, gain: 0.06 });
  },
  // ---------- new ----------
  // the wrapping paper closing over the screen as she goes to another page:
  // crinkling that builds up, a soft fold, and the bow pulled tight
  wrap() {
    for (let i = 0; i < 10; i++) {
      const t = (i / 10) ** 0.8 * 0.42 + Math.random() * 0.02;
      noise({ t, freq: 2000 + Math.random() * 3000, q: 2.2, decay: 0.035, gain: 0.08 + i * 0.008 });
    }
    noise({ freq: 500, to: 1900, q: 0.8, attack: 0.18, decay: 0.3, gain: 0.08 });
    tone(520, { t: 0.42, to: 1040, glide: 0.08, decay: 0.07, gain: 0.04, type: "triangle" });
    noise({ t: 0.5, freq: 1100, q: 1.5, decay: 0.05, gain: 0.07 });
  },
  // the win tag on its ribbon: the ribbon unrolling, a ting for each star as it
  // lands (in time with the stars on the tag), and a warm chord to finish
  ribbon(stars = 0) {
    noise({ freq: 600, to: 2800, q: 0.8, attack: 0.08, decay: 0.45, gain: 0.06 });
    noise({ t: 0.05, type: "highpass", freq: 3000, to: 6000, attack: 0.1, decay: 0.35, gain: 0.02 });
    const notes = ["E6", "G6", "C7"];
    for (let n = 1; n <= 3; n++) {
      const t = (450 + n * 170 + 170) / 1000; // the star's pop (game-kit.js: delay 450 + n * 170ms, peak at ~60%)
      if (n <= stars) {
        bell(hz(notes[n - 1]), { t, decay: 1, gain: 0.1 });
        bell(hz(notes[n - 1]) * 2, { t: t + 0.01, decay: 0.4, gain: 0.025 });
      } else if (stars) {
        tone(900, { t, decay: 0.05, gain: 0.03, type: "triangle" });
      }
    }
    const end = stars ? (450 + 3 * 170 + 420) / 1000 : 0.75;
    for (const [i, f] of ["C5", "E5", "G5", "C6"].entries()) tine(hz(f), { t: end + i * 0.018, decay: 1.6, gain: 0.06 });
  },
  // a new step begins: the next recipe card slides onto the table
  step() {
    noise({ freq: 900, to: 2400, q: 0.9, attack: 0.05, decay: 0.22, gain: 0.06 });
    noise({ t: 0.2, freq: 1500, q: 1.4, decay: 0.04, gain: 0.04 });
    tine(hz("G5"), { t: 0.12, decay: 0.8, gain: 0.05 });
    tine(hz("C6"), { t: 0.22, decay: 1, gain: 0.05 });
  },
  // a speech bubble popping up (very soft: it happens often)
  bubble() {
    tone(560, { to: 860, glide: 0.05, decay: 0.06, gain: 0.05 });
    noise({ freq: 1800, q: 1.5, decay: 0.02, gain: 0.025 });
  },
  // the gingerbread builders hammering: tok-tok
  hammer() {
    for (const t of [0, 0.15]) {
      noise({ t, freq: 1600, q: 3, decay: 0.03, gain: 0.12 });
      tone(880, { t, to: 620, glide: 0.03, decay: 0.05, gain: 0.05, type: "triangle" });
    }
  },
  // a letter sliding out of its envelope
  slide() {
    noise({ freq: 1500, to: 2600, q: 1.2, attack: 0.08, hold: 0.15, decay: 0.25, gain: 0.05 });
    for (let i = 0; i < 4; i++) noise({ t: 0.08 + i * 0.09 + Math.random() * 0.03, freq: 3000 + Math.random() * 1500, q: 3, decay: 0.02, gain: 0.025 });
  },
  // the certificate: a rubber stamp coming down on paper, and a little sparkle
  seal() {
    noise({ freq: 2400, q: 0.7, attack: 0.02, decay: 0.12, gain: 0.05 });
    thud(180, { t: 0.12, gain: 0.3, knock: 600, decay: 0.12 });
    SFX.sparkle(0.32);
  },
  // winding up the music box: the key's ratchet clicking round, a little faster each turn
  windup() {
    let t = 0;
    for (let i = 0; i < 9; i++) {
      noise({ t, freq: 2600 + (i % 3) * 300, q: 4, decay: 0.012, gain: 0.16 });
      tone(1250 + (i % 2) * 90, { t, decay: 0.02, gain: 0.03, type: "triangle" });
      t += 0.075 - i * 0.004;
    }
    tine(hz("G5"), { t: t + 0.05, decay: 1, gain: 0.08 });
  },
  // a heart (or a cheer) flying from the family's laptop to her phone, and
  // landing with a pop (watch/watch.js: it flies for about a second)
  fly() {
    tone(700, { to: 1400, glide: 0.7, attack: 0.1, hold: 0.3, decay: 0.3, gain: 0.025, vibrato: 12 });
    noise({ freq: 600, to: 2400, q: 1, attack: 0.25, decay: 0.5, gain: 0.04 });
    SFX.pop(0.92);
  },
  // ---------- the mixing bowl (Kerstbakkerij, step 1) ----------
  // Everything sits in the middle and the top of the range, where a phone's
  // speaker plays it: a thump is a knock, a plop is a "plip".
  // picking something up off the counter: a little lift, and its own sound
  grab(kind = "") {
    noise({ freq: 2400, q: 2.5, decay: 0.02, gain: 0.12 });
    if (kind === "honey") {
      bell(2093, { t: 0.01, decay: 0.28, gain: 0.05 }); // the glass jar
    } else if (kind === "egg") {
      tone(1480, { t: 0.005, decay: 0.035, gain: 0.14, type: "triangle" });
    } else if (kind === "butter") {
      noise({ t: 0.01, freq: 1300, q: 1.5, decay: 0.06, gain: 0.4 }); // its paper
    } else if (kind === "spoon") {
      tone(920, { to: 760, glide: 0.04, decay: 0.05, gain: 0.12, type: "triangle" }); // wood on the bowl
      noise({ freq: 1500, q: 2, decay: 0.04, gain: 0.14 });
    } else {
      noise({ t: 0.01, freq: 3200, to: 1800, q: 0.8, attack: 0.02, decay: 0.12, gain: 0.16 }); // the bag rustles
    }
  },
  // into the bowl, each in its own way (flour, butter, sugar, egg, spices, honey),
  // and the bowl rings softly under it
  ingredient(kind = "") {
    const bowl = (t, gain = 1) => {
      tone(1046, { t, decay: 0.32, gain: 0.035 * gain });
      tone(1662, { t, decay: 0.2, gain: 0.02 * gain });
      tone(2489, { t, decay: 0.12, gain: 0.012 * gain });
      noise({ t, freq: 900, q: 1.6, decay: 0.05, gain: 0.07 * gain });
    };
    // (each a little louder or softer, so they all come out about as loud on a phone)
    const level = { flour: 1.6, butter: 1.6, sugar: 1.9, egg: 1.3, spices: 2.8, honey: 0.8 }[kind] ?? 1;
    louder(level, () => {
      if (kind === "flour") {
        // pfff: a puff of flour
        noise({ freq: 1900, to: 650, q: 0.6, attack: 0.02, decay: 0.45, gain: 0.17 });
        noise({ t: 0.03, type: "highpass", freq: 4800, attack: 0.03, decay: 0.32, gain: 0.03 });
        noise({ type: "lowpass", freq: 700, decay: 0.07, gain: 0.1 });
        bowl(0, 0.6);
      } else if (kind === "butter") {
        // a soft slap
        noise({ freq: 1150, q: 1.2, decay: 0.06, gain: 0.22 });
        tone(440, { to: 230, glide: 0.07, decay: 0.09, gain: 0.12, type: "triangle" });
        noise({ t: 0.035, freq: 1700, to: 900, q: 3, decay: 0.1, gain: 0.05 }); // squish
        bowl(0.01, 0.9);
      } else if (kind === "sugar") {
        // crystals trickling in
        for (let i = 0; i < 18; i++) {
          noise({ t: (i / 18) ** 1.3 * 0.38 + Math.random() * 0.02, freq: 3800 + Math.random() * 3400, q: 4, decay: 0.012, gain: 0.04 + Math.random() * 0.035 });
        }
        noise({ type: "highpass", freq: 3800, attack: 0.04, hold: 0.16, decay: 0.16, gain: 0.03 });
        bowl(0.02, 0.7);
      } else if (kind === "egg") {
        // krak! the shell, and the egg dropping in
        for (const t of [0, 0.045]) noise({ t, freq: 2900, q: 1.5, decay: 0.016, gain: 0.3 });
        for (let i = 0; i < 5; i++) noise({ t: 0.05 + i * 0.012 + Math.random() * 0.008, freq: 3600 + Math.random() * 2000, q: 3, decay: 0.01, gain: 0.07 });
        tone(980, { t: 0.17, to: 520, glide: 0.08, decay: 0.1, gain: 0.13 });
        noise({ t: 0.17, freq: 1200, q: 2, decay: 0.05, gain: 0.06 });
        bowl(0.17, 0.5);
      } else if (kind === "spices") {
        // a few shakes of the shaker, and the spice dust settling
        for (const t of [0, 0.11, 0.22]) {
          noise({ t, type: "highpass", freq: 5000, decay: 0.04, gain: 0.08 });
          noise({ t: t + 0.005, freq: 2600, q: 1, decay: 0.05, gain: 0.045 });
        }
        noise({ t: 0.25, type: "highpass", freq: 6000, attack: 0.05, decay: 0.3, gain: 0.015 });
        bowl(0.05, 0.4);
      } else if (kind === "honey") {
        // a slow, sticky glug, and the last drop
        tone(640, { to: 340, glide: 0.26, attack: 0.03, decay: 0.36, gain: 0.13, vibrato: 4 });
        tone(1280, { to: 680, glide: 0.26, attack: 0.03, decay: 0.24, gain: 0.03, type: "triangle" });
        tone(1150, { t: 0.32, to: 720, glide: 0.05, decay: 0.07, gain: 0.06 });
        bowl(0.05, 0.4);
      } else {
        SFX.plop();
      }
    });
  },
  // stirring with the wooden spoon, a little bit at a time (it's played over and
  // over while she stirs): dry and gritty at first, thick and soft once the dough
  // comes together (thick: 0 to 1)
  stir(thick = 0) {
    const k = Math.max(0, Math.min(1, thick));
    noise({ freq: 1700 + Math.random() * 600, q: 1.1, attack: 0.04, decay: 0.16, gain: 0.03 + 0.012 * (1 - k) }); // the spoon on the bowl
    if (k < 0.5) {
      for (let i = 0; i < 3; i++) noise({ t: Math.random() * 0.15, freq: 3500 + Math.random() * 2500, q: 3, decay: 0.012, gain: 0.032 * (1 - k * 1.6) });
    }
    noise({ freq: 1100 - k * 250 + Math.random() * 120, q: 2 + k * 2, attack: 0.05, decay: 0.2, gain: 0.025 + 0.05 * k }); // the dough
    if (Math.random() < 0.25 + k * 0.4) {
      tone(640 - k * 120, { t: 0.05, to: 470 - k * 50, glide: 0.12, attack: 0.03, decay: 0.12, gain: 0.02 + 0.03 * k, type: "triangle" });
    }
  },
  // the dough comes together into a ball: a soft flomp and two happy notes
  dough() {
    noise({ type: "lowpass", freq: 1100, to: 450, attack: 0.01, decay: 0.24, gain: 0.16 });
    tone(360, { to: 210, glide: 0.1, decay: 0.16, gain: 0.14, type: "triangle" });
    noise({ freq: 800, q: 1.4, decay: 0.07, gain: 0.12 });
    tine(hz("E6"), { t: 0.16, decay: 0.8, gain: 0.07 });
    tine(hz("A6"), { t: 0.28, decay: 1, gain: 0.07 });
  },
  // ---------- her present, back from a won game ----------
  // she taps it open: the paper tearing, a party popper going off as the lid
  // flies, confetti glittering down, and a bright "ta-da" (the confetti bursts
  // at 0.52 s, js/hub.js)
  surprise() {
    for (let i = 0; i < 7; i++) {
      noise({ t: i * 0.05 + Math.random() * 0.02, freq: 2200 + Math.random() * 2800, q: 2.2, decay: 0.05, gain: 0.16 });
    }
    noise({ freq: 900, to: 3200, q: 0.8, attack: 0.28, decay: 0.2, gain: 0.06 }); // building up...
    // pop!
    noise({ t: 0.5, freq: 1500, q: 0.7, decay: 0.06, gain: 0.34 });
    noise({ t: 0.5, type: "highpass", freq: 3200, decay: 0.03, gain: 0.2 });
    tone(760, { t: 0.5, to: 190, glide: 0.07, decay: 0.11, gain: 0.2, type: "triangle" });
    // confetti: glitter, thicker at first, and the paper bits rustling down
    for (let i = 0; i < 26; i++) {
      const t = 0.54 + (i / 26) ** 1.6 * 1.15 + Math.random() * 0.03;
      bell(4200 + Math.random() * 3600, { t, decay: 0.08 + Math.random() * 0.12, gain: 0.012 + Math.random() * 0.014 });
    }
    noise({ t: 0.55, type: "highpass", freq: 4200, attack: 0.06, hold: 0.3, decay: 0.7, gain: 0.025 });
    // ta-da
    ["C5", "E5", "G5", "C6"].forEach((n, i) => tine(hz(n), { t: 0.55 + i * 0.025, decay: 1.4, gain: 0.075 }));
    bell(hz("C7"), { t: 0.66, decay: 0.9, gain: 0.05 });
  },
};

// The everyday sounds come out a little different every time (pitch and level),
// so they never sound copy-pasted when they repeat. Not the notes and chords.
const VARY = new Set([
  "tick", "pop", "tug", "stuck", "land", "rip", "tear", "knock", "whoosh", "mrrp", "purr", "squeak", "shake",
  "plop", "poof", "swish", "roll", "stamp", "scrape", "squeeze", "paper", "click", "scribble", "shutter",
  "dice", "marker", "wipe", "pour", "clack", "flip", "settle", "wrap", "bubble", "hammer", "slide",
  "grab", "ingredient", "stir",
]);

// How loud each sound effect is, so they sit together: measured as a phone
// speaker would play it (renderSfx, below) and set to a level for each kind of sound
// (small sounds a bit under, big moments a bit over). 1 = as made above.
const LEVELS = {
  beep: 0.8, bells: 1.94, blip: 1.73, bubble: 1.67, cabin: 0.87, chime: 0.78, clack: 1.26, click: 1.3,
  clink: 1.13, connect: 0.8, crackle: 1.34, dice: 5.09, ding: 0.63, door: 2.3, drumroll: 0.78,
  fanfare: 0.81, flip: 2.91, fly: 0.46, focus: 2.52, hammer: 2.83, hug: 0.79, knock: 1.29, land: 1.1,
  led: 0.65, marker: 12.8, mrrp: 0.65, nope: 2.54, note: 0.62, paper: 2.91, plop: 0.89, poof: 2.15,
  pop: 0.58, pour: 0.89, printer: 3.73, purr: 1.99, ribbon: 0.82, rip: 2.24, roll: 5.81, sad: 0.89,
  scrape: 1.37, scribble: 10.03, seal: 1.42, shake: 2.91, shutter: 1.39, slide: 3.26, sparkle: 1.15,
  squeak: 1.67, squeeze: 9.72, stamp: 1.26, step: 0.98, stuck: 0.99, swish: 6.32, tear: 2.73, tick: 2.53,
  touchdown: 0.86, tug: 1.23, tweet: 2.99, whoosh: 2.16, wipe: 6.35, wonder: 0.88, wrap: 3.59,
  windup: 1, settle: 3.1,
  grab: 1.2, ingredient: 1.4, stir: 3.2, dough: 1.4, surprise: 1.12,
};

// The music dips for a moment under every sound, except these little ones.
const NO_DIP = new Set(["tick", "bubble", "pour", "focus", "beep", "swish", "grab", "stir"]);

// Little sounds that belong to the very moment of a touch. Before the phone has
// let the page play sound (the first tap), they would only come out late, at the
// end of the touch: those are left out then.
const ONLY_ON_TIME = new Set(["grab", "stir"]);

function dipMusic() {
  if (!music.timer) return;
  const now = ac.currentTime;
  musicDip.gain.cancelScheduledValues(now);
  musicDip.gain.setTargetAtTime(0.6, now, 0.015);
  musicDip.gain.setTargetAtTime(1, now + 0.2, 0.3);
}

/** Puts one sound effect together, through its own level and place left/right. */
function play(name, args, pan = 0, vary = true) {
  const make = SFX[name];
  if (!make) return;
  const varied = vary && VARY.has(name);
  const level = ac.createGain();
  level.gain.value = (LEVELS[name] ?? 1) * (varied ? 10 ** (((Math.random() - 0.5) * 2.4) / 20) : 1);
  if (pan && ac.createStereoPanner) {
    const panner = ac.createStereoPanner();
    panner.pan.value = Math.max(-0.75, Math.min(0.75, pan));
    level.connect(panner);
    panner.connect(sfxBus);
  } else {
    level.connect(sfxBus);
  }
  const before = [callDest, pitch];
  callDest = level;
  pitch = varied ? 1 + (Math.random() - 0.5) * 0.07 : 1;
  try {
    make(...args);
  } finally {
    [callDest, pitch] = before;
  }
}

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

    // the cabin's hiss of air, so a phone speaker hears the plane too
    const air = ac.createBiquadFilter();
    air.type = "bandpass";
    air.frequency.value = 900;
    air.Q.value = 0.5;
    const airAmp = ac.createGain();
    airAmp.gain.value = 0.18;
    rumble.connect(air);
    air.connect(airAmp);
    airAmp.connect(amp);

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
      amp.gain.setTargetAtTime(Math.max(0.0001, level * 0.2), t, k);
      low.frequency.setTargetAtTime(200 + level * 900, t, k);
      air.frequency.setTargetAtTime(700 + level * 900, t, k);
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

function trigger(name, args, pan) {
  if (!ac || !unlocked) return;
  if (ac.state !== "running" && ONLY_ON_TIME.has(name)) return;
  sfxListeners.forEach((fn) => {
    try {
      fn(name, args);
    } catch {
      // the live view never breaks a sound
    }
  });
  if (!soundSettings().sound) return;
  try {
    play(name, args, pan);
    if (!NO_DIP.has(name)) dipMusic();
  } catch {
    // never let a sound break the game
  }
}

/** Play a sound effect by name (see SFX above). Silent until the first tap or when sound is off. */
export function sfx(name, ...args) {
  trigger(name, args, 0);
}

/**
 * The same, coming from where something is on the screen: from the left on
 * the left, from the right on the right (with earphones, or a phone on its side).
 * `where` is an element or an x position on the screen.
 */
export function sfxAt(where, name, ...args) {
  let x = typeof where === "number" ? where : null;
  if (x === null) {
    const box = where?.getBoundingClientRect?.();
    x = box ? box.left + box.width / 2 : innerWidth / 2;
  }
  trigger(name, args, ((x / Math.max(1, innerWidth)) * 2 - 1) * 0.7);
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
//  The fire in the living room: it crackles softly all the time she's in
//  the room (louder as it grows through the evening), under the music.
// ==========================================================================

const fire = {
  level: 0,
  timer: null,
  bed: null,

  set(level) {
    this.level = Math.max(0, Math.min(1, level));
    if (this.bed) this.bed.gain.setTargetAtTime(this.bedLevel(), ac.currentTime, 1.5);
    this.sync();
  },

  bedLevel() {
    return 0.006 + this.level * 0.012;
  },

  sync() {
    const want = Boolean(ac && unlocked && this.level > 0 && soundSettings().sound && !musicHeld && !document.hidden);
    if (want && !this.timer) this.start();
    else if (!want && this.timer) this.stop();
  },

  start() {
    const { amp, nodes } = this.roar(2.5);
    this.bed = amp;
    this.nodes = nodes;
    // and the crackles: little snaps now and then, more of them when it burns
    // brighter (worked out for two moments per wake-up: as lively, half the wake-ups)
    this.timer = setInterval(() => {
      this.tick(0);
      this.tick(0.11);
    }, 220);
  },

  /** the soft roar of the flames: noise, low and breathing */
  roar(fadeIn) {
    const src = ac.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const low = ac.createBiquadFilter();
    low.type = "lowpass";
    low.frequency.value = 650;
    const high = ac.createBiquadFilter();
    high.type = "highpass";
    high.frequency.value = 140;
    const lfo = ac.createOscillator();
    lfo.frequency.value = 0.23;
    const depth = ac.createGain();
    depth.gain.value = 180;
    lfo.connect(depth);
    depth.connect(low.frequency);
    const amp = ac.createGain();
    amp.gain.value = 0;
    amp.gain.setValueAtTime(0.0001, ac.currentTime);
    amp.gain.exponentialRampToValueAtTime(this.bedLevel(), ac.currentTime + fadeIn);
    src.connect(low);
    low.connect(high);
    high.connect(amp);
    amp.connect(ambBus);
    src.start();
    lfo.start();
    return { amp, nodes: [src, lfo] };
  },

  stop() {
    clearInterval(this.timer);
    this.timer = null;
    const amp = this.bed;
    const nodes = this.nodes ?? [];
    this.bed = null;
    if (amp) amp.gain.setTargetAtTime(0.0001, ac.currentTime, 0.3);
    setTimeout(() => {
      for (const node of nodes) {
        try {
          node.stop();
        } catch {
          // already stopped
        }
      }
      amp?.disconnect();
    }, 1500);
  },

  tick(t = 0) {
    const k = this.level;
    if (Math.random() < 0.16 + k * 0.3) {
      const snaps = 1 + Math.floor(Math.random() * (1 + k * 2.5));
      for (let i = 0; i < snaps; i++) {
        noise({
          t: t + Math.random() * 0.1,
          type: "highpass",
          freq: 1600 + Math.random() * 4200,
          decay: 0.005 + Math.random() * 0.018,
          gain: (0.018 + Math.random() * 0.05) * (0.45 + k * 0.55),
          dest: ambBus,
        });
      }
    }
    if (Math.random() < 0.012 + k * 0.012) {
      // a louder pop from a knot in the wood
      noise({ t, freq: 900 + Math.random() * 900, q: 2, decay: 0.03, gain: 0.05 + k * 0.03, dest: ambBus });
      noise({ t, type: "highpass", freq: 3000, decay: 0.012, gain: 0.05, dest: ambBus });
    }
    if (Math.random() < 0.003) {
      // a log settling
      noise({ t, type: "lowpass", freq: 380, attack: 0.02, decay: 0.3, gain: 0.05, dest: ambBus });
      noise({ t, freq: 700, q: 1, attack: 0.02, decay: 0.2, gain: 0.02, dest: ambBus });
    }
  },
};

/** The fire crackling in the living room: level 0 (none) to 1 (roaring). */
export function ambience(name, level) {
  if (name === "fire") fire.set(level);
}

// ==========================================================================
//  Music box
// ==========================================================================

// Notes as "pitch:beats" (a dash is a rest), and one chord per bar
const SONGS = [
  {
    title: "Jingle Bells",
    bpm: 108,
    beats: 4,
    jingle: true, // sleigh bells on every beat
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

// the chords' notes: the root (low), and the other two for the soft chords in between
const CHORDS = {
  C: ["C", "E", "G"], D: ["D", "F#", "A"], E: ["E", "G#", "B"], F: ["F", "A", "C"],
  G: ["G", "B", "D"], A: ["A", "C#", "E"], Am: ["A", "C", "E"],
};

function compile(song) {
  const events = [];
  const shift = 2 ** ((song.transpose ?? 0) / 12);
  const pickup = song.pickup ?? 0;
  let beat = 0;
  for (const token of song.melody.split(/\s+/)) {
    if (!token || token === "|") continue;
    const [name, length] = token.split(":");
    // the first note of a bar is played a little harder, like a real music box's arrangement
    const strong = Math.abs(((beat - pickup) % song.beats + song.beats) % song.beats) < 0.01;
    if (name !== "-") events.push({ beat, freq: hz(name) * shift, kind: "melody", strong });
    beat += Number(length);
  }
  const total = beat;
  song.chords.split(/\s+/).forEach((chord, bar) => {
    const at = pickup + bar * song.beats;
    if (at >= total) return;
    const [root, third, fifth] = (CHORDS[chord] ?? CHORDS.C).map((n) => hz(`${n}4`));
    // keep the chord's notes between C4 and B4, under the tune
    const fit = (f) => (f >= hz("C4") ? f : f * 2);
    events.push({ beat: at, freq: fit(root) / 2, kind: "bass" });
    const pair = [fit(third), fit(fifth)];
    // the soft chord on the off-beats: "oom-pah-pah" in 3, on 2 and 4 in 4, halfway in 6
    const offbeats = song.beats === 3 ? [1, 2] : song.beats === 4 ? [1, 3] : [3];
    for (const o of offbeats) if (at + o < total) events.push({ beat: at + o, freqs: pair, kind: "chord" });
    if (song.jingle) {
      for (let b = 0; b < song.beats; b++) if (at + b < total) events.push({ beat: at + b, kind: "jingle", strong: b % 2 === 1 });
    }
  });
  events.sort((a, b) => a.beat - b.beat);
  return { events, total, secondsPerBeat: 60 / song.bpm };
}

const COMPILED = SONGS.map(compile);

/** One note (or chord, or shake of the sleigh bells) of the music box, at time `at`. */
function playEvent(event, at) {
  const dest = musicBus;
  if (event.kind === "melody") {
    const velocity = (event.strong ? 1.12 : 0.94) * (0.94 + Math.random() * 0.12);
    tine(event.freq, { at: at + (Math.random() - 0.5) * 0.01, decay: 1.7, gain: 0.3 * velocity, dest });
  } else if (event.kind === "bass") {
    tone(event.freq, { at, decay: 1.4, gain: 0.12, dest });
    tine(event.freq * 2, { at, decay: 1.2, gain: 0.07, dest, simple: true });
  } else if (event.kind === "chord") {
    event.freqs.forEach((f, i) => tine(f, { at: at + 0.012 * i, decay: 0.9, gain: 0.055, dest, simple: true }));
  } else if (event.kind === "jingle") {
    const g = event.strong ? 0.016 : 0.009;
    for (const f of [2637, 3520, 4699, 5274]) tone(f * (0.98 + Math.random() * 0.04), { at: at + Math.random() * 0.012, decay: 0.07 + Math.random() * 0.06, gain: g, dest });
    noise({ at, type: "highpass", freq: 6000, decay: 0.05, gain: g * 1.4, dest });
  }
}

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
    // (notes are queued up to half a second ahead, so a few wake-ups a second do)
    this.timer = setInterval(() => this.schedule(), 120);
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
    const horizon = ac.currentTime + 0.45;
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
      if (at > ac.currentTime - 0.05) playEvent(event, at);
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
//  Recording the sounds offline, to measure them (the site itself doesn't use these)
// ==========================================================================

/** Plays one sound effect, at its level, into a silent offline recorder; returns its samples. */
export async function renderSfx(name, args = [], seconds = 3) {
  return renderOffline(seconds, () => play(name, args, 0, false));
}

/** The first `seconds` of carol number `song` (0, 1, 2), at the music's level. */
export async function renderMusic(song = 0, seconds = 12) {
  return renderOffline(seconds, () => {
    const { events, secondsPerBeat } = COMPILED[song];
    const dest = musicBus;
    dest.gain.value = MUSIC_LEVEL;
    for (const event of events) {
      const at = 0.05 + event.beat * secondsPerBeat;
      if (at < seconds - 1) playEvent(event, at);
    }
  });
}

/** `seconds` of the fire at `level`. */
export async function renderFire(level = 0.6, seconds = 8) {
  return renderOffline(seconds, () => {
    const saved = fire.level;
    fire.level = level;
    fire.roar(0.5);
    // its crackles, as if the timer had ticked all along
    for (let t = 0; t < seconds - 0.3; t += 0.11) {
      Object.defineProperty(ac, "currentTime", { value: t, configurable: true });
      fire.tick();
    }
    delete ac.currentTime;
    fire.level = saved;
  });
}

async function renderOffline(seconds, fill) {
  const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const rate = 44100;
  const offline = new Offline(2, Math.ceil(seconds * rate), rate);
  const saved = [ac, sfxBus, musicBus, ambBus, noiseBuf, callDest, pitch];
  try {
    ac = offline;
    sfxBus = offline.createGain();
    sfxBus.gain.value = 0.85;
    sfxBus.connect(offline.destination);
    musicBus = offline.createGain();
    musicBus.connect(offline.destination);
    ambBus = offline.createGain();
    ambBus.connect(offline.destination);
    noiseBuf = makeNoise(2);
    callDest = null;
    pitch = 1;
    fill();
  } finally {
    [ac, sfxBus, musicBus, ambBus, noiseBuf, callDest, pitch] = saved;
  }
  const buffer = await offline.startRendering();
  return [buffer.getChannelData(0), buffer.getChannelData(1)];
}

export function sfxNames() {
  return Object.keys(SFX);
}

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
