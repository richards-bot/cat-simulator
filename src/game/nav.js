import { WORLD } from './config.js';

const CELL = 0.25;
const AGENT_RADIUS = 0.12;
const AGENT_HEIGHT = 0.3;
const FLOOR_TOLERANCE = 0.011;
const SQRT2 = Math.SQRT2;

/**
 * Builds a floor-level occupancy grid for mice and the rival cat.
 * bounds: { minX, maxX, minZ, maxZ, y, needsFloor } — defaults to the home flat at ground level.
 * A storey above ground sets `needsFloor`, so cells with no slab under them (a stairwell) are blocked.
 */
export function buildNavGrid(colliders, bounds = WORLD) {
  const { minX, maxX, minZ, maxZ } = bounds;
  const y = bounds.y ?? 0;
  const cols = Math.round((maxX - minX) / CELL);
  const rows = Math.round((maxZ - minZ) / CELL);
  const blocked = new Uint8Array(cols * rows);
  const obstacles = colliders.filter((c) => c.y0 < y + AGENT_HEIGHT && c.y1 > y + 0.03);

  for (const c of obstacles) {
    const c0 = Math.max(0, Math.floor((c.x0 - AGENT_RADIUS - minX) / CELL));
    const c1 = Math.min(cols - 1, Math.floor((c.x1 + AGENT_RADIUS - minX) / CELL));
    const r0 = Math.max(0, Math.floor((c.z0 - AGENT_RADIUS - minZ) / CELL));
    const r1 = Math.min(rows - 1, Math.floor((c.z1 + AGENT_RADIUS - minZ) / CELL));
    for (let r = r0; r <= r1; r += 1) {
      for (let col = c0; col <= c1; col += 1) blocked[r * cols + col] = 1;
    }
  }
  if (bounds.needsFloor) {
    const floors = colliders.filter((c) => Math.abs(c.y1 - y) < FLOOR_TOLERANCE);
    for (let i = 0; i < blocked.length; i += 1) {
      const x = minX + ((i % cols) + 0.5) * CELL;
      const z = minZ + (Math.floor(i / cols) + 0.5) * CELL;
      if (!floors.some((c) => x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1)) blocked[i] = 1;
    }
  }
  const free = [];
  for (let i = 0; i < blocked.length; i += 1) if (!blocked[i]) free.push(i);
  return { cols, rows, cell: CELL, blocked, free, minX, maxX, minZ, maxZ, y };
}

export function cellIndex(grid, x, z) {
  const col = Math.min(grid.cols - 1, Math.max(0, Math.floor((x - grid.minX) / CELL)));
  const row = Math.min(grid.rows - 1, Math.max(0, Math.floor((z - grid.minZ) / CELL)));
  return row * grid.cols + col;
}

export function cellCenter(grid, index) {
  const col = index % grid.cols;
  const row = (index - col) / grid.cols;
  return { x: grid.minX + (col + 0.5) * CELL, z: grid.minZ + (row + 0.5) * CELL };
}

export function isFree(grid, x, z) {
  if (x < grid.minX || x >= grid.maxX || z < grid.minZ || z >= grid.maxZ) return false;
  return !grid.blocked[cellIndex(grid, x, z)];
}

/** Nearest unblocked cell index to (x, z), searching outwards in rings. */
export function nearestFreeCell(grid, x, z) {
  const start = cellIndex(grid, x, z);
  if (!grid.blocked[start]) return start;
  const col0 = start % grid.cols;
  const row0 = (start - col0) / grid.cols;
  let best = -1;
  let bestDistance = Infinity;
  for (let radius = 1; radius < Math.max(grid.cols, grid.rows) && best < 0; radius += 1) {
    for (let row = row0 - radius; row <= row0 + radius; row += 1) {
      for (let col = col0 - radius; col <= col0 + radius; col += 1) {
        if (row < 0 || col < 0 || row >= grid.rows || col >= grid.cols) continue;
        const index = row * grid.cols + col;
        if (grid.blocked[index]) continue;
        const centre = cellCenter(grid, index);
        const distance = Math.hypot(centre.x - x, centre.z - z);
        if (distance < bestDistance) {
          bestDistance = distance;
          best = index;
        }
      }
    }
  }
  return best;
}

