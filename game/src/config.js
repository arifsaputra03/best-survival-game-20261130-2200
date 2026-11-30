// Embervale — configuration: every tunable number for the survival game lives here,
// so balance can be changed without touching the systems that use the numbers.
export const GAME_TITLE = 'Embervale';
export const GAME_SUBTITLE = 'Survive five days on a misty pine island';

// --- world ---
export const WORLD = {
  width: 2600,
  height: 1900,
  trees: 150,
  rocks: 55,
  bushes: 46,
  mushrooms: 40,
  grassTufts: 420,
  flowers: 90,
  pond: { x: 1950, y: 1450, rx: 230, ry: 150 },
  beachMargin: 90,
};

// --- time ---
// One full day is 150 real seconds: 95 s of daylight, 55 s of night.
export const TIME = {
  dayLengthSec: 150,
  dayFraction: 0.63,
  winDays: 5,
  dawnStart: 0.0,
  duskStart: 0.63,
};

// --- player ---
export const PLAYER = {
  radius: 16,
  walkSpeed: 175,
  rollSpeed: 430,
  rollTime: 0.28,
  rollCooldown: 0.9,
  maxHealth: 100,
  maxHunger: 100,
  maxStamina: 100,
  hungerDrainPerSec: 0.55,
  hungerDrainNight: 0.75,
  starveDamagePerSec: 2.5,
  regenNearFirePerSec: 3.0,
  regenWellFedPerSec: 1.2,
  staminaDrainRoll: 22,
  staminaRegenPerSec: 14,
  chopRange: 78,
  gatherRange: 64,
  attackRange: 84,
  attackArc: 1.15,
  attackCooldown: 0.42,
  axeDamage: 34,
  handDamage: 12,
};

// --- gathering yields ---
export const YIELD = {
  treeWood: 3,
  treeWoodAxe: 5,
  treeHits: 4,
  rockStone: 3,
  rockHits: 4,
  bushBerries: 3,
  bushHits: 1,
  mushroomPick: 2,
};

// --- food ---
export const FOOD = {
  berryHunger: 14,
  berryHealth: 2,
  mushroomHunger: 10,
  mushroomHealth: -3, // raw mushrooms are a little risky
  mealHunger: 42,
  mealHealth: 12,
  bandageHealth: 30,
};

// --- wolves ---
export const WOLF = {
  radius: 15,
  speed: 132,
  huntSpeed: 168,
  maxHealth: 55,
  damage: 11,
  attackCooldown: 1.1,
  attackRange: 34,
  spawnPerNight: 4,
  spawnExtraPerDay: 1,
  fireRepelRadius: 170,
  torchRepelRadius: 95,
  sightRange: 520,
};

// --- structures ---
export const STRUCTURE = {
  campfireLightRadius: 210,
  campfireWarmRadius: 150,
  cookRadius: 320, // how close a campfire must be to cook a meal over it
  torchLightRadius: 120,
  spikeDamage: 26,
  spikeRadius: 26,
  wallHealth: 120,
};

// --- weather ---
export const WEATHER = {
  rainChancePerDay: 0.45,
  rainMinSec: 25,
  rainMaxSec: 55,
  fogBase: 0.35,
};

// --- scoring ---
export const SCORE = {
  perDay: 1000,
  perCraft: 60,
  perKill: 40,
  perGather: 5,
};

export const HOTBAR_SLOTS = [
  { key: '1', item: 'berry', label: 'Berry' },
  { key: '2', item: 'mushroom', label: 'Mushroom' },
  { key: '3', item: 'meal', label: 'Cooked Meal' },
  { key: '4', item: 'bandage', label: 'Bandage' },
];
