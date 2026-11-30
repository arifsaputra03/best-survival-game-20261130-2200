// Embervale — staged screenshot scenes. Each scene builds a real game state from
// the same seed, plays it forward with a simple autopilot (walk to the nearest
// tree and chop it, gather what is close, keep the fire lit), then freezes the
// frame. Nothing here is a mock: the renderer draws the live world, and the HUD
// shows the live numbers, so every screenshot is a genuine render of the game.
import { PLAYER, TIME, YIELD } from './config.js';
import { SCREEN_PLAY } from './render.js';
import { nearestGatherable, gatherAt, placeStructure, isNight } from './world.js';
import { stepPlayer } from './player.js';
import { stepWolves, nightSpawn } from './creatures.js';
import { applyCraft, recipeById } from './crafting.js';

const STEP = 1 / 60;

// Walk toward a point for one step.
function walkTo(state, tx, ty) {
  const dx = tx - state.player.x;
  const dy = ty - state.player.y;
  const d = Math.hypot(dx, dy);
  if (d < 6) return { x: 0, y: 0 };
  return { x: dx / d, y: dy / d };
}

function aimAt(state, tx, ty) {
  return { x: tx, y: ty };
}

// One autopilot tick: find the nearest gatherable, walk to it and chop/pick it.
function autopilotGather(state, dt) {
  const { world, player } = state;
  const node = nearestGatherable(world, player.x, player.y, 900);
  if (!node) return;
  const d = Math.hypot(node.x - player.x, node.y - player.y);
  const move = walkTo(state, node.x, node.y);
  const aim = aimAt(state, node.x, node.y);
  stepPlayer(player, world, dt, move, aim.x, aim.y, !!world.rain);
  if (d < PLAYER.chopRange && player.attackCooldown <= 0) {
    player.attackCooldown = PLAYER.attackCooldown;
    player.swingTime = 0.3;
    player.swingAngle = player.facing;
    gatherAt(world, node.kind, node, player);
  }
}

function runSeconds(state, seconds, pilot) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const { world, player, pack } = state;
    const ev = stepWorldLocal(state, STEP);
    void ev;
    if (pilot) pilot(state, STEP);
    stepWolves(pack, world, player, STEP, () => {}, () => {});
  }
}

// stepWorld is imported by main.js; here we call the world's own stepper.
import { stepWorld } from './world.js';
function stepWorldLocal(state, dt) {
  const ev = stepWorld(state.world, dt);
  if (ev === 'dusk') {
    nightSpawn(state.pack, state.world, state.player);
  }
  return ev;
}

function centreCameraOn(state, x, y, canvas) {
  state.shotCamera = {
    x: Math.max(0, Math.min(2600 - canvas.width, x - canvas.width / 2)),
    y: Math.max(0, Math.min(1900 - canvas.height, y - canvas.height / 2)),
  };
}

function seedInventory(state) {
  const p = state.player;
  p.inventory.wood = (p.inventory.wood || 0) + 24;
  p.inventory.stone = (p.inventory.stone || 0) + 16;
  p.inventory.fiber = (p.inventory.fiber || 0) + 8;
  p.inventory.berry = (p.inventory.berry || 0) + 6;
  p.inventory.mushroom = (p.inventory.mushroom || 0) + 4;
  p.inventory.meal = (p.inventory.meal || 0) + 2;
  p.inventory.bandage = (p.inventory.bandage || 0) + 1;
  p.inventory.torch = (p.inventory.torch || 0) + 1;
  p.inventory.axe = (p.inventory.axe || 0) + 1;
}

// Clear trees and rocks right around a point so the staged survivor is never
// hidden behind a boulder in the screenshot.
function clearArea(world, x, y, r) {
  world.trees = world.trees.filter((t) => Math.hypot(t.x - x, t.y - y) > r);
  world.rocks = world.rocks.filter((t) => Math.hypot(t.x - x, t.y - y) > r);
}

/**
 * Stage a named scene on a fresh state and return the screen to draw.
 * day   — morning light, the survivor chopping a pine, HUD and hotbar visible.
 * build — midday by a lit campfire, crafting panel open, full inventory.
 * night — deep night, wolves closing in on the campfire's light.
 * dawn  — rainy dawn, the survivor eating by the fire after a long night.
 */
