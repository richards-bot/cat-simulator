const CRASH_QUIPS = [
  'It was too near the edge. Everyone agrees.',
  'Gravity still works. Good to know.',
  'You watch it all the way down. Fascinating.',
  'The humans will blame the wind.',
];

/** Feedback for knocking things off, scratching and the zoomies; merged into describeEvent(). */
export const MISCHIEF_DESCRIBERS = {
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
};
