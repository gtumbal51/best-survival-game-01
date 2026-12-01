// Emberfall — main loop and game state. Wires input, player, wolves, crafting,
// day/night and weather together; rendering lives in render.js.
import { CONFIG } from './config.js';
import { generateWorld, inPond } from './world.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createPlayer, updatePlayer, damagePlayer } from './player.js';
import { spawnNightWolves, updateWolves, damageWolf } from './wolves.js';
import { RECIPES, canAfford, payCost } from './craft.js';
import { applyShot } from './shots.js';
import {
  drawWorld,
  drawPlayer,
  drawWolves,
  drawLight,
  drawWeather,
  drawHUD,
  drawCraftMenu,
  drawTitle,
  drawEndScreen,
} from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = CONFIG.VIEW_W;
canvas.height = CONFIG.VIEW_H;

const input = createInput(canvas);
const audio = createAudio();
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || 1) || 1;

const game = {
  mode: 'title', // title | play | over | win
  world: generateWorld(seed),
  player: createPlayer(CONFIG.WORLD_W / 2, CONFIG.WORLD_H / 2),
  camera: { x: 0, y: 0 },
  wolves: [],
  fires: [],
  walls: [],
  drops: [],
  toasts: [],
  floaters: [],
  day: 1,
  dayFrac: 0.12, // 0..1 through the day
  nightFactor: 0,
  daysSurvived: 0,
  wolvesSlain: 0,
  score: 0,
  storm: 0,
  stormTimer: 40,
  nightWarning: 0,
  craftOpen: false,
  craftRects: [],
  nearFire: false,
  time: 0,
  muted: false,
  statsGathered: { wood: 0, stone: 0, fiber: 0, berry: 0 },
  nightSpawned: false,
  won: false,
};

function toast(text, life = 1.6) {
  game.toasts.push({ text, life });
  if (game.toasts.length > 4) game.toasts.shift();
}

function floater(x, y, text, color) {
  game.floaters.push({ x, y, text, color, life: 1 });
  if (game.floaters.length > 12) game.floaters.shift();
}

function fires() {
  return game.fires;
}

function camera() {
  return game.camera;
}

function isNight() {
  return game.nightFactor > 0.5;
}

const hooks = {
  toast,
  floater,
  fires,
  camera,
  isNight,
  sfx: (name) => {
    if (audio[name]) audio[name]();
  },
  onDeath: () => {
    game.mode = 'over';
    audio.lose();
  },
  bitePlayer: (dmg) => {
    damagePlayer(game.player, dmg, hooks);
  },
  melee: (x, y, range, dmg) => {
    // Hit every wolf whose centre falls inside the strike arc.
    let hitAny = false;
    for (const w of game.wolves) {
      const d = Math.hypot(w.x - game.player.x, w.y - game.player.y);
      if (d < range + w.r) {
        const before = w.health;
        damageWolf(w, dmg, hooks);
        if (before > 0 && w.health <= 0) game.wolvesSlain += 1;
        hitAny = true;
      }
    }
    if (hitAny) game.score += 5;
  },
  dropMeat: (x, y) => {
    game.drops.push({ x, y, kind: 'meat' });
  },
};

function startGame() {
  audio.unlock();
  game.mode = 'play';
  game.player = createPlayer(game.world.spawn.x, game.world.spawn.y);
  game.wolves = [];
  game.fires = [];
  game.walls = [];
  game.drops = [];
  game.toasts = [];
  game.floaters = [];
  game.day = 1;
  game.dayFrac = 0.12;
  game.nightFactor = 0;
  game.daysSurvived = 0;
  game.wolvesSlain = 0;
  game.score = 0;
  game.storm = 0;
  game.nightWarning = 0;
  game.craftOpen = false;
  game.statsGathered = { wood: 0, stone: 0, fiber: 0, berry: 0 };
  game.nightSpawned = false;
  game.won = false;
  toast('Day 1 — gather wood, stone and berries before dark', 3);
}

