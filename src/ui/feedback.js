import { GARY, NAP, PUZZLE, RIVAL, SCRATCH } from '../game/config.js';
import { findEdibleFood } from '../game/game-state.js';
import { garyOption } from '../game/gary.js';
import { mischiefOption } from '../game/mischief.js';
import { currentSpot } from '../game/naps.js';
import { mugInReach, mugOrder } from '../game/puzzles/mugs.js';

const PUZZLE_TITLES = { dot: 'Red dot', mugs: 'Knock it off', melody: 'Meow-sic', yarn: 'Yarn' };
const PUZZLE_TOASTS = {
  dot: '🔴 The red dot slipped in through the upstairs cat flap and vanished. Follow it in and explore!',
  mugs: '☕ Three mugs, three crashes, in exactly the order you were told not to. Purrfect.',
  melody: '🎹 Note-perfect! The dance mat plays you a little fanfare.',
  yarn: '🧶 Nothing but net: the yarn is back in the knitting basket.',
};
const ZONE_TOASTS = {
  yard: '🌳 The back yard! The stairs along the far wall lead up to the neighbours\u2019 cat flap.',
  upper: '🏠 The upstairs flat: more snacks, more mice, puzzles and odd places to sleep.',
  home: '🏡 Home again.',
};
const FLOP_QUIPS = [
  `🙃 Over he goes! ${GARY.name} lies on his back, paws in the air, entirely unbothered.`,
  `🙃 ${GARY.name} rolls over with all the dignity of a dropped loaf.`,
  `🙃 Belly up again. ${GARY.name} considers getting up. ${GARY.name} decides against it, for now.`,
  `🙃 ${GARY.name} would like it noted that he was already lying down.`,
  '🙃 He may actually be enjoying this.',
];
const CRASH_QUIPS = [
  'It was too near the edge. Everyone agrees.',
  'Gravity still works. Good to know.',
  'You watch it all the way down. Fascinating.',
  'The humans will blame the wind.',
];
const orderText = (order) => order.map((mug) => `${mug.emoji} ${mug.color}`).join(' → ');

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
  flapPass: () => ({ sound: 'flap', vibrate: 15 }),
  zoneEnter: ({ zone, first, award }) => ({
    popup: first ? `+${award.points} 🧭 New territory!` : undefined,
    tone: 'good',
    toast: first || zone === 'home' ? ZONE_TOASTS[zone] : undefined,
    sound: zone === 'yard' ? 'birds' : first ? 'discover' : undefined,
  }),
  spotFound: ({ spot, award }) => ({
    popup: `+${award.points} ${spot.emoji} Found: ${spot.name}`,
    tone: 'good',
    sound: 'discover',
    vibrate: 20,
  }),
  napStart: () => ({ sound: 'snooze' }),
  napInterrupted: () => ({ popup: 'Nap cut short', tone: 'bad' }),
  napDone: ({ spot, repeat, award, count, total }) => {
    if (award) {
      return {
        popup: `+${award.points} 💤 Napped: ${spot.name}`,
        tone: 'good',
        toast: `💤 ${count} of ${total} nap spots slept in.`,
        sound: 'purr',
        vibrate: [30, 40, 30],
      };
    }
    return {
      toast: repeat
        ? `😴 Lovely — but you have already napped in the ${spot.name}. Find somewhere new.`
        : '😴 A nice doze, but nothing special about this spot. Look for somewhere unusual.',
    };
  },
  allNapped: ({ award }) => ({
    popup: `+${award.points} 👑 Slept everywhere!`,
    tone: 'good',
    toast: '👑 Every nap spot slept in. Champion napper.',
    sound: 'fanfare',
  }),
  dotCaught: ({ step, total, award, next }) => ({
    popup: `+${award.points} 🔴 Got it! ${step}/${total}`,
    tone: 'good',
    toast: next ? `🔴 The dot skipped away — now it is ${next.where}.` : undefined,
    sound: 'blip',
    vibrate: 20,
  }),
  noteRead: ({ order }) => ({
    toast: `📝 Note on the fridge: “Do NOT let the cat knock the mugs off — especially not ${orderText(order)}!”`,
    sound: 'click',
  }),
  mugKnocked: ({ mug, progress, total, award }) => ({
    popup: `${award ? `+${award.points} ` : ''}${mug.emoji} Crash! ${progress}/${total}`,
    tone: 'good',
    sound: 'smash',
    vibrate: 30,
  }),
  mugWrong: ({ noteRead }) => ({
    popup: '☕ Wrong mug!',
    tone: 'bad',
    toast: noteRead
      ? '☕ The mugs wobble back into place. Check the order on the note.'
      : '☕ The mugs wobble back into place. Is there a note about them somewhere in this kitchen?',
    sound: 'buzz',
  }),
  melodyNote: ({ pad }) => ({ sound: `note${pad.index}` }),
  melodyReady: () => ({ toast: '🎹 Your turn — step on the pads in the same order.' }),
  melodyWrong: () => ({ popup: '🎹 Wrong pad!', tone: 'bad', toast: '🎹 Not quite. Watch the mat play it again…', sound: 'buzz' }),
  yarnReset: () => ({ toast: '🧶 The yarn rolled back out into the open.', sound: 'click' }),
  puzzleSolved: ({ id, award, count, total }) => ({
    popup: `+${award.points} 🧩 ${PUZZLE_TITLES[id]} solved! ${count}/${total}`,
    tone: 'good',
    toast: PUZZLE_TOASTS[id],
    sound: 'fanfare',
    vibrate: [40, 40, 80],
  }),
  allPuzzles: ({ award }) => ({ popup: `+${award.points} 🧠 Every puzzle solved!`, tone: 'good' }),
  garyMet: () => ({
    toast: `🐈 This is ${GARY.name}. ${GARY.name} lives here and has not moved since Tuesday. Far too lazy to fight — but he likes a gentle nudge, and he loves a present.`,
    sound: 'meow',
  }),
  garyFlop: ({ count, award }) => ({
    popup: award ? `+${award.points} 🙃 Flop! Belly up` : '🙃 Flop!',
    tone: 'friend',
    toast: FLOP_QUIPS[(count - 1) % FLOP_QUIPS.length],
    sound: 'purr',
    vibrate: 25,
  }),
  giftPicked: ({ gift }) => ({
    popup: `${gift.emoji} Picked up: ${gift.name}`,
    tone: 'good',
    toast: `🎁 You are carrying the ${gift.name}. ${GARY.name}, upstairs in the small bedroom, would love it.`,
    sound: 'click',
    vibrate: 20,
  }),
  giftGiven: ({ gift, award, count, total }) => ({
    popup: `+${award.points} ${gift.emoji} Gift for ${GARY.name}! ${count}/${total}`,
    tone: 'friend',
    toast: `💝 ${gift.thanks}`,
    sound: 'purr',
    vibrate: [30, 40, 30],
  }),
  allGifts: ({ award }) => ({
    popup: `+${award.points} 💝 ${GARY.name}\u2019s favourite visitor!`,
    tone: 'friend',
    toast: `💝 ${GARY.name} has everything a cat could want. He gives you one very slow blink — the highest honour there is.`,
    sound: 'fanfare',
  }),
  itemKnocked: ({ item, award, count, total }) => ({
    popup: `+${award.points} ${item.emoji} Knocked off: ${item.name} ${count}/${total}`,
    tone: 'good',
    toast: count === 1 ? `🐾 ${CRASH_QUIPS[0]} ${total - 1} more things are sitting too near an edge.` : `🐾 ${CRASH_QUIPS[(count - 1) % CRASH_QUIPS.length]}`,
    sound: 'smash',
    vibrate: 30,
    paws: 'swipe',
  }),
  allKnocked: ({ award }) => ({
    popup: `+${award.points} 😼 Nothing left on a ledge!`,
    tone: 'good',
    toast: '😼 Every last thing is on the floor, where it belongs. Agent of chaos.',
    sound: 'fanfare',
  }),
  scratch: ({ strokes, total }) => ({
    popup: strokes < total ? `🐾 Scratch! ${strokes}/${total}` : undefined,
    tone: 'good',
    sound: 'scratch',
    vibrate: 18,
    paws: 'swipe',
  }),
  zoomies: ({ post, award, seconds }) => ({
    popup: award ? `+${award.points} 💨 Zoomies!` : '💨 Zoomies!',
    tone: 'good',
    toast: `💨 Claws sharp after the ${post.name} — you have the zoomies! Extra speed for ${seconds} seconds.`,
    sound: 'zoom',
    vibrate: [20, 30, 20, 30, 60],
  }),
  zoomiesEnd: () => ({ toast: '😮‍💨 The zoomies have passed. Dignity restored.' }),
  giftDropped: ({ gift }) => ({
    popup: 'Dropped the gift!',
    tone: 'bad',
    toast: `😿 You dropped the ${gift.name}. It is back where you found it.`,
  }),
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

