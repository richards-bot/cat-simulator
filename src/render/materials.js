import * as THREE from 'three';

const SURFACES = {
  default: { roughness: 0.8, metalness: 0 },
  fabric: { roughness: 1, metalness: 0 },
  wood: { roughness: 0.65, metalness: 0 },
  metal: { roughness: 0.35, metalness: 0.55 },
};

const cache = new Map();

/** Shared material per (colour, surface, glow) so merged geometry stays in few draw calls. */
export function materialFor(color, surface = 'default', emissive = 0) {
  const key = `${color}|${surface}|${emissive}`;
  if (!cache.has(key)) {
    const material = new THREE.MeshStandardMaterial({ color, ...SURFACES[surface] });
    if (emissive > 0) {
      material.emissive = new THREE.Color(color);
      material.emissiveIntensity = emissive;
    }
    cache.set(key, material);
  }
  return cache.get(key);
}

export function partMaterialKey(part) {
  return `${part.color}|${part.mat ?? 'default'}|${part.emissive ?? 0}`;
}

export function materialForPart(part) {
  return materialFor(part.color, part.mat ?? 'default', part.emissive ?? 0);
}
