import { MISCHIEF, SCRATCH, ZOOMIES } from './config.js';
import { awardFlat } from './scoring.js';

/**
 * Cat mischief: things to bat off the edge they were left on, and posts to scratch. Each thing
 * falls (and pays) once. A post takes a few rakes; finishing one sets off the zoomies, pays the
 * first time, and then needs a rest before it will do it again.
 */
export function createMischief(knockSpots, scratchSpots) {
  return {
    items: knockSpots.map((spot) => ({ ...spot, down: false })),
    knocked: 0,
    posts: scratchSpots.map((spot) => ({ ...spot, strokes: 0, cooldown: 0, paid: false })),
  };
}

function nearest(player, things, reach, heightTolerance, usable) {
  let best = null;
  let bestDistance = reach;
  for (const thing of things) {
    if (!usable(thing) || Math.abs(thing.y - player.y) > heightTolerance) continue;
    const distance = Math.hypot(thing.x - player.x, thing.z - player.z);
    if (distance <= bestDistance) {
      bestDistance = distance;
      best = thing;
    }
  }
  return best;
}

const mouseNearby = (g) =>
  g.mice.some((mouse) => Math.abs(mouse.y - g.player.y) < 1 && Math.hypot(mouse.x - g.player.x, mouse.z - g.player.z) < SCRATCH.huntRadius);

/**
 * What the action control would do with the mischief in reach, or null:
 * { kind: 'knock', item } | { kind: 'scratch', post }.
 */
export function mischiefOption(g) {
  const { player, mischief } = g;
  // Paws on the surface, and never during the fight: every press then has to stay a pounce.
  if (!player.onGround || g.rival.state === 'fight') return null;
  const item = nearest(player, mischief.items, MISCHIEF.reach, MISCHIEF.heightTolerance, (thing) => !thing.down);
  if (item) return { kind: 'knock', item };
  // Mid-zoomies the paws are busy, a freshly raked post is left alone, and a mouse comes first.
  if (g.zoomies > 0 || mouseNearby(g)) return null;
  const post = nearest(player, mischief.posts, SCRATCH.reach, SCRATCH.heightTolerance, (thing) => thing.cooldown <= 0);
  return post ? { kind: 'scratch', post } : null;
}

function knock(g, item, events) {
  const { mischief } = g;
  item.down = true;
  mischief.knocked += 1;
  g.stats.knockedOff = mischief.knocked;
  const total = mischief.items.length;
  events.push({ type: 'itemKnocked', item, award: awardFlat(g.score, MISCHIEF.points), count: mischief.knocked, total });
  if (mischief.knocked === total) events.push({ type: 'allKnocked', award: awardFlat(g.score, MISCHIEF.allKnockedBonus) });
}

function scratch(g, post, events) {
  post.strokes += 1;
  events.push({ type: 'scratch', post, strokes: post.strokes, total: SCRATCH.strokes });
  if (post.strokes < SCRATCH.strokes) return;
  post.strokes = 0;
  post.cooldown = SCRATCH.cooldown;
  const award = post.paid ? null : awardFlat(g.score, SCRATCH.points);
  post.paid = true;
  g.zoomies = ZOOMIES.duration;
  g.stats.zoomies += 1;
  events.push({ type: 'zoomies', post, award, seconds: ZOOMIES.duration });
}

/** Lets mischief use the action button before it becomes a pounce. Returns true if it did. */
export function mischiefAction(g, events) {
  const option = mischiefOption(g);
  if (!option) return false;
  if (option.kind === 'knock') knock(g, option.item, events);
  else scratch(g, option.post, events);
  return true;
}

export function updateMischief(g, dt, events) {
  for (const post of g.mischief.posts) post.cooldown = Math.max(0, post.cooldown - dt);
  if (g.zoomies <= 0) return;
  g.zoomies = Math.max(0, g.zoomies - dt);
  if (g.zoomies === 0) events.push({ type: 'zoomiesEnd' });
}
