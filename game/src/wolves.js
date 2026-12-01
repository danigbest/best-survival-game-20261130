// The night's threat: tide-wolves that prowl the treeline, chase the
// survivor's scent, and lunge when close. They keep away from firelight
// until hunger overrules fear, and they chew palisades when one blocks them.
import { WOLF } from './config.js';
import { clamp, distance, range } from './random.js';
import { FIRE } from './config.js';

export function createWolf(x, y) {
  return {
    x,
    y,
    radius: WOLF.radius,
    health: WOLF.health,
    maxHealth: WOLF.health,
    state: 'prowl', // 'prowl' | 'chase' | 'lunge' | 'flee'
    facing: 0,
    attackIn: 0,
    lungeIn: 0,
    wanderAngle: range(Math.random, 0, Math.PI * 2),
    wanderIn: 0,
    flash: 0,
    howled: false,
  };
}

/** How many wolves the night brings: more each night, never a flood. */
export function wolvesForNight(day) {
  return Math.min(1 + day, 5);
}

export function spawnNightWolves(game, rng) {
  const count = wolvesForNight(game.clock.day);
  const player = game.player;
  for (let i = 0; i < count; i += 1) {
    const angle = rng() * Math.PI * 2;
    const dist = 620 + rng() * 260;
    const x = clamp(player.x + Math.cos(angle) * dist, 90, game.worldWidth - 90);
    const y = clamp(player.y + Math.sin(angle) * dist, 90, game.worldHeight - 90);
    game.wolves.push(createWolf(x, y));
  }
  game.messages.push({ text: `Something howls in the dark — ${count} ${count === 1 ? 'wolf' : 'wolves'}`, life: 4 });
}

function nearestFire(game, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const b of game.builds) {
    if (b.type !== 'campfire' || b.fuel <= 0) continue;
    const d = distance(x, y, b.x, b.y);
    if (d < bestD) {
      bestD = d;
      best = b;
    }
  }
  return best === null ? null : { build: best, dist: bestD };
}

export function updateWolves(game, dt, rng) {
  const player = game.player;
  for (const wolf of game.wolves) {
    if (wolf.health <= 0) continue;
    wolf.flash = Math.max(0, wolf.flash - dt);
    wolf.attackIn = Math.max(0, wolf.attackIn - dt);
    const dPlayer = distance(wolf.x, wolf.y, player.x, player.y);
    const fire = nearestFire(game, wolf.x, wolf.y);
    const afraid = fire !== null && fire.dist < WOLF.fireKeepAway && wolf.health > WOLF.health * 0.4;

    if (player.dead) {
      wolf.state = 'prowl';
    } else if (dPlayer < WOLF.senseRange && !afraid) {
      wolf.state = 'chase';
    } else if (dPlayer < WOLF.senseRange * 1.6 && wolf.state === 'chase') {
      wolf.state = 'chase';
    } else {
      wolf.state = 'prowl';
    }

    if (wolf.state === 'chase') {
      const a = Math.atan2(player.y - wolf.y, player.x - wolf.x);
      wolf.facing = a;
      if (dPlayer < WOLF.lungeRange && wolf.attackIn <= 0) {
        wolf.attackIn = WOLF.attackCooldown;
        player.health = clamp(player.health - WOLF.attackDamage, 0, 100);
        player.hurtFlash = 0.35;
        game.particles.push({ kind: 'hit', x: player.x, y: player.y, life: 0.4, max: 0.4 });
        game.messages.push({ text: `Bitten! -${WOLF.attackDamage} health`, life: 2 });
        if (player.health <= 0) {
          player.dead = true;
          player.causeOfDeath = 'torn down by tide-wolves';
        }
      } else if (dPlayer > WOLF.lungeRange + 6) {
        wolf.x += Math.cos(a) * WOLF.chaseSpeed * dt;
        wolf.y += Math.sin(a) * WOLF.chaseSpeed * dt;
      }
    } else {
      wolf.wanderIn -= dt;
      if (wolf.wanderIn <= 0) {
        wolf.wanderAngle = range(rng, 0, Math.PI * 2);
        wolf.wanderIn = range(rng, 1.5, 4);
      }
      // Prowling wolves drift toward the camp, but not into the firelight.
      const toPlayer = Math.atan2(player.y - wolf.y, player.x - wolf.x);
      const drift = wolf.wanderAngle * 0.4 + toPlayer * 0.6;
      wolf.facing = drift;
      wolf.x += Math.cos(drift) * WOLF.prowlSpeed * dt;
      wolf.y += Math.sin(drift) * WOLF.prowlSpeed * dt;
    }

    // A palisade in the way gets chewed instead of walked through.
    for (const b of game.builds) {
      if (b.type !== 'palisade' || b.health <= 0) continue;
      const d = distance(wolf.x, wolf.y, b.x, b.y);
      if (d < wolf.radius + b.radius) {
        b.health -= 14 * dt;
        const push = (wolf.radius + b.radius - d) / Math.max(d, 0.01);
        wolf.x -= (b.x - wolf.x) * push * 0.2;
        wolf.y -= (b.y - wolf.y) * push * 0.2;
        if (b.health <= 0) game.messages.push({ text: 'A palisade was torn down!', life: 3 });
      }
    }
    wolf.x = clamp(wolf.x, 60, game.worldWidth - 60);
    wolf.y = clamp(wolf.y, 60, game.worldHeight - 60);
  }
  game.wolves = game.wolves.filter((w) => w.health > 0);
}
