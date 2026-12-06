import * as THREE from 'three';

import { createGlyphTexture } from './textures.js';

const POOL_SIZE = 90;
const GLYPHS = { star: '★', heart: '♥', dot: '●', spark: '✦', puff: '☁', zed: 'Z', note: '♪', whiff: '~' };
// Particles stop falling this far below where they started, so they rest on upstairs floors too.
const MAX_DROP = 0.35;

/** Pooled sprite particles for crumbs, stars, hearts and dust puffs. */
export function createEffects(scene) {
  const textures = Object.fromEntries(Object.entries(GLYPHS).map(([name, glyph]) => [name, createGlyphTexture(glyph)]));
  const pool = [...Array(POOL_SIZE)].map(() => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false }));
    sprite.visible = false;
    scene.add(sprite);
    return { sprite, life: 0, maxLife: 1, vx: 0, vy: 0, vz: 0, gravity: 0, size: 0.05, floor: 0 };
  });
  let cursor = 0;

  /** options: { glyph, colors, count, speed, lift, gravity, life, size } */
  function burst(x, y, z, options = {}) {
    const {
      glyph = 'star',
      colors = ['#ffd166'],
      count = 10,
      speed = 1.2,
      lift = 1.4,
      gravity = 4,
      life = 0.7,
      size = 0.06,
    } = options;
    for (let i = 0; i < count; i += 1) {
      const particle = pool[cursor];
      cursor = (cursor + 1) % POOL_SIZE;
      const angle = Math.random() * Math.PI * 2;
      const push = speed * (0.4 + Math.random() * 0.6);
      particle.vx = Math.cos(angle) * push;
      particle.vz = Math.sin(angle) * push;
      particle.vy = lift * (0.5 + Math.random() * 0.7);
      particle.gravity = gravity;
      particle.floor = Math.max(0.01, y - MAX_DROP);
      particle.maxLife = life * (0.7 + Math.random() * 0.5);
      particle.life = particle.maxLife;
      particle.size = size * (0.7 + Math.random() * 0.6);
      particle.sprite.material.map = textures[glyph];
      particle.sprite.material.color.set(colors[i % colors.length]);
      particle.sprite.material.needsUpdate = true;
      particle.sprite.position.set(x, y, z);
      particle.sprite.visible = true;
    }
  }

  function update(dt) {
    for (const particle of pool) {
      if (particle.life <= 0) continue;
      particle.life -= dt;
      if (particle.life <= 0) {
        particle.sprite.visible = false;
        continue;
      }
      particle.vy -= particle.gravity * dt;
      const { position } = particle.sprite;
      position.x += particle.vx * dt;
      position.y = Math.max(particle.floor, position.y + particle.vy * dt);
      position.z += particle.vz * dt;
      const t = particle.life / particle.maxLife;
      particle.sprite.material.opacity = Math.min(1, t * 2);
      particle.sprite.scale.setScalar(particle.size * (0.6 + 0.4 * t));
    }
  }

  function clear() {
    for (const particle of pool) {
      particle.life = 0;
      particle.sprite.visible = false;
    }
  }

  return { burst, update, clear };
}
