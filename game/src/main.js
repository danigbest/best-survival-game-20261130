// Tidehollow — the boot, the loop and the input. This file owns the game
// object and the step that moves the world one tick forward; the systems
// themselves live in their own files.
import { DAY_LENGTH, FIRE, NIGHT_START, PLAYER, SURVIVAL, WORLD } from './config.js';
import { craft, nearLitFire, recipeById, stokeFire } from './crafting.js';
import { applySwing, createPlayer, eatFood, movePlayer, startSwing, tickMeters, useBandage } from './player.js';
import { clamp, distance, hashSeed, mulberry32 } from './random.js';
import { createTerrain, drawGame } from './render.js';
import { stageShot } from './shots.js';
import { playSound, setFireCrackle } from './audio.js';
import { createClock, isNight, rollWeather, tickClock } from './weather.js';
import { collideWorld, generateWorld, nearestResource } from './world.js';
import { spawnNightWolves, updateWolves } from './wolves.js';

const STEP = 1 / 60;

function readShotParams() {
  const params = new URLSearchParams(window.location.search);
  return {
    shot: params.get('shot'),
    seed: Number(params.get('seed') ?? 1) || 1,
  };
}

export function createGame(seed) {
  const world = generateWorld(seed);
  const game = {
    seed,
    rng: mulberry32(hashSeed(`tidehollow-${seed}`)),
    world,
    worldWidth: WORLD.width,
    worldHeight: WORLD.height,
    clock: createClock(),
    player: createPlayer(world.camp.x, world.camp.y - 40),
    wolves: [],
    builds: [],
    particles: [],
    messages: [],
    inventory: {
      wood: 0, stone: 0, fiber: 0, berries: 2, roasted: 0,
      pelt: 0, bandage: 0, torch: 0, spear: 0, cloak: 0,
    },
    stats: { gathered: 0, built: 0, kills: 0 },
    screen: 'title',
    time: 0,
    camera: { x: 0, y: 0 },
    craftOpen: false,
    prompt: '',
    shotMode: false,
    nightSpawnedDay: 0,
    fireLit: false,
  };
  game.resetWorld = () => {
    const fresh = createGame(seed);
    for (const key of Object.keys(fresh)) {
      if (key !== 'resetWorld' && key !== 'stepWorld' && key !== 'gatherAt') game[key] = fresh[key];
    }
    game.screen = 'play';
  };
  game.gatherAt = (target) => gatherAt(game, target);
  game.stepWorld = (dt) => stepWorld(game, dt);
  rollWeather(game.clock, seed);
  return game;
}

function gatherAt(game, target) {
  const player = game.player;
  if (target.kind === 'bush' && target.charges > 0) {
    target.charges -= 1;
    game.inventory.berries += 2;
    game.inventory.fiber += 1;
    game.stats.gathered += 3;
    game.messages.push({ text: '+2 Berries, +1 Fibre', life: 2.5 });
    game.particles.push({ kind: 'chips', x: target.x, y: target.y - 10, life: 0.5, max: 0.5 });
    playSound('pickup');
  } else if (target.kind === 'drift' && !target.taken) {
    target.taken = true;
    game.inventory.wood += 2;
    game.inventory.fiber += 1;
    game.stats.gathered += 3;
    game.messages.push({ text: '+2 Wood, +1 Fibre', life: 2.5 });
    playSound('pickup');
  }
  void player;
}

function nearestFireWithin(game, radius) {
  for (const b of game.builds) {
    if (b.type === 'campfire' && b.fuel > 0 && distance(game.player.x, game.player.y, b.x, b.y) < radius) {
      return b;
    }
  }
  return null;
}

function updatePrompt(game) {
  const player = game.player;
  const near = nearestResource(game.world, player.x, player.y, 90);
  if (near !== null && near.kind === 'bush' && near.charges > 0) {
    game.prompt = 'E — Gather berries';
    return;
  }
  if (near !== null && near.kind === 'drift' && !near.taken) {
    game.prompt = 'E — Gather driftwood';
    return;
  }
  const fire = nearestFireWithin(game, 110);
  if (fire !== null) {
    game.prompt = 'F — Stoke the fire (1 wood)';
    return;
  }
  game.prompt = '';
}

