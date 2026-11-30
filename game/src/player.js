// Embervale — the survivor: movement, dodge roll, hunger/health/stamina, the
// hotbar, and eating. The player never touches the DOM or the canvas; main.js
// moves it and render.js draws it.
import { PLAYER, FOOD, WORLD, STRUCTURE } from './config.js';
import { STARTING_INVENTORY, ITEMS } from './items.js';
import { isNight } from './world.js';

export function createPlayer() {
  return {
    x: WORLD.width / 2,
    y: WORLD.height / 2 - 120,
    vx: 0,
    vy: 0,
    facing: 0, // aim angle in radians
    moving: false,
    health: PLAYER.maxHealth,
    hunger: PLAYER.maxHunger,
    stamina: PLAYER.maxStamina,
    inventory: { ...STARTING_INVENTORY },
    torchLit: false,
    torchFuel: 0,
    rollTime: 0,
    rollCooldown: 0,
    rollDirX: 1,
    rollDirY: 0,
    attackCooldown: 0,
    swingTime: 0,
    swingAngle: 0,
    hurtFlash: 0,
    steps: 0,
    dead: false,
  };
}

export function hasTorch(player) {
  return (player.inventory.torch || 0) > 0 && player.torchLit;
}

export function lightRadius(player, world) {
  let r = 0;
  if (hasTorch(player)) r = Math.max(r, STRUCTURE.torchLightRadius);
  const fire = world.structures.find((s) => s.kind === 'campfire' && Math.hypot(s.x - player.x, s.y - player.y) < STRUCTURE.campfireLightRadius + 60);
  if (fire) r = Math.max(r, STRUCTURE.campfireLightRadius);
  return r;
}

export function nearCampfire(world, x, y) {
  return world.structures.some((s) => s.kind === 'campfire' && Math.hypot(s.x - x, s.y - y) < STRUCTURE.campfireWarmRadius);
}

// Eat a food item from the inventory. Returns true when something was eaten.
export function eatItem(player, itemId) {
  const def = ITEMS[itemId];
  if (!def || (player.inventory[itemId] || 0) <= 0) return false;
  if (def.kind !== 'food' && def.kind !== 'use') return false;
  player.inventory[itemId] -= 1;
  if (player.inventory[itemId] <= 0) delete player.inventory[itemId];
  if (def.hunger) player.hunger = Math.min(PLAYER.maxHunger, player.hunger + def.hunger);
  if (def.health) player.health = Math.min(PLAYER.maxHealth, player.health + def.health);
  return true;
}

export function startRoll(player, dx, dy) {
  if (player.rollCooldown > 0 || player.stamina < PLAYER.staminaDrainRoll || player.rollTime > 0) return false;
  player.rollTime = PLAYER.rollTime;
  player.rollCooldown = PLAYER.rollCooldown;
  player.stamina -= PLAYER.staminaDrainRoll;
  const len = Math.hypot(dx, dy) || 1;
  player.rollDirX = dx / len;
  player.rollDirY = dy / len;
  return true;
}

export function damagePlayer(player, amount) {
  if (player.rollTime > 0) return 0; // rolling dodges the hit entirely
  player.health -= amount;
  player.hurtFlash = 0.35;
  if (player.health <= 0) {
    player.health = 0;
    player.dead = true;
  }
  return amount;
}

export function healPlayer(player, amount) {
  player.health = Math.min(PLAYER.maxHealth, player.health + amount);
}

// One simulation step for the survivor: movement, needs, regen, timers.
// `move` is {x, y} normalised; `aimX/aimY` is the mouse in world space.
export function stepPlayer(player, world, dt, move, aimX, aimY, raining) {
  if (player.dead) return;
  player.facing = Math.atan2(aimY - player.y, aimX - player.x);

  // Dodge roll overrides normal movement while it lasts.
  if (player.rollTime > 0) {
    player.rollTime -= dt;
    player.x += player.rollDirX * PLAYER.rollSpeed * dt;
    player.y += player.rollDirY * PLAYER.rollSpeed * dt;
    player.moving = true;
  } else {
    const speed = raining ? PLAYER.walkSpeed * 0.92 : PLAYER.walkSpeed;
    player.x += move.x * speed * dt;
    player.y += move.y * speed * dt;
    player.moving = move.x !== 0 || move.y !== 0;
    if (player.moving) player.steps += dt * 9;
  }
  player.x = Math.max(24, Math.min(WORLD.width - 24, player.x));
  player.y = Math.max(24, Math.min(WORLD.height - 24, player.y));

  // Needs: hunger drains faster at night and in the rain.
  const drain = PLAYER.hungerDrainPerSec * (isNight(world) ? 1.35 : 1) * (raining ? 1.1 : 1);
  player.hunger -= drain * dt;
  if (player.hunger <= 0) {
    player.hunger = 0;
    player.health -= PLAYER.starveDamagePerSec * dt;
    if (player.health <= 0) {
      player.health = 0;
      player.dead = true;
    }
  }

  // Recovery: warm and fed near a campfire, or just well fed.
  const warm = nearCampfire(world, player.x, player.y);
  if (warm && player.hunger > 40) healPlayer(player, PLAYER.regenNearFirePerSec * dt);
  else if (player.hunger > 70) healPlayer(player, PLAYER.regenWellFedPerSec * dt);

  // Torch burns down while lit.
  if (player.torchLit) {
    player.torchFuel -= dt;
    if (player.torchFuel <= 0) {
      player.torchLit = false;
      player.inventory.torch = Math.max(0, (player.inventory.torch || 0) - 1);
      if (player.inventory.torch <= 0) delete player.inventory.torch;
    }
  }

  player.stamina = Math.min(PLAYER.maxStamina, player.stamina + PLAYER.staminaRegenPerSec * dt);
  if (player.rollCooldown > 0) player.rollCooldown -= dt;
  if (player.attackCooldown > 0) player.attackCooldown -= dt;
  if (player.swingTime > 0) player.swingTime -= dt;
  if (player.hurtFlash > 0) player.hurtFlash -= dt;
}