/**
 * What the action control would do right now, for the on-screen prompt and the touch buttons:
 * { kind: 'eat' | 'bat' | 'give' | 'pickup' | 'nudge' | 'knock' | 'scratch' | 'napping' | 'nap' | 'pounce', target, seconds }.
 */
export function actionContext(game) {
  if (game.naps.active) return { kind: 'napping', seconds: Math.max(0, game.naps.active.timer) };
  const food = findEdibleFood(game);
  if (food) return { kind: 'eat', target: food.name.toLowerCase() };
  const mug = mugInReach(game.puzzles.mugs, game.player);
  if (mug) return { kind: 'bat', target: `${mug.color} mug` };
  const gary = garyOption(game);
  if (gary) return { kind: gary.kind, target: gary.gift?.name ?? GARY.name };
  const mischief = mischiefOption(game);
  if (mischief?.kind === 'knock') return { kind: 'knock', target: mischief.item.name };
  if (mischief) return { kind: 'scratch', target: mischief.post.name, strokes: mischief.post.strokes };
  const spot = currentSpot(game);
  if (spot && !spot.napped) return { kind: 'nap', target: spot.name };
  return { kind: 'pounce' };
}

/** The line shown for an action context. `touch` picks the wording for buttons rather than keys. */
export function promptText(context, touch) {
  if (context.kind === 'eat') return touch ? `Tap 🍽️ to eat the ${context.target}` : `Press E to eat the ${context.target}`;
  if (context.kind === 'bat') return touch ? `Tap 🐾 to bat the ${context.target}` : `Press E to bat the ${context.target}`;
  if (context.kind === 'pickup') return `${touch ? 'Tap 🎁' : 'Press E'} to pick up the ${context.target}`;
  if (context.kind === 'give') return `${touch ? 'Tap 🎁' : 'Press E'} to give ${GARY.name} the ${context.target}`;
  if (context.kind === 'nudge') return `${touch ? 'Tap 🐾' : 'Press E'} to give ${context.target} a gentle nudge`;
  if (context.kind === 'knock') return `${touch ? 'Tap 🐾' : 'Press E'} to knock the ${context.target} off`;
  if (context.kind === 'scratch') return `${touch ? 'Tap 🐾' : 'Press E'} to scratch the ${context.target} · ${context.strokes}/${SCRATCH.strokes}`;
  if (context.kind === 'nap') return touch ? `Tap 💤 to nap in the ${context.target}` : `Press Q to nap in the ${context.target}`;
  if (context.kind === 'napping') return `💤 Napping… ${Math.ceil(context.seconds)}`;
  return '';
}

