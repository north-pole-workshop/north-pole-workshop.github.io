// ==========================================================================
//  Live view: the network bits her phone and the watch page share.
//
//  Two independent routes, so the family view always finds her:
//    1. Direct (PeerJS + WebRTC). PeerJS's free cloud service introduces the
//       two devices; the screen then streams straight from her phone to the
//       laptop (or through a TURN relay when networks are strict).
//    2. The back-up route: free public message brokers (MQTT over a secure
//       WebSocket), used when the direct route doesn't come up. The brokers
//       are public, so everything is encrypted in the browser first and the
//       topic names are scrambled: they only ever pass on gibberish.
//  Both sides try both all the time and use whichever works (direct first).
//
//  The watch page also has a 4-digit code. If the automatic route ever
//  can't find the right laptop, she types the code and both routes use a
//  private channel just for that laptop.
// ==========================================================================

import { config } from "./config.js";

// (EMQX and HiveMQ on their own ports; Eclipse's on 443, the port almost no network blocks)
export const DEFAULT_RELAYS = ["wss://broker.emqx.io:8084/mqtt", "wss://broker.hivemq.com:8884/mqtt", "wss://mqtt.eclipseprojects.io/mqtt"];

/** The room names a watch page may hold: the main one, two spares, and one per code. */
export function watchIds(code = "") {
  const room = config.live.room;
  return [room, `${room}-2`, `${room}-3`, ...(code ? [codeId(code)] : [])];
}

/** The code's own room: not tied to the room name, so it works even if the two pages disagree on that. */
export function codeId(code) {
  return `npw-santa-code-${code}`;
}

export function relayUrls() {
  const list = config.live.relays === undefined ? DEFAULT_RELAYS : config.live.relays;
  return Array.isArray(list) ? list.filter(Boolean) : [];
}

export function randomId(length = 10) {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return [...bytes].map((b) => "abcdefghijkmnpqrstuvwxyz23456789"[b % 32]).join("");
}

// ==========================================================================
//  Direct route: PeerJS options and the STUN/TURN servers
// ==========================================================================

const BUILT_IN_ICE = [
  { urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] },
  { urls: "stun:stun.cloudflare.com:3478" },
  // PeerJS's own free TURN relays (the ones PeerJS uses by default)
  { urls: ["turn:eu-0.turn.peerjs.com:3478", "turn:us-0.turn.peerjs.com:3478"], username: "peerjs", credential: "peerjsp" },
];

const TURN_KEY = "secret-santa-turn";

/** Extra TURN credentials from a TURN service (config.live.turnCredentialsUrl), cached for an hour. */
async function fetchedIce() {
  const url = config.live.turnCredentialsUrl;
  if (!url) return [];
  try {
    const cached = JSON.parse(sessionStorage.getItem(TURN_KEY));
    if (cached?.url === url && Date.now() - cached.t < 60 * 60 * 1000) return cached.servers;
  } catch {
    // fetch them
  }
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const response = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    const servers = await response.json();
    const list = (Array.isArray(servers) ? servers : servers?.iceServers ? [].concat(servers.iceServers) : [])
      .filter((server) => server && (typeof server.urls === "string" || Array.isArray(server.urls)));
    if (list.length) {
      try {
        sessionStorage.setItem(TURN_KEY, JSON.stringify({ t: Date.now(), url, servers: list }));
      } catch {
        // fine
      }
    }
    return list;
  } catch {
    return []; // the built-in ones still work
  }
}

/** Options for new Peer(): the PeerJS service, and every STUN/TURN server we know. */
export async function peerOptions(debug = 0) {
  const extra = Array.isArray(config.live.iceServers) ? config.live.iceServers : [];
  // (iceServersOnly: true uses just config.live.iceServers, e.g. for testing without the internet)
  const builtIn = config.live.iceServersOnly ? [] : BUILT_IN_ICE;
  const iceServers = [...builtIn, ...extra, ...(await fetchedIce())];
  return { debug, ...(config.live.server ?? {}), config: { iceServers } };
}

// ==========================================================================
//  The back-up route: a very small MQTT client (3.1.1, QoS 0) over WebSocket
// ==========================================================================

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function lengthBytes(n) {
  const out = [];
  do {
    let byte = n % 128;
    n = Math.floor(n / 128);
    if (n > 0) byte |= 128;
    out.push(byte);
  } while (n > 0);
  return out;
}

