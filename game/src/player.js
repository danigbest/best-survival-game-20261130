// The survivor: movement, the axe and the spear, eating, bandaging, and the
// three meters that decide whether the night is survived.
import { GATHER, PLAYER, SURVIVAL } from './config.js';
import { clamp, distance } from './random.js';
import { isNight } from './weather.js';

export function createPlayer(x, y) {
  return {
    x,
    y,
    radius: PLAYER.radius,
    facing: -Math.PI / 2,
    moving: false,
    sprinting: false,
    health: PLAYER.maxHealth,
    hunger: PLAYER.maxHunger,
    warmth: PLAYER.maxWarmth,
    swing: 0, // seconds left in the current swing, 0 when idle
    swingHitDone: false,
    aimX: 0, // where the current swing is aimed, for the hit moment
    aimY: 0,
    hurtFlash: 0, // red vignette timer after a bite
    equipped: 'axe', // 'axe' | 'torch' | 'spear'
    hasTorch: false,
    hasSpear: false,
    hasCloak: false,
    torchLit: false,
    dead: false,
    causeOfDeath: '',
  };
}

export function movePlayer(player, input, dt, world, builds) {
  let mx = 0;
  let my = 0;
  if (input.up) my -= 1;
  if (input.down) my += 1;
  if (input.left) mx -= 1;
  if (input.right) mx += 1;
  const len = Math.sqrt(mx * mx + my * my);
  player.moving = len > 0;
  player.sprinting = player.moving && input.sprint && player.hunger > 5;
  if (len > 0) {
    const speed = player.sprinting ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
    player.x += (mx / len) * speed * dt;
    player.y += (my / len) * speed * dt;
    player.facing = Math.atan2(my, mx);
  }
  return player.moving;
}

export function tickMeters(player, clock, nearFire, dt) {
  const night = isNight(clock);
  const hungerRate = player.sprinting ? SURVIVAL.hungerDrainSprint : SURVIVAL.hungerDrainPerSecond;
  player.hunger = clamp(player.hunger - hungerRate * dt, 0, PLAYER.maxHunger);
  if (night) {
    if (nearFire) {
      player.warmth = clamp(player.warmth + SURVIVAL.warmthNearFire * dt, 0, PLAYER.maxWarmth);
    } else if (player.hasTorch && player.torchLit) {
      player.warmth = clamp(player.warmth - SURVIVAL.warmthDrainNight * 0.45 * dt, 0, PLAYER.maxWarmth);
    } else {
      const rate = player.hasCloak ? SURVIVAL.warmthDrainNight * 0.5 : SURVIVAL.warmthDrainNight;
      player.warmth = clamp(player.warmth - rate * dt, 0, PLAYER.maxWarmth);
    }
  } else {
    player.warmth = clamp(player.warmth + 6 * dt, 0, PLAYER.maxWarmth);
  }
  if (player.warmth <= 0) {
    player.health = clamp(player.health - SURVIVAL.coldDamagePerSecond * dt, 0, PLAYER.maxHealth);
    if (player.health <= 0) player.causeOfDeath = 'froze in the dark';
  }
  if (player.hunger <= 0) {
    player.health = clamp(player.health - SURVIVAL.starveDamagePerSecond * dt, 0, PLAYER.maxHealth);
    if (player.health <= 0) player.causeOfDeath = 'starved';
  }
  if (player.health <= 0) player.dead = true;
}

/** Start a swing toward the mouse; the hit itself lands in applySwing. */
export function startSwing(player, aimX, aimY) {
  if (player.swing > 0 || player.dead) return false;
  player.swing = PLAYER.swingSeconds;
  player.swingHitDone = false;
  player.aimX = aimX;
  player.aimY = aimY;
  player.facing = Math.atan2(aimY - player.y, aimX - player.x);
  return true;
}

/**
 * The moment the swing connects: chop a tree or rock, strike a wolf, or
 * whistle through empty air. Returns a short event line for the log.
 */
