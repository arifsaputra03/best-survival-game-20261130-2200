// Embervale — main: the game loop, screen state machine, and every interaction
// between input, world, player, wolves and crafting. This is the only file that
// wires the systems together.
import { WORLD, TIME, PLAYER, SCORE, WOLF, STRUCTURE } from './config.js';
import { createWorld, stepWorld, isNight, nearestGatherable, gatherAt, placeStructure, nearestCampfire, addMessage } from './world.js';
import { createPlayer, stepPlayer, eatItem, startRoll, damagePlayer, hasTorch } from './player.js';
import { createWolfPack, stepWolves, nightSpawn, resetNightCount, strikeWolves } from './creatures.js';
import { RECIPES, recipeById, canCraft, applyCraft, craftBlockReason } from './crafting.js';
import { ITEMS, HOTBAR } from './items.js';
import { sfx, unlockAudio, toggleMute } from './audio.js';
import { createInput, moveVector, wasPressed, isDown, endFrame } from './input.js';
import { draw, SCREEN_TITLE, SCREEN_PLAY, SCREEN_OVER, SCREEN_WIN } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

function fitCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || 1) || 1;
const shotName = params.get('shot');

const input = createInput(canvas);

function newState() {
  const world = createWorld(seed);
  const player = createPlayer();
  const pack = createWolfPack(seed);
  return {
    world,
    player,
    pack,
    screen: SCREEN_TITLE,
    craftOpen: false,
    craftPanel: null,
    toasts: [],
    score: 0,
    best: Number(window.localStorage.getItem('embervale-best') || 0),
    time: 0,
    nightSpawned: false,
    wasNight: false,
    shotCamera: null,
  };
}

let state = newState();
let best = state.best;

function toast(text, color = '#fff') {
  state.toasts.push({ text, color, ttl: 3.2 });
  if (state.toasts.length > 3) state.toasts.shift();
}

function addScore(n) {
  state.score += n;
}

function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

// --- crafting actions ---
function tryCraft(recipeId) {
  const recipe = recipeById(recipeId);
  if (!recipe) return;
  const nearFire = nearestCampfire(state.world, state.player.x, state.player.y, STRUCTURE.cookRadius) !== null;
  const reason = craftBlockReason(recipe, state.player.inventory, nearFire);
  if (reason) {
    toast(reason, '#ff9a80');
    sfx.denied();
    return;
  }
  if (recipe.place) {
    // Place the structure just in front of the player, facing the mouse.
    const px = state.player.x + Math.cos(state.player.facing) * 70;
    const py = state.player.y + Math.sin(state.player.facing) * 70;
    if (px < 40 || px > WORLD.width - 40 || py < 40 || py > WORLD.height - 40) {
      toast('No room to build there.', '#ff9a80');
      sfx.denied();
      return;
    }
    applyCraft(recipe, state.player.inventory);
    placeStructure(state.world, recipe.place, px, py);
    state.world.stats.crafted += 1;
    addScore(SCORE.perCraft);
    if (recipe.place === 'campfire') {
      sfx.fireIgnite();
      toast('Campfire lit — the night is safer now.', '#ffd34d');
    } else {
      sfx.build();
      toast(`${recipe.name} built.`, '#cfe3c0');
    }
  } else {
    applyCraft(recipe, state.player.inventory);
    state.world.stats.crafted += 1;
    addScore(SCORE.perCraft);
    if (recipe.id === 'meal') state.world.stats.mealsCooked += 1;
    if (recipe.id === 'torch') {
      state.player.torchLit = true;
      state.player.torchFuel = 90;
    }
    sfx.craft();
    toast(`${recipe.name} crafted.`, '#cfe3c0');
  }
}

function useHotbar(index) {
  const slot = HOTBAR[index];
  if (!slot) return;
  if (slot.item === 'berry' || slot.item === 'mushroom' || slot.item === 'meal' || slot.item === 'bandage') {
    if (eatItem(state.player, slot.item)) {
      sfx.eat();
      toast(`${ITEMS[slot.item].name} used.`, '#cfe3c0');
    } else {
      toast(`No ${ITEMS[slot.item].name} left.`, '#ff9a80');
      sfx.denied();
    }
  }
}