function packet(type, ...parts) {
  const size = parts.reduce((sum, part) => sum + part.length, 0);
  const head = [type, ...lengthBytes(size)];
  const out = new Uint8Array(head.length + size);
  out.set(head, 0);
  let at = head.length;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}

function str(text) {
  const bytes = encoder.encode(text);
  const out = new Uint8Array(bytes.length + 2);
  out[0] = bytes.length >> 8;
  out[1] = bytes.length & 255;
  out.set(bytes, 2);
  return out;
}

const KEEPALIVE = 30; // seconds

export class Mqtt {
  /** url: wss://host:port/path; onMessage(topic, bytes); onState(state) */
  constructor(url, { onMessage, onState } = {}) {
    this.url = url;
    this.onMessage = onMessage;
    this.onState = onState;
    this.state = "down";
    this.topics = new Set();
    this.tries = 0;
    this.packetId = 1;
    this.closed = false;
    this.connect();
  }

  setState(state) {
    if (this.state === state) return;
    this.state = state;
    this.onState?.(state);
  }

  connect() {
    if (this.closed) return;
    clearTimeout(this.retryTimer);
    let ws;
    try {
      ws = new WebSocket(this.url, ["mqtt"]);
    } catch {
      this.later();
      return;
    }
    ws.binaryType = "arraybuffer";
    this.ws = ws;
    this.buffer = new Uint8Array(0);
    this.lastHeard = Date.now();
    // no answer in 8 seconds: try again
    const giveUp = setTimeout(() => this.state !== "up" && ws.close(), 8000);
    ws.onopen = () => {
      const variable = new Uint8Array([0, 4, 77, 81, 84, 84, 4, 2, KEEPALIVE >> 8, KEEPALIVE & 255]);
      ws.send(packet(0x10, variable, str(`npw-${randomId(14)}`)));
    };
    ws.onmessage = (event) => {
      this.lastHeard = Date.now();
      this.feed(new Uint8Array(event.data));
    };
    ws.onclose = () => {
      clearTimeout(giveUp);
      clearInterval(this.pinger);
      if (this.ws !== ws) return;
      this.ws = null;
      this.setState("down");
      this.later();
    };
    ws.onerror = () => {
      try {
        ws.close();
      } catch {
        // already closing
      }
    };
  }

  /** Back online (or back in the tab): try again now instead of waiting out the pause. */
  kick() {
    if (this.closed || this.state === "up") return;
    if (this.ws && this.ws.readyState <= 1) return; // already on its way
    this.tries = 0;
    this.connect();
  }

  later() {
    if (this.closed) return;
    const wait = [1000, 2000, 4000, 7000, 12000][Math.min(this.tries, 4)];
    this.tries += 1;
    this.retryTimer = setTimeout(() => this.connect(), wait);
  }

  /** Bytes from the WebSocket: cut them into MQTT packets (one message can hold several, or half of one). */
  feed(bytes) {
    const joined = new Uint8Array(this.buffer.length + bytes.length);
    joined.set(this.buffer, 0);
    joined.set(bytes, this.buffer.length);
    let at = 0;
    while (joined.length - at >= 2) {
      let size = 0;
      let multiplier = 1;
      let i = at + 1;
      let complete = false;
      for (; i < joined.length && i < at + 5; i++) {
        size += (joined[i] & 127) * multiplier;
        multiplier *= 128;
        if (!(joined[i] & 128)) {
          complete = true;
          break;
        }
      }
      if (!complete) break;
      const start = i + 1;
      if (joined.length < start + size) break;
      this.handle(joined[at], joined.subarray(start, start + size));
      at = start + size;
    }
    this.buffer = joined.slice(at);
  }

  handle(first, body) {
    const type = first >> 4;
    if (type === 2) {
      // CONNACK
      if (body[1] !== 0) return this.ws?.close();
      this.tries = 0;
      this.setState("up");
      for (const topic of this.topics) this.sendSubscribe(topic);
      clearInterval(this.pinger);
      this.pinger = setInterval(() => {
        if (Date.now() - this.lastHeard > (KEEPALIVE + 15) * 1000) return this.ws?.close(); // gone quiet
        this.raw(new Uint8Array([0xc0, 0]));
      }, (KEEPALIVE / 2) * 1000);
    } else if (type === 3) {
      // PUBLISH
      const qos = (first >> 1) & 3;
      const length = (body[0] << 8) | body[1];
      const topic = decoder.decode(body.subarray(2, 2 + length));
      let at = 2 + length;
      if (qos > 0) {
        const id = body.subarray(at, at + 2);
        at += 2;
        if (qos === 1) this.raw(new Uint8Array([0x40, 2, id[0], id[1]])); // PUBACK
      }
      this.onMessage?.(topic, body.slice(at));
    }
    // SUBACK, PINGRESP: nothing to do (lastHeard already moved)
  }

