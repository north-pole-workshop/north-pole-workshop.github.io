// ==========================================================================
//  Playing her screen back at her pace (the watch page uses this).
//
//  Every event from her phone carries her phone's clock. Messages take a
//  varying time to get here (wifi, 4G, a relay server), so drawing each one
//  the moment it arrives looks jerky: three changes at once, then nothing.
//  Instead each event gets a play time on this laptop's clock:
//
//      her time  +  the difference between the clocks  +  a small margin
//
//  The difference between the clocks is the smallest (arrival - her time)
//  seen lately: the trip of a message that didn't have to wait. The margin
//  covers the usual waiting on top of that; it grows when messages arrive
//  unevenly and slowly shrinks again when the connection is steady. Play
//  times never go backwards, so changes always happen in her order.
// ==========================================================================

export function createPlayout({
  minMargin = 140,      // never closer than this (ms)
  maxMargin = 1600,     // never further behind than this
  startMargin = 300,
  window = 20000,       // look at the last 20 seconds of messages
  now = () => Date.now(),
} = {}) {
  let samples = [];      // [arrival, delay] of small messages
  let margin = startMargin;
  let lastAdjust = 0;
  let last = -Infinity;  // the latest play time handed out

  /** A small message sent at `herTime` (her clock) arrived just now. */
  function sample(herTime, arrival = now()) {
    if (!Number.isFinite(herTime)) return;
    samples.push([arrival, arrival - herTime]);
    if (samples[0][0] < arrival - window) {
      const cutoff = arrival - window;
      samples = samples.filter((s) => s[0] >= cutoff);
    }
    if (arrival - lastAdjust >= 250) adjust(arrival);
  }

  // the clock difference plus the quickest trip
  function base() {
    let min = Infinity;
    for (const s of samples) if (s[1] < min) min = s[1];
    return min;
  }

  // how much later than the quickest trip most messages arrive (90th percentile)
  function spread() {
    if (samples.length < 6) return startMargin - 80;
    const b = base();
    const extra = samples.map((s) => s[1] - b).sort((x, y) => x - y);
    return extra[Math.floor(extra.length * 0.9)];
  }

  // move the margin towards what the connection needs: up quickly, down gently
  function adjust(t) {
    const target = Math.min(maxMargin, Math.max(minMargin, spread() + 80));
    const dt = lastAdjust ? Math.min(2000, t - lastAdjust) : 0;
    lastAdjust = t;
    if (target > margin) margin = Math.min(target, margin + dt * 0.8 + 40);
    else margin = Math.max(target, margin - dt * 0.06);
  }

  /** When to show something she did at `herTime` (her clock), on this laptop's clock. */
  function playAt(herTime) {
    const b = base();
    const at = Number.isFinite(b) ? herTime + b + margin : now() + margin;
    last = Math.max(last, at);
    return last;
  }

  return {
    sample,
    playAt,
    /** The current safety margin (ms): how far behind the quickest delivery the laptop plays. */
    margin: () => margin,
    reset() {
      samples = [];
      margin = startMargin;
      lastAdjust = 0;
      last = -Infinity;
    },
  };
}