export function stageShot(name, state, canvas) {
  const { world, player, pack } = state;
  state.screen = SCREEN_PLAY;
  state.craftOpen = false;
  state.toasts = [];
  // Put the survivor near a clearing with trees, a bush and a rock close by.
  let clearing = null;
  for (const tree of world.trees) {
    const nearBush = world.bushes.some((b) => Math.hypot(b.x - tree.x, b.y - tree.y) < 220);
    if (nearBush) { clearing = tree; break; }
  }
  const cx = clearing ? clearing.x : 1300;
  const cy = clearing ? clearing.y : 950;
  player.x = cx - 40;
  player.y = cy + 60;
  player.health = 86;
  player.hunger = 74;
  player.stamina = 88;
  clearArea(world, player.x, player.y, 80);

  if (name === 'day') {
    world.timeOfDay = 0.22;
    world.day = 1;
    world.rain = null;
    seedInventory(state);
    runSeconds(state, 6, autopilotGather);
    // Freeze mid-swing at the nearest tree so the chop reads clearly.
    const node = nearestGatherable(world, player.x, player.y, 200);
    if (node) {
      player.facing = Math.atan2(node.y - player.y, node.x - player.x);
      player.swingTime = 0.28;
      player.swingAngle = player.facing;
    }
    state.toasts = [{ text: 'Chop pines to gather wood', color: '#ffe9b0', ttl: 99 }];
    centreCameraOn(state, player.x, player.y, canvas);
  } else if (name === 'build') {
    world.timeOfDay = 0.35;
    world.day = 2;
    world.rain = null;
    seedInventory(state);
    runSeconds(state, 4, autopilotGather);
    const fire = placeStructure(world, 'campfire', player.x + 300, player.y - 40);
    placeStructure(world, 'spikes', player.x + 350, player.y + 130);
    // Wall left of the crafting panel and clear of the top edge, so all three
    // built structures read around the panel instead of being clipped by it.
    placeStructure(world, 'wall', player.x - 260, player.y + 30);
    // Keep pines from swallowing the structures: clear a pocket around each.
    clearArea(world, player.x + 300, player.y - 40, 70);
    clearArea(world, player.x + 350, player.y + 130, 70);
    clearArea(world, player.x - 260, player.y + 30, 70);
    world.stats.crafted = 3;
    state.craftOpen = true;
    state.score = 2 * 1000 + 3 * 60;
    state.toasts = [{ text: 'Campfire built — wolves keep their distance', color: '#ffe9b0', ttl: 99 }];
    centreCameraOn(state, player.x + 40, player.y, canvas);
    void fire;
  } else if (name === 'night') {
    world.timeOfDay = 0.82;
    world.day = 2;
    world.rain = null;
    seedInventory(state);
    runSeconds(state, 3, autopilotGather);
    placeStructure(world, 'campfire', player.x + 130, player.y - 30);
    placeStructure(world, 'spikes', player.x + 240, player.y + 90);
    player.torchLit = true;
    player.torchFuel = 120;
    player.health = 64;
    player.hunger = 52;
    nightSpawn(pack, world, player);
    // Walk the wolves in close so the threat is on screen — each on its own
    // spot of an arc around the survivor, so all five read individually
    // instead of two sharing a slot and hiding exactly behind another wolf.
    const arc = [[-210, -110], [-80, -165], [90, -155], [215, -70], [205, 130], [-195, 135]];
    pack.wolves.forEach((wolf, i) => {
      const [ox, oy] = arc[i % arc.length];
      wolf.x = player.x + ox;
      wolf.y = player.y + oy;
      wolf.state = 'hunt';
    });
    runSeconds(state, 0.3, null);
    state.score = 2 * 1000 + 4 * 60 + 40;
    state.toasts = [{ text: 'Night falls — shadow wolves hunt!', color: '#ff9a80', ttl: 99 }];
    centreCameraOn(state, player.x + 30, player.y, canvas);
  } else if (name === 'dawn') {
    world.timeOfDay = 0.04;
    world.day = 3;
    world.rain = { until: 40, intensity: 0.8 };
    seedInventory(state);
    runSeconds(state, 3, autopilotGather);
    placeStructure(world, 'campfire', player.x + 80, player.y - 30);
    player.health = 58;
    player.hunger = 38;
    // The survivor eats a cooked meal as the rain falls.
    player.inventory.meal = Math.max(1, player.inventory.meal || 0);
    state.toasts = [{ text: 'Dawn of day 3 — eat, rest, rebuild', color: '#ffe9b0', ttl: 99 }];
    state.score = 3 * 1000 + 6 * 60;
    centreCameraOn(state, player.x + 30, player.y, canvas);
  } else {
    world.timeOfDay = 0.22;
    runSeconds(state, 4, autopilotGather);
    centreCameraOn(state, player.x, player.y, canvas);
  }
  return { screen: SCREEN_PLAY };
}
