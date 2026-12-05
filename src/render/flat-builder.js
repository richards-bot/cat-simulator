import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

import { WORLD } from '../game/config.js';
import { furniture, mouseHoles, rooms, walls } from '../game/layout/index.js';
import { materialFor, materialForPart, partMaterialKey } from './materials.js';
import { createFloorTexture } from './textures.js';

const SKIRTING_HEIGHT = 0.09;

function geometryFor(part) {
  if (part.shape === 'box') {
    const geometry = new THREE.BoxGeometry(part.x1 - part.x0, part.y1 - part.y0, part.z1 - part.z0);
    geometry.translate((part.x0 + part.x1) / 2, (part.y0 + part.y1) / 2, (part.z0 + part.z1) / 2);
    return geometry;
  }
  if (part.shape === 'sphere') {
    const geometry = new THREE.SphereGeometry(part.r, 16, 12);
    const [sx, sy, sz] = part.scale ?? [1, 1, 1];
    geometry.scale(sx, sy, sz);
    geometry.translate(part.x, part.y, part.z);
    return geometry;
  }
  const top = part.shape === 'cone' ? (part.rTop ?? 0) : part.r;
  const geometry = new THREE.CylinderGeometry(top, part.r, part.h, 20);
  geometry.translate(part.x, part.y + part.h / 2, part.z);
  return geometry;
}

/** Merges parts that share a material into single meshes to keep draw calls low on phones. */
function buildMergedMeshes(parts, { castShadow }) {
  const groups = new Map();
  for (const part of parts) {
    const key = partMaterialKey(part);
    if (!groups.has(key)) groups.set(key, { material: materialForPart(part), geometries: [] });
    groups.get(key).geometries.push(geometryFor(part));
  }
  return [...groups.values()].map(({ material, geometries }) => {
    const mesh = new THREE.Mesh(mergeGeometries(geometries), material);
    // Glowing parts (lamps, screens, windows) are light sources, not shadow casters.
    mesh.castShadow = castShadow && material.emissive.getHex() === 0;
    mesh.receiveShadow = true;
    return mesh;
  });
}

function buildFloors() {
  return rooms.map((room) => {
    const width = room.x1 - room.x0;
    const depth = room.z1 - room.z0;
    const material = new THREE.MeshStandardMaterial({
      map: createFloorTexture(room.floor, width, depth),
      roughness: room.floor === 'tile' ? 0.45 : 0.85,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set((room.x0 + room.x1) / 2, 0, (room.z0 + room.z1) / 2);
    mesh.receiveShadow = true;
    return mesh;
  });
}

function buildCeiling() {
  const width = WORLD.maxX - WORLD.minX;
  const depth = WORLD.maxZ - WORLD.minZ;
  // Lit only from below, a ceiling goes muddy; a little self-glow keeps the rooms airy.
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), materialFor('#fffdf8', 'default', 0.6));
  mesh.rotation.x = Math.PI / 2;
  mesh.position.set(0, WORLD.ceiling, 0);
  return mesh;
}

// Skirting boards hug the bottom of every wall face, skipping the doorway lintels.
function skirtingParts() {
  const t = 0.02;
  return walls
    .filter((w) => w.y0 === 0)
    .map((w) => ({
      shape: 'box',
      x0: w.x0 - t,
      x1: w.x1 + t,
      y0: 0,
      y1: SKIRTING_HEIGHT,
      z0: w.z0 - t,
      z1: w.z1 + t,
      color: '#fffaf0',
    }));
}

function buildMouseHoles() {
  const material = new THREE.MeshBasicMaterial({ color: '#1a1410' });
  return mouseHoles.map((hole) => {
    const mesh = new THREE.Mesh(new THREE.CircleGeometry(0.1, 16, 0, Math.PI), material);
    mesh.position.set(hole.x + hole.nx * 0.035, 0, hole.z + hole.nz * 0.035);
    mesh.rotation.y = Math.atan2(hole.nx, hole.nz);
    return mesh;
  });
}

/** Builds the static flat (floors, walls, furniture) and returns it as one group. */
export function buildFlat() {
  const flat = new THREE.Group();
  flat.name = 'flat';
  flat.add(...buildFloors(), buildCeiling(), ...buildMouseHoles());
  flat.add(...buildMergedMeshes([...walls, ...skirtingParts()], { castShadow: false }));
  flat.add(...buildMergedMeshes(furniture, { castShadow: true }));
  return flat;
}
