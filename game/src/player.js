// The player: movement, stamina, gathering, attacking, eating, and damage.
// Pure simulation — it reads input state and the world, and writes toasts/sfx
// through the hooks the main loop passes in.
import { CONFIG } from './config.js';
import { inPond, nearestNode, NODE_KIND } from './world.js';

export function createPlayer(x, y) {
  return {
    x,
    y,
    r: CONFIG.PLAYER_R,
    vx: 0,
    vy: 0,
    faceX: 0,
    faceY: 1,
    health: CONFIG.MAX_HEALTH,
    hunger: CONFIG.MAX_HUNGER,
    stamina: CONFIG.MAX_STAMINA,
    inv: { wood: 0, stone: 0, fiber: 0, berry: 0, meat: 0, cooked: 0, bandage: 0 },
    hasSpear: false,
    hasTorch: false,
    torchLit: false,
    gatherTarget: null,
    gatherProgress: 0,
    attackCooldown: 0,
    attackAnim: 0,
    hurtFlash: 0,
    dead: false,
  };
}

const NODE_YIELD = {
  [NODE_KIND.TREE]: { key: 'wood', amount: CONFIG.YIELD_WOOD, verb: 'Chopped wood' },
  [NODE_KIND.ROCK]: { key: 'stone', amount: CONFIG.YIELD_STONE, verb: 'Mined stone' },
  [NODE_KIND.BUSH]: { key: 'berry', amount: CONFIG.YIELD_BERRY, verb: 'Picked berries' },
  [NODE_KIND.FIBER]: { key: 'fiber', amount: CONFIG.YIELD_FIBER, verb: 'Gathered fiber' },
};

export function updatePlayer(p, input, world, dt, hooks) {
  if (p.dead) return;
  const move = input.moveVector();
  const sprinting =
    (input.keys.has('Shift') || input.keys.has('shift')) &&
    p.stamina > 1 &&
    (move.x !== 0 || move.y !== 0);
  let speed = sprinting ? CONFIG.SPRINT_SPEED : CONFIG.WALK_SPEED;
  if (inPond(world, p.x, p.y)) speed *= 0.55;

  p.x += move.x * speed * dt;
  p.y += move.y * speed * dt;
  p.x = Math.max(p.r, Math.min(CONFIG.WORLD_W - p.r, p.x));
  p.y = Math.max(p.r, Math.min(CONFIG.WORLD_H - p.r, p.y));
  if (move.x !== 0 || move.y !== 0) {
    p.faceX = move.x;
    p.faceY = move.y;
  }

  if (sprinting) {
    p.stamina = Math.max(0, p.stamina - CONFIG.SPRINT_STAMINA_COST * dt);
  } else {
    p.stamina = Math.min(CONFIG.MAX_STAMINA, p.stamina + CONFIG.STAMINA_REGEN * dt);
  }

  // Hunger drains; starving hurts.
  p.hunger = Math.max(0, p.hunger - CONFIG.HUNGER_DRAIN * dt);
  if (p.hunger <= 0) {
    p.health -= CONFIG.STARVE_DAMAGE * dt;
    hooks.toast('Starving! Eat something!', 1);
  }

  // Warmth near a lit campfire slowly heals.
  for (const f of hooks.fires()) {
    if (f.lit && Math.hypot(f.x - p.x, f.y - p.y) < 150) {
      p.health = Math.min(CONFIG.MAX_HEALTH, p.health + CONFIG.HEAL_NEAR_FIRE * dt);
      break;
    }
  }

  if (p.health <= 0) {
    p.health = 0;
    p.dead = true;
    hooks.onDeath();
    return;
  }

  p.attackCooldown = Math.max(0, p.attackCooldown - dt);
  p.attackAnim = Math.max(0, p.attackAnim - dt);
  p.hurtFlash = Math.max(0, p.hurtFlash - dt);

  // Gathering: hold E near a node.
  const target = nearestNode(world, p.x, p.y, 56);
  p.gatherTarget = target;
  if (target && input.keys.has('e')) {
    p.gatherProgress += dt;
    if (p.gatherProgress >= CONFIG.GATHER_TIME_S) {
      p.gatherProgress = 0;
      const y = NODE_YIELD[target.kind];
      target.amount -= 1;
      p.inv[y.key] = (p.inv[y.key] || 0) + y.amount;
      hooks.toast(`+${y.amount} ${y.key}`, 0.8);
      hooks.sfx('chop');
      hooks.floater(p.x, p.y - 24, `+${y.amount} ${y.key}`, '#e9c46a');
      if (target.amount <= 0) hooks.toast(`${y.verb} — node depleted`, 1);
    }
  } else {
    p.gatherProgress = 0;
  }

  // Attack: Space or left mouse click, aimed at the mouse.
  const wantAttack = input.wasPressed(' ') || input.mouse.clicked;
  if (wantAttack && p.attackCooldown <= 0) {
    p.attackCooldown = CONFIG.ATTACK_COOLDOWN_S;
    p.attackAnim = 0.22;
    const range = p.hasSpear ? CONFIG.SPEAR_RANGE : CONFIG.FIST_RANGE;
    const dmg = p.hasSpear ? CONFIG.SPEAR_DAMAGE : CONFIG.FIST_DAMAGE;
    const aimX = input.mouse.x + hooks.camera().x;
    const aimY = input.mouse.y + hooks.camera().y;
    const dx = aimX - p.x;
    const dy = aimY - p.y;
    const len = Math.hypot(dx, dy) || 1;
    p.faceX = dx / len;
    p.faceY = dy / len;
    hooks.sfx('swing');
    hooks.melee(p.x + (dx / len) * range * 0.6, p.y + (dy / len) * range * 0.6, range, dmg);
  }

  // Eat berries (1), cooked meat (2), raw meat (3), bandage (4).
  if (input.wasPressed('1')) eatItem(p, 'berry', CONFIG.BERRY_FOOD, hooks);
  if (input.wasPressed('2')) eatItem(p, 'cooked', CONFIG.MEAT_FOOD, hooks);
  if (input.wasPressed('3')) eatItem(p, 'meat', CONFIG.RAW_MEAT_FOOD, hooks);
  if (input.wasPressed('4')) useBandage(p, hooks);
}

function eatItem(p, key, food, hooks) {
  if ((p.inv[key] || 0) <= 0) {
    hooks.toast(`No ${key} to eat`, 0.8);
    return;
  }
  p.inv[key] -= 1;
  p.hunger = Math.min(CONFIG.MAX_HUNGER, p.hunger + food);
  hooks.sfx('eat');
  hooks.floater(p.x, p.y - 24, `+${food} hunger`, '#7fb069');
}

function useBandage(p, hooks) {
  if ((p.inv.bandage || 0) <= 0) {
    hooks.toast('No bandage', 0.8);
    return;
  }
  if (p.health >= CONFIG.MAX_HEALTH) {
    hooks.toast('Already at full health', 0.8);
    return;
  }
  p.inv.bandage -= 1;
  p.health = Math.min(CONFIG.MAX_HEALTH, p.health + CONFIG.BANDAGE_HEAL);
  hooks.sfx('eat');
  hooks.floater(p.x, p.y - 24, `+${CONFIG.BANDAGE_HEAL} health`, '#e07a5f');
}

export function damagePlayer(p, amount, hooks) {
  if (p.dead) return;
  p.health -= amount;
  p.hurtFlash = 0.35;
  hooks.sfx('hurt');
  hooks.floater(p.x, p.y - 24, `-${amount}`, '#e63946');
  if (p.health <= 0) {
    p.health = 0;
    p.dead = true;
    hooks.onDeath();
  }
}
