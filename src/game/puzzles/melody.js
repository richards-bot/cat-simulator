import { PUZZLE } from '../config.js';
import { awardFlat } from '../scoring.js';

const RULES = PUZZLE.melody;
const PAD_HEIGHT_TOLERANCE = 0.1;

function randomTune(padCount, rng) {
  const tune = [];
  while (tune.length < RULES.length) {
    const pad = rng.int(padCount);
    // No pad twice running: a note is played by stepping ONTO a pad.
    if (pad !== tune[tune.length - 1]) tune.push(pad);
  }
  return tune;
}

/**
 * "Meow-sic": a toy dance mat plays a short tune by lighting its pads, then the cat has to step
 * on the pads in the same order. A wrong step and the mat plays the tune again.
 */
export function createMelody(layout, rng) {
  return {
    id: 'melody',
    x: layout.x,
    y: layout.y,
    z: layout.z,
    size: layout.size,
    pads: layout.pads.map((pad, index) => ({ ...pad, index, x: layout.x + pad.dx, z: layout.z + pad.dz })),
    sequence: randomTune(layout.pads.length, rng),
    phase: 'idle',
    timer: 0,
    demoIndex: 0,
    progress: 0,
    standing: null,
    idle: 0,
    wasNear: false,
    solved: false,
  };
}

/** Index of the pad under the cat's paws, or null. */
export function padUnder(melody, player) {
  if (!player.onGround || Math.abs(player.y - melody.y) > PAD_HEIGHT_TOLERANCE) return null;
  const half = melody.size / 2;
  const pad = melody.pads.find((candidate) => Math.abs(player.x - candidate.x) <= half && Math.abs(player.z - candidate.z) <= half);
  return pad ? pad.index : null;
}

function startDemo(melody, delay) {
  melody.phase = 'demo';
  melody.timer = delay;
  melody.demoIndex = 0;
  melody.progress = 0;
}

function playDemo(melody, dt, events) {
  melody.timer -= dt;
  if (melody.timer > 0) return;
  if (melody.demoIndex < melody.sequence.length) {
    const pad = melody.pads[melody.sequence[melody.demoIndex]];
    melody.demoIndex += 1;
    melody.timer = RULES.noteGap;
    events.push({ type: 'melodyNote', pad, demo: true });
    return;
  }
  melody.phase = 'input';
  melody.idle = 0;
  events.push({ type: 'melodyReady', length: melody.sequence.length });
}

function stepOn(melody, pad, g, events) {
  melody.idle = 0;
  if (pad.index !== melody.sequence[melody.progress]) {
    events.push({ type: 'melodyWrong', pad });
    startDemo(melody, RULES.retryDelay);
    return;
  }
  melody.progress += 1;
  events.push({ type: 'melodyNote', pad, demo: false, progress: melody.progress, total: melody.sequence.length });
  if (melody.progress < melody.sequence.length) return;
  melody.solved = true;
  melody.phase = 'done';
  events.push({ type: 'puzzleSolved', id: 'melody', award: awardFlat(g.score, RULES.donePoints) });
}

export function updateMelody(melody, g, dt, events) {
  if (melody.solved) return;
  const { player } = g;
  const near =
    Math.hypot(player.x - melody.x, player.z - melody.z) < RULES.nearRadius && Math.abs(player.y - melody.y) < 1.5;
  // The mat wakes up whenever the cat wanders over, and goes quiet when it leaves.
  if (near && !melody.wasNear && melody.phase !== 'demo') startDemo(melody, RULES.leadIn);
  if (!near && melody.wasNear) melody.phase = 'idle';
  melody.wasNear = near;

  const under = padUnder(melody, player);
  const steppedOn = under !== null && under !== melody.standing ? melody.pads[under] : null;
  melody.standing = under;

  if (melody.phase === 'demo') playDemo(melody, dt, events);
  else if (melody.phase === 'input') {
    if (steppedOn) stepOn(melody, steppedOn, g, events);
    else {
      melody.idle += dt;
      if (melody.idle > RULES.idleReplay) startDemo(melody, 0);
    }
  }
}
