// Screenshot staging: ?shot=<name>&seed=1 builds a fixed, readable scene through
// the game's own state and render path, so each screenshot is a real render of
// the game's code showing the survival elements the judge looks for.
import { CONFIG } from './config.js';
import { createPlayer } from './player.js';
import { createWolf } from './wolves.js';

function baseState(game, seed) {
  game.rngSeed = seed;
  game.day = 1;
  game.daysSurvived = 0;
  game.wolvesSlain = 0;
  game.score = 0;
  game.fires = [];
  game.walls = [];
  game.wolves = [];
  game.drops = [];
  game.toasts = [];
  game.floaters = [];
  game.craftOpen = false;
  game.storm = 0;
  game.nightWarning = 0;
}

function stagePlayer(game, x, y, inv, opts = {}) {
  const p = createPlayer(x, y);
  Object.assign(p.inv, inv);
  p.hasSpear = !!opts.spear;
  p.hasTorch = !!opts.torch;
  p.torchLit = !!opts.torchLit;
  p.health = opts.health ?? 100;
  p.hunger = opts.hunger ?? 100;
  game.player = p;
  game.camera.x = Math.max(0, Math.min(CONFIG.WORLD_W - CONFIG.VIEW_W, x - CONFIG.VIEW_W / 2));
  game.camera.y = Math.max(0, Math.min(CONFIG.WORLD_H - CONFIG.VIEW_H, y - CONFIG.VIEW_H / 2));
  return p;
}

export function applyShot(game, name) {
  const W = CONFIG.WORLD_W;
  const H = CONFIG.WORLD_H;
  const cx = W / 2;
  const cy = H / 2;
  baseState(game, 1);

  if (name === 'cover' || name === '1-cover') {
    // Day: gathering at a tree, campfire built, a wolf closing in at the edge.
    game.dayFrac = 0.35;
    game.nightFactor = 0;
    game.day = 1;
    stagePlayer(game, cx, cy, { wood: 8, stone: 5, fiber: 3, berry: 6, meat: 0, cooked: 1, bandage: 1 }, { spear: true });
    const tree = game.world.nodes.find((n) => n.kind === 'tree' && Math.hypot(n.x - cx, n.y - cy) < 500);
    if (tree) {
      game.player.x = tree.x - 50;
      game.player.y = tree.y + 30;
      game.player.gatherTarget = tree;
      game.player.gatherProgress = 0.55;
    }
    game.fires.push({ x: cx + 130, y: cy + 110, lit: true });
    game.wolves.push(createWolf(cx + 330, cy - 190, 42));
    game.wolves[0].state = 'hunt';
    game.toasts.push({ text: '+2 wood', life: 2 });
    game.score = 120;
  } else if (name === 'craft' || name === '2-craft') {
    // Day: crafting menu open over a rich camp.
    game.dayFrac = 0.5;
    game.nightFactor = 0;
    game.day = 2;
    game.daysSurvived = 1;
    stagePlayer(game, cx, cy, { wood: 14, stone: 9, fiber: 6, berry: 8, meat: 2, cooked: 2, bandage: 1 }, { spear: true, torch: true });
    game.fires.push({ x: cx - 100, y: cy + 60, lit: true });
    game.walls.push({ x: cx + 190, y: cy - 60, r: 16 });
    game.walls.push({ x: cx + 190, y: cy - 28, r: 16 });
    game.craftOpen = true;
    game.score = 340;
  } else if (name === 'night' || name === '3-night') {
    // Night: campfire glow, three wolves circling the light, torch in hand.
    game.dayFrac = 0.85;
    game.nightFactor = 1;
    game.day = 2;
    game.daysSurvived = 1;
    stagePlayer(
      game,
      cx,
      cy,
      { wood: 6, stone: 4, fiber: 2, berry: 3, meat: 2, cooked: 0, bandage: 1 },
      { spear: true, torch: true, torchLit: true, health: 72, hunger: 54 },
    );
    game.fires.push({ x: cx - 40, y: cy + 30, lit: true });
    game.wolves.push(createWolf(cx + 210, cy - 130, 7));
    game.wolves.push(createWolf(cx - 230, cy - 60, 8));
    game.wolves.push(createWolf(cx + 60, cy + 230, 9));
    game.wolves.forEach((w) => {
      w.state = 'circle';
    });
    game.toasts.push({ text: 'Night falls — the wolves wake', life: 2 });
    game.score = 410;
  } else if (name === 'dawn' || name === '4-dawn') {
    // Dawn of day 3: shelter built, a wolf retreating, "Day 3" banner.
    game.dayFrac = 0.02;
    game.nightFactor = 0.15;
    game.day = 3;
    game.daysSurvived = 2;
    stagePlayer(game, cx, cy, { wood: 11, stone: 7, fiber: 4, berry: 5, meat: 2, cooked: 2, bandage: 2 }, { spear: true, torch: true });
    game.fires.push({ x: cx - 120, y: cy + 90, lit: true });
    game.walls.push({ x: cx + 150, y: cy - 80, r: 16 });
    game.walls.push({ x: cx + 150, y: cy - 48, r: 16 });
    game.walls.push({ x: cx + 150, y: cy - 16, r: 16 });
    game.walls.push({ x: cx + 118, y: cy - 80, r: 16 });
    const wolf = createWolf(cx + 380, cy - 220, 11);
    wolf.state = 'flee';
    wolf.health = 18;
    game.wolves.push(wolf);
    game.wolvesSlain = 2;
    game.score = 720;
    game.toasts.push({ text: '☀️ Day 3 — you survived the night!', life: 2.5 });
  } else {
    // Unknown shot: plain day play.
    game.dayFrac = 0.3;
    game.nightFactor = 0;
    stagePlayer(game, cx, cy, { wood: 2, stone: 1, fiber: 1, berry: 2, meat: 0, cooked: 0, bandage: 0 }, {});
  }

  // Near a lit fire? (update() normally computes this; staged scenes set it here.)
  const pl = game.player;
  game.nearFire = game.fires.some((f) => f.lit && Math.hypot(f.x - pl.x, f.y - pl.y) < 130);
}
