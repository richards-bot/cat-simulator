import { RIVAL } from '../game/config.js';

const multiplierText = (award) => (award.multiplier > 1 ? ` ×${award.multiplier}` : '');

/**
 * Maps a game event to player-facing feedback:
 * { popup, tone, toast, sound, vibrate, flash, paws }. Pure, so it is unit-tested.
 */
const DESCRIBERS = {
  jump: () => ({ sound: 'jump' }),
  land: ({ impact }) => (impact > 3 ? { sound: 'land', vibrate: 12 } : {}),
  pounce: () => ({ sound: 'pounce', paws: 'swipe' }),
  eat: ({ food, award }) => ({
    popup: `+${award.points} ${food.emoji} ${food.name}${multiplierText(award)}`,
    tone: 'good',
    sound: 'eat',
    vibrate: 30,
    paws: 'munch',
  }),
  catch: ({ aerial, award }) => ({
    popup: `+${award.points} 🐭 ${aerial ? 'Ambush!' : 'Gotcha!'}${multiplierText(award)}`,
    tone: 'good',
    sound: 'catch',
    vibrate: [20, 30, 40],
  }),
  mouseAlert: () => ({ sound: 'squeak' }),
  rivalEnter: () => ({
    toast: '🚪 Clack! Somebody is squeezing through the cat flap…',
    sound: 'flap',
    vibrate: 40,
  }),
  rivalChoice: () => ({ sound: 'meow' }),
  befriended: ({ award }) => ({
    popup: `+${award.points} 💛 New friend!`,
    tone: 'good',
    toast: `💛 ${RIVAL.name} is your friend — he will hunt mice with you.`,
    sound: 'purr',
    vibrate: [30, 40, 30],
  }),
  fightStart: () => ({
    toast: `⚔️ Fight! Pounce on ${RIVAL.name} ${RIVAL.fightHp} times. When he hisses, get out of the way!`,
    sound: 'hiss',
  }),
  rivalHiss: () => ({ toast: `😾 ${RIVAL.name} is about to lunge — dodge!`, sound: 'hiss' }),
  rivalLunge: () => ({ sound: 'lunge' }),
  rivalHit: ({ hp, award }) => ({
    popup: `+${award.points} 💥 Swipe!${hp > 0 ? ` ${hp} to go` : ''}`,
    tone: 'good',
    sound: 'swipe',
    vibrate: 35,
  }),
  playerHit: ({ lost }) => ({
    popup: lost > 0 ? `−${lost} Ouch!` : 'Ouch!',
    tone: 'bad',
    sound: 'ouch',
    vibrate: [60, 40, 60],
    flash: true,
  }),
  fightWon: ({ award }) => ({
    popup: `+${award.points} 👑 Territory defended!`,
    tone: 'good',
    toast: `👑 ${RIVAL.name} bolts for the cat flap! Double points for ${RIVAL.boostDuration} seconds.`,
    sound: 'fanfare',
    vibrate: [40, 40, 80],
  }),
  fightLost: ({ food }) => ({
    toast: food
      ? `😿 Too slow! ${RIVAL.name} snatched the ${food.name.toLowerCase()} and strutted out.`
      : `😿 Too slow! ${RIVAL.name} got bored and strutted out.`,
    sound: 'lose',
  }),
  rivalGone: () => ({ sound: 'flap' }),
  friendCatch: ({ award }) => ({
    popup: `+${award.points} 🐈 ${RIVAL.name} shared a mouse`,
    tone: 'friend',
    sound: 'squeak',
  }),
  boostEnd: () => ({ toast: 'Double points have worn off.' }),
  goalReached: () => ({
    toast: '🎉 Belly full — goal reached! Keep going for a high score.',
    sound: 'fanfare',
    vibrate: [40, 40, 40, 40, 120],
  }),
  tick: () => ({ sound: 'tick' }),
};

export function describeEvent(event) {
  return DESCRIBERS[event.type]?.(event) ?? {};
}

export function formatTime(seconds) {
  const whole = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

const OUTCOME_LINES = {
  friend: (s) =>
    `You made friends with ${RIVAL.name}. Together you were a proper hunting party — he shared ${s.friendCatches} ${s.friendCatches === 1 ? 'mouse' : 'mice'}.`,
  fightWon: (s) =>
    `You saw ${RIVAL.name} off through the cat flap${s.hitsTaken ? `, taking ${s.hitsTaken} ${s.hitsTaken === 1 ? 'scratch' : 'scratches'} on the way` : ' without a scratch'}.`,
  fightLost: () => `${RIVAL.name} out-waited you and left with your best snack.`,
  fighting: () => `The humans walked in on you and ${RIVAL.name} mid-scrap. Awkward.`,
  none: () => `${RIVAL.name} never got his answer — next time, meet him at the cat flap.`,
};

/** Text for the end-of-round screen. */
export function describeSummary(summary) {
  return {
    heading: summary.goalReached ? 'Belly full — you did it!' : 'The humans are home!',
    verdict: summary.goalReached
      ? `You reached the ${summary.target}-point goal.`
      : `You were ${summary.target - summary.score} points short of the ${summary.target}-point goal.`,
    rank: `${summary.rank.emoji} ${summary.rank.title}`,
    rival: OUTCOME_LINES[summary.rivalOutcome](summary),
  };
}

/** Bearing of a target relative to where the camera faces: 0 = ahead, +π/2 = right. */
export function relativeBearing(player, target) {
  const dx = target.x - player.x;
  const dz = target.z - player.z;
  const forwardX = -Math.sin(player.yaw);
  const forwardZ = -Math.cos(player.yaw);
  return Math.atan2(dx * -forwardZ + dz * forwardX, dx * forwardX + dz * forwardZ);
}

/** The closest uneaten food, described for the scent tracker. */
export function nearestScent(game) {
  const { player } = game;
  let best = null;
  for (const food of game.foods) {
    if (food.eaten) continue;
    const distance = Math.hypot(food.x - player.x, food.z - player.z, food.y - player.y);
    if (!best || distance < best.distance) best = { food, distance };
  }
  if (!best) return null;
  const rise = best.food.y - player.y;
  return { ...best, bearing: relativeBearing(player, best.food), level: rise > 0.3 ? 'up' : rise < -0.3 ? 'down' : 'level' };
}
