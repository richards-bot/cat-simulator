import { ball, boxAt, cone, cyl, litterTray, table, windowZ } from './helpers.js';

const SOFA = '#3f8f8c';
const SOFA_DARK = '#347876';
const WALNUT = '#5b3a29';
const OAK = '#b98552';
const SISAL = '#d8c3a5';
const PLUSH = '#f4ede0';
const DECO = { solid: false };

function sofa() {
  return [
    boxAt(-3, 2.6, 2.3, 0.95, 0, 0.42, SOFA_DARK, { mat: 'fabric' }),
    boxAt(-3, 3.0, 2.3, 0.25, 0.42, 0.9, SOFA, { mat: 'fabric' }),
    boxAt(-4.04, 2.6, 0.22, 0.95, 0.42, 0.65, SOFA, { mat: 'fabric' }),
    boxAt(-1.96, 2.6, 0.22, 0.95, 0.42, 0.65, SOFA, { mat: 'fabric' }),
    boxAt(-3.47, 2.5, 0.9, 0.7, 0.42, 0.49, SOFA, { mat: 'fabric' }),
    boxAt(-2.53, 2.5, 0.9, 0.7, 0.42, 0.49, SOFA, { mat: 'fabric' }),
    ball(-3.7, 0.66, 2.78, 0.2, '#f2b84b', { scale: [1, 0.9, 0.5], mat: 'fabric' }),
    ball(-2.3, 0.66, 2.78, 0.2, '#e8705f', { scale: [1, 0.9, 0.5], mat: 'fabric' }),
  ];
}

function armchair() {
  const color = '#e0a458';
  return [
    boxAt(-5.7, 2.3, 0.9, 0.9, 0, 0.42, '#c98d45', { mat: 'fabric' }),
    boxAt(-6.05, 2.3, 0.2, 0.9, 0.42, 0.95, color, { mat: 'fabric' }),
    boxAt(-5.6, 1.94, 0.7, 0.18, 0.42, 0.62, color, { mat: 'fabric' }),
    boxAt(-5.6, 2.66, 0.7, 0.18, 0.42, 0.62, color, { mat: 'fabric' }),
  ];
}

function tvCorner() {
  return [
    boxAt(-3, -4.72, 1.8, 0.45, 0, 0.5, WALNUT, { mat: 'wood' }),
    boxAt(-3.45, -4.49, 0.8, 0.012, 0.06, 0.44, '#6d4735', DECO),
    boxAt(-2.55, -4.49, 0.8, 0.012, 0.06, 0.44, '#6d4735', DECO),
    boxAt(-3, -4.74, 0.3, 0.12, 0.5, 0.58, '#22232a', DECO),
    boxAt(-3, -4.74, 1.35, 0.06, 0.56, 1.34, '#18181d'),
    boxAt(-3, -4.705, 1.27, 0.012, 0.6, 1.3, '#4c7fd0', { solid: false, emissive: 0.7 }),
  ];
}

function bookshelf() {
  const cx = -5.9;
  const frontZ = -4.64;
  const spines = ['#d1495b', '#edae49', '#00798c', '#30638e', '#7b5ea7', '#5c946e', '#f28f3b'];
  const books = [];
  [0.12, 0.55, 0.98, 1.41].forEach((shelfY, row) => {
    let x = cx - 0.42;
    let i = row * 3;
    while (x < cx + 0.38) {
      const width = 0.05 + ((i * 7) % 4) * 0.012;
      const height = 0.24 + ((i * 5) % 5) * 0.025;
      books.push(boxAt(x + width / 2, frontZ + 0.005, width, 0.03, shelfY, shelfY + height, spines[i % spines.length], DECO));
      x += width + 0.008;
      i += 1;
    }
  });
  return [
    boxAt(cx, -4.82, 1.0, 0.36, 0, 1.8, '#6b4226', { mat: 'wood' }),
    boxAt(cx, frontZ + 0.002, 0.9, 0.01, 0.08, 1.74, '#3d2616', DECO),
    ...books,
  ];
}

// Three staggered platforms spiral up to the bookshelf top.
function catTree() {
  return [
    boxAt(-4.6, -4.5, 0.75, 0.9, 0, 0.05, PLUSH, { mat: 'fabric' }),
    boxAt(-4.85, -4.5, 0.12, 0.12, 0.05, 1.45, SISAL, { mat: 'fabric' }),
    boxAt(-4.6, -4.27, 0.5, 0.45, 0.44, 0.49, PLUSH, { mat: 'fabric' }),
    boxAt(-4.6, -4.73, 0.5, 0.45, 0.91, 0.96, PLUSH, { mat: 'fabric' }),
    boxAt(-5.12, -4.73, 0.52, 0.45, 1.4, 1.45, PLUSH, { mat: 'fabric' }),
    boxAt(-4.38, -4.27, 0.06, 0.06, 0.05, 0.44, SISAL, { mat: 'fabric' }),
    boxAt(-4.38, -4.9, 0.06, 0.06, 0.05, 0.91, SISAL, { mat: 'fabric' }),
    ball(-4.42, 0.36, -4.1, 0.05, '#e8705f', DECO),
  ];
}

