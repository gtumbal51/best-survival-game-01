// Emberfall — tuning constants. One place for every number the game balances on,
// so a tweak never means hunting through the simulation.
export const CONFIG = {
  // World
  WORLD_W: 2400,
  WORLD_H: 1800,
  VIEW_W: 1280,
  VIEW_H: 800,
  TILE: 48,

  // Time: one full day is 210 s (150 s day, 60 s night). Win by surviving 5 days.
  DAY_LENGTH_S: 210,
  DAY_FRACTION: 150 / 210,
  WIN_DAYS: 5,

  // Player
  PLAYER_R: 16,
  WALK_SPEED: 175,
  SPRINT_SPEED: 265,
  SPRINT_STAMINA_COST: 22, // per second
  STAMINA_REGEN: 14, // per second
  MAX_HEALTH: 100,
  MAX_HUNGER: 100,
  MAX_STAMINA: 100,
  HUNGER_DRAIN: 0.55, // per second
  STARVE_DAMAGE: 3, // health per second at 0 hunger
  HEAL_NEAR_FIRE: 1.2, // health per second inside campfire warmth
  GATHER_TIME_S: 0.9, // seconds of holding E per gather tick
  ATTACK_COOLDOWN_S: 0.45,
  SPEAR_RANGE: 74,
  SPEAR_DAMAGE: 34,
  FIST_RANGE: 46,
  FIST_DAMAGE: 10,
  WOLF_BITE_DAMAGE: 12,
  WOLF_BITE_COOLDOWN_S: 1.1,

  // Wolves
  WOLF_R: 15,
  WOLF_SPEED: 150,
  WOLF_SPEED_DAY: 95,
  WOLF_HEALTH: 60,
  WOLF_SPAWN_NIGHT: 3, // wolves per night, +1 every 2nd night
  FIRE_REPEL_R: 190, // wolves will not enter this radius of a lit campfire

  // Resources per gather tick
  YIELD_WOOD: 2,
  YIELD_STONE: 2,
  YIELD_BERRY: 3,
  YIELD_FIBER: 2,
  YIELD_MEAT: 2, // raw meat from a slain wolf

  // Eating
  BERRY_FOOD: 18,
  MEAT_FOOD: 30, // cooked meat
  RAW_MEAT_FOOD: 8,
  BANDAGE_HEAL: 35,

  // Crafting costs
  COST_CAMPFIRE: { wood: 5, stone: 3 },
  COST_TORCH: { wood: 2, fiber: 1 },
  COST_SPEAR: { wood: 3, stone: 2 },
  COST_WALL: { wood: 4 },
  COST_BANDAGE: { fiber: 2 },
};
