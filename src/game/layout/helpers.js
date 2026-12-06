// Furniture is described as plain data ("parts") so the same definition drives
// rendering, collision and navigation without any dependency on Three.js.

export function box(x0, x1, y0, y1, z0, z1, color, opts = {}) {
  return { shape: 'box', x0, x1, y0, y1, z0, z1, color, solid: true, ...opts };
}

/** Box centred on (cx, cz) with footprint w × d, spanning y0..y1. */
export function boxAt(cx, cz, w, d, y0, y1, color, opts = {}) {
  return box(cx - w / 2, cx + w / 2, y0, y1, cz - d / 2, cz + d / 2, color, opts);
}

/** Upright cylinder standing on y, decorative unless opts.solid is set. */
export function cyl(x, y, z, r, h, color, opts = {}) {
  return { shape: 'cyl', x, y, z, r, h, color, solid: false, ...opts };
}

/** Cone standing on y; pass rTop for a truncated cone (lamp shades, pots). */
export function cone(x, y, z, r, h, color, opts = {}) {
  return { shape: 'cone', x, y, z, r, h, color, solid: false, ...opts };
}

/** Sphere centred on (x, y, z); `scale` squashes it into cushions or leaves. */
export function ball(x, y, z, r, color, opts = {}) {
  return { shape: 'sphere', x, y, z, r, color, solid: false, ...opts };
}

export function partBounds(part) {
  if (part.shape === 'box') {
    const { x0, x1, y0, y1, z0, z1 } = part;
    return { x0, x1, y0, y1, z0, z1 };
  }
  if (part.shape === 'sphere') {
    const [sx, sy, sz] = part.scale ?? [1, 1, 1];
    return {
      x0: part.x - part.r * sx,
      x1: part.x + part.r * sx,
      y0: part.y - part.r * sy,
      y1: part.y + part.r * sy,
      z0: part.z - part.r * sz,
      z1: part.z + part.r * sz,
    };
  }
  return {
    x0: part.x - part.r,
    x1: part.x + part.r,
    y0: part.y,
    y1: part.y + part.h,
    z0: part.z - part.r,
    z1: part.z + part.r,
  };
}

/** Litter tray: a shallow plastic tub of litter. Nothing solid, so a cat (or a mouse) walks straight in. */
export function litterTray(cx, cz, w, d, color) {
  const deco = { solid: false };
  const rim = 0.07;
  const wall = 0.025;
  return [
    boxAt(cx, cz, w, d, 0, 0.015, color, deco),
    boxAt(cx, cz, w - wall * 2, d - wall * 2, 0.015, 0.045, '#d9c7a3', { solid: false, mat: 'fabric' }),
    boxAt(cx - w / 2 + wall / 2, cz, wall, d, 0.015, rim, color, deco),
    boxAt(cx + w / 2 - wall / 2, cz, wall, d, 0.015, rim, color, deco),
    boxAt(cx, cz - d / 2 + wall / 2, w, wall, 0.015, rim, color, deco),
    boxAt(cx, cz + d / 2 - wall / 2, w, wall, 0.015, rim, color, deco),
  ];
}

/** Table top on four legs; cats and mice can pass underneath. */
export function table(cx, cz, w, d, topY, color, legColor = color) {
  const thickness = 0.05;
  const leg = 0.07;
  const lx = w / 2 - leg;
  const lz = d / 2 - leg;
  const legs = [
    [-lx, -lz],
    [lx, -lz],
    [-lx, lz],
    [lx, lz],
  ].map(([dx, dz]) => boxAt(cx + dx, cz + dz, leg, leg, 0, topY - thickness, legColor));
  return [boxAt(cx, cz, w, d, topY - thickness, topY, color, { mat: 'wood' }), ...legs];
}

/** Dining chair; `backDir` is the unit z direction (+1 / -1) the back rest sits on. */
export function chair(cx, cz, backDir, color, seatColor) {
  const seat = 0.42;
  const legs = [-1, 1].flatMap((sx) =>
    [-1, 1].map((sz) => boxAt(cx + sx * 0.18, cz + sz * 0.18, 0.05, 0.05, 0, 0.4, color)),
  );
  return [
    boxAt(cx, cz, seat, seat, 0.4, 0.45, seatColor, { mat: 'fabric' }),
    boxAt(cx, cz + backDir * 0.19, seat, 0.05, 0.45, 0.92, color),
    ...legs,
  ];
}