// The back door onto the yard. The cat flap in it is a real hole through the wall (see index.js).
function frontDoor() {
  const x = -6.985;
  return [
    boxAt(x, 0, 0.03, 0.95, 0.46, 2.05, '#2f6f73', DECO),
    boxAt(x, -0.36, 0.03, 0.22, 0, 0.46, '#2f6f73', DECO),
    boxAt(x, 0.36, 0.03, 0.22, 0, 0.46, '#2f6f73', DECO),
    boxAt(x + 0.01, 0, 0.03, 0.7, 1.15, 1.85, '#3b8589', DECO),
    boxAt(x + 0.01, 0, 0.03, 0.7, 0.6, 1.05, '#3b8589', DECO),
    ball(x + 0.05, 1.0, 0.36, 0.04, '#f2c14e', { solid: false, mat: 'metal' }),
    // A chunky frame so the flap reads from across the room.
    boxAt(x + 0.024, 0, 0.03, 0.6, 0.46, 0.51, '#f4ede0', DECO),
    boxAt(x + 0.024, -0.275, 0.03, 0.05, 0, 0.51, '#f4ede0', DECO),
    boxAt(x + 0.024, 0.275, 0.03, 0.05, 0, 0.51, '#f4ede0', DECO),
    boxAt(-6.45, 0, 0.6, 0.9, 0, 0.012, '#8d6b4a', { solid: false, mat: 'fabric' }),
  ];
}

// If I fits, I sits: an open-topped delivery box by the south wall.
function cardboardBox() {
  const card = '#c9a36b';
  return [
    boxAt(-0.9, 4.4, 0.6, 0.5, 0, 0.03, card),
    boxAt(-1.185, 4.4, 0.03, 0.5, 0.03, 0.3, card),
    boxAt(-0.615, 4.4, 0.03, 0.5, 0.03, 0.3, card),
    boxAt(-0.9, 4.165, 0.6, 0.03, 0.03, 0.3, card),
    boxAt(-0.9, 4.635, 0.6, 0.03, 0.03, 0.3, card),
    boxAt(-0.9, 4.13, 0.6, 0.1, 0.28, 0.3, '#b98f58', DECO),
    boxAt(-0.9, 4.149, 0.2, 0.004, 0.12, 0.2, '#8a6a42', DECO),
  ];
}

function lamps() {
  return [
    boxAt(-1.45, 2.6, 0.45, 0.45, 0, 0.5, OAK, { mat: 'wood' }),
    cyl(-1.45, 0.5, 2.6, 0.035, 0.22, '#f2c14e', { mat: 'metal' }),
    cone(-1.45, 0.7, 2.6, 0.16, 0.2, '#fff1c9', { rTop: 0.09, emissive: 0.8 }),
    cyl(0.45, 0, 4.5, 0.16, 0.03, '#2b2d33'),
    boxAt(0.45, 4.5, 0.05, 0.05, 0.03, 1.5, '#2b2d33'),
    cone(0.45, 1.45, 4.5, 0.22, 0.28, '#ffe9b8', { rTop: 0.12, emissive: 0.8 }),
  ];
}

function plant() {
  const leaf = { solid: false, mat: 'fabric' };
  return [
    cone(-6.5, 0, 4.45, 0.17, 0.38, '#c8553d', { rTop: 0.22, solid: true }),
    ball(-6.5, 0.75, 4.45, 0.3, '#3c8d5a', { ...leaf, scale: [1, 1.2, 1] }),
    ball(-6.36, 1.05, 4.36, 0.2, '#4fa56c', { ...leaf, scale: [1, 1.3, 1] }),
    ball(-6.62, 1.0, 4.56, 0.18, '#2f7a4b', { ...leaf, scale: [1, 1.3, 1] }),
  ];
}

function rugAndToys() {
  return [
    boxAt(-3, 0.6, 3.6, 2.5, 0, 0.012, '#c8553d', { solid: false, mat: 'fabric' }),
    boxAt(-3, 0.6, 3.2, 2.1, 0.012, 0.018, '#f2d0a4', { solid: false, mat: 'fabric' }),
    boxAt(-3, 0.6, 2.6, 1.5, 0.018, 0.022, '#e58b6b', { solid: false, mat: 'fabric' }),
    ball(-1.2, 0.07, -1.2, 0.07, '#e84a8a', { solid: false, mat: 'fabric' }),
    ball(-4.9, 0.05, 0.2, 0.05, '#4c7fd0', DECO),
    // Framed pictures on the north wall.
    boxAt(-0.8, -4.985, 0.6, 0.02, 1.3, 1.75, '#fffaf0', DECO),
    boxAt(-0.8, -4.975, 0.5, 0.02, 1.35, 1.7, '#f2b84b', DECO),
    boxAt(-1.7, -4.985, 0.4, 0.02, 1.45, 1.95, '#fffaf0', DECO),
    boxAt(-1.7, -4.975, 0.3, 0.02, 1.5, 1.9, '#7b5ea7', DECO),
  ];
}

export const livingRoomParts = [
  ...rugAndToys(),
  ...sofa(),
  ...armchair(),
  ...table(-3, 0.6, 1.1, 0.6, 0.42, OAK, WALNUT),
  ...tvCorner(),
  ...bookshelf(),
  ...catTree(),
  ...frontDoor(),
  ...cardboardBox(),
  ...lamps(),
  ...plant(),
  // The litter tray, tucked in the corner by the bookshelf with its scoop.
  ...litterTray(-6.55, -3.6, 0.55, 0.75, '#5c7fa3'),
  boxAt(-6.85, -3.05, 0.06, 0.2, 0, 0.02, '#e8705f', DECO),
  ...windowZ(-3, 5, -1, 2.0, 1.0, 1.9),
];
