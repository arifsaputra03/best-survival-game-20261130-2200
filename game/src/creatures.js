// Embervale — shadow wolves: the night threat. Wolves spawn at the island edge
// after dusk, stalk the survivor, and charge when close. Campfire light and torch
// light repel them; wooden spikes hurt them; a stone axe kills them in two hits.
import { WOLF, STRUCTURE, WORLD } from './config.js';
import { makeRng, range } from './random.js';
import { hasTorch } from './player.js';
import { nearestCampfire } from './world.js';

export function createWolfPack(seed) {
  return {
    rng: makeRng(seed + 777),
    wolves: [],
    spawnedTonight: 0,
    nightCount: 0,
  };
}

export function spawnWolf(pack, world, x, y) {
  const wolf = {
    x, y,
    vx: 0, vy: 0,
    health: WOLF.maxHealth,
    state: 'stalk', // stalk | hunt | flee | attack
    attackCooldown: 0,
    growlCooldown: range(pack.rng, 2, 7),
    howl: 0,
    phase: pack.rng() * Math.PI * 2,
    targetX: x, targetY: y,
  };
  pack.wolves.push(wolf);
  return wolf;
}

// Edge spawn, just out of sight of the player.
export function spawnWolfAtEdge(pack, world, player) {
  const angle = pack.rng() * Math.PI * 2;
  const dist = range(pack.rng, 620, 780);
  const x = Math.max(40, Math.min(WORLD.width - 40, player.x + Math.cos(angle) * dist));
  const y = Math.max(40, Math.min(WORLD.height - 40, player.y + Math.sin(angle) * dist));
  return spawnWolf(pack, world, x, y);
}

// How many wolves tonight, and spawn them as dusk falls.
export function nightSpawn(pack, world, player) {
  const wanted = WOLF.spawnPerNight + (world.day - 1) * WOLF.spawnExtraPerDay;
  while (pack.spawnedTonight < wanted) {
    spawnWolfAtEdge(pack, world, player);
    pack.spawnedTonight += 1;
  }
}

export function resetNightCount(pack) {
  pack.spawnedTonight = 0;
  pack.nightCount += 1;
}

function repelledByLight(wolf, world, player) {
  const fire = nearestCampfire(world, wolf.x, wolf.y, STRUCTURE.campfireLightRadius);
  if (fire) return true;
  if (hasTorch(player)) {
    const d = Math.hypot(wolf.x - player.x, wolf.y - player.y);
    if (d < WOLF.torchRepelRadius) return true;
  }
  return false;
}

export function stepWolves(pack, world, player, dt, onGrowl, onAttack) {
  const night = world.timeOfDay >= 0.63;
  if (!night) {
    // Wolves melt back into the mist at dawn.
    pack.wolves = [];
    return;
  }
  for (const wolf of pack.wolves) {
    if (wolf.health <= 0) continue;
    wolf.attackCooldown -= dt;
    wolf.growlCooldown -= dt;
    wolf.howl = Math.max(0, wolf.howl - dt);
    wolf.wobbleT = (wolf.wobbleT || 0) + dt;
    const dx = player.x - wolf.x;
    const dy = player.y - wolf.y;
    const dist = Math.hypot(dx, dy) || 1;
    const nx = dx / dist;
    const ny = dy / dist;

    const repelled = repelledByLight(wolf, world, player);
    if (repelled && dist < WOLF.fireRepelRadius) {
      wolf.state = 'flee';
    } else if (dist < WOLF.sightRange) {
      wolf.state = dist < WOLF.attackRange + 6 ? 'attack' : 'hunt';
    } else {
      wolf.state = 'stalk';
    }

    let speed = 0;
    if (wolf.state === 'hunt') speed = WOLF.huntSpeed;
    else if (wolf.state === 'stalk') speed = WOLF.speed * 0.7;
    else if (wolf.state === 'flee') speed = WOLF.speed * 1.15;

    if (wolf.state === 'flee') {
      wolf.x -= nx * speed * dt;
      wolf.y -= ny * speed * dt;
    } else if (wolf.state === 'hunt' || wolf.state === 'stalk') {
      // Stalking wolves circle a little instead of beelining.
      const wobble = wolf.state === 'stalk' ? Math.sin(wolf.phase + wolf.wobbleT * 1.4) * 0.5 : 0;
      const ax = nx - ny * wobble * 0.4;
      const ay = ny + nx * wobble * 0.4;
      const al = Math.hypot(ax, ay) || 1;
      wolf.x += (ax / al) * speed * dt;
      wolf.y += (ay / al) * speed * dt;
    }

    if (wolf.state === 'attack' && wolf.attackCooldown <= 0 && !player.dead) {
      wolf.attackCooldown = WOLF.attackCooldown;
      wolf.howl = 0.4;
      onAttack(wolf);
    }
    if (wolf.growlCooldown <= 0 && dist < 420) {
      wolf.growlCooldown = range(pack.rng, 5, 11);
      wolf.howl = 0.8;
      onGrowl(wolf);
    }

    // Spikes: stepping on them hurts.
    for (const s of world.structures) {
      if (s.kind !== 'spikes') continue;
      if (Math.hypot(wolf.x - s.x, wolf.y - s.y) < STRUCTURE.spikeRadius) {
        wolf.health -= STRUCTURE.spikeDamage * dt * 2;
        wolf.x -= nx * 60 * dt;
        wolf.y -= ny * 60 * dt;
      }
    }
    // Walls block: push the wolf out of the wall's circle.
    for (const s of world.structures) {
      if (s.kind !== 'wall') continue;
      const d = Math.hypot(wolf.x - s.x, wolf.y - s.y);
      if (d < 34 && d > 0.01) {
        wolf.x = s.x + ((wolf.x - s.x) / d) * 34;
        wolf.y = s.y + ((wolf.y - s.y) / d) * 34;
      }
    }
    wolf.x = Math.max(20, Math.min(WORLD.width - 20, wolf.x));
    wolf.y = Math.max(20, Math.min(WORLD.height - 20, wolf.y));
  }
  const before = pack.wolves.length;
  pack.wolves = pack.wolves.filter((w) => w.health > 0);
  if (pack.wolves.length < before) world.stats.kills += before - pack.wolves.length;
}

// Melee hit from the player: wolves inside the swing arc take damage.
export function strikeWolves(pack, player, damage) {
  let hits = 0;
  for (const wolf of pack.wolves) {
    if (wolf.health <= 0) continue;
    const dx = wolf.x - player.x;
    const dy = wolf.y - player.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 84 + WOLF.radius) continue;
    const ang = Math.atan2(dy, dx);
    let diff = Math.abs(ang - player.facing);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (diff < 1.15) {
      wolf.health -= damage;
      wolf.x += (dx / (dist || 1)) * 26;
      wolf.y += (dy / (dist || 1)) * 26;
      hits += 1;
    }
  }
  return hits;
}
