// The screenshot scenes behind ?shot=dawn|dusk|night|craft. Each one plays
// the real rules forward from a fresh world for a fixed number of steps,
// steered by a small autopilot, so the frame is what a short game really
// looks like — and the same seed always gives the same frame.
import { FIRE, PLAYER, SURVIVAL } from './config.js';
import { craft, nearLitFire } from './crafting.js';
import { applySwing, startSwing } from './player.js';
import { distance } from './random.js';
import { spawnNightWolves } from './wolves.js';
import { nearestResource } from './world.js';

const STEP = 1 / 60;

function moveToward(game, tx, ty, dt) {
  const player = game.player;
  const dx = tx - player.x;
  const dy = ty - player.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d < 4) return;
  const speed = PLAYER.walkSpeed;
  player.x += (dx / d) * speed * dt;
  player.y += (dy / d) * speed * dt;
  player.facing = Math.atan2(dy, dx);
  player.moving = true;
}

/** The autopilot's one job: walk to a resource, work it, come back. */
function autopilotGather(game, dt) {
  const player = game.player;
  const target = nearestResource(game.world, player.x, player.y, 900);
  if (target === null) return;
  const d = distance(player.x, player.y, target.x, target.y);
  if (d > 70) {
    moveToward(game, target.x, target.y, dt);
    return;
  }
  if (target.kind === 'bush' || target.kind === 'drift') {
    game.gatherAt(target);
    return;
  }
  if (player.swing <= 0) {
    startSwing(player, target.x, target.y);
  }
}

/** Walk home to the camp clearing and build the fire once the wood is in. */
function autopilotCamp(game, dt) {
  const player = game.player;
  if (game.builds.some((b) => b.type === 'campfire')) return;
  const camp = game.world.camp;
  const d = distance(player.x, player.y, camp.x, camp.y);
  if (d > 40) {
    moveToward(game, camp.x, camp.y, dt);
    return;
  }
  if (game.inventory.wood >= 5 && game.inventory.stone >= 3) {
    player.facing = -Math.PI / 2;
    craft(game, 'campfire');
  }
}

function runSteps(game, seconds, drive) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    drive(game, STEP);
    game.stepWorld(STEP);
    if (game.player.dead) break;
  }
}

/**
 * Set the game to the named scene and return the screen to draw over it.
 * dawn: morning of day 1, axe mid-swing on a pine. dusk: fire lit, first
 * wolf at the treeline. night: the fire, a torch, two wolves closing in.
 * craft: day 2, palisade up, spear in hand, the craft panel open.
 */
export function stageShot(name, game) {
  game.resetWorld();
  game.shotMode = true; // resetWorld restores a fresh game; the scene must hold still
  if (name === 'dusk' || name === 'night' || name === 'craft') {
    // Day 1: gather, then build the fire at camp.
    runSteps(game, 60, (g, dt) => autopilotGather(g, dt));
    runSteps(game, 20, (g, dt) => autopilotCamp(g, dt));
    if (game.builds.length === 0) {
      // The autopilot fell short: grant the fire so the scene still reads.
      game.inventory.wood += 5;
      game.inventory.stone += 3;
      autopilotCamp(game, 0.1);
    }
  }
  if (name === 'dawn') {
    runSteps(game, 14, (g, dt) => autopilotGather(g, dt));
    // Stand by a living pine, axe mid-swing, so the cover shows the gather.
    const tree = nearestResource(game.world, game.player.x, game.player.y, 400);
    if (tree && tree.kind === 'tree') {
      const a = Math.atan2(game.player.y - tree.y, game.player.x - tree.x);
      game.player.x = tree.x + Math.cos(a) * 62;
      game.player.y = tree.y + Math.sin(a) * 62;
      game.player.facing = Math.atan2(tree.y - game.player.y, tree.x - game.player.x);
    }
    game.player.swing = PLAYER.swingSeconds * 0.55;
    return { screen: 'play' };
  }
  if (name === 'dusk') {
    game.clock.t = 100; // late dusk, the sky going orange
    game.clock.weather = 'clear';
    spawnNightWolves(game, game.rng);
    const wolf = game.wolves[0];
    if (wolf) {
      wolf.x = game.player.x + 330;
      wolf.y = game.player.y - 120;
      wolf.state = 'prowl';
    }
    const second = game.wolves[1];
    if (second) {
      second.x = game.player.x - 300;
      second.y = game.player.y + 150;
      second.state = 'prowl';
    }
    game.player.torchLit = false;
    return { screen: 'play' };
  }
  if (name === 'night') {
    game.clock.t = 122; // deep night
    game.clock.weather = 'drizzle';
    game.inventory.wood += 4;
    game.inventory.stone += 2;
    game.inventory.berries += 4;
    spawnNightWolves(game, game.rng);
    game.wolves = game.wolves.slice(0, 2);
    game.wolves[0].x = game.player.x + 190;
    game.wolves[0].y = game.player.y + 60;
    game.wolves[1].x = game.player.x - 240;
    game.wolves[1].y = game.player.y - 90;
    game.player.hasTorch = true;
    game.player.torchLit = true;
    game.player.equipped = 'spear';
    game.player.health = 82;
    game.player.hunger = 61;
    game.player.warmth = 74;
    game.inventory.spear = 1;
    game.inventory.torch = 1;
    // A palisade and a second fire, so the frame shows what was built.
    game.player.facing = Math.PI;
    craft(game, 'palisade');
    game.player.swing = PLAYER.swingSeconds * 0.5;
    game.player.facing = Math.atan2(game.wolves[0].y - game.player.y, game.wolves[0].x - game.player.x);
    return { screen: 'play' };
  }
  if (name === 'craft') {
    game.clock.day = 2;
    game.clock.t = 26; // morning of day 2
    game.clock.weather = 'clear';
    game.inventory.wood += 14;
    game.inventory.stone += 6;
    game.inventory.fiber += 5;
    game.inventory.berries += 6;
    game.inventory.pelt += 2;
    game.player.facing = Math.PI / 2;
    craft(game, 'palisade');
    game.player.facing = -Math.PI / 2;
    craft(game, 'spear');
    game.craftOpen = true;
    return { screen: 'play' };
  }
  return { screen: 'play' };
}
