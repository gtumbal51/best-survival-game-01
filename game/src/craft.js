// Crafting: the recipes, their costs, and what each craft gives the player.
// The menu reads this table; the simulation applies it.
import { CONFIG } from './config.js';

export const RECIPES = [
  {
    id: 'campfire',
    name: 'Campfire',
    desc: 'Warm light. Wolves will not enter its glow. Heals you nearby.',
    cost: { ...CONFIG.COST_CAMPFIRE },
    icon: '🔥',
  },
  {
    id: 'torch',
    name: 'Torch',
    desc: 'Carried light. Widens your sight at night.',
    cost: { ...CONFIG.COST_TORCH },
    icon: '🕯️',
  },
  {
    id: 'spear',
    name: 'Spear',
    desc: 'A real weapon. Long reach, heavy hits.',
    cost: { ...CONFIG.COST_SPEAR },
    icon: '🔱',
  },
  {
    id: 'wall',
    name: 'Palisade Wall',
    desc: 'A wooden wall. Wolves must go around it.',
    cost: { ...CONFIG.COST_WALL },
    icon: '🪵',
  },
  {
    id: 'bandage',
    name: 'Bandage',
    desc: 'Woven fiber. Restores 35 health.',
    cost: { ...CONFIG.COST_BANDAGE },
    icon: '🩹',
  },
  {
    id: 'cooked',
    name: 'Cooked Meat',
    desc: 'Roast raw meat at a campfire. Fills 30 hunger.',
    cost: { meat: 1 },
    needsFire: true,
    icon: '🍖',
  },
];

export function canAfford(inv, recipe) {
  for (const [k, v] of Object.entries(recipe.cost)) {
    if ((inv[k] || 0) < v) return false;
  }
  return true;
}

export function missingText(inv, recipe) {
  const missing = [];
  for (const [k, v] of Object.entries(recipe.cost)) {
    const have = inv[k] || 0;
    if (have < v) missing.push(`${v - have} more ${k}`);
  }
  return missing.join(', ');
}

export function payCost(inv, recipe) {
  for (const [k, v] of Object.entries(recipe.cost)) {
    inv[k] = (inv[k] || 0) - v;
  }
}

// Item labels for the inventory bar.
export const ITEM_LABELS = {
  wood: 'Wood',
  stone: 'Stone',
  fiber: 'Fiber',
  berry: 'Berries',
  meat: 'Raw Meat',
  cooked: 'Cooked Meat',
  spear: 'Spear',
  torch: 'Torch',
  bandage: 'Bandage',
};

export const ITEM_ICONS = {
  wood: '🪵',
  stone: '🪨',
  fiber: '🌿',
  berry: '🫐',
  meat: '🥩',
  cooked: '🍖',
  spear: '🔱',
  torch: '🕯️',
  bandage: '🩹',
};