/** Wall-mounted window: glowing pane plus white frame, purely decorative. */
export function windowZ(cx, wallZ, inward, w, y0, y1) {
  const z = wallZ + inward * 0.012;
  const frame = '#fffaf0';
  const bar = 0.06;
  const deco = { solid: false };
  return [
    boxAt(cx, z, w, 0.02, y0, y1, '#bfe6ff', { solid: false, emissive: 0.9 }),
    boxAt(cx, z + inward * 0.012, w + bar * 2, 0.03, y1, y1 + bar, frame, deco),
    boxAt(cx, z + inward * 0.012, w + bar * 2, 0.03, y0 - bar, y0, frame, deco),
    boxAt(cx - w / 2 - bar / 2, z + inward * 0.012, bar, 0.03, y0, y1, frame, deco),
    boxAt(cx + w / 2 + bar / 2, z + inward * 0.012, bar, 0.03, y0, y1, frame, deco),
    boxAt(cx, z + inward * 0.012, bar * 0.7, 0.03, y0, y1, frame, deco),
    // The sill is a real ledge a cat can sit on.
    boxAt(cx, wallZ + inward * 0.15, w + 0.2, 0.3, y0 - bar - 0.04, y0 - bar, frame),
  ];
}

/** Raises parts written at floor level (y = 0) onto another storey. */
export function lift(parts, dy) {
  return parts.map((part) =>
    part.shape === 'box' ? { ...part, y0: part.y0 + dy, y1: part.y1 + dy } : { ...part, y: part.y + dy },
  );
}

/** Mirrors box parts across the x = z diagonal, turning a z-facing fixture into an x-facing one. */
function swapAxes(part) {
  return { ...part, x0: part.z0, x1: part.z1, z0: part.x0, z1: part.x1 };
}

/** Window on a wall that runs along z; `inward` is the unit x direction into the room. */
export function windowX(cz, wallX, inward, w, y0, y1) {
  return windowZ(cz, wallX, inward, w, y0, y1).map(swapAxes);
}

/**
 * A wall with gaps in it. `axis` is the direction the wall runs along ('x' or 'z'); it spans
 * run0..run1 along that axis and across0..across1 through its thickness.
 * openings: [{ a0, a1, top, bottom }] — a doorway reaches the floor, a cat flap sets `bottom`.
 */
export function wallRun(axis, across0, across1, run0, run1, y0, y1, color, openings = [], opts = {}) {
  const piece = (a, b, ya, yb, extra = {}) =>
    axis === 'x'
      ? box(a, b, ya, yb, across0, across1, color, { kind: 'wall', ...opts, ...extra })
      : box(across0, across1, ya, yb, a, b, color, { kind: 'wall', ...opts, ...extra });
  const parts = [];
  let cursor = run0;
  for (const gap of [...openings].sort((a, b) => a.a0 - b.a0)) {
    if (gap.a0 > cursor) parts.push(piece(cursor, gap.a0, y0, y1));
    // Lintels and sills never carry skirting: it would cut across the opening.
    if (gap.top < y1) parts.push(piece(gap.a0, gap.a1, gap.top, y1, { skirt: false }));
    if (gap.bottom !== undefined && gap.bottom > y0) parts.push(piece(gap.a0, gap.a1, y0, gap.bottom, { skirt: false }));
    cursor = gap.a1;
  }
  if (cursor < run1) parts.push(piece(cursor, run1, y0, y1));
  return parts;
}

/** A flight of solid steps. `dir` is +1 / -1 along z; step i (from 1) tops out at y0 + i * rise. */
export function stairsZ(x0, x1, zStart, dir, count, rise, run, y0, color, firstIndex = 1) {
  const steps = [];
  for (let i = 0; i < count; i += 1) {
    const za = zStart + dir * run * i;
    const zb = za + dir * run;
    steps.push(box(x0, x1, y0, y0 + rise * (firstIndex + i), Math.min(za, zb), Math.max(za, zb), color, { kind: 'step' }));
  }
  return steps;
}

/** Collision-only box: keeps the cat inside the world without drawing anything. */
export function barrier(x0, x1, y0, y1, z0, z1) {
  return box(x0, x1, y0, y1, z0, z1, '#000000', { hidden: true, kind: 'barrier' });
}
