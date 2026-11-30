// Embervale — crafting: every recipe, its cost, and what it makes. A recipe is
// data; canCraft / craft are the only functions, so the panel and the hotbar share
// the same truth. Some recipes need a campfire nearby (cooking), which the world
// checks before the craft is allowed.
export const RECIPES = [
  {
    id: 'campfire',
    name: 'Campfire',
    icon: 'fire',
    cost: { wood: 8, stone: 4 },
    needsFire: false,
    place: 'campfire',
    blurb: 'Light, warmth and safety. Wolves keep their distance.',
  },
  {
    id: 'torch',
    name: 'Pine Torch',
    icon: 'torch',
    cost: { wood: 2, fiber: 1 },
    needsFire: false,
    gives: { torch: 1 },
    blurb: 'Carried light. Wolves shy away from its glow.',
  },
  {
    id: 'axe',
    name: 'Stone Axe',
    icon: 'axe',
    cost: { wood: 3, stone: 3 },
    needsFire: false,
    gives: { axe: 1 },
    blurb: 'Chops trees twice as fast, hits twice as hard.',
  },
  {
    id: 'meal',
    name: 'Cooked Meal',
    icon: 'meal',
    cost: { berry: 2, mushroom: 1 },
    needsFire: true,
    gives: { meal: 1 },
    blurb: 'Roast berries and mushrooms. Restores 42 hunger.',
  },
  {
    id: 'bandage',
    name: 'Fiber Bandage',
    icon: 'bandage',
    cost: { fiber: 3, mushroom: 1 },
    needsFire: false,
    gives: { bandage: 1 },
    blurb: 'Restores 30 health when used.',
  },
  {
    id: 'spikes',
    name: 'Wooden Spikes',
    icon: 'spikes',
    cost: { wood: 6 },
    needsFire: false,
    place: 'spikes',
    blurb: 'Sharp stakes. Wolves that charge in get hurt.',
  },
  {
    id: 'wall',
    name: 'Pine Wall',
    icon: 'wall',
    cost: { wood: 5 },
    needsFire: false,
    place: 'wall',
    blurb: 'A sturdy log wall. Blocks wolves and sight.',
  },
];

export function recipeById(id) {
  return RECIPES.find((r) => r.id === id) || null;
}

export function hasCost(inventory, cost) {
  return Object.entries(cost).every(([item, n]) => (inventory[item] || 0) >= n);
}

export function payCost(inventory, cost) {
  for (const [item, n] of Object.entries(cost)) {
    inventory[item] = (inventory[item] || 0) - n;
    if (inventory[item] <= 0) delete inventory[item];
  }
}

// Why a recipe cannot be crafted right now: null means it can be.
export function craftBlockReason(recipe, inventory, nearFire) {
  if (!recipe) return 'Unknown recipe.';
  if (recipe.needsFire && !nearFire) return 'Needs a campfire nearby.';
  if (!hasCost(inventory, recipe.cost)) return 'Not enough materials.';
  return null;
}

export function canCraft(recipe, inventory, nearFire) {
  return craftBlockReason(recipe, inventory, nearFire) === null;
}

// Apply a craft: pay the cost and grant the item. Placement recipes are handled
// by the caller (it places the structure); this only pays and grants.
export function applyCraft(recipe, inventory) {
  payCost(inventory, recipe.cost);
  if (recipe.gives) {
    for (const [item, n] of Object.entries(recipe.gives)) {
      inventory[item] = (inventory[item] || 0) + n;
    }
  }
  return recipe;
}