const sameStorey = (player, y) => Math.abs(player.y - y) < 1.6;
const within = (player, point, radius) => Math.hypot(player.x - point.x, player.z - point.z) < radius;
const storeyHint = (rise) => (rise > 1 ? ' ⬆ upstairs' : rise < -1 ? ' ⬇ downstairs' : '');

/** Carrying a present outranks everything; otherwise Gary only gets a mention when the cat is with him. */
function garyHint(game) {
  const { player, gary } = game;
  if (gary.carrying) {
    const distance = Math.max(1, Math.round(Math.hypot(gary.x - player.x, gary.z - player.z, gary.y - player.y)));
    return { text: `🎁 Take the ${gary.carrying.name} to ${GARY.name} · ${distance} m${storeyHint(gary.y - player.y)}`, target: gary };
  }
  if (gary.given < gary.gifts.length && sameStorey(player, gary.y) && within(player, gary, GARY.meetRadius)) {
    return { text: `🎁 ${GARY.name} has ${gary.given}/${gary.gifts.length} presents` };
  }
  return null;
}

/** With the red dot caught, the quest line points at the nearest thing still waiting to be knocked off. */
function mischiefHint(game) {
  const { player } = game;
  let best = null;
  for (const item of game.mischief.items) {
    if (item.down) continue;
    const distance = Math.hypot(item.x - player.x, item.z - player.z, item.y - player.y);
    if (!best || distance < best.distance) best = { item, distance };
  }
  if (!best) return null;
  const { item, distance } = best;
  return { text: `🐾 Knock off the ${item.name} · ${Math.max(1, Math.round(distance))} m${storeyHint(item.y - player.y)}`, target: item };
}

/**
 * The puzzle the cat is at, described for the HUD: { text, target } where `target` (if set) is
 * a point for the compass arrow. Falls back to the red dot, which is always worth chasing, and
 * after that to whatever is left to knock off a ledge.
 */