function stepWorld(game, dt) {
  const player = game.player;
  game.time += dt;
  player.hurtFlash = Math.max(0, player.hurtFlash - dt);

  // The swing lands halfway through its arc.
  if (player.swing > 0) {
    player.swing -= dt;
    if (!player.swingHitDone && player.swing <= PLAYER.swingSeconds * 0.5) {
      player.swingHitDone = true;
      const event = applySwing(game, player.aimX, player.aimY);
      if (event === 'chop' || event === 'chip-rock') playSound('chop');
      else if (event === 'fell-tree' || event === 'broke-rock') playSound('pickup');
      else if (event === 'hit-wolf') playSound('hit-wolf');
      else if (event === 'slay') playSound('slay');
    }
    if (player.swing < 0) player.swing = 0;
  }

  // Clock, days, nights.
  const dawned = tickClock(game.clock, dt, game.seed);
  if (dawned) {
    game.nightSpawnedDay = 0;
    if (game.clock.day > SURVIVAL.nightsToWin) {
      game.screen = 'win';
      playSound('win');
    }
  }
  if (isNight(game.clock) && game.nightSpawnedDay !== game.clock.day && game.clock.t >= NIGHT_START) {
    game.nightSpawnedDay = game.clock.day;
    spawnNightWolves(game, game.rng);
    playSound('howl');
  }

  // Campfires burn down; embers drift up while they do.
  game.fireLit = false;
  for (const b of game.builds) {
    if (b.type !== 'campfire') continue;
    if (b.fuel > 0) {
      b.fuel -= dt * (game.clock.weather === 'rain' ? 1.6 : 1);
      game.fireLit = true;
      if (game.rng() < dt * 6) {
        game.particles.push({
          kind: 'ember',
          x: b.x + (game.rng() - 0.5) * 14,
          y: b.y - 12 - game.rng() * 8,
          life: 0.7,
          max: 0.7,
        });
      }
    }
  }
  setFireCrackle(game.fireLit && game.screen === 'play' && !game.shotMode);

  const nearFire = nearestFireWithin(game, FIRE.warmthRadius) !== null;
  tickMeters(player, game.clock, nearFire, dt);
  updateWolves(game, dt, game.rng);
  collideWorld(game.world, game.builds, player);
  for (const wolf of game.wolves) collideWorld(game.world, game.builds, wolf);

  // Messages and particles age out.
  for (const m of game.messages) m.life -= dt;
  game.messages = game.messages.filter((m) => m.life > 0);
  for (const p of game.particles) p.life -= dt;
  game.particles = game.particles.filter((p) => p.life > 0);

  // Camera follows, clamped to the island.
  game.camera.x = clamp(player.x - WORLD.viewWidth / 2, 0, WORLD.width - WORLD.viewWidth);
  game.camera.y = clamp(player.y - WORLD.viewHeight / 2, 0, WORLD.height - WORLD.viewHeight);

  updatePrompt(game);
  if (player.dead && game.screen === 'play') {
    game.screen = 'over';
    playSound('hurt');
  }
}

function hotbarKey(game, key) {
  const player = game.player;
  if (key === '1') player.equipped = 'axe';
  else if (key === '2' && game.inventory.torch > 0) {
    player.equipped = 'torch';
    player.torchLit = !player.torchLit;
  } else if (key === '3' && game.inventory.spear > 0) player.equipped = 'spear';
  else if (key === '4') eatFood(game, 'berries');
  else if (key === '5') eatFood(game, 'roasted');
  else if (key === '6') useBandage(game);
}

