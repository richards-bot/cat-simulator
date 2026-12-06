import * as THREE from 'three';

import { zoneAt } from '../game/layout/index.js';
import { materialFor } from './materials.js';
import { createGlyphTexture } from './textures.js';

const HINT_RANGE = 4.5;
const FALL_TIME = 0.6;
const SHOVE = 0.5;
const HINT_CLEAR = 0.9;
const HINT_LEAN = 0.16;
// Above the cat tree's lowest platform and the arm of the sofa, so neither can hide the mark.
const HINT_HEIGHT = 0.72;
const SISAL = '#d8c3a5';

const mesh = (geometry, hex, surface) => {
  const part = new THREE.Mesh(geometry, materialFor(hex, surface));
  part.castShadow = true;
  return part;
};

// Each builder returns { parts, radius }: `radius` is how high its middle sits when it lies on the floor.
const SHAPES = {
  slab(hex) {
    const body = mesh(new THREE.BoxGeometry(0.17, 0.028, 0.055), hex);
    body.position.y = 0.014;
    const button = mesh(new THREE.BoxGeometry(0.02, 0.008, 0.02), '#d7263d');
    button.position.set(0.06, 0.03, 0);
    return { parts: [body, button], radius: 0.02 };
  },
  pot(hex) {
    const body = mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.1, 14), hex);
    body.position.y = 0.05;
    return { parts: [body], radius: 0.05 };
  },
  tall(hex) {
    const body = mesh(new THREE.CylinderGeometry(0.03, 0.034, 0.15, 12), hex, 'metal');
    body.position.y = 0.075;
    const cap = mesh(new THREE.SphereGeometry(0.03, 10, 8), hex, 'metal');
    cap.position.y = 0.155;
    return { parts: [body, cap], radius: 0.034 };
  },
  globe(hex) {
    const base = mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.03, 14), '#2b2d42');
    base.position.y = 0.015;
    const orb = mesh(new THREE.SphereGeometry(0.055, 14, 10), hex, 'metal');
    orb.position.y = 0.08;
    return { parts: [base, orb], radius: 0.055 };
  },
};

// A few things get a finishing touch so they read as what the prompt calls them.
const TOPPERS = {
  cactus: () => {
    const plant = mesh(new THREE.SphereGeometry(0.04, 10, 8), '#3c8d5a', 'fabric');
    plant.scale.set(1, 1.8, 1);
    plant.position.y = 0.15;
    return [plant];
  },
  pens: () =>
    ['#d1495b', '#f2c14e', '#fffaf0'].map((hex, i) => {
      const pen = mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.13, 6), hex);
      pen.position.set((i - 1) * 0.018, 0.13, (i % 2) * 0.014);
      pen.rotation.z = (i - 1) * 0.2;
      return pen;
    }),
  can: () => {
    const spout = mesh(new THREE.CylinderGeometry(0.01, 0.014, 0.1, 6), '#8fd3d6');
    spout.position.set(0.07, 0.07, 0);
    spout.rotation.z = -0.9;
    return [spout];
  },
};

function buildItem(item) {
  const group = new THREE.Group();
  const { parts, radius } = SHAPES[item.shape](item.hex);
  group.add(...parts, ...(TOPPERS[item.id]?.() ?? []));
  return { group, radius, fall: 0 };
}

function buildHint(texture, color, size) {
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, color, transparent: true, depthWrite: false, toneMapped: false, fog: false }));
  sprite.scale.setScalar(size);
  sprite.visible = false;
  return sprite;
}

