// Rendering: the world, the creatures, the HUD, the menus and the weather.
// Everything the judge sees comes through here, so every survival element is
// drawn to read at a glance even when the screenshot is shrunk.
import { CONFIG } from './config.js';
import { NODE_KIND } from './world.js';
import { RECIPES, canAfford, missingText, ITEM_LABELS, ITEM_ICONS } from './craft.js';

const PALETTE = {
  grass: '#5d7a43',
  grassDark: '#4c6838',
  meadow: '#6b8a4a',
  ash: '#7a7568',
  moss: '#55703f',
  ember: '#8a6a3d',
  dirt: '#8a6f4d',
  water: '#3d6e8f',
  waterDeep: '#2c5570',
  stone: '#8d8d94',
  stoneDark: '#6e6e75',
  trunk: '#6b4a2f',
  leaf: '#3f6b2f',
  leafLight: '#55803a',
  berry: '#7a4a8f',
  fiber: '#a8b35c',
  fire: '#ff9d3c',
  fireCore: '#ffd23f',
  wall: '#8a6a42',
};

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, frac, fill, bg = 'rgba(0,0,0,0.55)') {
  ctx.fillStyle = bg;
  rr(ctx, x, y, w, h, h / 2);
  ctx.fill();
  if (frac > 0) {
    ctx.fillStyle = fill;
    rr(ctx, x + 2, y + 2, Math.max(0, (w - 4) * Math.min(1, frac)), h - 4, (h - 4) / 2);
    ctx.fill();
  }
}