function craftClick(game, mx, my) {
  // The craft panel is drawn at the right, one row per recipe.
  const w = 340;
  const x = WORLD.viewWidth - w - 16;
  const y = 86;
  if (mx < x || mx > x + w || my < y + 44) return false;
  const row = Math.floor((my - (y + 44)) / 62);
  const recipes = ['campfire', 'torch', 'spear', 'palisade', 'roast', 'bandage', 'cloak'];
  if (row < 0 || row >= recipes.length) return false;
  const built = craft(game, recipes[row]);
  if (built !== null || recipeById(recipes[row]) !== null) playSound('craft');
  return true;
}

function boot() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const { shot, seed } = readShotParams();
  let game = createGame(seed);
  createTerrain(game.world);

  const input = { up: false, down: false, left: false, right: false, sprint: false };
  const mouse = { x: WORLD.viewWidth / 2, y: WORLD.viewHeight / 2 };

  const view = { w: WORLD.viewWidth, h: WORLD.viewHeight };

  window.addEventListener('keydown', (event) => {
    if (event.key === 'w' || event.key === 'W' || event.key === 'ArrowUp') input.up = true;
    if (event.key === 's' || event.key === 'S' || event.key === 'ArrowDown') input.down = true;
    if (event.key === 'a' || event.key === 'A' || event.key === 'ArrowLeft') input.left = true;
    if (event.key === 'd' || event.key === 'D' || event.key === 'ArrowRight') input.right = true;
    if (event.key === 'Shift') input.sprint = true;
    if (event.key === 'b' || event.key === 'B') game.craftOpen = !game.craftOpen;
    if (event.key === 'e' || event.key === 'E') {
      const near = nearestResource(game.world, game.player.x, game.player.y, 90);
      if (near !== null) gatherAt(game, near);
    }
    if (event.key === 'f' || event.key === 'F') {
      const fire = nearestFireWithin(game, 110);
      if (fire !== null) stokeFire(game, fire);
    }
    if (event.key === 'r' || event.key === 'R') {
      if (game.screen === 'over' || game.screen === 'win') {
        game = createGame(seed);
        createTerrain(game.world);
        game.screen = 'play';
      }
    }
    if (['1', '2', '3', '4', '5', '6'].includes(event.key)) hotbarKey(game, event.key);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (event.key === 'w' || event.key === 'W' || event.key === 'ArrowUp') input.up = false;
    if (event.key === 's' || event.key === 'S' || event.key === 'ArrowDown') input.down = false;
    if (event.key === 'a' || event.key === 'A' || event.key === 'ArrowLeft') input.left = false;
    if (event.key === 'd' || event.key === 'D' || event.key === 'ArrowRight') input.right = false;
    if (event.key === 'Shift') input.sprint = false;
  });
  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / rect.width) * WORLD.viewWidth;
    mouse.y = ((event.clientY - rect.top) / rect.height) * WORLD.viewHeight;
  });
  canvas.addEventListener('mousedown', (event) => {
    if (game.screen === 'title') {
      game.screen = 'play';
      return;
    }
    if (game.screen !== 'play') return;
    if (game.craftOpen && craftClick(game, mouse.x, mouse.y)) return;
    const worldX = mouse.x + game.camera.x;
    const worldY = mouse.y + game.camera.y;
    startSwing(game.player, worldX, worldY);
    void event;
  });

  if (shot !== null) {
    const staged = stageShot(shot, game);
    game.shotMode = true;
    game.screen = staged.screen;
    createTerrain(game.world);
  }

  let last = performance.now();
  let acc = 0;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (game.screen === 'play' && !game.shotMode) {
      movePlayer(game.player, input, dt, game.world, game.builds);
      acc += dt;
      while (acc >= STEP) {
        game.stepWorld(STEP);
        acc -= STEP;
        if (game.screen !== 'play') break;
      }
    } else if (game.screen === 'play' && game.shotMode) {
      // A staged scene holds its frame: only the animations breathe.
      game.time += dt;
    } else if (game.screen === 'title' || game.screen === 'over' || game.screen === 'win') {
      game.time += dt;
    }
    drawGame(ctx, game, view);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

document.addEventListener('DOMContentLoaded', boot);