/** The things a cat can knock off ledges, and the hints that hover over them and the scratching posts. */
export function createMischiefProps(scene, effects) {
  const arrowTexture = createGlyphTexture('▼');
  const clawTexture = createGlyphTexture('#');
  let root = new THREE.Group();
  let items = [];
  let posts = [];
  scene.add(root);

  function reset(game) {
    scene.remove(root);
    // Sprites share one geometry between them, so only the meshes' own are freed; each sprite owns its material.
    root.traverse((node) => {
      if (node.isMesh) node.geometry.dispose();
      else if (node.isSprite) node.material.dispose();
    });
    root = new THREE.Group();
    scene.add(root);
    items = game.mischief.items.map((item) => {
      const model = buildItem(item);
      const hint = buildHint(arrowTexture, '#ff7a00', 0.1);
      // Already-fallen things (there are none at the start of a round) would lie where they landed.
      model.fall = item.down ? 1 : 0;
      root.add(model.group, hint);
      return { ...model, hint, upstairs: zoneAt(item.x) === 'upper' };
    });
    posts = game.mischief.posts.map(() => {
      const hint = buildHint(clawTexture, '#d7263d', 0.15);
      root.add(hint);
      return { hint };
    });
  }

  const flat = (player, thing) => Math.hypot(thing.x - player.x, thing.z - player.z);
  const near = (player, thing) => flat(player, thing) < HINT_RANGE && Math.abs(thing.y - player.y) < 1.6;

  function syncItem(item, model, player, time, dt, index) {
    const wasFalling = model.fall < 1;
    model.fall = item.down ? Math.min(1, model.fall + dt / FALL_TIME) : 0;
    const t = model.fall;
    const drop = item.y - item.floorY - model.radius;
    const along = t * SHOVE;
    model.group.position.set(item.x + item.dirX * along, item.y - t * t * drop, item.z + item.dirZ * along);
    // Tumbles as it goes and ends up lying on its side.
    const spin = t < 1 ? t * 5.2 : Math.PI / 2;
    model.group.rotation.set(item.dirZ * spin, 0, -item.dirX * spin);
    if (item.down && wasFalling && t === 1) {
      const { x, y, z } = model.group.position;
      effects.burst(x, y + 0.03, z, { glyph: 'dot', colors: [item.hex, '#fffaf0'], count: 10, speed: 1.3, lift: 1.1, size: 0.035, life: 0.6 });
      effects.burst(x, y + 0.05, z, { glyph: 'puff', colors: ['#fffaf0'], count: 3, lift: 0.3, gravity: 0.5, speed: 0.6, size: 0.07, life: 0.4 });
    }
    // Up close the prompt takes over, and a marker that near would fill the view.
    model.hint.visible = !item.down && near(player, item) && flat(player, item) > HINT_CLEAR;
    if (!model.hint.visible) return;
    model.hint.position.set(item.x, item.y + 0.24 + Math.abs(Math.sin(time * 3 + index)) * 0.05, item.z);
    model.hint.material.opacity = 0.75 + Math.sin(time * 6 + index) * 0.2;
  }

  function sync(game, time, dt) {
    const { player, mischief } = game;
    mischief.items.forEach((item, i) => syncItem(item, items[i], player, time, dt, i));
    mischief.posts.forEach((post, i) => {
      const { hint } = posts[i];
      hint.visible = post.cooldown <= 0 && game.zoomies <= 0 && near(player, post);
      if (!hint.visible) return;
      // Held just in front of the post, on the cat's side, so the post itself never hides it.
      const away = Math.hypot(player.x - post.x, player.z - post.z) || 1;
      const lean = Math.min(HINT_LEAN, away / 2) / away;
      hint.position.set(post.x + (player.x - post.x) * lean, post.y + HINT_HEIGHT + Math.sin(time * 2.5 + i) * 0.04, post.z + (player.z - post.z) * lean);
      hint.material.opacity = 0.7 + Math.sin(time * 4 + i) * 0.25;
    });
  }

  return {
    reset,
    sync,
    /** Draws the upstairs things only when the upstairs flat itself is drawn (see view.showZones). */
    showZones(nearHome) {
      for (const model of items) model.group.visible = model.upstairs !== nearHome;
    },
    /** Sisal dust where the claws went in. */
    rake(post) {
      effects.burst(post.x, post.y + 0.3, post.z, { glyph: 'dot', colors: [SISAL, '#fffaf0'], count: 7, speed: 0.8, lift: 0.6, gravity: 3, size: 0.03, life: 0.5 });
    },
  };
}
