// The island: terrain, trees, rocks, bushes and driftwood, all grown from
// one seed. Nothing here draws anything; render.js reads these lists.
import { GATHER, WORLD } from './config.js';
import { clamp, distance, mulberry32, range } from './random.js';

export const KIND_TREE = 'tree';
export const KIND_ROCK = 'rock';
export const KIND_BUSH = 'bush';
export const KIND_DRIFT = 'drift';

const SHORE = 150; // sand band, in pixels, inside the island's edge

/** Ellipse test: how far inside the island a point is (1 at centre, 0 at sea). */
export function islandDepth(x, y) {
  const cx = WORLD.width / 2;
  const cy = WORLD.height / 2;
  const nx = (x - cx) / (WORLD.width / 2);
  const ny = (y - cy) / (WORLD.height / 2);
  return 1 - Math.sqrt(nx * nx + ny * ny);
}

export function isSea(x, y) {
  return islandDepth(x, y) < 0.02;
}

export function isSand(x, y) {
  const d = islandDepth(x, y);
  return d >= 0.02 && d < 0.13;
}

export function isGrass(x, y) {
  return islandDepth(x, y) >= 0.13;
}

function scatter(rng, count, minDepth, maxDepth, minGap, placed) {
  const points = [];
  let guard = 0;
  while (points.length < count && guard < count * 40) {
    guard += 1;
    const x = range(rng, 90, WORLD.width - 90);
    const y = range(rng, 90, WORLD.height - 90);
    const d = islandDepth(x, y);
    if (d < minDepth || d > maxDepth) continue;
    let ok = true;
    for (const p of placed) {
      if (distance(x, y, p.x, p.y) < minGap) {
        ok = false;
        break;
      }
    }
    if (!ok) continue;
    points.push({ x, y });
    placed.push({ x, y });
  }
  return points;
}

export function generateWorld(seed) {
  const rng = mulberry32(seed);
  const placed = [];
  const world = {
    seed,
    trees: [],
    rocks: [],
    bushes: [],
    drifts: [],
    camp: { x: WORLD.width / 2, y: WORLD.height / 2 + 60 },
  };

  // Pine forest in clusters: pick cluster centres, then trees around them.
  const clusters = scatter(rng, 9, 0.25, 0.85, 260, placed.slice());
  const forestTaken = placed.slice();
  for (const c of clusters) {
    const n = 7 + Math.floor(rng() * 7);
    for (let i = 0; i < n; i += 1) {
      const x = c.x + range(rng, -150, 150);
      const y = c.y + range(rng, -120, 120);
      if (!isGrass(x, y)) continue;
      let ok = true;
      for (const p of forestTaken) {
        if (distance(x, y, p.x, p.y) < 52) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;
      forestTaken.push({ x, y });
      world.trees.push({
        kind: KIND_TREE,
        x,
        y,
        radius: 20,
        hits: GATHER.treeHits,
        maxHits: GATHER.treeHits,
        sway: rng() * Math.PI * 2,
        size: range(rng, 0.85, 1.25),
      });
    }
  }

  for (const p of scatter(rng, 16, 0.2, 0.9, 120, forestTaken)) {
    world.rocks.push({
      kind: KIND_ROCK,
      x: p.x,
      y: p.y,
      radius: 22,
      hits: GATHER.rockHits,
      maxHits: GATHER.rockHits,
      size: range(rng, 0.8, 1.3),
      shade: range(rng, 0, 1),
    });
  }
  for (const p of scatter(rng, 14, 0.2, 0.9, 110, forestTaken)) {
    world.bushes.push({
      kind: KIND_BUSH,
      x: p.x,
      y: p.y,
      radius: 18,
      charges: GATHER.bushCharges,
      maxCharges: GATHER.bushCharges,
      size: range(rng, 0.85, 1.2),
    });
  }
  for (const p of scatter(rng, 10, 0.03, 0.13, 90, forestTaken)) {
    world.drifts.push({
      kind: KIND_DRIFT,
      x: p.x,
      y: p.y,
      radius: 16,
      taken: false,
      angle: range(rng, 0, Math.PI),
      size: range(rng, 0.8, 1.3),
    });
  }
  return world;
}

/** Push a circle out of every solid resource and build, so nothing walks through a pine. */
export function collideWorld(world, builds, body) {
  const solids = [];
  for (const t of world.trees) if (t.hits > 0) solids.push(t);
  for (const r of world.rocks) if (r.hits > 0) solids.push(r);
  for (const b of builds) {
    if (b.type === 'palisade' && b.health > 0) solids.push(b);
    if (b.type === 'campfire') solids.push({ x: b.x, y: b.y, radius: 14 });
  }
  for (const s of solids) {
    const d = distance(body.x, body.y, s.x, s.y);
    const min = body.radius + s.radius * 0.8;
    if (d > 0.01 && d < min) {
      const nx = (body.x - s.x) / d;
      const ny = (body.y - s.y) / d;
      body.x = s.x + nx * min;
      body.y = s.y + ny * min;
    }
  }
  body.x = clamp(body.x, 70, WORLD.width - 70);
  body.y = clamp(body.y, 70, WORLD.height - 70);
}

/** The nearest living resource of any kind within reach of a point. */
export function nearestResource(world, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  const lists = [world.trees, world.rocks, world.bushes, world.drifts];
  for (const list of lists) {
    for (const r of list) {
      if (r.kind === KIND_TREE && r.hits <= 0) continue;
      if (r.kind === KIND_ROCK && r.hits <= 0) continue;
      if (r.kind === KIND_BUSH && r.charges <= 0) continue;
      if (r.kind === KIND_DRIFT && r.taken) continue;
      const d = distance(x, y, r.x, r.y);
      if (d < bestD) {
        bestD = d;
        best = r;
      }
    }
  }
  return best;
}
