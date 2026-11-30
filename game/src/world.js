// Embervale — the world: island generation, the day/night clock, weather, and
// everything placed on the island (trees, rocks, bushes, structures, drops).
// The world owns the simulation state that is not the player or the wolves.
import { WORLD, TIME, YIELD, WEATHER, STRUCTURE, PLAYER } from './config.js';
import { makeRng, range, rangeInt, chance } from './random.js';
import { makeDrop } from './items.js';

export const KIND_TREE = 'tree';
export const KIND_ROCK = 'rock';
export const KIND_BUSH = 'bush';
export const KIND_MUSHROOM = 'mushroom';
export const KIND_GRASS = 'grass';
export const KIND_FLOWER = 'flower';

export function createWorld(seed) {
  const rng = makeRng(seed);
  const world = {
    seed,
    rng,
    day: 1,
    timeOfDay: 0.08, // 0..1 across one day; 0 = dawn
    rain: null, // { until, intensity } or null
    rainTimer: range(rng, 20, 60),
    fog: WEATHER.fogBase,
    trees: [],
    rocks: [],
    bushes: [],
    mushrooms: [],
    grass: [],
    flowers: [],
    structures: [], // { kind: campfire|spikes|wall, x, y, health, lit, age }
    drops: [],
    messages: [], // floating world text { x, y, text, color, ttl }
    stats: { gathered: 0, crafted: 0, kills: 0, treesChopped: 0, mealsCooked: 0 },
  };

  const inPond = (x, y) => {
    const dx = (x - WORLD.pond.x) / WORLD.pond.rx;
    const dy = (y - WORLD.pond.y) / WORLD.pond.ry;
    return dx * dx + dy * dy < 1;
  };
  const clearSpot = () => {
    for (let tries = 0; tries < 40; tries += 1) {
      const x = range(rng, WORLD.beachMargin, WORLD.width - WORLD.beachMargin);
      const y = range(rng, WORLD.beachMargin, WORLD.height - WORLD.beachMargin);
      if (!inPond(x, y)) return { x, y };
    }
    return { x: WORLD.width / 2, y: WORLD.height / 2 };
  };

  for (let i = 0; i < WORLD.trees; i += 1) {
    const p = clearSpot();
    world.trees.push({ kind: KIND_TREE, x: p.x, y: p.y, hp: YIELD.treeHits, maxHp: YIELD.treeHits, size: range(rng, 0.8, 1.3), sway: rng() * Math.PI * 2, tint: range(rng, -8, 8) });
  }
  for (let i = 0; i < WORLD.rocks; i += 1) {
    const p = clearSpot();
    world.rocks.push({ kind: KIND_ROCK, x: p.x, y: p.y, hp: YIELD.rockHits, maxHp: YIELD.rockHits, size: range(rng, 0.7, 1.4), rot: rng() * Math.PI });
  }
  for (let i = 0; i < WORLD.bushes; i += 1) {
    const p = clearSpot();
    world.bushes.push({ kind: KIND_BUSH, x: p.x, y: p.y, berries: YIELD.bushBerries, size: range(rng, 0.85, 1.2) });
  }
  for (let i = 0; i < WORLD.mushrooms; i += 1) {
    const p = clearSpot();
    world.mushrooms.push({ kind: KIND_MUSHROOM, x: p.x, y: p.y, picked: false, size: range(rng, 0.8, 1.2) });
  }
  for (let i = 0; i < WORLD.grassTufts; i += 1) {
    const p = clearSpot();
    world.grass.push({ kind: KIND_GRASS, x: p.x, y: p.y, size: range(rng, 0.7, 1.3), sway: rng() * Math.PI * 2, fiber: true });
  }
  for (let i = 0; i < WORLD.flowers; i += 1) {
    const p = clearSpot();
    world.flowers.push({ kind: KIND_FLOWER, x: p.x, y: p.y, color: ['#e86a8a', '#f2c14e', '#8fb8e8'][i % 3] });
  }
  return world;
}

export function isNight(world) {
  return world.timeOfDay >= TIME.duskStart;
}

export function isDawn(world) {
  return world.timeOfDay < 0.12;
}

// 0 = noon brightness, 1 = deepest night. Smooth ramps at dawn and dusk.
export function darkness(world) {
  const t = world.timeOfDay;
  if (t < 0.05) return 0.85 - (t / 0.05) * 0.85;
  if (t < 0.12) return 0;
  if (t < TIME.duskStart - 0.08) return 0;
  if (t < TIME.duskStart) return ((t - (TIME.duskStart - 0.08)) / 0.08) * 0.85;
  return 0.85;
}

export function timeLabel(world) {
  const t = world.timeOfDay;
  if (t < 0.12) return 'Dawn';
  if (t < TIME.duskStart - 0.08) return 'Day';
  if (t < TIME.duskStart) return 'Dusk';
  return 'Night';
}

export function clockLabel(world) {
  // Map the day fraction onto a 06:00-06:00 clock for the HUD.
  const minutes = Math.floor(world.timeOfDay * 24 * 60);
  const total = (6 * 60 + minutes) % (24 * 60);
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function nearestCampfire(world, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const s of world.structures) {
    if (s.kind !== 'campfire') continue;
    const d = Math.hypot(s.x - x, s.y - y);
    if (d < bestD) { bestD = d; best = s; }
  }
  return best;
}

export function addMessage(world, x, y, text, color = '#fff') {
  world.messages.push({ x, y, text, color, ttl: 1.6 });
  if (world.messages.length > 24) world.messages.shift();
}

