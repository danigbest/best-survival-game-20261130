// Tidehollow — tuning numbers in one place. Every value the game reads
// about size, speed, costs and timers lives here, so balancing is editing
// this file and nothing else.
export const WORLD = {
  width: 2600,
  height: 1800,
  viewWidth: 1280,
  viewHeight: 800,
};

export const DAY_LENGTH = 150; // seconds in one full day, dawn to dawn
export const DAY_START_HOUR = 6; // t = 0 is 06:00
export const DUSK_START = 96; // seconds into the day when dusk begins (18:24)
export const NIGHT_START = 108; // seconds into the day when night begins (20:00)

export const PLAYER = {
  radius: 16,
  walkSpeed: 175,
  sprintSpeed: 235,
  maxHealth: 100,
  maxHunger: 100,
  maxWarmth: 100,
  axeDamage: 10,
  axeReach: 58,
  axeArc: 1.9,
  swingSeconds: 0.34,
  spearDamage: 22,
  spearReach: 86,
  spearArc: 1.1,
};

export const SURVIVAL = {
  hungerDrainPerSecond: 0.34,
  hungerDrainSprint: 0.55,
  warmthDrainNight: 2.4,
  warmthDrainDay: 0.0,
  warmthNearFire: 9,
  coldDamagePerSecond: 2.5,
  starveDamagePerSecond: 1.2,
  berryHunger: 12,
  roastedHunger: 34,
  bandageHeal: 28,
  nightsToWin: 3,
};

export const WOLF = {
  radius: 15,
  health: 30,
  prowlSpeed: 62,
  chaseSpeed: 152,
  attackDamage: 12,
  attackCooldown: 1.25,
  lungeRange: 46,
  senseRange: 430,
  fireKeepAway: 190,
};

export const GATHER = {
  treeHits: 3,
  treeWood: 3,
  rockHits: 3,
  rockStone: 3,
  bushBerries: 2,
  bushFiber: 1,
  bushCharges: 3,
  driftWood: 2,
  driftFiber: 1,
};

export const FIRE = {
  fuelSeconds: 150,
  refuelSeconds: 75,
  lightRadius: 300,
  warmthRadius: 230,
  cookRadius: 120,
};

export const RECIPES = [
  {
    id: 'campfire',
    name: 'Campfire',
    cost: { wood: 5, stone: 3 },
    hint: 'Light, warmth and a place to cook. Build it before dark.',
    needsFire: false,
    place: 'campfire',
  },
  {
    id: 'torch',
    name: 'Torch',
    cost: { wood: 2, fiber: 1 },
    hint: 'A hand-held flame. Keeps the cold off while you walk.',
    needsFire: false,
    place: null,
  },
  {
    id: 'spear',
    name: 'Wooden Spear',
    cost: { wood: 3, stone: 1 },
    hint: 'Long reach, heavy hit. Wolves keep their distance.',
    needsFire: false,
    place: null,
  },
  {
    id: 'palisade',
    name: 'Palisade',
    cost: { wood: 8 },
    hint: 'A spiked wall. Wolves chew on it instead of on you.',
    needsFire: false,
    place: 'palisade',
  },
  {
    id: 'roast',
    name: 'Roast Berries',
    cost: { berries: 3 },
    hint: 'Cook by a campfire: 3 berries become 2 roasted.',
    needsFire: true,
    place: null,
  },
  {
    id: 'bandage',
    name: 'Bandage',
    cost: { fiber: 2 },
    hint: 'Woven fibre, stanches a bite. Heals 28 health.',
    needsFire: false,
    place: null,
  },
  {
    id: 'cloak',
    name: 'Pelt Cloak',
    cost: { pelt: 2 },
    hint: 'Wolf pelt stitched into a cloak. Night cold bites half as hard.',
    needsFire: false,
    place: null,
  },
];

export const ITEM_NAMES = {
  wood: 'Wood',
  stone: 'Stone',
  fiber: 'Fibre',
  berries: 'Berries',
  roasted: 'Roasted Berries',
  pelt: 'Pelt',
  bandage: 'Bandage',
  torch: 'Torch',
  spear: 'Spear',
  cloak: 'Pelt Cloak',
};
