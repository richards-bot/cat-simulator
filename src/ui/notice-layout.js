// Where the notification rail goes. Pure geometry, so it is unit-tested; ui/notices.js does the measuring.

export const RAIL = Object.freeze({
  inset: 10,
  gap: 8,
  // Never wider than this, nor than this share of a narrow screen.
  maxWidth: 320,
  widthShare: 0.62,
  // A slot shorter than this cannot hold one readable message.
  minHeight: 96,
  // However much room there is, the rail stops here so the view stays the main thing on screen.
  heightShare: 0.6,
  // Half the side of the square kept clear around the reticle in the middle of the view.
  reticleClearance: 36,
});

/** The square around the centre of the view that notifications keep out of. */
export function reticleZone(viewport) {
  const cx = viewport.width / 2;
  const cy = viewport.height / 2;
  const r = RAIL.reticleClearance;
  return { left: cx - r, right: cx + r, top: cy - r, bottom: cy + r };
}

/**
 * Picks the rail's box: a column down the left edge, in the first gap between the things already
 * on screen that is tall enough to read in (or, failing that, the tallest gap there is).
 *
 * viewport: { width, height }; safe: insets { top, right, bottom, left };
 * obstacles: rects { left, top, right, bottom } of the HUD, the touch controls and the reticle zone;
 * anchor: a rect to sit under and match in width (the score panel, on a phone held sideways).
 * Returns { left, top, width, height } in whole pixels.
 */
export function placeRail({ viewport, safe = {}, obstacles = [], anchor = null }) {
  const { inset, gap, minHeight } = RAIL;
  const left = anchor ? anchor.left : (safe.left ?? 0) + inset;
  const width = anchor ? anchor.right - anchor.left : Math.min(RAIL.maxWidth, viewport.width * RAIL.widthShare);
  const right = left + width;
  const floor = viewport.height - (safe.bottom ?? 0) - inset;

  // Walk down the column, noting each stretch nothing else occupies.
  const inColumn = obstacles
    .filter((rect) => rect.right > left && rect.left < right && rect.bottom > rect.top)
    .sort((a, b) => a.top - b.top);
  const gaps = [];
  let cursor = (safe.top ?? 0) + inset;
  for (const rect of inColumn) {
    if (rect.top - gap > cursor) gaps.push({ top: cursor, bottom: Math.min(floor, rect.top - gap) });
    cursor = Math.max(cursor, rect.bottom + gap);
  }
  if (floor > cursor) gaps.push({ top: cursor, bottom: floor });

  const height = (slot) => slot.bottom - slot.top;
  const roomy = gaps.find((slot) => height(slot) >= minHeight);
  const slot = roomy ?? gaps.reduce((best, candidate) => (!best || height(candidate) > height(best) ? candidate : best), null);
  if (!slot) return { left: Math.round(left), top: Math.round(cursor), width: Math.round(width), height: 0 };
  return {
    left: Math.round(left),
    top: Math.round(slot.top),
    width: Math.round(width),
    height: Math.floor(Math.min(height(slot), viewport.height * RAIL.heightShare)),
  };
}