function tryCraft(recipe) {
  const p = game.player;
  if (!canAfford(p.inv, recipe)) {
    toast(`Can't afford ${recipe.name}`, 1.2);
    return;
  }
  if (recipe.needsFire && !game.nearFire) {
    toast(`${recipe.name} needs a campfire nearby`, 1.4);
    return;
  }
  payCost(p.inv, recipe);
  audio.craft();
  switch (recipe.id) {
    case 'campfire':
      game.fires.push({ x: p.x + p.faceX * 40, y: p.y + p.faceY * 40, lit: true });
      toast('Campfire built — its light keeps wolves away', 2);
      game.score += 20;
      break;
    case 'torch':
      p.hasTorch = true;
      p.torchLit = true;
      toast('Torch lit', 1.2);
      game.score += 10;
      break;
    case 'spear':
      p.hasSpear = true;
      toast('Spear crafted — click to strike', 1.6);
      game.score += 15;
      break;
    case 'wall':
      game.walls.push({ x: p.x + p.faceX * 44, y: p.y + p.faceY * 44, r: 16 });
      toast('Palisade wall raised', 1.2);
      game.score += 10;
      break;
    case 'bandage':
      p.inv.bandage = (p.inv.bandage || 0) + 1;
      toast('Bandage ready (press 4 to use)', 1.4);
      break;
    case 'cooked':
      p.inv.meat -= 0; // cost already paid
      p.inv.cooked = (p.inv.cooked || 0) + 1;
      toast('Cooked meat ready (press 2 to eat)', 1.4);
      game.score += 5;
      break;
  }
}

function update(dt) {
  game.time += dt;

  if (game.mode === 'title') {
    if (input.wasPressed('Enter') || input.mouse.clicked) startGame();
    return;
  }
  if (game.mode === 'over' || game.mode === 'win') {
    if (input.wasPressed('r') || input.wasPressed('R')) startGame();
    return;
  }

  // Craft menu.
  if (input.wasPressed('c') || input.wasPressed('C') || input.wasPressed('Escape')) {
    game.craftOpen = !game.craftOpen;
  }
  if (game.craftOpen) {
    if (input.mouse.clicked) {
      const m = input.mouse;
      for (const r of game.craftRects) {
        if (m.x >= r.x && m.x <= r.x + r.w && m.y >= r.y && m.y <= r.y + r.h) {
          tryCraft(r.recipe);
          break;
        }
      }
    }
    input.endTick();
    return;
  }

  // Mute.
  if (input.wasPressed('m') || input.wasPressed('M')) {
    game.muted = audio.toggleMute();
    toast(game.muted ? 'Sound off' : 'Sound on', 1);
  }
  // Torch.
  if (input.wasPressed('t') || input.wasPressed('T')) {
    if (game.player.hasTorch) {
      game.player.torchLit = !game.player.torchLit;
      toast(game.player.torchLit ? 'Torch lit' : 'Torch doused', 1);
    }
  }
  // Place campfire quickly (F) when affordable.
  if (input.wasPressed('f') || input.wasPressed('F')) {
    const recipe = RECIPES.find((r) => r.id === 'campfire');
    tryCraft(recipe);
  }
  // Pause with P.
  if (input.wasPressed('p') || input.wasPressed('P')) {
    game.paused = !game.paused;
    toast(game.paused ? 'Paused' : 'Resumed', 1);
  }
  if (game.paused) {
    input.endTick();
    return;
  }

  // Day / night clock.
  const prevFrac = game.dayFrac;
  game.dayFrac += dt / CONFIG.DAY_LENGTH_S;
  if (game.dayFrac >= 1) {
    game.dayFrac = 0;
    game.day += 1;
    game.daysSurvived += 1;
    game.score += 100;
    game.nightSpawned = false;
    audio.dawn();
    toast(`☀️ Day ${game.day} — you survived the night! (+100)`, 3);
    if (game.day > CONFIG.WIN_DAYS) {
      game.mode = 'win';
      game.won = true;
      audio.win();
      return;
    }
  }
  const nightStart = CONFIG.DAY_FRACTION;
  const targetNight = game.dayFrac >= nightStart ? 1 : 0;
  game.nightFactor += (targetNight - game.nightFactor) * Math.min(1, dt * 0.5);
  if (prevFrac < nightStart && game.dayFrac >= nightStart) {
    audio.nightfall();
    game.nightWarning = 1;
    toast('🌙 Night falls — the wolves wake', 2.5);
  }
  game.nightWarning = Math.max(0, game.nightWarning - dt * 0.25);

  // Spawn the night's wolves once, just after dark.
  if (game.nightFactor > 0.5 && !game.nightSpawned) {
    game.nightSpawned = true;
    const rng = Math.random;
    const fresh = spawnNightWolves(game.day, game.player, game.fires, rng);
    game.wolves.push(...fresh);
    toast(`${fresh.length} ember wolves prowl the dark…`, 2.5);
  }

  // Weather: an ember storm blows in from time to time.
  game.stormTimer -= dt;
  if (game.stormTimer <= 0) {
    game.storm = game.storm > 0 ? 0 : 14;
    game.stormTimer = game.storm > 0 ? 14 : 45 + Math.random() * 40;
    if (game.storm > 0) toast('🔥 An ember storm rolls in!', 2);
  }
  game.storm = Math.max(0, game.storm - dt * 0);

  // Near a lit fire?
  game.nearFire = game.fires.some(
    (f) => f.lit && Math.hypot(f.x - game.player.x, f.y - game.player.y) < 130,
  );

  // Simulation.
  updatePlayer(game.player, input, game.world, dt, hooks);
  game.wolves = updateWolves(game.wolves, game.player, game.fires, game.walls, dt, hooks);

  // Pick up dropped meat by walking over it.
  for (const d of game.drops) {
    if (Math.hypot(d.x - game.player.x, d.y - game.player.y) < 34) {
      d.taken = true;
      game.player.inv.meat = (game.player.inv.meat || 0) + CONFIG.YIELD_MEAT;
      audio.pickup();
      floater(game.player.x, game.player.y - 24, `+${CONFIG.YIELD_MEAT} raw meat`, '#e9c46a');
    }
  }
  game.drops = game.drops.filter((d) => !d.taken);

  // Camera follows the player.
  const px = game.player.x - CONFIG.VIEW_W / 2;
  const py = game.player.y - CONFIG.VIEW_H / 2;
  game.camera.x = Math.max(0, Math.min(CONFIG.WORLD_W - CONFIG.VIEW_W, px));
  game.camera.y = Math.max(0, Math.min(CONFIG.WORLD_H - CONFIG.VIEW_H, py));

  // Toasts and floaters decay.
  for (const t of game.toasts) t.life -= dt;
  game.toasts = game.toasts.filter((t) => t.life > 0);
  for (const f of game.floaters) f.life -= dt;
  game.floaters = game.floaters.filter((f) => f.life > 0);

  // Track gathered totals for the end screen.
  const inv = game.player.inv;
  game.statsGathered.wood = Math.max(game.statsGathered.wood, inv.wood);
  game.statsGathered.stone = Math.max(game.statsGathered.stone, inv.stone);
  game.statsGathered.berry = Math.max(game.statsGathered.berry, inv.berry);
  game.statsGathered.fiber = Math.max(game.statsGathered.fiber, inv.fiber);
}

