import * as THREE from 'three';

function canvasTexture(size, draw, repeatX, repeatY) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  draw(canvas.getContext('2d'), size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.anisotropy = 4;
  return texture;
}

// Deterministic noise so the flat looks the same on every visit.
function noise(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

function drawWood(ctx, size) {
  const random = noise(42);
  const plank = size / 4;
  const tones = ['#c08a56', '#b47d4b', '#c9935e', '#ad7645'];
  for (let row = 0; row < 4; row += 1) {
    const offset = (row % 2) * (size / 2);
    for (let i = -1; i < 2; i += 1) {
      ctx.fillStyle = tones[Math.floor(random() * tones.length)];
      ctx.fillRect(offset + i * size, row * plank, size, plank);
      ctx.fillStyle = 'rgba(70, 40, 15, 0.55)';
      ctx.fillRect(offset + i * size, row * plank, 2, plank);
    }
    ctx.fillStyle = 'rgba(70, 40, 15, 0.5)';
    ctx.fillRect(0, row * plank, size, 2);
    for (let grain = 0; grain < 14; grain += 1) {
      ctx.fillStyle = `rgba(80, 45, 20, ${0.04 + random() * 0.08})`;
      ctx.fillRect(random() * size, row * plank + random() * plank, 30 + random() * 90, 1);
    }
  }
}

function drawTiles(ctx, size) {
  const half = size / 2;
  ['#f6f1e7', '#bfdccf', '#bfdccf', '#f6f1e7'].forEach((color, i) => {
    ctx.fillStyle = color;
    ctx.fillRect((i % 2) * half, Math.floor(i / 2) * half, half, half);
  });
  ctx.strokeStyle = 'rgba(120, 140, 130, 0.7)';
  ctx.lineWidth = 3;
  ctx.strokeRect(0, 0, half, half);
  ctx.strokeRect(half, 0, half, half);
  ctx.strokeRect(0, half, half, half);
  ctx.strokeRect(half, half, half, half);
}

function drawCarpet(ctx, size) {
  const random = noise(7);
  ctx.fillStyle = '#b9a7d6';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 2600; i += 1) {
    ctx.fillStyle = random() > 0.5 ? 'rgba(255, 255, 255, 0.09)' : 'rgba(60, 40, 90, 0.09)';
    ctx.fillRect(random() * size, random() * size, 2, 2);
  }
}

const DRAWERS = { wood: drawWood, tile: drawTiles, carpet: drawCarpet };
const TILE_METRES = { wood: 2, tile: 1, carpet: 1.5 };

/** Floor texture for a room, repeated so one tile covers a fixed real-world size. */
export function createFloorTexture(kind, width, depth) {
  const metres = TILE_METRES[kind];
  return canvasTexture(256, DRAWERS[kind], width / metres, depth / metres);
}

/** White glyph on transparent background, tinted later by the sprite material. */
export function createGlyphTexture(glyph) {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.font = '52px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(glyph, 32, 36);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Rounded name tag used above the visiting cat. */
export function createLabelTexture(text, background = '#2b2d42') {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 80;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = background;
  ctx.beginPath();
  ctx.roundRect(4, 8, 248, 64, 32);
  ctx.fill();
  ctx.fillStyle = '#fffaf0';
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 42);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
