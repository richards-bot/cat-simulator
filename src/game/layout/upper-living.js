import { ball, boxAt, chair, cone, cyl, table } from './helpers.js';

// Upstairs living room, written at floor level (y = 0). Coming in through the door in the south
// wall, heading north: L-shaped sofa on the left, bookshelf and TV ahead on the north wall,
// dining table and French windows further round to the left.
const SOFA = '#b5533c';
const SOFA_LIGHT = '#c9644c';
const OAK = '#b98552';
const WALNUT = '#5b3a29';
const DECO = { solid: false };
const SOFT = { mat: 'fabric' };

function lSofa() {
  return [
    // Long side against the south wall, facing the TV.
    boxAt(-15.3, -2.83, 2.6, 0.95, 0, 0.42, SOFA, SOFT),
    boxAt(-15.3, -2.47, 2.6, 0.24, 0.42, 0.9, SOFA_LIGHT, SOFT),
    boxAt(-14.11, -2.83, 0.22, 0.95, 0.42, 0.65, SOFA_LIGHT, SOFT),
    boxAt(-14.9, -2.95, 1.3, 0.7, 0.42, 0.49, SOFA_LIGHT, SOFT),
    // Chaise running north from the west end.
    boxAt(-16.12, -4.1, 0.95, 1.6, 0, 0.42, SOFA, SOFT),
    boxAt(-16.48, -3.63, 0.24, 2.55, 0.42, 0.9, SOFA_LIGHT, SOFT),
    boxAt(-16.0, -3.9, 0.7, 1.9, 0.42, 0.49, SOFA_LIGHT, SOFT),
    ball(-15.9, 0.68, -2.72, 0.2, '#f2c14e', { scale: [1, 0.9, 0.5], ...SOFT }),
    ball(-14.5, 0.68, -2.72, 0.2, '#3f8f8c', { scale: [1, 0.9, 0.5], ...SOFT }),
  ];
}

function tvWall() {
  const spines = ['#d1495b', '#edae49', '#00798c', '#30638e', '#7b5ea7', '#5c946e', '#f28f3b'];
  const cx = -14.95;
  const frontZ = -7.24;
  const books = [];
  [0.12, 0.55, 0.98, 1.41].forEach((shelfY, row) => {
    let x = cx - 0.42;
    let i = row * 5 + 2;
    while (x < cx + 0.38) {
      const width = 0.05 + ((i * 7) % 4) * 0.012;
      const height = 0.22 + ((i * 5) % 5) * 0.028;
      books.push(boxAt(x + width / 2, frontZ + 0.005, width, 0.03, shelfY, shelfY + height, spines[i % spines.length], DECO));
      x += width + 0.008;
      i += 1;
    }
  });
  return [
    boxAt(cx, -7.42, 1.0, 0.36, 0, 1.8, '#6b4226', { mat: 'wood' }),
    boxAt(cx, frontZ + 0.002, 0.9, 0.01, 0.08, 1.74, '#3d2616', DECO),
    ...books,
    boxAt(-13.5, -7.34, 1.6, 0.45, 0, 0.5, WALNUT, { mat: 'wood' }),
    boxAt(-13.5, -7.4, 0.3, 0.12, 0.5, 0.58, '#22232a', DECO),
    boxAt(-13.5, -7.4, 1.3, 0.06, 0.56, 1.3, '#18181d'),
    boxAt(-13.5, -7.365, 1.22, 0.012, 0.6, 1.26, '#6fb6a3', { solid: false, emissive: 0.7 }),
  ];
}

