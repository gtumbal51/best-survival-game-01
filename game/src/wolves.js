// Ember wolves: the night threat. They spawn after dark, hunt the player, and
// will not step into a lit campfire's glow. A wounded wolf may break off.
import { CONFIG } from './config.js';
import { makeRng, range } from './random.js';

export function createWolf(x, y, seed) {
  const rng = makeRng(seed);
  return {
    x,
    y,
    r: CONFIG.WOLF_R,
    health: CONFIG.WOLF_HEALTH,
    maxHealth: CONFIG.WOLF_HEALTH,
    biteCooldown: 0,
    state: 'hunt', // hunt | circle | flee
    wanderA: rng() * Math.PI * 2,
    hurtFlash: 0,
    growled: false,
    dead: false,
  };
}

export function spawnNightWolves(night, player, fires, rng) {
  const count = CONFIG.WOLF_SPAWN_NIGHT + Math.floor((night - 1) / 2);
  const wolves = [];
  for (let i = 0; i < count; i++) {
    const a = rng() * Math.PI * 2;
    const d = range(rng, 420, 620);
    wolves.push(
      createWolf(
        Math.max(40, Math.min(CONFIG.WORLD_W - 40, player.x + Math.cos(a) * d)),
        Math.max(40, Math.min(CONFIG.WORLD_H - 40, player.y + Math.sin(a) * d)),
        Math.floor(rng() * 1e9),
      ),
    );
  }
  return wolves;
}

// A lit campfire's repel radius: wolves circle outside it instead of charging in.
function fireRepel(fires, x, y) {
  for (const f of fires) {
    if (!f.lit) continue;
    const d = Math.hypot(f.x - x, f.y - y);
    if (d < CONFIG.FIRE_REPEL_R) return { fx: f.x, fy: f.y, d };
  }
  return null;
}

export function updateWolves(wolves, player, fires, walls, dt, hooks) {
  for (const w of wolves) {
    if (w.dead) continue;
    w.biteCooldown = Math.max(0, w.biteCooldown - dt);
    w.hurtFlash = Math.max(0, w.hurtFlash - dt);

    const dPlayer = Math.hypot(player.x - w.x, player.y - w.y);
    const repel = fireRepel(fires, w.x, w.y);
    const isNight = hooks.isNight();

    // Hurt badly: break off and flee.
    if (w.health < w.maxHealth * 0.3 && w.state !== 'flee') {
      w.state = 'flee';
    }

    let tx = player.x;
    let ty = player.y;
    let speed = isNight ? CONFIG.WOLF_SPEED : CONFIG.WOLF_SPEED_DAY;

    if (w.state === 'flee') {
      tx = w.x + (w.x - player.x);
      ty = w.y + (w.y - player.y);
      speed *= 1.15;
    } else if (repel) {
      // Circle the firelight at its edge, looking for an opening.
      w.state = 'circle';
      const a = Math.atan2(w.y - repel.fy, w.x - repel.fx) + dt * 0.5;
      tx = repel.fx + Math.cos(a) * (CONFIG.FIRE_REPEL_R + 12);
      ty = repel.fy + Math.sin(a) * (CONFIG.FIRE_REPEL_R + 12);
      speed *= 0.7;
    } else {
      w.state = 'hunt';
      if (!w.growled && dPlayer < 320) {
        w.growled = true;
        hooks.sfx('growl');
        hooks.toast('A wolf is hunting you!', 1.4);
      }
    }

    const dx = tx - w.x;
    const dy = ty - w.y;
    const len = Math.hypot(dx, dy) || 1;
    let nx = w.x + (dx / len) * speed * dt;
    let ny = w.y + (dy / len) * speed * dt;

    // Walls block wolves (simple push-out).
    for (const wall of walls) {
      if (Math.abs(nx - wall.x) < wall.r + w.r && Math.abs(ny - wall.y) < wall.r + w.r) {
        nx = w.x;
        ny = w.y;
        break;
      }
    }
    w.x = Math.max(w.r, Math.min(CONFIG.WORLD_W - w.r, nx));
    w.y = Math.max(w.r, Math.min(CONFIG.WORLD_H - w.r, ny));

    // Bite when in reach and not repelled.
    if (!repel && dPlayer < w.r + player.r + 8 && w.biteCooldown <= 0 && !player.dead) {
      w.biteCooldown = CONFIG.WOLF_BITE_COOLDOWN_S;
      hooks.bitePlayer(CONFIG.WOLF_BITE_DAMAGE);
    }
  }
  return wolves.filter((w) => !w.dead);
}

export function damageWolf(wolf, dmg, hooks) {
  wolf.health -= dmg;
  wolf.hurtFlash = 0.25;
  hooks.floater(wolf.x, wolf.y - 22, `-${dmg}`, '#f4d35e');
  if (wolf.health <= 0) {
    wolf.dead = true;
    hooks.sfx('wolfDie');
    hooks.floater(wolf.x, wolf.y - 22, '+2 raw meat', '#e9c46a');
    hooks.dropMeat(wolf.x, wolf.y);
  }
}