export function applySwing(game, aimX, aimY) {
  const player = game.player;
  const reach = player.equipped === 'spear' ? PLAYER.spearReach : PLAYER.axeReach;
  const damage = player.equipped === 'spear' ? PLAYER.spearDamage : PLAYER.axeDamage;
  const arc = player.equipped === 'spear' ? PLAYER.spearArc : PLAYER.axeArc;
  const aim = Math.atan2(aimY - player.y, aimX - player.x);
  const inArc = (tx, ty) => {
    const d = distance(player.x, player.y, tx, ty);
    if (d > reach + 24) return false;
    let diff = Math.atan2(ty - player.y, tx - player.x) - aim;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return Math.abs(diff) < arc;
  };

  // Wolves first: a bite stopped mid-lunge feels like a save.
  for (const wolf of game.wolves) {
    if (wolf.health > 0 && inArc(wolf.x, wolf.y)) {
      wolf.health -= damage;
      wolf.flash = 0.18;
      wolf.x += Math.cos(aim) * 26;
      wolf.y += Math.sin(aim) * 26;
      game.particles.push({ kind: 'hit', x: wolf.x, y: wolf.y, life: 0.4, max: 0.4 });
      if (wolf.health <= 0) {
        game.inventory.pelt += 1;
        game.stats.kills += 1;
        game.messages.push({ text: 'Wolf down — +1 Pelt', life: 3 });
      }
      return wolf.health <= 0 ? 'slay' : 'hit-wolf';
    }
  }
  // Then trees and rocks, if the tool fits the job.
  for (const tree of game.world.trees) {
    if (tree.hits > 0 && inArc(tree.x, tree.y) && player.equipped !== 'torch') {
      tree.hits -= 1;
      game.particles.push({ kind: 'chips', x: tree.x, y: tree.y - 20, life: 0.5, max: 0.5 });
      if (tree.hits <= 0) {
        game.inventory.wood += GATHER.treeWood;
        game.stats.gathered += GATHER.treeWood;
        game.messages.push({ text: `+${GATHER.treeWood} Wood`, life: 2.5 });
        return 'fell-tree';
      }
      return 'chop';
    }
  }
  for (const rock of game.world.rocks) {
    if (rock.hits > 0 && inArc(rock.x, rock.y) && player.equipped !== 'torch') {
      rock.hits -= 1;
      game.particles.push({ kind: 'chips', x: rock.x, y: rock.y - 10, life: 0.5, max: 0.5 });
      if (rock.hits <= 0) {
        game.inventory.stone += GATHER.rockStone;
        game.stats.gathered += GATHER.rockStone;
        game.messages.push({ text: `+${GATHER.rockStone} Stone`, life: 2.5 });
        return 'broke-rock';
      }
      return 'chip-rock';
    }
  }
  return 'swing';
}

export function eatFood(game, kind) {
  const player = game.player;
  if (kind === 'berries' && game.inventory.berries > 0) {
    game.inventory.berries -= 1;
    player.hunger = clamp(player.hunger + SURVIVAL.berryHunger, 0, PLAYER.maxHunger);
    game.messages.push({ text: 'Ate berries (+12 food)', life: 2 });
    return true;
  }
  if (kind === 'roasted' && game.inventory.roasted > 0) {
    game.inventory.roasted -= 1;
    player.hunger = clamp(player.hunger + SURVIVAL.roastedHunger, 0, PLAYER.maxHunger);
    game.messages.push({ text: 'Ate roasted berries (+34 food)', life: 2 });
    return true;
  }
  return false;
}

export function useBandage(game) {
  const player = game.player;
  if (game.inventory.bandage > 0 && player.health < PLAYER.maxHealth) {
    game.inventory.bandage -= 1;
    player.health = clamp(player.health + SURVIVAL.bandageHeal, 0, PLAYER.maxHealth);
    game.messages.push({ text: 'Bandaged (+28 health)', life: 2 });
    return true;
  }
  return false;
}