export function addDrop(world, kind, x, y, amount) {
  world.drops.push(makeDrop(kind, x, y, amount));
}

// --- gathering: chop / mine / pick. Returns a short event string for sound + text.
export function gatherAt(world, kind, node, player) {
  const hasAxe = (player.inventory.axe || 0) > 0;
  if (kind === KIND_TREE) {
    node.hp -= 1;
    const wood = hasAxe ? YIELD.treeWoodAxe : YIELD.treeWood;
    player.inventory.wood = (player.inventory.wood || 0) + wood;
    world.stats.gathered += wood;
    addMessage(world, node.x, node.y - 40, `+${wood} wood`, '#c9a35f');
    if (node.hp <= 0) {
      world.trees = world.trees.filter((t) => t !== node);
      world.stats.treesChopped += 1;
      addDrop(world, 'fiber', node.x + 14, node.y + 10, 1);
      return 'treeFall';
    }
    return 'chop';
  }
  if (kind === KIND_ROCK) {
    node.hp -= 1;
    player.inventory.stone = (player.inventory.stone || 0) + YIELD.rockStone;
    world.stats.gathered += YIELD.rockStone;
    addMessage(world, node.x, node.y - 30, `+${YIELD.rockStone} stone`, '#b9bec7');
    if (node.hp <= 0) {
      world.rocks = world.rocks.filter((r) => r !== node);
      return 'mineBreak';
    }
    return 'mine';
  }
  if (kind === KIND_BUSH) {
    if (node.berries <= 0) return 'empty';
    const n = node.berries;
    node.berries = 0;
    player.inventory.berry = (player.inventory.berry || 0) + n;
    world.stats.gathered += n;
    addMessage(world, node.x, node.y - 26, `+${n} berries`, '#e86a7a');
    return 'pickup';
  }
  if (kind === KIND_MUSHROOM) {
    if (node.picked) return 'empty';
    node.picked = true;
    player.inventory.mushroom = (player.inventory.mushroom || 0) + YIELD.mushroomPick;
    world.stats.gathered += YIELD.mushroomPick;
    addMessage(world, node.x, node.y - 20, `+${YIELD.mushroomPick} mistcaps`, '#d9a86c');
    return 'pickup';
  }
  if (kind === KIND_GRASS) {
    player.inventory.fiber = (player.inventory.fiber || 0) + 1;
    world.stats.gathered += 1;
    addMessage(world, node.x, node.y - 16, '+1 fiber', '#d8c95e');
    world.grass = world.grass.filter((g) => g !== node);
    return 'pickup';
  }
  return null;
}

// The nearest gatherable node within range of (x, y), or null.
export function nearestGatherable(world, x, y, rangePx) {
  const lists = [world.trees, world.rocks, world.bushes, world.mushrooms, world.grass];
  let best = null;
  let bestD = rangePx;
  for (const list of lists) {
    for (const node of list) {
      if (node.kind === KIND_MUSHROOM && node.picked) continue;
      if (node.kind === KIND_BUSH && node.berries <= 0) continue;
      const d = Math.hypot(node.x - x, node.y - y);
      if (d < bestD) { bestD = d; best = node; }
    }
  }
  return best;
}

export function placeStructure(world, kind, x, y) {
  const s = { kind, x, y, health: kind === 'wall' ? STRUCTURE.wallHealth : 100, lit: kind === 'campfire', age: 0 };
  world.structures.push(s);
  return s;
}

// Advance the clock, weather, regrowth and drops. Returns events: 'dawn' | 'dusk' | 'rain' | null.
export function stepWorld(world, dt) {
  const before = world.timeOfDay;
  world.timeOfDay += dt / TIME.dayLengthSec;
  let event = null;
  if (world.timeOfDay >= 1) {
    world.timeOfDay -= 1;
    world.day += 1;
    event = 'dawn';
  } else if (before < TIME.duskStart && world.timeOfDay >= TIME.duskStart) {
    event = 'dusk';
  }

  // Weather: rain comes and goes on a slow timer.
  world.rainTimer -= dt;
  if (!world.rain && world.rainTimer <= 0) {
    if (chance(world.rng, WEATHER.rainChancePerDay)) {
      world.rain = { until: range(world.rng, WEATHER.rainMinSec, WEATHER.rainMaxSec), intensity: range(world.rng, 0.5, 1) };
      event = 'rain';
    }
    world.rainTimer = range(world.rng, 40, 120);
  }
  if (world.rain) {
    world.rain.until -= dt;
    if (world.rain.until <= 0) world.rain = null;
  }

  // Slow regrowth so the island never runs dry.
  if (world.rng() < dt * 0.02 && world.trees.length < WORLD.trees) {
    const x = range(world.rng, 120, WORLD.width - 120);
    const y = range(world.rng, 120, WORLD.height - 120);
    world.trees.push({ kind: KIND_TREE, x, y, hp: YIELD.treeHits, maxHp: YIELD.treeHits, size: range(world.rng, 0.6, 0.9), sway: world.rng() * 6, tint: 0 });
  }
  if (world.rng() < dt * 0.03) {
    const b = world.bushes[Math.floor(world.rng() * world.bushes.length)];
    if (b && b.berries < YIELD.bushBerries) b.berries += 1;
  }

  for (const m of world.messages) m.ttl -= dt;
  world.messages = world.messages.filter((m) => m.ttl > 0);
  for (const d of world.drops) { d.ttl -= dt; d.bob += dt * 3; }
  world.drops = world.drops.filter((d) => d.ttl > 0);
  for (const s of world.structures) s.age += dt;
  return event;
}