function render() {
  ctx.clearRect(0, 0, CONFIG.VIEW_W, CONFIG.VIEW_H);
  if (game.mode === 'title') {
    drawTitle(ctx, game, game.time);
    return;
  }
  drawWorld(ctx, game, game.camera, game.time);
  drawPlayer(ctx, game, game.camera, game.time);
  drawWolves(ctx, game, game.camera, game.time);
  drawLight(ctx, game, game.camera);
  drawWeather(ctx, game, game.time);
  drawHUD(ctx, game);
  if (game.craftOpen) drawCraftMenu(ctx, game, input.mouse);
  if (game.paused) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(0, 0, CONFIG.VIEW_W, CONFIG.VIEW_H);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 40px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Paused', CONFIG.VIEW_W / 2, CONFIG.VIEW_H / 2);
  }
  if (game.mode === 'over') drawEndScreen(ctx, game, false);
  if (game.mode === 'win') drawEndScreen(ctx, game, true);
}

// Screenshot mode: stage a fixed scene and render one frame.
if (shotName) {
  applyShot(game, shotName);
  game.mode = 'play';
  // Let the staged toasts read; render once the fonts settle.
  setTimeout(() => render(), 120);
} else {
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    render();
    input.endTick();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

// Expose a handle for automated checks (not part of the game itself).
window.__emberfall = { game, startGame };