// --- combat / gathering on click ---
function onAttack() {
  const { player, world, pack } = state;
  if (player.attackCooldown > 0) return;
  player.attackCooldown = PLAYER.attackCooldown;
  player.swingTime = 0.3;
  player.swingAngle = player.facing;
  sfx.swing();
  const hasAxe = (player.inventory.axe || 0) > 0;
  const dmg = hasAxe ? PLAYER.axeDamage : PLAYER.handDamage;
  const hits = strikeWolves(pack, player, dmg);
  if (hits > 0) {
    sfx.hit();
    addScore(hits * 5);
    if (pack.wolves.some((w) => w.health <= 0)) {
      toast('Wolf driven off!', '#ffd34d');
      sfx.wolfDie();
      addScore(SCORE.perKill);
    }
    return;
  }
  // No wolf in range: try to gather the node under the aim.
  const node = nearestGatherable(world, player.x + Math.cos(player.facing) * 60, player.y + Math.sin(player.facing) * 60, PLAYER.chopRange);
  if (node) {
    const ev = gatherAt(world, node.kind, node, player);
    if (ev === 'chop') sfx.chop();
    else if (ev === 'treeFall') { sfx.chopTreeFall(); addScore(SCORE.perGather * 2); }
    else if (ev === 'mine') sfx.mine();
    else if (ev === 'mineBreak') { sfx.mine(); toast('Rock mined out.', '#cfe3c0'); }
    else if (ev === 'pickup') sfx.pickup();
    else if (ev === 'empty') toast('Nothing left here.', '#ff9a80');
    if (ev && ev !== 'empty') addScore(SCORE.perGather);
  }
}

function onGatherKey() {
  const { player, world } = state;
  const node = nearestGatherable(world, player.x, player.y, PLAYER.gatherRange);
  if (!node) {
    // No node: pick up a loose drop instead.
    for (const d of world.drops) {
      if (Math.hypot(d.x - player.x, d.y - player.y) < 50) {
        player.inventory[d.kind] = (player.inventory[d.kind] || 0) + d.amount;
        world.drops = world.drops.filter((x) => x !== d);
        sfx.pickup();
        toast(`Picked up ${d.amount} ${ITEMS[d.kind].name}.`, '#cfe3c0');
        return;
      }
    }
    toast('Nothing to gather nearby.', '#ff9a80');
    return;
  }
  if (player.attackCooldown > 0) return;
  player.attackCooldown = PLAYER.attackCooldown;
  player.swingTime = 0.3;
  const ev = gatherAt(world, node.kind, node, player);
  if (ev === 'chop') sfx.chop();
  else if (ev === 'treeFall') sfx.chopTreeFall();
  else if (ev === 'mine') sfx.mine();
  else if (ev === 'pickup') sfx.pickup();
  if (ev && ev !== 'empty') addScore(SCORE.perGather);
}

