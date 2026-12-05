import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

import { ceilings, furniture, mouseHoles, rooms, sunbeams, upperMouseHoles, walls, zoneAt } from '../game/layout/index.js';
import { materialFor, materialForPart, partMaterialKey } from './materials.js';
import { createFloorTexture } from './textures.js';

const SKIRTING_HEIGHT = 0.09;
export const ZONES = ['home', 'yard', 'upper'];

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

/** Which zone's scene group a part is drawn with; a part may name one, else its position decides. */
function zoneOf(part) {
  if (part.zone) return part.zone;
  return zoneAt(part.shape === 'box' ? (part.x0 + part.x1) / 2 : part.x);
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

function buildFloor(room) {
  const width = room.x1 - room.x0;
  const depth = room.z1 - room.z0;
  const material = new THREE.MeshStandardMaterial({
    map: createFloorTexture(room.floor, width, depth),
    roughness: room.floor === 'tile' || room.floor === 'lino' ? 0.45 : 0.88,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set((room.x0 + room.x1) / 2, room.y, (room.z0 + room.z1) / 2);
  mesh.receiveShadow = true;
  return mesh;
}

function buildCeiling(sheet) {
  // Lit only from below, a ceiling goes muddy; a little self-glow keeps the rooms airy.
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(sheet.x1 - sheet.x0, sheet.z1 - sheet.z0),
    materialFor('#fffdf8', 'default', 0.6),
  );
  mesh.rotation.x = Math.PI / 2;
  mesh.position.set((sheet.x0 + sheet.x1) / 2, sheet.y, (sheet.z0 + sheet.z1) / 2);
  return mesh;
}

// Skirting boards hug the bottom of every wall face, skipping lintels, sills and outside walls.
function skirtingParts() {
  const t = 0.02;
  return walls
    .filter((w) => w.kind === 'wall' && w.skirt !== false && (w.y0 === 0 || w.y0 === 3))
    .map((w) => ({
      shape: 'box',
      x0: w.x0 - t,
      x1: w.x1 + t,
      y0: w.y0,
      y1: w.y0 + SKIRTING_HEIGHT,
      z0: w.z0 - t,
      z1: w.z1 + t,
      color: '#fffaf0',
      zone: w.zone,
    }));
}

function buildMouseHoles(holes) {
  const material = new THREE.MeshBasicMaterial({ color: '#1a1410' });
  return holes.map((hole) => {
    const mesh = new THREE.Mesh(new THREE.CircleGeometry(0.1, 16, 0, Math.PI), material);
    mesh.position.set(hole.x + hole.nx * 0.035, hole.y ?? 0, hole.z + hole.nz * 0.035);
    mesh.rotation.y = Math.atan2(hole.nx, hole.nz);
    return mesh;
  });
}

// A warm patch on the floor plus a faint slanting shaft back to the window it came through.
function buildSunbeam(beam) {
  const group = new THREE.Group();
  const glow = { color: '#ffe9a8', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide };
  const patch = new THREE.Mesh(new THREE.PlaneGeometry(beam.w, beam.d), new THREE.MeshBasicMaterial({ ...glow, opacity: 0.3 }));
  patch.rotation.x = -Math.PI / 2;
  patch.position.set(beam.x, beam.y + 0.025, beam.z);
  const reach = Math.abs(beam.fromZ - beam.z) + beam.d / 2;
  const shaft = new THREE.Mesh(new THREE.PlaneGeometry(beam.w, Math.hypot(reach, 1.9)), new THREE.MeshBasicMaterial({ ...glow, opacity: 0.1 }));
  shaft.position.set(beam.x, beam.y + 0.95, (beam.fromZ + beam.z + Math.sign(beam.z - beam.fromZ) * (beam.d / 2)) / 2);
  shaft.rotation.x = Math.sign(beam.fromZ - beam.z) * Math.atan2(reach, 1.9);
  group.add(patch, shaft);
  group.userData.materials = [patch.material, shaft.material];
  return group;
}

/**
 * Builds the static world as one group per zone, so whole flats can be switched off when the
 * cat cannot see them. Returns { group, zones: { home, yard, upper }, sunbeams }.
 */
export function buildFlat() {
  const group = new THREE.Group();
  group.name = 'world';
  const zones = Object.fromEntries(
    ZONES.map((name) => {
      const zone = new THREE.Group();
      zone.name = name;
      group.add(zone);
      return [name, zone];
    }),
  );
  const visible = (part) => !part.hidden;
  const inZone = (name) => (part) => zoneOf(part) === name;

  for (const room of rooms) zones[room.zone].add(buildFloor(room));
  zones.home.add(buildCeiling(ceilings[0]), ...buildMouseHoles(mouseHoles));
  zones.upper.add(buildCeiling(ceilings[1]), ...buildMouseHoles(upperMouseHoles));
  for (const name of ZONES) {
    const structure = [...walls, ...skirtingParts()].filter(visible).filter(inZone(name));
    const things = furniture.filter(visible).filter(inZone(name));
    if (structure.length) zones[name].add(...buildMergedMeshes(structure, { castShadow: false }));
    if (things.length) zones[name].add(...buildMergedMeshes(things, { castShadow: true }));
  }
  const beams = sunbeams.map((beam) => {
    const mesh = buildSunbeam(beam);
    zones[zoneAt(beam.x)].add(mesh);
    return mesh;
  });
  return { group, zones, sunbeams: beams };
}
