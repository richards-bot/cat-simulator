import { PLAYER } from '../../src/game/config.js';
import { DEAD_ZONE, LOOK_SENSITIVITY, SPRINT_THRESHOLD, STICK_RADIUS, readStick } from '../../src/input/touch.js';

/**
 * How a pair of thumbs walks the cat to a point, kept free of any browser so the same decisions
 * can be driven through real touch events (tests/scenarios/touch-walker.js) and through
 * updateGame() with deliberately slow hands (tests/unit/touch-route.test.js).
 *
 * The hands may be arbitrarily late: on a busy machine several frames of game time pass between
 * seeing the cat and the next touch event landing. So nothing here is decided while the cat is
 * moving. It stops, looks, turns on the spot, walks one straight stride and stops again, and a
 * point only counts as reached once the cat is standing still inside its radius.
 */
export const TOUCH_ROUTE = Object.freeze({
  radius: 0.25,
  aligned: 0.02,
  maxTurn: 100 * LOOK_SENSITIVITY,
  // Far from the point the stick is pushed right over (a run) and let go well short of it.
  runBeyond: 3,
  runStopShort: 2,
  // Closer in, speed falls with the distance left, so being late costs less the nearer the cat is.
  gain: 1.2,
  walkPush: Math.floor(STICK_RADIUS * (SPRINT_THRESHOLD - 0.04)),
  creepPush: Math.ceil(STICK_RADIUS * DEAD_ZONE * 1.1),
  runPush: 70,
  // The last stride is let go as the cat enters the circle, leaving most of its width to stop in.
  letGoInside: 0.8,
  // However early the stick must be let go, a stride still asks for this much ground first.
  leastStride: 0.02,
  // Game seconds, not wall-clock: a slow machine runs the game slowly too.
  stallAfter: 0.6,
  legSeconds: 45,
  maxTurns: 40,
});

const wrapAngle = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));

/** How far a point is from the cat, and how far the cat must turn (left positive) to face it. */
export function bearingTo(player, point) {
  const dx = point.x - player.x;
  const dz = point.z - player.z;
  return { distance: Math.hypot(dx, dz), error: wrapAngle(Math.atan2(-dx, -dz) - player.yaw) };
}

/** Remembers where the cat has just been, so a failed walk can say how it went wrong. */
export function createTrail(limit = 40, spacing = 0.25) {
  const points = [];
  return {
    add({ x, y, z }) {
      const last = points[points.length - 1];
      if (last && Math.hypot(x - last.x, y - last.y, z - last.z) < spacing) return;
      points.push({ x, y, z });
      if (points.length > limit) points.shift();
    },
    text: () => points.map(({ x, y, z }) => `(${x.toFixed(2)}, ${y.toFixed(2)}, ${z.toFixed(2)})`).join(' '),
  };
}

/** How fast the cat goes with the stick pushed forward this many pixels. */
export function speedOfPush(pixels) {
  const { moveZ, sprint } = readStick(0, -Math.min(1, pixels / STICK_RADIUS));
  return sprint ? PLAYER.sprintSpeed : moveZ * PLAYER.walkSpeed;
}

/**
 * One straight stride: how far to push the stick (pixels) and how near the point to let it go.
 * `late` is how many game seconds the hands have been seen to take to let go; the stick is let go
 * that much travel early, the way a player on a laggy phone learns to.
 */
export function planStride(distance, radius = TOUCH_ROUTE.radius, late = 0) {
  const { runBeyond, runStopShort, runPush, gain, walkPush, creepPush, letGoInside, leastStride } = TOUCH_ROUTE;
  const running = distance > runBeyond;
  const eased = Math.round(((gain * distance) / PLAYER.walkSpeed) * STICK_RADIUS);
  const push = running ? runPush : Math.max(creepPush, Math.min(walkPush, eased));
  const stopAt = running ? runStopShort : distance / 2;
  // The last stride aims for the middle of the circle rather than its near edge.
  const lastStride = stopAt < radius * letGoInside;
  const stopWithin = lastStride ? Math.max(radius * letGoInside, speedOfPush(push) * late) : stopAt + speedOfPush(push) * late;
  return { push, stopWithin: Math.min(stopWithin, Math.max(radius * letGoInside, distance - leastStride)) };
}

/** What to watch for during a stride towards `point`, starting from where the cat stands now. */
export function watchStride(cat, point, stopWithin) {
  return { x: point.x, z: point.z, stopWithin, stallAfter: TOUCH_ROUTE.stallAfter, closest: bearingTo(cat, point).distance, closestAt: cat.elapsed };
}

/**
 * Whether a stride is over: 'near' the point, 'passed' it, or 'stalled' against something for a
 * while (in game time). Returns null while the cat is still closing in. It runs once per frame,
 * inside the page for the browser scenarios, so it must not use anything outside its arguments.
 */
export function strideProgress(watch, cat) {
  const distance = Math.hypot(watch.x - cat.x, watch.z - cat.z);
  if (distance <= watch.stopWithin) return 'near';
  if (distance > watch.closest + 0.05) return 'passed';
  if (distance < watch.closest - 0.01) {
    watch.closest = distance;
    watch.closestAt = cat.elapsed;
  }
  return cat.elapsed - watch.closestAt > watch.stallAfter ? 'stalled' : null;
}

/** Turns on the spot until the cat faces the point; resolves with the cat as last seen. */
async function face(hands, cat, point) {
  let seen = cat;
  for (let turns = 0; turns < TOUCH_ROUTE.maxTurns; turns += 1) {
    const { error } = bearingTo(seen, point);
    if (Math.abs(error) <= TOUCH_ROUTE.aligned) return seen;
    seen = await hands.turn(Math.max(-TOUCH_ROUTE.maxTurn, Math.min(TOUCH_ROUTE.maxTurn, error)));
  }
  throw new Error(`Could not turn to face ${point.x}, ${point.z}`);
}

/**
 * Walks the cat to a point and returns it standing still there: { x, y, z, yaw, elapsed, late }.
 * point: { x, z, radius? }. hands: { settle(), turn(radians), stride(plan, watch) } where
 * settle() lets go of the stick and resolves with the cat once it is at rest (`late` being the
 * longest, in game seconds, the stick has yet stayed pushed after a stride was over), turn() resolves with
 * the cat once the game has taken the turn in, and stride() pushes the stick until strideProgress
 * says the stride is over.
 */
export async function walkTo(hands, point, trail = createTrail()) {
  const radius = point.radius ?? TOUCH_ROUTE.radius;
  let deadline = null;
  for (;;) {
    const cat = await hands.settle();
    trail.add(cat);
    deadline ??= cat.elapsed + TOUCH_ROUTE.legSeconds;
    const { distance } = bearingTo(cat, point);
    if (distance < radius) return cat;
    if (cat.elapsed > deadline) throw new Error(`Stuck walking to ${point.x}, ${point.z}. Path: ${trail.text()}`);
    // Watched from after the turn, so time spent turning is not mistaken for a stalled stride.
    const facing = await face(hands, cat, point);
    const plan = planStride(distance, radius, cat.late);
    await hands.stride(plan, watchStride(facing, point, plan.stopWithin));
  }
}