// --- per-frame update ---
function update(dt) {
  const { world, player, pack } = state;
  state.time += dt;
  for (const t of state.toasts) t.ttl -= dt;
  state.toasts = state.toasts.filter((t) => t.ttl > 0);

  if (state.screen !== SCREEN_PLAY) return;

  // Mouse position in world space.
  const camX = Math.max(0, Math.min(WORLD.width - canvas.width, player.x - canvas.width / 2));
  const camY = Math.max(0, Math.min(WORLD.height - canvas.height, player.y - canvas.height / 2));
  input.mouseWorldX = input.mouseX + camX;
  input.mouseWorldY = input.mouseY + camY;

  // Crafting panel input.
  if (state.craftOpen) {
    if (wasPressed(input, 'c', 'C', 'Tab', 'Escape') || input.mouseClicked) {
      // Clicks on a recipe row craft it; clicks elsewhere close the panel.
      if (input.mouseClicked && state.craftPanel) {
        const p = state.craftPanel;
        const mx = input.mouseX;
        const my = input.mouseY;
        let hit = false;
        RECIPES.forEach((r, i) => {
          const ry = p.rowY + i * p.rowH;
          if (mx >= p.x + 12 && mx <= p.x + p.w - 12 && my >= ry && my <= ry + 44) {
            tryCraft(r.id);
            hit = true;
          }
        });
        if (!hit && !(mx >= p.x && mx <= p.x + p.w && my >= p.y && my <= p.y + p.h)) {
          state.craftOpen = false;
        }
      } else if (wasPressed(input, 'c', 'C', 'Tab', 'Escape')) {
        state.craftOpen = false;
      }
    }
    // Number keys craft directly while the panel is open.
    RECIPES.forEach((r, i) => {
      if (wasPressed(input, String(i + 1))) tryCraft(r.id);
    });
  } else {
    if (wasPressed(input, 'c', 'C', 'Tab')) {
      state.craftOpen = true;
      sfx.click();
    }
    if (wasPressed(input, 'e', 'E')) onGatherKey();
    if (wasPressed(input, ' ')) {
      const mv = moveVector(input);
      if (startRoll(player, mv.x || Math.cos(player.facing), mv.y || Math.sin(player.facing))) sfx.roll();
    }
    HOTBAR.forEach((slot, i) => {
      if (wasPressed(input, slot.key)) useHotbar(i);
    });
    if (input.mouseClicked) onAttack();
    else if (input.mouseDown && player.attackCooldown <= 0) onAttack();
  }
  if (wasPressed(input, 'm', 'M')) {
    const m = toggleMute();
    toast(m ? 'Sound muted.' : 'Sound on.', '#cfe3c0');
  }
  if (wasPressed(input, 't', 'T')) {
    if ((player.inventory.torch || 0) > 0) {
      player.torchLit = !player.torchLit;
      if (player.torchLit) player.torchFuel = 90;
      sfx.click();
      toast(player.torchLit ? 'Torch lit.' : 'Torch put out.', '#cfe3c0');
    } else {
      toast('No torch — craft one first.', '#ff9a80');
    }
  }

  const mv = state.craftOpen ? { x: 0, y: 0 } : moveVector(input);
  stepPlayer(player, world, dt, mv, input.mouseWorldX, input.mouseWorldY, !!world.rain);

  // Pick up drops by walking over them.
  for (const d of [...world.drops]) {
    if (Math.hypot(d.x - player.x, d.y - player.y) < 30) {
      player.inventory[d.kind] = (player.inventory[d.kind] || 0) + d.amount;
      world.drops = world.drops.filter((x) => x !== d);
      sfx.pickup();
      addScore(SCORE.perGather);
    }
  }

  // Clock, weather and night spawns.
  const ev = stepWorld(world, dt);
  const night = isNight(world);
  if (ev === 'dawn') {
    state.nightSpawned = false;
    resetNightCount(pack);
    addScore(SCORE.perDay);
    toast(`Day ${world.day} — you survived the night!`, '#ffd34d');
    sfx.daySting();
    announce(`Day ${world.day}. Score ${state.score}.`);
    if (world.day > TIME.winDays) {
      state.screen = SCREEN_WIN;
      sfx.win();
      saveBest();
    }
  } else if (ev === 'dusk') {
    toast('Dusk — the wolves are coming. Get to your fire!', '#ff9a80');
    sfx.nightSting();
  } else if (ev === 'rain') {
    toast('Rain rolls in off the sea.', '#bcd6e8');
    sfx.rainStart();
  }
  if (night && !state.nightSpawned) {
    state.nightSpawned = true;
    nightSpawn(pack, world, player);
  }
  stepWolves(pack, world, player, dt,
    () => sfx.wolfGrowl(),
    (wolf) => {
      const dealt = damagePlayer(player, WOLF.damage);
      if (dealt > 0) {
        sfx.hurt();
        addMessage(world, player.x, player.y - 34, `-${WOLF.damage}`, '#ff6a55');
      }
    });

  if (player.dead && state.screen === SCREEN_PLAY) {
    state.screen = SCREEN_OVER;
    sfx.lose();
    saveBest();
    announce(`You did not survive. Day ${world.day}, score ${state.score}.`);
  }
}

function saveBest() {
  if (state.score > best) {
    best = state.score;
    state.best = best;
    window.localStorage.setItem('embervale-best', String(best));
  }
}

// --- title / end screens ---
function updateMenus() {
  if (state.screen === SCREEN_TITLE) {
    if (wasPressed(input, 'Enter') || input.mouseClicked) {
      unlockAudio();
      state.screen = SCREEN_PLAY;
      sfx.daySting();
      toast('Gather wood and stone before nightfall!', '#ffd34d');
      announce('Day 1. Gather wood and stone before nightfall.');
    }
  } else if (state.screen === SCREEN_OVER || state.screen === SCREEN_WIN) {
    if (wasPressed(input, 'r', 'R')) {
      state = newState();
      state.screen = SCREEN_PLAY;
    }
  }
}

// --- loop ---
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (shotName) {
    // Screenshot mode: stage once, draw once, stop.
    draw(ctx, canvas, state, state.time);
    return;
  }
  updateMenus();
  update(dt);
  draw(ctx, canvas, state, state.time);
  endFrame(input);
  requestAnimationFrame(frame);
}

function init() {
  fitCanvas();
  window.addEventListener('resize', fitCanvas);
  canvas.addEventListener('mousedown', unlockAudio, { once: true });
  window.addEventListener('keydown', unlockAudio, { once: true });
  if (shotName) {
    state.screen = SCREEN_PLAY;
    stageShot(shotName, state, canvas);
    // Let the staged world settle for a few frames of animation time, then draw.
    state.time = 12.4;
    draw(ctx, canvas, state, state.time);
    document.title = `Embervale — shot ${shotName}`;
    return;
  }
  requestAnimationFrame(frame);
}

init();
