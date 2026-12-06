import * as THREE from 'three';

import { LITTER } from '../game/config.js';
import { zoneAt } from '../game/layout/index.js';
import { materialFor } from './materials.js';
import { createGlyphTexture } from './textures.js';

const HINT_RANGE = 7;
const HINT_CLEAR = 0.9;
const WHIFF_INTERVAL = 0.45;
const SQUAT = 0.045;
const SQUAT_TIME = 0.4;
const TREMBLE = 0.012;
// What flies when the paws get going, by what the spot is filled with.
const GRIT = {
  tray: ['#d9c7a3', '#efe6cf', '#b9a57c'],
  soil: ['#5b4030', '#7a5a44', '#3c8d5a'],
};
const WHIFF = ['#b9d37a', '#d8e6a8'];
const SPARKLE = ['#fffaf0', '#ffd166', '#9ad1ff'];

/**
 * What the litter leaves to see: a tidy mound where something was buried, wisps over a spot that
 * was not, a marker over the spots when nature calls, and the first-person squat while it happens.
 * Nothing else is ever drawn: what is under the litter stays under the litter.
 */
export function createLitterProps(scene, effects) {
  const markerTexture = createGlyphTexture('▼');
  let root = new THREE.Group();
  let models = [];
  scene.add(root);

  function reset(game) {
    scene.remove(root);
    root.traverse((node) => {
      if (node.isMesh) node.geometry.dispose();
      else if (node.isSprite) node.material.dispose();
    });
    root = new THREE.Group();
    scene.add(root);
    models = game.litter.spots.map((spot) => {
      const mound = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 6), materialFor(GRIT[spot.kind][0], 'fabric'));
      mound.position.set(spot.x + 0.08, spot.y + 0.04, spot.z - 0.1);
      mound.visible = false;
      const marker = new THREE.Sprite(new THREE.SpriteMaterial({ map: markerTexture, color: '#1f9e93', transparent: true, depthWrite: false, toneMapped: false, fog: false }));
      marker.scale.setScalar(0.16);
      marker.visible = false;
      root.add(mound, marker);
      return { mound, marker, size: 0, whiffTimer: 0, upstairs: zoneAt(spot.x) === 'upper' };
    });
  }

  const spray = (spot, count, lift = 1.5) =>
    effects.burst(spot.x, spot.y + 0.06, spot.z, { glyph: 'dot', colors: GRIT[spot.kind], count, speed: 1.1, lift, gravity: 5, size: 0.03, life: 0.55 });

  function syncSpot(spot, model, game, time, dt, index) {
    const { player, litter } = game;
    // Each burial adds a little to the mound, up to a respectable heap.
    const target = Math.min(1, spot.mounds * 0.4 + (spot.mounds > 0 ? 0.3 : 0));
    model.size += (target - model.size) * Math.min(1, dt * 6);
    model.mound.visible = model.size > 0.02;
    model.mound.scale.set(model.size, model.size * 0.45, model.size);

    if (spot.whiff > 0) {
      model.whiffTimer -= dt;
      if (model.whiffTimer <= 0) {
        model.whiffTimer = WHIFF_INTERVAL;
        effects.burst(spot.x, spot.y + 0.1, spot.z, { glyph: 'whiff', colors: WHIFF, count: 1, speed: 0.12, lift: 0.45, gravity: -0.1, life: 1.4, size: 0.1 });
      }
    }

    const flat = Math.hypot(spot.x - player.x, spot.z - player.z);
    const ready = litter.phase === 'idle' && litter.tummy >= LITTER.need && spot.whiff <= 0;
    model.marker.visible = ready && flat < HINT_RANGE && flat > HINT_CLEAR && Math.abs(spot.y - player.y) < 1.6;
    if (!model.marker.visible) return;
    model.marker.position.set(spot.x, spot.y + 0.42 + Math.abs(Math.sin(time * 3 + index)) * 0.06, spot.z);
    model.marker.material.opacity = 0.75 + Math.sin(time * 6 + index) * 0.2;
  }

  return {
    reset,
    sync(game, time, dt) {
      game.litter.spots.forEach((spot, i) => syncSpot(spot, models[i], game, time, dt, i));
    },
    /** Draws Gary's tray's extras only when the upstairs flat itself is drawn (see view.showZones). */
    showZones(nearHome) {
      for (const model of models) if (model.upstairs) model.mound.visible = model.mound.visible && !nearHome;
    },
    /** The squat: how far the eyes sink and how much the whole cat trembles, mid-business. */
    pose(game, time) {
      const { litter } = game;
      if (litter.phase !== 'going') return { dip: 0, roll: 0 };
      const effort = 1 - Math.max(0, litter.timer) / LITTER.goTime;
      return { dip: -SQUAT * Math.min(1, litter.elapsed / SQUAT_TIME), roll: Math.sin(time * 24) * TREMBLE * effort };
    },
    /** Particles for each litter event; view.handleEvents runs these alongside its own. */
    reactions: {
      litterStart: ({ spot }) => spray(spot, 4, 0.8),
      litterDig: ({ spot }) => spray(spot, 8),
      litterKick: ({ spot }) => spray(spot, 12, 1.8),
      litterDone: ({ spot }) => {
        effects.burst(spot.x, spot.y + 0.3, spot.z, { glyph: 'spark', colors: SPARKLE, count: 10, speed: 0.7, lift: 1.3, gravity: 1.5, size: 0.07, life: 0.9 });
      },
      litterBuried: ({ spot }) => {
        effects.burst(spot.x, spot.y + 0.15, spot.z, { glyph: 'star', colors: SPARKLE, count: 10, speed: 1, lift: 1.4, size: 0.06 });
        effects.burst(spot.x, spot.y + 0.05, spot.z, { glyph: 'puff', colors: ['#fffaf0'], count: 4, lift: 0.3, gravity: 0.5, speed: 0.7, size: 0.08, life: 0.45 });
      },
      litterZoomies: (_, game) => {
        const { x, y, z } = game.player;
        effects.burst(x, y + 0.2, z, { glyph: 'spark', colors: SPARKLE, count: 14, speed: 1.6, lift: 1.4, size: 0.07, life: 0.8 });
      },
    },
  };
}
