// Embervale — item catalogue: every thing the player can carry, eat, burn or build
// with. Items are plain data; the rules that consume them live in crafting.js and
// player.js, so adding an item never means touching the renderer.
export const ITEMS = {
  wood: {
    id: 'wood', name: 'Pine Wood', kind: 'material',
    color: '#8a5a2b', dark: '#5d3a17',
    blurb: 'Sturdy pine planks and branches.',
  },
  stone: {
    id: 'stone', name: 'Stone', kind: 'material',
    color: '#9aa0a8', dark: '#6b7078',
    blurb: 'Grey river stone, good for tools and fires.',
  },
  fiber: {
    id: 'fiber', name: 'Dry Fiber', kind: 'material',
    color: '#c9b458', dark: '#97852f',
    blurb: 'Dry grass fiber for torches and bandages.',
  },
  berry: {
    id: 'berry', name: 'Ember Berry', kind: 'food',
    color: '#d6455a', dark: '#8f2436',
    hunger: 14, health: 2,
    blurb: 'Sweet red berries. Safe to eat raw.',
  },
  mushroom: {
    id: 'mushroom', name: 'Mistcap', kind: 'food',
    color: '#c98f4e', dark: '#8a5f2c',
    hunger: 10, health: -3,
    blurb: 'A pale cap mushroom. Filling, but a little risky raw.',
  },
  meal: {
    id: 'meal', name: 'Cooked Meal', kind: 'food',
    color: '#e8a33d', dark: '#a86f1d',
    hunger: 42, health: 12,
    blurb: 'Berries and mushrooms roasted over a campfire.',
  },
  bandage: {
    id: 'bandage', name: 'Fiber Bandage', kind: 'use',
    color: '#e8e0c8', dark: '#b3a887',
    health: 30,
    blurb: 'Clean fiber dressing. Restores 30 health.',
  },
  torch: {
    id: 'torch', name: 'Pine Torch', kind: 'tool',
    color: '#f2a541', dark: '#b97a1e',
    blurb: 'A burning brand. Light that keeps wolves at bay.',
  },
  axe: {
    id: 'axe', name: 'Stone Axe', kind: 'tool',
    color: '#7d838d', dark: '#565b63',
    blurb: 'Chops trees twice as fast and hits much harder.',
  },
};

// The four hotbar slots and what each one uses. Keys 1-4 in play.
export const HOTBAR = [
  { key: '1', item: 'berry' },
  { key: '2', item: 'mushroom' },
  { key: '3', item: 'meal' },
  { key: '4', item: 'bandage' },
];

// How many of each item a fresh run starts with.
export const STARTING_INVENTORY = {
  wood: 2,
  berry: 2,
};

export function itemName(id) {
  return ITEMS[id] ? ITEMS[id].name : id;
}

// A small floating pickup the world can drop (wood chips, berries) that the player
// walks over to collect. Kept in items.js because it is inventory-adjacent.
export function makeDrop(kind, x, y, amount) {
  return { kind, x, y, amount, bob: Math.random() * Math.PI * 2, ttl: 45 };
}
