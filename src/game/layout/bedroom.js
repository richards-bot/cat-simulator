import { ball, boxAt, chair, cone, cyl, table, windowZ } from './helpers.js';

const DECO = { solid: false };

function bed() {
  return [
    boxAt(5.9, 3.3, 2.0, 1.6, 0, 0.3, '#7a5c48', { mat: 'wood' }),
    boxAt(5.9, 3.3, 1.96, 1.56, 0.3, 0.5, '#f5f0e6', { mat: 'fabric' }),
    boxAt(5.55, 3.3, 1.3, 1.6, 0.5, 0.56, '#6c8ebf', { mat: 'fabric' }),
    boxAt(4.98, 3.3, 0.16, 1.6, 0.5, 0.57, '#89a6d1', { mat: 'fabric' }),
    boxAt(6.93, 3.3, 0.1, 1.6, 0, 1.1, '#7a5c48', { mat: 'wood' }),
    boxAt(6.55, 2.92, 0.42, 0.62, 0.5, 0.61, '#ffffff', { mat: 'fabric' }),
    boxAt(6.55, 3.68, 0.42, 0.62, 0.5, 0.61, '#ffffff', { mat: 'fabric' }),
  ];
}

function bedside() {
  return [
    boxAt(6.65, 2.1, 0.45, 0.45, 0, 0.5, '#b98552', { mat: 'wood' }),
    boxAt(6.42, 2.1, 0.012, 0.36, 0.28, 0.44, '#9a6c40', DECO),
    cyl(6.7, 0.5, 2.1, 0.03, 0.18, '#7b5ea7', { mat: 'metal' }),
    cone(6.7, 0.66, 2.1, 0.14, 0.18, '#ffe3f1', { rTop: 0.08, emissive: 0.8 }),
  ];
}

function wardrobe() {
  return [
    boxAt(2.4, 0.4, 1.4, 0.6, 0, 2.0, '#8d6e52', { mat: 'wood' }),
    boxAt(2.06, 0.706, 0.64, 0.012, 0.1, 1.92, '#a07f60', DECO),
    boxAt(2.74, 0.706, 0.64, 0.012, 0.1, 1.92, '#a07f60', DECO),
    ball(2.34, 1.0, 0.72, 0.025, '#f2c14e', { solid: false, mat: 'metal' }),
    ball(2.46, 1.0, 0.72, 0.025, '#f2c14e', { solid: false, mat: 'metal' }),
  ];
}

function desk() {
  return [
    ...table(2.6, 4.6, 1.4, 0.6, 0.74, '#e9d8b4', '#b98552'),
    boxAt(2.4, 4.62, 0.36, 0.25, 0.74, 0.755, '#8a8f98', { solid: false, mat: 'metal' }),
    boxAt(2.4, 4.76, 0.36, 0.015, 0.755, 0.99, '#2b2d33', DECO),
    boxAt(2.4, 4.75, 0.32, 0.006, 0.77, 0.97, '#9ad1ff', { solid: false, emissive: 0.8 }),
    cyl(3.15, 0.74, 4.75, 0.05, 0.1, '#e8705f', { solid: true }),
    ...chair(2.6, 3.95, -1, '#b98552', '#7b5ea7'),
  ];
}

function laundry() {
  return [
    boxAt(4.2, 0.5, 0.5, 0.42, 0, 0.4, '#d9c7a3', { mat: 'fabric' }),
    ball(4.12, 0.42, 0.5, 0.12, '#e8705f', { solid: false, scale: [1.2, 0.5, 1], mat: 'fabric' }),
    ball(4.3, 0.43, 0.46, 0.1, '#fffaf0', { solid: false, scale: [1.2, 0.5, 1], mat: 'fabric' }),
    ball(4.75, 0.03, 0.9, 0.09, '#6c8ebf', { solid: false, scale: [1.6, 0.35, 0.8], mat: 'fabric' }),
  ];
}

export const bedroomParts = [
  cyl(3.6, 0, 2.5, 1.0, 0.012, '#f2b8c6', { mat: 'fabric' }),
  cyl(3.6, 0.012, 2.5, 0.75, 0.006, '#fde2e8', { mat: 'fabric' }),
  ...bed(),
  ...bedside(),
  ...wardrobe(),
  ...desk(),
  ...laundry(),
  ...windowZ(5.6, 5, -1, 1.8, 1.15, 1.95),
];
