import { LITTER } from '../game/config.js';

// What a cat thinks about while it waits, in the order it thinks it.
const GOING_LINES = ['😳 A moment, please…', '😳 Do not look at me.', '😳 Concentrating…'];
const SIZE_QUIPS = [
  { min: 6, text: 'Legendary. It may need its own postcode.' },
  { min: 4, text: 'A personal best.' },
  { min: 0, text: 'A modest but sincere effort.' },
];
const LEFT_QUIPS = [
  'You stroll off and leave it on proud display. The humans will be thrilled.',
  'Burying is for cats with something to hide.',
  'You leave it as a gift. Nobody asked for the gift.',
];
const DIG_QUIPS = ['🐾 Scritch scritch', '🐾 Dig dig dig', '🐾 Rearranging the litter'];

const snackWord = (count) => (count === 1 ? 'snack' : 'snacks');
const sizeQuip = (snacks) => SIZE_QUIPS.find((tier) => snacks >= tier.min).text;

/** Feedback for the litter tray; merged into describeEvent(). */
export const LITTER_DESCRIBERS = {
  natureCalls: ({ spot }) => ({
    toast: `😳 Those snacks have settled. Nature calls — try ${spot.name}: ${spot.hint}.`,
    sound: 'meow',
  }),
  litterStart: () => ({ popup: '😳 A moment, please…', tone: 'friend', sound: 'strain', vibrate: [15, 60, 15, 60, 15] }),
  litterInterrupted: () => ({
    popup: '🙀 Stage fright!',
    tone: 'bad',
    toast: '🙀 Put off at the crucial moment. It will keep — hold still next time.',
  }),
  litterDone: ({ spot, snacks, first, award }) => ({
    popup: `+${award.points} ✨ Business concluded${first ? ' · new spot!' : ''}`,
    tone: 'good',
    toast: `✨ ${sizeQuip(snacks)} ${spot.quip}`,
    sound: 'relief',
    vibrate: [30, 40, 60],
  }),
  litterKick: ({ kicks, total }) => ({
    popup: kicks < total ? `🐾 Kick! ${kicks}/${total}` : undefined,
    tone: 'good',
    sound: 'scratch',
    vibrate: 18,
    paws: 'swipe',
  }),
  litterBuried: ({ award }) => ({
    popup: `+${award.points} 🧹 Buried like a pro`,
    tone: 'good',
    sound: 'discover',
  }),
  litterLeft: ({ spot, count }) => ({
    toast: `🙈 ${LEFT_QUIPS[(count - 1) % LEFT_QUIPS.length]} The ${spot.name} needs a while to air.`,
  }),
  litterZoomies: ({ seconds }) => ({
    popup: '💨 Poo-phoria!',
    tone: 'good',
    toast: `💨 Light as a feather: the post-litter zoomies! Extra speed for ${seconds} seconds.`,
    sound: 'zoom',
    vibrate: [20, 30, 20, 30, 60],
  }),
  allLittered: ({ award }) => ({
    popup: `+${award.points} 🗺️ Territory thoroughly marked!`,
    tone: 'good',
    toast: '🗺️ Every tray and one flower planter. The whole neighbourhood knows who lives here.',
    sound: 'fanfare',
  }),
  litterDig: ({ hint, need }) => ({
    popup: DIG_QUIPS[need % DIG_QUIPS.length],
    tone: 'friend',
    toast: hint ? `🐾 You dig a fine hole and have nothing to put in it. Eat ${need} more ${snackWord(need)} first.` : undefined,
    sound: 'scratch',
    paws: 'swipe',
  }),
};

/** How the action button reads for each litter context: the HUD merges these into its own table. */
export const LITTER_BUTTONS = {
  go: { label: 'Go', icon: '😳' },
  going: { label: 'Wait', icon: '😳' },
  bury: { label: 'Bury', icon: '🐾' },
  dig: { label: 'Dig', icon: '🐾' },
};

/** The action context for a litter option (see litterOption), or null if it has no say here. */
export function litterContext(option) {
  if (!option) return null;
  const target = option.spot.name;
  if (option.kind === 'going') return { kind: 'going', target, seconds: option.seconds };
  if (option.kind === 'bury') return { kind: 'bury', target, kicks: option.kicks };
  if (option.elsewhere) return { kind: option.kind, target, elsewhere: `${option.elsewhere.name}: ${option.elsewhere.hint}` };
  return { kind: option.kind, target };
}

/** The prompt line for a litter context, or undefined for any other kind. */
export function litterPrompt(context, touch) {
  const press = (icon) => (touch ? `Tap ${icon}` : 'Press E');
  if (context.kind === 'go') return `${press('😳')} to do your business in the ${context.target}`;
  if (context.kind === 'bury') return `${press('🐾')} to kick litter over it · ${context.kicks}/${LITTER.buryKicks}`;
  if (context.kind === 'dig') return `${press('🐾')} to dig in the ${context.target}`;
  if (context.kind === 'whiffy' && context.elsewhere) return `😷 Still airing — try ${context.elsewhere}`;
  if (context.kind === 'whiffy') return `😷 The ${context.target} needs a while to air`;
  if (context.kind === 'going') {
    const progress = 1 - context.seconds / LITTER.goTime;
    return GOING_LINES[Math.min(GOING_LINES.length - 1, Math.floor(progress * GOING_LINES.length))];
  }
  return undefined;
}

/** The HUD chip: '' until there is something to do about it. */
export function tummyChip(game) {
  const { tummy } = game.litter;
  if (tummy >= LITTER.bursting) return '😖 Bursting!';
  return tummy >= LITTER.need ? '😳 Nature calls' : '';
}

/** A line for the pause screen once nature has called, or null. */
export function litterProgress(game) {
  const { litter } = game;
  if (litter.tummy < LITTER.need) return null;
  const places = litter.spots.map((spot) => `${spot.name} (${spot.hint})${spot.used ? ' ✓' : ''}`).join(', ');
  return `😳 Nature calls: ${places}. Hold still, then kick litter over it for a bonus.`;
}

/** A line for the end-of-round screen. */
export function litterLine({ litterTrips = 0, litterBuried = 0, litterLeft = 0, litterPending = 0 }) {
  const times = (count) => (count === 1 ? 'once' : `${count} times`);
  if (litterTrips === 0) return 'You held it in all day. Heroic, and slightly worrying.';
  if (litterPending > 0) return `You did your business ${times(litterTrips)}: ${litterBuried} neatly buried, ${litterLeft} left for the humans to find, ${litterPending} still awaiting burial when time ran out.`;
  if (litterLeft === 0) return `You did your business ${times(litterTrips)} and buried every last one. A model citizen.`;
  if (litterBuried === 0) return `You did your business ${times(litterTrips)} and buried none of it. The humans have some discoveries ahead.`;
  return `You did your business ${times(litterTrips)}: ${litterBuried} neatly buried, ${litterLeft} left for the humans to find.`;
}
