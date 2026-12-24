// ==========================================================================
//  One beat for everything that keeps moving in the drawings, on an iPhone.
//
//  There, those animations go in small steps of a tenth of a second instead
//  of on every frame (css/room.css, "On an iPhone: one beat"). Each step
//  makes the phone paint a bit of the room again, and it costs about the same
//  whether one thing moves in it or ten. So they should all step at the same
//  moment, also the ones that start later (a present that turns up, a new
//  house in the village): this moves the start of each one onto the beat.
// ==========================================================================

const BEAT = 100; // ms
const STEPPED = "(-webkit-touch-callout: none) or (-apple-pay-button-style: inherit)";

/** Move one endless animation inside a drawing onto the beat. */
function align(animation) {
  const el = animation.effect?.target;
  if (!(el instanceof SVGElement) || !el.ownerSVGElement) return; // not in a drawing: the graphics chip moves it
  if (typeof animation.startTime !== "number" || animation.effect.getTiming().iterations !== Infinity) return;
  animation.startTime = Math.round(animation.startTime / BEAT) * BEAT;
}

if (globalThis.CSS?.supports?.(STEPPED)) {
  document.getAnimations().forEach(align); // what's moving already
  document.addEventListener(
    "animationstart",
    (event) => {
      if (event.target.getAnimations) event.target.getAnimations().forEach(align);
    },
    { capture: true, passive: true },
  );
}