export function randomFreePoint(grid, rng) {
  return cellCenter(grid, grid.free[rng.int(grid.free.length)]);
}

const NEIGHBOURS = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, SQRT2],
  [1, -1, SQRT2],
  [-1, 1, SQRT2],
  [-1, -1, SQRT2],
];

function heapPush(heap, node) {
  heap.push(node);
  let i = heap.length - 1;
  while (i > 0) {
    const parent = (i - 1) >> 1;
    if (heap[parent].f <= heap[i].f) break;
    [heap[parent], heap[i]] = [heap[i], heap[parent]];
    i = parent;
  }
}

function heapPop(heap) {
  const top = heap[0];
  const last = heap.pop();
  if (heap.length > 0) {
    heap[0] = last;
    let i = 0;
    for (;;) {
      const left = i * 2 + 1;
      const right = left + 1;
      let smallest = i;
      if (left < heap.length && heap[left].f < heap[smallest].f) smallest = left;
      if (right < heap.length && heap[right].f < heap[smallest].f) smallest = right;
      if (smallest === i) break;
      [heap[smallest], heap[i]] = [heap[i], heap[smallest]];
      i = smallest;
    }
  }
  return top;
}

function tracePath(grid, cameFrom, goal) {
  const path = [];
  for (let at = goal; at !== -1; at = cameFrom[at]) path.push(cellCenter(grid, at));
  return path.reverse();
}

/**
 * A* over the grid. Endpoints snap to the nearest free cell, so a target on
 * top of furniture resolves to the floor beside it. Returns [{x, z}] or null.
 */
export function findPath(grid, from, to) {
  const start = nearestFreeCell(grid, from.x, from.z);
  const goal = nearestFreeCell(grid, to.x, to.z);
  if (start < 0 || goal < 0) return null;
  const { cols, rows, blocked } = grid;
  const goalCol = goal % cols;
  const goalRow = (goal - goalCol) / cols;
  const cost = new Float32Array(cols * rows).fill(Infinity);
  const cameFrom = new Int32Array(cols * rows).fill(-1);
  const heap = [];
  cost[start] = 0;
  heapPush(heap, { index: start, f: 0 });

  while (heap.length > 0) {
    const { index } = heapPop(heap);
    if (index === goal) return tracePath(grid, cameFrom, goal);
    const col = index % cols;
    const row = (index - col) / cols;
    for (const [dc, dr, stepCost] of NEIGHBOURS) {
      const nc = col + dc;
      const nr = row + dr;
      if (nc < 0 || nr < 0 || nc >= cols || nr >= rows) continue;
      const next = nr * cols + nc;
      if (blocked[next]) continue;
      // No squeezing diagonally between two blocked corners.
      if (dc !== 0 && dr !== 0 && (blocked[row * cols + nc] || blocked[nr * cols + col])) continue;
      const nextCost = cost[index] + stepCost;
      if (nextCost >= cost[next]) continue;
      cost[next] = nextCost;
      cameFrom[next] = index;
      heapPush(heap, { index: next, f: nextCost + Math.hypot(nc - goalCol, nr - goalRow) });
    }
  }
  return null;
}

/**
 * Moves an agent {x, z, heading, path, pathIndex} along its path.
 * Returns true once the end of the path is reached (or there is no path).
 */
export function followPath(agent, speed, dt) {
  let budget = speed * dt;
  while (agent.path && agent.pathIndex < agent.path.length) {
    const target = agent.path[agent.pathIndex];
    const dx = target.x - agent.x;
    const dz = target.z - agent.z;
    const distance = Math.hypot(dx, dz);
    if (distance > 1e-6) agent.heading = Math.atan2(dx, dz);
    if (distance > budget) {
      agent.x += (dx / distance) * budget;
      agent.z += (dz / distance) * budget;
      return false;
    }
    agent.x = target.x;
    agent.z = target.z;
    budget -= distance;
    agent.pathIndex += 1;
  }
  agent.path = null;
  return true;
}

export function setPath(agent, grid, target) {
  const path = findPath(grid, agent, target);
  agent.path = path;
  // Skip the first node: it is the centre of the cell the agent already occupies.
  agent.pathIndex = path && path.length > 1 ? 1 : 0;
  return path !== null;
}