  raw(bytes) {
    try {
      if (this.ws?.readyState === 1) {
        this.ws.send(bytes);
        return true;
      }
    } catch {
      // closing
    }
    return false;
  }

  sendSubscribe(topic) {
    const id = (this.packetId = (this.packetId % 65000) + 1);
    this.raw(packet(0x82, new Uint8Array([id >> 8, id & 255]), str(topic), new Uint8Array([0])));
  }

  subscribe(topic) {
    this.topics.add(topic);
    if (this.state === "up") this.sendSubscribe(topic);
  }

  publish(topic, bytes) {
    if (this.state !== "up") return false;
    return this.raw(packet(0x30, str(topic), bytes));
  }

  get buffered() {
    return this.ws?.bufferedAmount ?? 0;
  }

  close() {
    this.closed = true;
    clearTimeout(this.retryTimer);
    clearInterval(this.pinger);
    try {
      this.raw(new Uint8Array([0xe0, 0]));
      this.ws?.close();
    } catch {
      // gone
    }
    this.ws = null;
    this.setState("down");
  }
}

// ==========================================================================
//  The back-up route's rooms: encrypted channels over every broker at once
// ==========================================================================

async function sha256(text) {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(text)));
}

const hex = (bytes) => [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");

export function relayPossible() {
  return Boolean(globalThis.crypto?.subtle && globalThis.WebSocket && relayUrls().length);
}

/**
 * One connection to each broker, shared by any number of channels.
 *   const hub = createRelayHub();
 *   const ch = await hub.channel({ code: "" });   // the main room; or a code's own channel
 *   ch.listen("p", (message, broker) => ...);       // "p": from her phone, "w": from the watch page
 *   ch.send("w", { ... }, broker);                  // broker: an index, or leave out for all of them
 */
export function createRelayHub({ onChange } = {}) {
  const listeners = new Map(); // topic -> fn(bytes, broker)
  const clients = relayUrls().map((url, index) => new Mqtt(url, {
    onMessage: (topic, bytes) => listeners.get(topic)?.(bytes, index),
    onState: () => onChange?.(),
  }));

  return {
    clients,
    up: () => clients.filter((c) => c.state === "up").length,
    isUp: (index) => clients[index]?.state === "up",
    close: () => clients.forEach((c) => c.close()),
    kick: () => clients.forEach((c) => c.kick()),

    async channel({ code = "" } = {}) {
      // the main channel belongs to the room name; a code's channel only to the code
      const room = code ? "code" : config.live.room;
      const key = await crypto.subtle.importKey("raw", await sha256(`secret-santa-live|key|${room}|${code}`), "AES-GCM", false, ["encrypt", "decrypt"]);
      const base = `npw/${hex(await sha256(`secret-santa-live|topic|${room}|${code}`)).slice(0, 28)}`;
      let sending = Promise.resolve();
      const opened = new Map(); // per broker: decrypting in order

      return {
        code,
        listen(kind, fn) {
          const topic = `${base}/${kind}`;
          listeners.set(topic, (bytes, broker) => {
            const chain = (opened.get(broker) ?? Promise.resolve())
              .then(async () => {
                const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes.subarray(0, 12) }, key, bytes.subarray(12));
                fn(JSON.parse(decoder.decode(plain)), broker);
              })
              .catch(() => {}); // not ours, or garbled: ignore
            opened.set(broker, chain);
          });
          clients.forEach((c) => c.subscribe(topic));
        },
        /** Encrypt and publish (in the order called). Resolves true if at least one broker took it. */
        send(kind, message, broker = null) {
          const topic = `${base}/${kind}`;
          sending = sending.then(async () => {
            const iv = crypto.getRandomValues(new Uint8Array(12));
            const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, encoder.encode(JSON.stringify(message))));
            const bytes = new Uint8Array(12 + sealed.length);
            bytes.set(iv, 0);
            bytes.set(sealed, 12);
            const targets = broker === null ? clients : [clients[broker]].filter(Boolean);
            return targets.map((c) => c.publish(topic, bytes)).some(Boolean);
          }).catch(() => false);
          return sending;
        },
        buffered(broker) {
          return clients[broker]?.buffered ?? 0;
        },
      };
    },
  };
}
