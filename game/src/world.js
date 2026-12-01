// World generation for the Ashen Vale: terrain patches, a pond, a ruined stone
// circle, and the resource nodes the player gathers from. Deterministic per seed.
import { CONFIG } from './config.js';
import { makeRng, range, rangeInt, pick } from './random.js';

export const NODE_KIND = {
  TREE: 'tree',
  ROCK: 'rock',
  BUSH: 'bush',
  FIBER: 'fiber',
};

export function generateWorld(seed) {
  const rng = makeRng(seed);
  const nodes = [];
  const patches = [];
  const flowers = [];

  // Grass patches: darker meadow, dry ash, moss — the vale's mood.
  for (let i = 0; i < 46; i++) {
    patches.push({
      x: range(rng, 0, CONFIG.WORLD_W),
      y: range(rng, 0, CONFIG.WORLD_H),
      r: range(rng, 60, 190),
      tone: pick(rng, ['meadow', 'ash', 'moss', 'ember']),
    });
  }
  for (let i = 0; i < 90; i++) {
    flowers.push({
      x: range(rng, 0, CONFIG.WORLD_W),
      y: range(rng, 0, CONFIG.WORLD_H),
      color: pick(rng, ['#e8a33d', '#d96a4f', '#7fb069', '#e9c46a']),
      s: range(rng, 2, 4),
    });
  }

  // The pond, north-west of centre, ringed with reeds.
  const pond = { x: 560, y: 420, rx: 230, ry: 150 };

  // The ruined stone circle, south-east — the vale's landmark and a safe-ish nook.
  const circle = { x: 1850, y: 1250, r: 130 };

  // Scatter resource nodes, kept clear of the pond and the spawn clearing.
  const spawn = { x: CONFIG.WORLD_W / 2, y: CONFIG.WORLD_H / 2 };
  function clearOf(x, y) {
    const dp = ((x - pond.x) / pond.rx) ** 2 + ((y - pond.y) / pond.ry) ** 2;
    if (dp < 1.35) return false;
    const dc = Math.hypot(x - circle.x, y - circle.y);
    if (dc < circle.r + 60) return false;
    if (Math.hypot(x - spawn.x, y - spawn.y) < 150) return false;
    return true;
  }
  function scatter(kind, count, amount, minR, maxR) {
    let placed = 0;
    let guard = 0;
    while (placed < count && guard++ < count * 40) {
      const x = range(rng, 90, CONFIG.WORLD_W - 90);
      const y = range(rng, 90, CONFIG.WORLD_H - 90);
      if (!clearOf(x, y)) continue;
      nodes.push({
        kind,
        x,
        y,
        r: range(rng, minR, maxR),
        amount,
        maxAmount: amount,
        sway: rng() * Math.PI * 2,
        tint: rangeInt(rng, 0, 2),
      });
      placed++;
    }
  }
  scatter(NODE_KIND.TREE, 64, 6, 20, 30);
  scatter(NODE_KIND.ROCK, 42, 6, 16, 26);
  scatter(NODE_KIND.BUSH, 34, 5, 15, 22);
  scatter(NODE_KIND.FIBER, 40, 4, 12, 18);

  return { seed, nodes, patches, flowers, pond, circle, spawn };
}

// Is a point inside the pond (water the player wades through, slowly)?
export function inPond(world, x, y) {
  const dx = (x - world.pond.x) / world.pond.rx;
  const dy = (y - world.pond.y) / world.pond.ry;
  return dx * dx + dy * dy < 1;
}

// Nearest gatherable node within reach of (x, y), or null.
export function nearestNode(world, x, y, reach) {
  let best = null;
  let bestD = reach;
  for (const n of world.nodes) {
    if (n.amount <= 0) continue;
    const d = Math.hypot(n.x - x, n.y - y) - n.r;
    if (d < bestD) {
      bestD = d;
      best = n;
    }
  }
  return best;
}