export function questHint(game) {
  const { player, puzzles } = game;
  const { dot, mugs, melody, yarn } = puzzles;
  const gary = garyHint(game);
  if (gary) return gary;
  if (!melody.solved && sameStorey(player, melody.y) && within(player, melody, PUZZLE.melody.nearRadius)) {
    if (melody.phase === 'input') {
      const dots = '●'.repeat(melody.progress) + '○'.repeat(melody.sequence.length - melody.progress);
      return { text: `🎹 Copy the tune ${dots}` };
    }
    return { text: '🎹 Watch the mat…' };
  }
  if (!mugs.solved && sameStorey(player, mugs.note.y + 0.5) && within(player, mugs.mugs[1], 2.6)) {
    return { text: mugs.noteRead ? `☕ Knock off ${orderText(mugOrder(mugs))} · ${mugs.progress}/${mugs.mugs.length}` : '☕ Mugs… and a note on the fridge' };
  }
  const { bounds } = yarn;
  const inRoom = player.x > bounds.x0 && player.x < bounds.x1 && player.z > bounds.z0 && player.z < bounds.z1;
  if (!yarn.solved && inRoom && sameStorey(player, yarn.y)) return { text: '🧶 Roll the yarn into the basket', target: yarn };
  if (!dot.solved) {
    const distance = Math.max(1, Math.round(Math.hypot(dot.x - player.x, dot.z - player.z, dot.y - player.y)));
    const rise = dot.y - player.y;
    return { text: `🔴 Red dot · ${distance} m${storeyHint(rise)}`, target: dot };
  }
  return mischiefHint(game);
}

/** Lines for the pause screen: where things stand and what is left to look for. */
export function describeProgress(game) {
  const { dot, mugs, melody, yarn } = game.puzzles;
  const lines = [];
  if (!dot.solved) lines.push(`🔴 Red dot: pounce on it — it is ${dot.trail[dot.index].where}.`);
  if (!mugs.solved) lines.push(mugs.noteRead ? `☕ Mugs: knock them off in the order ${orderText(mugOrder(mugs))}.` : '☕ Mugs: upstairs kitchen worktop. Read the note on the fridge first.');
  if (!melody.solved) lines.push('🎹 Dance mat: upstairs, in the big bedroom at the end of the hallway.');
  if (!yarn.solved) lines.push('🧶 Yarn: upstairs living room. Roll it into the knitting basket.');
  const waiting = game.naps.spots.filter((spot) => spot.found && !spot.napped).map((spot) => spot.name);
  if (waiting.length) lines.push(`💤 Found but not slept in: ${waiting.join(', ')}.`);
  const hidden = game.naps.spots.filter((spot) => !spot.found).length;
  if (hidden) lines.push(`✦ ${hidden} nap ${hidden === 1 ? 'spot' : 'spots'} still to find — watch for a twinkle. Each pays once to find (+${NAP.findPoints}) and once to nap in.`);
  const { gary } = game;
  const wanted = gary.gifts.filter((gift) => gift.state !== 'given');
  if (wanted.length) {
    const places = wanted.map((gift) => `${gift.emoji} ${gift.name} (${gift.hint})`).join(', ');
    lines.push(`🎁 ${GARY.name}, upstairs in the small bedroom, has ${gary.given}/${gary.gifts.length} presents. Carry him: ${places}.`);
  }
  const standing = game.mischief.items.filter((item) => !item.down);
  if (standing.length) {
    lines.push(`🐾 Too near an edge (${game.mischief.knocked}/${game.mischief.items.length} knocked off): ${standing.map((item) => `${item.emoji} ${item.name} (${item.hint})`).join(', ')}. Jump up beside one and bat it.`);
  }
  const unscratched = game.mischief.posts.filter((post) => !post.paid);
  if (unscratched.length) {
    lines.push(`💨 Scratch for the zoomies (${SCRATCH.strokes} rakes, extra speed): ${unscratched.map((post) => `${post.name} (${post.hint})`).join(', ')}.`);
  }
  return {
    heading: `🧩 ${game.stats.puzzlesSolved}/4 puzzles · 💤 ${game.stats.napsTaken}/${game.naps.spots.length} naps`,
    lines,
  };
}

function garyLine({ giftsGiven = 0, giftsTotal, garyFlops = 0 }) {
  const rolls = garyFlops === 1 ? 'once' : `${garyFlops} times`;
  if (giftsGiven === giftsTotal) return `${GARY.name} got all ${giftsTotal} presents and has named you his favourite visitor.`;
  if (giftsGiven > 0) return `You brought ${GARY.name} ${giftsGiven} of ${giftsTotal} presents${garyFlops ? ` and rolled him over ${rolls}` : ''}.`;
  if (garyFlops > 0) return `You rolled ${GARY.name} over ${rolls} and brought him nothing. He forgives you.`;
  return `${GARY.name}, upstairs, slept through the whole day. Next time, take him a present.`;
}

/** Text for the end-of-round screen. */
export function describeSummary(summary) {
  return {
    heading: summary.goalReached ? 'Belly full — you did it!' : 'The humans are home!',
    verdict: summary.goalReached
      ? `You reached the ${summary.target}-point goal.`
      : `You were ${summary.target - summary.score} points short of the ${summary.target}-point goal.`,
    rank: `${summary.rank.emoji} ${summary.rank.title}`,
    rival: OUTCOME_LINES[summary.rivalOutcome](summary),
    gary: garyLine(summary),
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