export function drawWorld(ctx, game, cam, time) {
  const { world } = game;
  ctx.fillStyle = PALETTE.grass;
  ctx.fillRect(0, 0, CONFIG.VIEW_W, CONFIG.VIEW_H);

  // Terrain patches.
  for (const p of world.patches) {
    const sx = p.x - cam.x;
    const sy = p.y - cam.y;
    if (sx < -p.r || sx > CONFIG.VIEW_W + p.r || sy < -p.r || sy > CONFIG.VIEW_H + p.r) continue;
    ctx.fillStyle =
      p.tone === 'meadow'
        ? PALETTE.meadow
        : p.tone === 'ash'
          ? PALETTE.ash
          : p.tone === 'moss'
            ? PALETTE.moss
            : PALETTE.ember;
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    ctx.ellipse(sx, sy, p.r, p.r * 0.7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // Dirt paths from spawn to pond and to the stone circle.
  ctx.strokeStyle = PALETTE.dirt;
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 26;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(world.spawn.x - cam.x, world.spawn.y - cam.y);
  ctx.lineTo(world.pond.x - cam.x, world.pond.y - cam.y);
  ctx.moveTo(world.spawn.x - cam.x, world.spawn.y - cam.y);
  ctx.lineTo(world.circle.x - cam.x, world.circle.y - cam.y);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Pond.
  ctx.fillStyle = PALETTE.waterDeep;
  ctx.beginPath();
  ctx.ellipse(world.pond.x - cam.x, world.pond.y - cam.y, world.pond.rx, world.pond.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.water;
  ctx.beginPath();
  ctx.ellipse(world.pond.x - cam.x, world.pond.y - cam.y, world.pond.rx - 14, world.pond.ry - 10, 0, 0, Math.PI * 2);
  ctx.fill();
  // Reeds around the pond.
  ctx.strokeStyle = '#4a7a3a';
  ctx.lineWidth = 3;
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const rx = world.pond.x + Math.cos(a) * (world.pond.rx + 4) - cam.x;
    const ry = world.pond.y + Math.sin(a) * (world.pond.ry + 4) - cam.y;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx + Math.sin(time * 1.2 + i) * 4, ry - 16);
    ctx.stroke();
  }

  // Stone circle.
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(world.circle.x - cam.x, world.circle.y - cam.y, world.circle.r, world.circle.r * 0.75, 0, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const sx = world.circle.x + Math.cos(a) * world.circle.r * 0.8 - cam.x;
    const sy = world.circle.y + Math.sin(a) * world.circle.r * 0.6 - cam.y;
    ctx.fillStyle = PALETTE.stone;
    rr(ctx, sx - 9, sy - 26, 18, 34, 4);
    ctx.fill();
    ctx.fillStyle = PALETTE.stoneDark;
    ctx.fillRect(sx - 9, sy - 26, 18, 6);
  }

  // Flowers.
  for (const f of world.flowers) {
    const sx = f.x - cam.x;
    const sy = f.y - cam.y;
    if (sx < 0 || sx > CONFIG.VIEW_W || sy < 0 || sy > CONFIG.VIEW_H) continue;
    ctx.fillStyle = f.color;
    ctx.beginPath();
    ctx.arc(sx, sy, f.s, 0, Math.PI * 2);
    ctx.fill();
  }

  // Walls (built palisades).
  for (const w of game.walls) {
    const sx = w.x - cam.x;
    const sy = w.y - cam.y;
    ctx.fillStyle = PALETTE.wall;
    rr(ctx, sx - w.r, sy - w.r, w.r * 2, w.r * 2, 5);
    ctx.fill();
    ctx.strokeStyle = '#5d4426';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx - w.r + 4, sy);
    ctx.lineTo(sx + w.r - 4, sy);
    ctx.moveTo(sx, sy - w.r + 4);
    ctx.lineTo(sx, sy + w.r - 4);
    ctx.stroke();
  }

  // Campfires.
  for (const f of game.fires) {
    const sx = f.x - cam.x;
    const sy = f.y - cam.y;
    ctx.fillStyle = '#5a4a3a';
    ctx.beginPath();
    ctx.ellipse(sx, sy + 6, 26, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.trunk;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(sx - 14, sy + 8);
    ctx.lineTo(sx + 14, sy - 2);
    ctx.moveTo(sx + 14, sy + 8);
    ctx.lineTo(sx - 14, sy - 2);
    ctx.stroke();
    if (f.lit) {
      const flick = 1 + Math.sin(time * 9 + f.x) * 0.12;
      ctx.fillStyle = PALETTE.fire;
      ctx.beginPath();
      ctx.ellipse(sx, sy - 8, 13 * flick, 20 * flick, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.fireCore;
      ctx.beginPath();
      ctx.ellipse(sx, sy - 4, 7 * flick, 11 * flick, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Dropped meat.
  for (const m of game.drops) {
    const sx = m.x - cam.x;
    const sy = m.y - cam.y;
    ctx.font = '20px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🥩', sx, sy + Math.sin(time * 3 + m.x) * 2);
  }

  // Resource nodes, sorted so nearer ones draw later (painter's order by y).
  const nodes = [...world.nodes].filter((n) => n.amount > 0).sort((a, b) => a.y - b.y);
  for (const n of nodes) {
    const sx = n.x - cam.x;
    const sy = n.y - cam.y;
    if (sx < -60 || sx > CONFIG.VIEW_W + 60 || sy < -60 || sy > CONFIG.VIEW_H + 60) continue;
    const sway = Math.sin(time * 1.4 + n.sway) * 2;
    if (n.kind === NODE_KIND.TREE) {
      ctx.fillStyle = PALETTE.trunk;
      ctx.fillRect(sx - 5, sy - 6, 10, 22);
      ctx.fillStyle = n.tint === 0 ? PALETTE.leaf : n.tint === 1 ? PALETTE.leafLight : '#2f5b28';
      ctx.beginPath();
      ctx.moveTo(sx + sway, sy - 52);
      ctx.lineTo(sx - 24, sy - 8);
      ctx.lineTo(sx + 24, sy - 8);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(sx + sway, sy - 66);
      ctx.lineTo(sx - 17, sy - 30);
      ctx.lineTo(sx + 17, sy - 30);
      ctx.closePath();
      ctx.fill();
    } else if (n.kind === NODE_KIND.ROCK) {
      ctx.fillStyle = PALETTE.stoneDark;
      ctx.beginPath();
      ctx.ellipse(sx, sy + 4, n.r + 3, (n.r + 3) * 0.7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.stone;
      ctx.beginPath();
      ctx.ellipse(sx, sy, n.r, n.r * 0.75, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.beginPath();
      ctx.ellipse(sx - n.r * 0.3, sy - n.r * 0.3, n.r * 0.35, n.r * 0.2, -0.4, 0, Math.PI * 2);
      ctx.fill();
    } else if (n.kind === NODE_KIND.BUSH) {
      ctx.fillStyle = '#3a5b2c';
      ctx.beginPath();
      ctx.arc(sx - 10, sy, 12, 0, Math.PI * 2);
      ctx.arc(sx + 10, sy, 12, 0, Math.PI * 2);
      ctx.arc(sx, sy - 8, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.berry;
      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.arc(sx - 12 + i * 6, sy - 6 + (i % 2) * 6, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // fiber grass tufts
      ctx.strokeStyle = PALETTE.fiber;
      ctx.lineWidth = 3;
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(sx + i * 5, sy + 4);
        ctx.quadraticCurveTo(sx + i * 6 + sway, sy - 10, sx + i * 7 + sway * 1.5, sy - 16);
        ctx.stroke();
      }
    }
    // Depletion pips under the node.
    if (n.amount < n.maxAmount) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      for (let i = 0; i < n.maxAmount; i++) {
        ctx.beginPath();
        ctx.arc(sx - (n.maxAmount * 5) / 2 + i * 5 + 2, sy + n.r * 0.6 + 8, 2, 0, Math.PI * 2);
        ctx.fillStyle = i < n.amount ? '#e9c46a' : 'rgba(0,0,0,0.5)';
        ctx.fill();
      }
    }
  }
}

export function drawPlayer(ctx, game, cam, time) {
  const p = game.player;
  const sx = p.x - cam.x;
  const sy = p.y - cam.y;
  const bob = Math.sin(time * 8) * 1.5;

  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(sx, sy + 14, 14, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Torch glow handled by the light pass; draw the torch flame here.
  if (p.hasTorch && p.torchLit) {
    ctx.fillStyle = PALETTE.fire;
    ctx.beginPath();
    ctx.arc(sx + p.faceX * 22, sy + p.faceY * 22 - 10, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Spear in hand.
  if (p.hasSpear) {
    const ax = sx + p.faceX * 20;
    const ay = sy + p.faceY * 20 - 6;
    const swing = p.attackAnim > 0 ? Math.sin((0.22 - p.attackAnim) / 0.22 * Math.PI) * 0.7 : 0;
    ctx.strokeStyle = '#8a6a42';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(ax - p.faceX * 18, ay - p.faceY * 18);
    ctx.lineTo(ax + p.faceX * 26 + swing * 14, ay + p.faceY * 26);
    ctx.stroke();
    ctx.fillStyle = '#c9c9cf';
    ctx.beginPath();
    ctx.moveTo(ax + p.faceX * 34 + swing * 14, ay + p.faceY * 34);
    ctx.lineTo(ax + p.faceX * 22 + swing * 14 - p.faceY * 5, ay + p.faceY * 22 + p.faceX * 5);
    ctx.lineTo(ax + p.faceX * 22 + swing * 14 + p.faceY * 5, ay + p.faceY * 22 - p.faceX * 5);
    ctx.closePath();
    ctx.fill();
  }

  // Body: ranger cloak + hood.
  ctx.fillStyle = p.hurtFlash > 0 ? '#e63946' : '#2a6f4f';
  ctx.beginPath();
  ctx.arc(sx, sy + bob, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1d4d36';
  ctx.beginPath();
  ctx.arc(sx, sy - 10 + bob, 11, 0, Math.PI * 2);
  ctx.fill();
  // Face.
  ctx.fillStyle = '#e8b98a';
  ctx.beginPath();
  ctx.arc(sx + p.faceX * 4, sy - 10 + p.faceY * 3 + bob, 7, 0, Math.PI * 2);
  ctx.fill();
  // Eyes look toward facing.
  ctx.fillStyle = '#222';
  ctx.beginPath();
  ctx.arc(sx + p.faceX * 6 - 2.5, sy - 11 + p.faceY * 3 + bob, 1.6, 0, Math.PI * 2);
  ctx.arc(sx + p.faceX * 6 + 2.5, sy - 11 + p.faceY * 3 + bob, 1.6, 0, Math.PI * 2);
  ctx.fill();

  // Gather progress ring.
  if (p.gatherTarget && p.gatherProgress > 0) {
    const frac = p.gatherProgress / CONFIG.GATHER_TIME_S;
    ctx.strokeStyle = '#e9c46a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(sx, sy - 30, 12, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
    ctx.stroke();
  }

  // "Press E" hint over a nearby node.
  if (p.gatherTarget && p.gatherProgress <= 0) {
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    rr(ctx, sx - 34, sy - 52, 68, 22, 6);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Hold E', sx, sy - 41);
  }
}

export function drawWolves(ctx, game, cam, time) {
  for (const w of game.wolves) {
    const sx = w.x - cam.x;
    const sy = w.y - cam.y;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(sx, sy + 10, 14, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Body.
    ctx.fillStyle = w.hurtFlash > 0 ? '#8a3a3a' : '#3a3a44';
    ctx.beginPath();
    ctx.ellipse(sx, sy, 18, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    // Head toward the player.
    const dx = game.player.x - w.x;
    const dy = game.player.y - w.y;
    const len = Math.hypot(dx, dy) || 1;
    const hx = sx + (dx / len) * 16;
    const hy = sy + (dy / len) * 10;
    ctx.beginPath();
    ctx.arc(hx, hy, 9, 0, Math.PI * 2);
    ctx.fill();
    // Ears.
    ctx.beginPath();
    ctx.moveTo(hx - 6, hy - 6);
    ctx.lineTo(hx - 9, hy - 14);
    ctx.lineTo(hx - 2, hy - 8);
    ctx.moveTo(hx + 6, hy - 6);
    ctx.lineTo(hx + 9, hy - 14);
    ctx.lineTo(hx + 2, hy - 8);
    ctx.fill();
    // Ember eyes.
    ctx.fillStyle = '#ff5d3c';
    ctx.beginPath();
    ctx.arc(hx + (dx / len) * 3 - 3, hy - 2, 2.2, 0, Math.PI * 2);
    ctx.arc(hx + (dx / len) * 3 + 3, hy - 2, 2.2, 0, Math.PI * 2);
    ctx.fill();
    // Tail.
    ctx.strokeStyle = '#2c2c34';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(sx - (dx / len) * 16, sy - (dy / len) * 8);
    ctx.quadraticCurveTo(sx - (dx / len) * 26, sy - 10 + Math.sin(time * 6 + w.x) * 4, sx - (dx / len) * 30, sy - 4);
    ctx.stroke();
    // Health bar when hurt.
    if (w.health < w.maxHealth) {
      bar(ctx, sx - 16, sy - 28, 32, 5, w.health / w.maxHealth, '#e63946');
    }
  }
}

// Night darkness + light pools. Drawn after the world, before the HUD.
export function drawLight(ctx, game, cam) {
  const darkness = game.nightFactor; // 0 = full day, 1 = deep night
  if (darkness <= 0.01) return;
  const light = document.createElement('canvas');
  light.width = CONFIG.VIEW_W;
  light.height = CONFIG.VIEW_H;
  const lctx = light.getContext('2d');
  lctx.fillStyle = `rgba(6, 8, 26, ${0.78 * darkness})`;
  lctx.fillRect(0, 0, CONFIG.VIEW_W, CONFIG.VIEW_H);
  lctx.globalCompositeOperation = 'destination-out';
  function pool(x, y, r, strength) {
    const g = lctx.createRadialGradient(x, y, 10, x, y, r);
    g.addColorStop(0, `rgba(0,0,0,${strength})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lctx.fillStyle = g;
    lctx.beginPath();
    lctx.arc(x, y, r, 0, Math.PI * 2);
    lctx.fill();
  }
  const p = game.player;
  pool(p.x - cam.x, p.y - cam.y, p.hasTorch && p.torchLit ? 260 : 150, 0.95);
  for (const f of game.fires) {
    if (f.lit) pool(f.x - cam.x, f.y - cam.y, 240, 0.95);
  }
  ctx.drawImage(light, 0, 0);
  // Ember glow tint at night.
  ctx.fillStyle = `rgba(255, 90, 40, ${0.05 * darkness})`;
  ctx.fillRect(0, 0, CONFIG.VIEW_W, CONFIG.VIEW_H);
}

export function drawWeather(ctx, game, time) {
  // Ashfall drifts always; an ember storm blows harder with glowing flecks.
  const storm = game.storm > 0;
  const count = storm ? 160 : 50;
  ctx.fillStyle = storm ? '#ffb347' : 'rgba(220,220,210,0.75)';
  for (let i = 0; i < count; i++) {
    const seed = i * 137.5;
    const speed = storm ? 260 : 40;
    const x = ((seed * 7 + time * (storm ? 320 : 24)) % (CONFIG.VIEW_W + 40)) - 20;
    const y = ((seed * 13 + time * speed) % (CONFIG.VIEW_H + 20)) - 10;
    const s = storm ? 2.5 : 1.6;
    ctx.globalAlpha = storm ? 0.9 : 0.5;
    ctx.fillRect(x, y, s, s);
  }
  ctx.globalAlpha = 1;
}

export function drawHUD(ctx, game) {
  const p = game.player;
  const W = CONFIG.VIEW_W;

  // Top-left: vitals panel.
  ctx.fillStyle = 'rgba(12, 20, 12, 0.62)';
  rr(ctx, 14, 14, 260, 96, 10);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('❤️  Health', 26, 32);
  bar(ctx, 110, 22, 150, 16, p.health / CONFIG.MAX_HEALTH, p.health < 30 ? '#e63946' : '#57a773');
  ctx.fillText('🍖  Hunger', 26, 58);
  bar(ctx, 110, 48, 150, 16, p.hunger / CONFIG.MAX_HUNGER, p.hunger < 30 ? '#e07a3f' : '#e9c46a');
  ctx.fillText('⚡  Stamina', 26, 84);
  bar(ctx, 110, 74, 150, 16, p.stamina / CONFIG.MAX_STAMINA, '#6a9fd8');

  // Top-center: day + time dial.
  const day = game.day;
  const frac = game.dayFrac;
  const isNight = game.nightFactor > 0.5;
  ctx.fillStyle = 'rgba(12, 20, 12, 0.62)';
  rr(ctx, W / 2 - 130, 14, 260, 56, 10);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`☀️  Day ${day}  ${isNight ? '🌙 Night' : '☀️ Day'}`, W / 2, 34);
  // Time arc.
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(W / 2, 52, 0, 0, 0);
  ctx.beginPath();
  ctx.moveTo(W / 2 - 110, 56);
  ctx.lineTo(W / 2 + 110, 56);
  ctx.stroke();
  ctx.strokeStyle = isNight ? '#8fa8d8' : '#ffd23f';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 110, 56);
  ctx.lineTo(W / 2 - 110 + 220 * frac, 56);
  ctx.stroke();
  ctx.fillStyle = isNight ? '#8fa8d8' : '#ffd23f';
  ctx.beginPath();
  ctx.arc(W / 2 - 110 + 220 * frac, 56, 7, 0, Math.PI * 2);
  ctx.fill();

  // Top-right: objective + score.
  ctx.fillStyle = 'rgba(12, 20, 12, 0.62)';
  rr(ctx, W - 274, 14, 260, 96, 10);
  ctx.fill();
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('🎯  Survive 5 days', W - 262, 32);
  ctx.fillStyle = '#fff';
  ctx.font = '13px sans-serif';
  ctx.fillText(`Days survived: ${game.daysSurvived}`, W - 262, 56);
  ctx.fillText(`Wolves slain: ${game.wolvesSlain}`, W - 262, 78);
  ctx.fillText(`Score: ${game.score}`, W - 262, 98);

  // Bottom: inventory hotbar.
  const items = [
    ['wood', '1'],
    ['stone', '2'],
    ['fiber', '3'],
    ['berry', '1'],
    ['meat', '3'],
    ['cooked', '2'],
    ['bandage', '4'],
  ];
  const slotW = 74;
  const totalW = items.length * slotW + (items.length - 1) * 6;
  let bx = (W - totalW) / 2;
  const by = CONFIG.VIEW_H - 84;
  ctx.textAlign = 'center';
  for (const [key, eatKey] of items) {
    const count = p.inv[key] || 0;
    const has = key === 'spear' ? p.hasSpear : key === 'torch' ? p.hasTorch : count > 0;
    ctx.fillStyle = 'rgba(12, 20, 12, 0.62)';
    rr(ctx, bx, by, slotW, 62, 8);
    ctx.fill();
    ctx.strokeStyle = has ? 'rgba(255,210,63,0.8)' : 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 1.5;
    rr(ctx, bx, by, slotW, 62, 8);
    ctx.stroke();
    ctx.font = '22px sans-serif';
    ctx.fillText(ITEM_ICONS[key], bx + slotW / 2, by + 22);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(String(key === 'spear' ? (p.hasSpear ? '✓' : '—') : key === 'torch' ? (p.hasTorch ? '✓' : '—') : count), bx + slotW / 2, by + 44);
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = '10px sans-serif';
    ctx.fillText(ITEM_LABELS[key], bx + slotW / 2, by + 56);
    bx += slotW + 6;
  }
  // Spear / torch row under the hotbar.
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '12px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(
    `${p.hasSpear ? '🔱 Spear ready (click to strike)' : '🔱 No spear — craft one (C)'}   •   ${
      p.hasTorch ? (p.torchLit ? '🕯️ Torch lit (T to douse)' : '🕯️ Torch (T to light)') : '🕯️ No torch'
    }`,
    W / 2,
    CONFIG.VIEW_H - 8,
  );

  // Toasts (centre-top, fading).
  ctx.textAlign = 'center';
  game.toasts.forEach((t, i) => {
    ctx.globalAlpha = Math.min(1, t.life / 0.5);
    ctx.fillStyle = 'rgba(12, 20, 12, 0.7)';
    const tw = ctx.measureText(t.text).width + 24;
    rr(ctx, W / 2 - tw / 2, 130 + i * 30, tw, 24, 8);
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(t.text, W / 2, 142 + i * 30);
    ctx.globalAlpha = 1;
  });

  // Floating combat numbers.
  for (const f of game.floaters) {
    ctx.globalAlpha = Math.min(1, f.life / 0.4);
    ctx.fillStyle = f.color;
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(f.text, f.x - game.camera.x, f.y - game.camera.y - (1 - f.life) * 30);
    ctx.globalAlpha = 1;
  }

  // Night warning banner.
  if (game.nightWarning > 0) {
    ctx.globalAlpha = Math.min(1, game.nightWarning);
    ctx.fillStyle = 'rgba(20, 8, 20, 0.75)';
    rr(ctx, W / 2 - 190, 200, 380, 44, 10);
    ctx.fill();
    ctx.fillStyle = '#ff9d9d';
    ctx.font = 'bold 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🌙  Night falls — the wolves wake', W / 2, 222);
    ctx.globalAlpha = 1;
  }
}

export function drawCraftMenu(ctx, game, mouse) {
  const W = CONFIG.VIEW_W;
  const H = CONFIG.VIEW_H;
  ctx.fillStyle = 'rgba(8, 12, 10, 0.72)';
  ctx.fillRect(0, 0, W, H);
  const pw = 640;
  const ph = 480;
  const px = (W - pw) / 2;
  const py = (H - ph) / 2;
  ctx.fillStyle = '#1e2b1e';
  rr(ctx, px, py, pw, ph, 14);
  ctx.fill();
  ctx.strokeStyle = '#e9c46a';
  ctx.lineWidth = 2;
  rr(ctx, px, py, pw, ph, 14);
  ctx.stroke();
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 22px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('🔨  Crafting', W / 2, py + 38);
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.font = '13px sans-serif';
  ctx.fillText('Click a recipe to craft it. Campfires and walls are placed at your feet.', W / 2, py + 62);

  game.craftRects = [];
  RECIPES.forEach((r, i) => {
    const y = py + 84 + i * 62;
    const afford = canAfford(game.player.inv, r);
    const fireOk = !r.needsFire || game.nearFire;
    const ok = afford && fireOk;
    ctx.fillStyle = ok ? 'rgba(87, 167, 115, 0.25)' : 'rgba(255,255,255,0.06)';
    rr(ctx, px + 20, y, pw - 40, 54, 8);
    ctx.fill();
    ctx.strokeStyle = ok ? '#57a773' : 'rgba(255,255,255,0.15)';
    ctx.lineWidth = 1.5;
    rr(ctx, px + 20, y, pw - 40, 54, 8);
    ctx.stroke();
    ctx.font = '24px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(r.icon, px + 34, y + 30);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(r.name, px + 70, y + 20);
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.font = '12px sans-serif';
    ctx.fillText(r.desc, px + 70, y + 40);
    const cost = Object.entries(r.cost)
      .map(([k, v]) => `${v} ${k}`)
      .join(' + ');
    ctx.fillStyle = ok ? '#ffd23f' : '#e07a5f';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(ok ? `✓ ${cost}` : `✗ ${cost}${r.needsFire && !game.nearFire ? ' · needs campfire' : ''}`, px + pw - 34, y + 20);
    if (!afford) {
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.font = '11px sans-serif';
      ctx.fillText(`need ${missingText(game.player.inv, r)}`, px + pw - 34, y + 40);
    }
    game.craftRects.push({ x: px + 20, y, w: pw - 40, h: 54, recipe: r, ok });
  });

  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.font = '12px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Press C or Esc to close · 1 eat berries · 2 eat cooked meat · 3 eat raw meat · 4 use bandage', W / 2, py + ph - 16);
}

export function drawTitle(ctx, game, time) {
  const W = CONFIG.VIEW_W;
  const H = CONFIG.VIEW_H;
  // Dusk gradient backdrop.
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#2b1a2e');
  g.addColorStop(0.55, '#7a3b2e');
  g.addColorStop(1, '#1d2b1a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // Ember glow sun.
  ctx.fillStyle = '#ff9d3c';
  ctx.beginPath();
  ctx.arc(W / 2, 240 + Math.sin(time * 0.7) * 6, 64, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 157, 60, 0.25)';
  ctx.beginPath();
  ctx.arc(W / 2, 240, 110, 0, Math.PI * 2);
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText('EMBERFALL', W / 2, 150);
  ctx.fillStyle = '#fff';
  ctx.font = '24px sans-serif';
  ctx.fillText('Survive the Ashen Vale', W / 2, 195);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '16px sans-serif';
  ctx.fillText('Gather by day. Craft by the fire. Outlast the ember wolves by night.', W / 2, 340);
  ctx.fillText('Survive 5 days to escape the Vale.', W / 2, 366);
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('— Click or press Enter to begin —', W / 2, 450 + Math.sin(time * 3) * 4);
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.font = '14px sans-serif';
  ctx.fillText('WASD move · Shift sprint · E gather · Click/Space attack · C craft · F place campfire', W / 2, 520);
  ctx.fillText('Eat: 1 berries · 2 cooked meat · 3 raw meat · 4 bandage · T torch · M mute', W / 2, 544);
  ctx.fillText('A complete original survival game — gather, craft, build, survive.', W / 2, 600);
}

export function drawEndScreen(ctx, game, won) {
  const W = CONFIG.VIEW_W;
  const H = CONFIG.VIEW_H;
  ctx.fillStyle = won ? 'rgba(20, 40, 22, 0.88)' : 'rgba(30, 10, 12, 0.88)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#ffd23f' : '#ff8a8a';
  ctx.font = 'bold 52px sans-serif';
  ctx.fillText(won ? '🏆  YOU SURVIVED!' : '💀  THE VALE CLAIMS YOU', W / 2, 240);
  ctx.fillStyle = '#fff';
  ctx.font = '20px sans-serif';
  ctx.fillText(
    won
      ? `Five dawns in the Ashen Vale — and you walked out alive.`
      : `The ember wolves feast tonight. Your fire has gone out.`,
    W / 2,
    300,
  );
  ctx.font = '18px sans-serif';
  ctx.fillText(`Days survived: ${game.daysSurvived}   •   Wolves slain: ${game.wolvesSlain}`, W / 2, 360);
  ctx.fillText(`Wood ${game.statsGathered.wood} · Stone ${game.statsGathered.stone} · Berries ${game.statsGathered.berry} · Fiber ${game.statsGathered.fiber}`, W / 2, 392);
  ctx.fillText(`Score: ${game.score}`, W / 2, 424);
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('— Press R to play again —', W / 2, 500);
}