// French windows fill the west end of the north wall; low sun pours through onto the floor.
function frenchWindows() {
  const z = -7.59;
  const frame = '#fffaf0';
  return [
    boxAt(-16.7, z, 1.7, 0.02, 0.08, 2.1, '#cfeeff', { solid: false, emissive: 0.95 }),
    boxAt(-16.7, z + 0.012, 1.86, 0.03, 2.1, 2.18, frame, DECO),
    boxAt(-16.7, z + 0.012, 1.86, 0.03, 0, 0.08, frame, DECO),
    boxAt(-17.59, z + 0.012, 0.08, 0.03, 0.08, 2.1, frame, DECO),
    boxAt(-15.81, z + 0.012, 0.08, 0.03, 0.08, 2.1, frame, DECO),
    boxAt(-16.7, z + 0.012, 0.07, 0.03, 0.08, 2.1, frame, DECO),
    boxAt(-16.7, z + 0.012, 1.7, 0.03, 1.05, 1.1, frame, DECO),
    ball(-16.62, 1.0, z + 0.04, 0.025, '#f2c14e', { solid: false, mat: 'metal' }),
    // Curtains tied back either side.
    boxAt(-17.72, z + 0.05, 0.18, 0.08, 0.1, 2.25, '#e8b96a', { solid: false, ...SOFT }),
    boxAt(-15.68, z + 0.05, 0.18, 0.08, 0.1, 2.25, '#e8b96a', { solid: false, ...SOFT }),
  ];
}

function dining() {
  return [
    ...table(-17.0, -5.4, 1.2, 0.8, 0.75, '#c99a66', '#8a5a3b'),
    ...chair(-17.0, -6.12, -1, '#8a5a3b', '#3f8f8c'),
    boxAt(-16.05, -5.4, 0.36, 0.36, 0, 0.45, '#8a5a3b', { mat: 'wood' }),
    cyl(-17.3, 0.75, -5.25, 0.06, 0.2, '#8fd3d6', { solid: true }),
    ball(-17.3, 1.02, -5.25, 0.08, '#f2c14e', { solid: false, ...SOFT }),
    ball(-17.24, 1.06, -5.3, 0.07, '#e84a8a', { solid: false, ...SOFT }),
  ];
}

function bitsAndBobs() {
  return [
    boxAt(-13.9, -4.9, 3.4, 2.6, 0, 0.012, '#30638e', { solid: false, ...SOFT }),
    boxAt(-13.9, -4.9, 3.0, 2.2, 0.012, 0.018, '#e9d8b4', { solid: false, ...SOFT }),
    ...table(-14.4, -4.5, 0.9, 0.5, 0.4, OAK, WALNUT),
    boxAt(-14.55, -4.45, 0.24, 0.17, 0.4, 0.43, '#d1495b', DECO),
    // Knitting basket: where the yarn belongs.
    cyl(-15.05, 0, -3.85, 0.3, 0.05, '#c9a36b', SOFT),
    cyl(-15.05, 0.05, -3.85, 0.3, 0.012, '#8a6a42', SOFT),
    ball(-15.22, 0.1, -3.98, 0.07, '#5c946e', { solid: false, ...SOFT }),
    // Floor lamp in the corner and a pot plant by the door.
    cyl(-12.2, 0, -7.2, 0.16, 0.03, '#2b2d33'),
    boxAt(-12.2, -7.2, 0.05, 0.05, 0.03, 1.5, '#2b2d33'),
    cone(-12.2, 1.45, -7.2, 0.22, 0.28, '#ffe9b8', { rTop: 0.12, emissive: 0.8 }),
    cone(-12.05, 0, -2.75, 0.15, 0.34, '#7b5ea7', { rTop: 0.2, solid: true }),
    ball(-12.05, 0.62, -2.75, 0.26, '#3c8d5a', { solid: false, ...SOFT, scale: [1, 1.2, 1] }),
    ball(-12.14, 0.9, -2.68, 0.17, '#4fa56c', { solid: false, ...SOFT, scale: [1, 1.3, 1] }),
    // Pictures on the east wall.
    boxAt(-11.81, -4.2, 0.02, 0.8, 1.3, 1.9, '#fffaf0', DECO),
    boxAt(-11.82, -4.2, 0.02, 0.7, 1.35, 1.85, '#e8705f', DECO),
    boxAt(-11.81, -5.6, 0.02, 0.5, 1.4, 1.9, '#fffaf0', DECO),
    boxAt(-11.82, -5.6, 0.02, 0.4, 1.45, 1.85, '#6c8ebf', DECO),
  ];
}

export const upperLivingParts = [...lSofa(), ...tvWall(), ...frenchWindows(), ...dining(), ...bitsAndBobs()];
