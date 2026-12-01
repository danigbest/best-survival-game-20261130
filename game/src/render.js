// Everything the eye sees: the island painted once, the creatures and
// campfires, the night's darkness with holes of firelight, and the HUD in
// the same art as the world. Nothing here changes the game state.
import { FIRE, PLAYER, RECIPES, WORLD } from './config.js';
import { clamp, distance, mulberry32, range } from './random.js';
import { clockHour, darkness, isDusk, isNight, skyTint, weatherLabel } from './weather.js';
import { costText } from './crafting.js';
import { isGrass, isSand, isSea, islandDepth } from './world.js';

let terrainCanvas = null;

export function createTerrain(world) {
  const canvas = document.createElement('canvas');
  canvas.width = WORLD.width;
  canvas.height = WORLD.height;
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(world.seed * 31 + 7);

  // Sea, deep at the edges.
  const sea = ctx.createRadialGradient(
    WORLD.width / 2, WORLD.height / 2, WORLD.height * 0.3,
    WORLD.width / 2, WORLD.height / 2, WORLD.width * 0.62,
  );
  sea.addColorStop(0, '#1d5f6e');
  sea.addColorStop(1, '#0d3242');
  ctx.fillStyle = sea;
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);

  // Sand ring, then grass, as ellipses over the sea.
  ctx.fillStyle = '#d9c08a';
  ctx.beginPath();
  ctx.ellipse(WORLD.width / 2, WORLD.height / 2, WORLD.width / 2 - 40, WORLD.height / 2 - 40, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5d8a4a';
  ctx.beginPath();
  ctx.ellipse(WORLD.width / 2, WORLD.height / 2, WORLD.width / 2 - 190, WORLD.height / 2 - 190, 0, 0, Math.PI * 2);
  ctx.fill();

  // Grass speckle and dirt patches, for a floor that is not flat colour.
  for (let i = 0; i < 5200; i += 1) {
    const x = range(rng, 0, WORLD.width);
    const y = range(rng, 0, WORLD.height);
    if (!isGrass(x, y)) continue;
    ctx.fillStyle = rng() < 0.5 ? 'rgba(70,110,55,0.5)' : 'rgba(140,170,90,0.45)';
    ctx.fillRect(x, y, 3, 3);
  }
  for (let i = 0; i < 26; i += 1) {
    const x = range(rng, 200, WORLD.width - 200);
    const y = range(rng, 200, WORLD.height - 200);
    if (!isGrass(x, y)) continue;
    ctx.fillStyle = 'rgba(120,95,60,0.35)';
    ctx.beginPath();
    ctx.ellipse(x, y, range(rng, 30, 90), range(rng, 20, 55), rng() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  // Foam where the sea meets the sand.
  ctx.strokeStyle = 'rgba(230,245,240,0.55)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(WORLD.width / 2, WORLD.height / 2, WORLD.width / 2 - 55, WORLD.height / 2 - 55, 0, 0, Math.PI * 2);
  ctx.stroke();

  terrainCanvas = canvas;
  return canvas;
}

function drawTree(ctx, tree, time) {
  const sway = Math.sin(time * 1.1 + tree.sway) * 0.02 * tree.size;
  ctx.save();
  ctx.translate(tree.x, tree.y);
  ctx.rotate(sway);
  ctx.scale(tree.size, tree.size);
  ctx.fillStyle = '#5a3d24';
  ctx.fillRect(-4, -6, 8, 22);
  const layers = [
    { y: -58, w: 26, c: '#2c5a34' },
    { y: -40, w: 36, c: '#356b3d' },
    { y: -20, w: 46, c: '#3f7d47' },
  ];
  for (const l of layers) {
    ctx.fillStyle = l.c;
    ctx.beginPath();
    ctx.moveTo(0, l.y - 14);
    ctx.lineTo(-l.w / 2, l.y + 16);
    ctx.lineTo(l.w / 2, l.y + 16);
    ctx.closePath();
    ctx.fill();
  }
  if (tree.hits < tree.maxHits) {
    ctx.fillStyle = '#e8d27a';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('×'.repeat(tree.maxHits - tree.hits), 0, -66);
  }
  ctx.restore();
}

function drawRock(ctx, rock) {
  ctx.save();
  ctx.translate(rock.x, rock.y);
  ctx.scale(rock.size, rock.size);
  ctx.fillStyle = rock.shade > 0.5 ? '#8a8f96' : '#767b83';
  ctx.beginPath();
  ctx.moveTo(-20, 8);
  ctx.lineTo(-12, -14);
  ctx.lineTo(4, -18);
  ctx.lineTo(20, -4);
  ctx.lineTo(14, 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.beginPath();
  ctx.moveTo(-12, -14);
  ctx.lineTo(4, -18);
  ctx.lineTo(10, -8);
  ctx.lineTo(-4, -6);
  ctx.closePath();
  ctx.fill();
  if (rock.hits < rock.maxHits) {
    ctx.fillStyle = '#e8d27a';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('×'.repeat(rock.maxHits - rock.hits), 0, -26);
  }
  ctx.restore();
}

function drawBush(ctx, bush) {
  ctx.save();
  ctx.translate(bush.x, bush.y);
  ctx.scale(bush.size, bush.size);
  ctx.fillStyle = '#2f6b2f';
  ctx.beginPath();
  ctx.arc(-8, 2, 12, 0, Math.PI * 2);
  ctx.arc(8, 0, 13, 0, Math.PI * 2);
  ctx.arc(0, -8, 12, 0, Math.PI * 2);
  ctx.fill();
  if (bush.charges > 0) {
    ctx.fillStyle = '#d23b4e';
    for (const [bx, by] of [[-10, -4], [6, -10], [10, 4], [-2, 6]]) {
      ctx.beginPath();
      ctx.arc(bx, by, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawDrift(ctx, drift) {
  ctx.save();
  ctx.translate(drift.x, drift.y);
  ctx.rotate(drift.angle);
  ctx.scale(drift.size, drift.size);
  ctx.strokeStyle = '#8a6b42';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-18, 0);
  ctx.quadraticCurveTo(0, -8, 18, 2);
  ctx.stroke();
  ctx.strokeStyle = '#a8875a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-12, -3);
  ctx.quadraticCurveTo(0, -9, 12, -1);
  ctx.stroke();
  ctx.restore();
}

function drawCampfire(ctx, fire, time) {
  const flick = Math.sin(time * 9 + fire.flicker) * 0.5 + Math.sin(time * 23 + fire.flicker * 2) * 0.5;
  ctx.save();
  ctx.translate(fire.x, fire.y);
  ctx.fillStyle = '#7d7f85';
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 15, Math.sin(a) * 11, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#5a3d24';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-9, 5);
  ctx.lineTo(9, -5);
  ctx.moveTo(9, 5);
  ctx.lineTo(-9, -5);
  ctx.stroke();
  if (fire.fuel > 0) {
    const h = 26 + flick * 5;
    ctx.fillStyle = '#ff7a1a';
    ctx.beginPath();
    ctx.moveTo(0, -h);
    ctx.quadraticCurveTo(11, -h * 0.4, 6, 2);
    ctx.quadraticCurveTo(0, 7, -6, 2);
    ctx.quadraticCurveTo(-11, -h * 0.4, 0, -h);
    ctx.fill();
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.moveTo(0, -h * 0.62);
    ctx.quadraticCurveTo(6, -h * 0.25, 3, 2);
    ctx.quadraticCurveTo(0, 5, -3, 2);
    ctx.quadraticCurveTo(-6, -h * 0.25, 0, -h * 0.62);
    ctx.fill();
  }
  ctx.restore();
}

function drawPalisade(ctx, pal) {
  ctx.save();
  ctx.translate(pal.x, pal.y);
  ctx.fillStyle = '#6b4a26';
  for (let i = -2; i <= 2; i += 1) {
    ctx.beginPath();
    ctx.moveTo(i * 11 - 5, 14);
    ctx.lineTo(i * 11 - 5, -16);
    ctx.lineTo(i * 11, -26);
    ctx.lineTo(i * 11 + 5, -16);
    ctx.lineTo(i * 11 + 5, 14);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#8a6b42';
  ctx.fillRect(-28, -6, 56, 5);
  if (pal.health < pal.maxHealth) {
    ctx.fillStyle = '#e8d27a';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${Math.ceil(pal.health)}`, 0, -32);
  }
  ctx.restore();
}

function drawWolf(ctx, wolf, time) {
  const bob = wolf.state === 'chase' ? Math.sin(time * 14) * 2 : Math.sin(time * 3) * 1;
  ctx.save();
  ctx.translate(wolf.x, wolf.y + bob);
  ctx.rotate(wolf.facing);
  ctx.fillStyle = wolf.flash > 0 ? '#f2f2f2' : '#5c5f66';
  ctx.beginPath();
  ctx.ellipse(0, 0, 24, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-20, -4);
  ctx.lineTo(-32, -10);
  ctx.lineTo(-30, 2);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.arc(20, 0, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = wolf.flash > 0 ? '#f2f2f2' : '#4a4d54';
  ctx.beginPath();
  ctx.moveTo(14, -7);
  ctx.lineTo(18, -15);
  ctx.lineTo(22, -6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath();
  ctx.arc(23, -3, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (wolf.health < wolf.maxHealth) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(wolf.x - 18, wolf.y - 30, 36, 5);
    ctx.fillStyle = '#d23b4e';
    ctx.fillRect(wolf.x - 18, wolf.y - 30, 36 * (wolf.health / wolf.maxHealth), 5);
  }
}

function drawPlayer(ctx, player, time) {
  const swinging = player.swing > 0;
  const swingK = swinging ? 1 - player.swing / PLAYER.swingSeconds : 0;
  const armAngle = swinging ? -1.2 + swingK * 2.6 : 0.3;
  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.rotate(player.facing);
  // Cloak: a hooded figure, drawn as one shape so it reads at a glance.
  ctx.fillStyle = '#3a5a8c';
  ctx.beginPath();
  ctx.moveTo(14, 0);
  ctx.lineTo(-12, -13);
  ctx.lineTo(-16, 0);
  ctx.lineTo(-12, 13);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2c4a76';
  ctx.beginPath();
  ctx.arc(6, 0, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1d2f4d';
  ctx.beginPath();
  ctx.arc(9, 0, 5.5, 0, Math.PI * 2);
  ctx.fill();
  // The tool in hand.
  ctx.save();
  ctx.rotate(armAngle);
  if (player.equipped === 'spear') {
    ctx.strokeStyle = '#8a6b42';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(8, 6);
    ctx.lineTo(44, 6);
    ctx.stroke();
    ctx.fillStyle = '#c9ced6';
    ctx.beginPath();
    ctx.moveTo(44, 6);
    ctx.lineTo(56, 2);
    ctx.lineTo(56, 10);
    ctx.closePath();
    ctx.fill();
  } else if (player.equipped === 'torch' && player.torchLit) {
    ctx.strokeStyle = '#6b4a26';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(8, 6);
    ctx.lineTo(26, 6);
    ctx.stroke();
    ctx.fillStyle = '#ff9a1f';
    ctx.beginPath();
    ctx.arc(30, 2, 6 + Math.sin(time * 11) * 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.arc(30, 2, 3, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.strokeStyle = '#8a6b42';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(8, 6);
    ctx.lineTo(26, 6);
    ctx.stroke();
    ctx.fillStyle = '#c9ced6';
    ctx.beginPath();
    ctx.moveTo(26, 0);
    ctx.lineTo(36, 6);
    ctx.lineTo(26, 12);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  ctx.restore();
}

function drawParticles(ctx, particles) {
  for (const p of particles) {
    const k = p.life / p.max;
    if (p.kind === 'chips') {
      ctx.fillStyle = `rgba(210,170,90,${k})`;
      ctx.fillRect(p.x - 4, p.y - 4, 8, 8);
      ctx.fillRect(p.x + 6, p.y + 3, 6, 6);
    } else if (p.kind === 'hit') {
      ctx.strokeStyle = `rgba(255,220,90,${k})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, (1 - k) * 26 + 6, 0, Math.PI * 2);
      ctx.stroke();
    } else if (p.kind === 'ember') {
      ctx.fillStyle = `rgba(255,${Math.floor(120 + 100 * k)},30,${k})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawRain(ctx, view, seed, time) {
  const rng = mulberry32(seed);
  ctx.strokeStyle = 'rgba(180,200,220,0.4)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < 90; i += 1) {
    const x = rng() * (view.w + 100);
    const y = (rng() * (view.h + 100) + time * 700) % (view.h + 100) - 50;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 8, y + 22);
  }
  ctx.stroke();
}

function drawFog(ctx, view, seed, time) {
  const rng = mulberry32(seed + 5);
  for (let i = 0; i < 7; i += 1) {
    const x = (rng() * view.w + time * 12 * (i % 2 === 0 ? 1 : -1)) % (view.w + 300) - 150;
    const y = rng() * view.h;
    const r = 180 + rng() * 160;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(220,225,230,0.20)');
    g.addColorStop(1, 'rgba(220,225,230,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
}

function drawLighting(ctx, game, view, cam) {
  const dark = darkness(game.clock);
  if (dark <= 0.01) return;
  const tint = skyTint(game.clock);
  const light = document.createElement('canvas');
  light.width = view.w;
  light.height = view.h;
  const lctx = light.getContext('2d');
  lctx.fillStyle = `rgba(${tint.r},${tint.g},${tint.b},${dark})`;
  lctx.fillRect(0, 0, view.w, view.h);
  lctx.globalCompositeOperation = 'destination-out';
  const hole = (sx, sy, radius, strength) => {
    const g = lctx.createRadialGradient(sx, sy, 0, sx, sy, radius);
    g.addColorStop(0, `rgba(0,0,0,${strength})`);
    g.addColorStop(0.7, `rgba(0,0,0,${strength * 0.55})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lctx.fillStyle = g;
    lctx.beginPath();
    lctx.arc(sx, sy, radius, 0, Math.PI * 2);
    lctx.fill();
  };
  for (const b of game.builds) {
    if (b.type === 'campfire' && b.fuel > 0) {
      hole(b.x - cam.x, b.y - cam.y, FIRE.lightRadius, 0.96);
    }
  }
  const player = game.player;
  if (player.hasTorch && player.torchLit) hole(player.x - cam.x, player.y - cam.y, 170, 0.9);
  hole(player.x - cam.x, player.y - cam.y, 95, 0.55);
  ctx.drawImage(light, 0, 0);
}

function bar(ctx, x, y, w, h, frac, fill, label, text) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = '#22262b';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w * clamp(frac, 0, 1), h);
  ctx.fillStyle = '#f2f2f2';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 6, y + h / 2 + 0.5);
  ctx.textAlign = 'right';
  ctx.fillText(text, x + w - 6, y + h / 2 + 0.5);
  ctx.textAlign = 'left';
}

function drawClockDial(ctx, game, x, y, r) {
  const hour = clockHour(game.clock);
  const angle = ((hour - 6) / 24) * Math.PI * 2 - Math.PI / 2;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath();
  ctx.arc(0, 0, r + 4, 0, Math.PI * 2);
  ctx.fill();
  const night = isNight(game.clock);
  ctx.fillStyle = night ? '#101a33' : '#f7c948';
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = night ? '#e8ecf5' : '#ff9a1f';
  ctx.beginPath();
  ctx.arc(Math.cos(angle) * (r - 8), Math.sin(angle) * (r - 8), 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, r, -Math.PI / 2, -Math.PI / 2 + ((hour - 6) / 24) * Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#f2f2f2';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`DAY ${game.clock.day}`, x, y + r + 16);
  ctx.fillText(weatherLabel(game.clock), x, y + r + 32);
  ctx.textAlign = 'left';
}

function objectiveText(game) {
  const inv = game.inventory;
  if (game.screen === 'over' || game.screen === 'win') return '';
  if (isNight(game.clock)) return 'Night: stay near firelight — wolves hunt till dawn';
  if (game.stats.built === 0 && (inv.wood < 5 || inv.stone < 3)) {
    return `Gather ${Math.max(0, 5 - inv.wood)} wood and ${Math.max(0, 3 - inv.stone)} stone — build a campfire before dark`;
  }
  if (game.stats.built === 0) return 'Build a campfire (B) before dark';
  if (game.clock.day === 1) return 'Fire is lit. Gather food and craft a spear for the night';
  return `Survive until dawn of day ${3 + 1} — ${3 - game.clock.day + 1} night(s) left`;
}

function drawHotbar(ctx, game, view) {
  const inv = game.inventory;
  const slots = [
    { key: '1', name: 'Axe', count: null, active: game.player.equipped === 'axe' },
    { key: '2', name: 'Torch', count: inv.torch > 0 ? inv.torch : null, active: game.player.equipped === 'torch', dim: inv.torch === 0 },
    { key: '3', name: 'Spear', count: inv.spear > 0 ? inv.spear : null, active: game.player.equipped === 'spear', dim: inv.spear === 0 },
    { key: '4', name: 'Berries', count: inv.berries, active: false, dim: inv.berries === 0 },
    { key: '5', name: 'Roasted', count: inv.roasted, active: false, dim: inv.roasted === 0 },
    { key: '6', name: 'Bandage', count: inv.bandage, active: false, dim: inv.bandage === 0 },
  ];
  const size = 58;
  const gap = 8;
  const total = slots.length * size + (slots.length - 1) * gap;
  let x = (view.w - total) / 2;
  const y = view.h - size - 14;
  ctx.font = 'bold 12px system-ui, sans-serif';
  for (const s of slots) {
    ctx.fillStyle = s.active ? 'rgba(247,201,72,0.9)' : 'rgba(0,0,0,0.6)';
    ctx.fillRect(x - 2, y - 2, size + 4, size + 4);
    ctx.fillStyle = s.dim ? 'rgba(20,22,26,0.85)' : 'rgba(38,42,48,0.92)';
    ctx.fillRect(x, y, size, size);
    ctx.fillStyle = s.dim ? '#777' : '#f2f2f2';
    ctx.textAlign = 'center';
    ctx.fillText(s.name, x + size / 2, y + 20);
    ctx.fillStyle = '#f7c948';
    ctx.textAlign = 'left';
    ctx.fillText(s.key, x + 6, y + 14);
    if (s.count !== null) {
      ctx.fillStyle = '#f2f2f2';
      ctx.textAlign = 'right';
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.fillText(String(s.count), x + size - 6, y + size - 10);
      ctx.font = 'bold 12px system-ui, sans-serif';
    }
    x += size + gap;
  }
  ctx.textAlign = 'left';
}

function drawCraftMenu(ctx, game, view) {
  const w = 340;
  const x = view.w - w - 16;
  const y = 86;
  ctx.fillStyle = 'rgba(12,14,18,0.92)';
  ctx.fillRect(x, y, w, 34 + RECIPES.length * 62);
  ctx.fillStyle = '#f7c948';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('CRAFT — B to close', x + 14, y + 22);
  ctx.font = '13px system-ui, sans-serif';
  let ry = y + 44;
  for (const recipe of RECIPES) {
    const afford = game.inventory && (function can() {
      for (const [item, amount] of Object.entries(recipe.cost)) {
        if ((game.inventory[item] ?? 0) < amount) return false;
      }
      return true;
    })();
    const fireOk = !recipe.needsFire || game.builds.some((b) => b.type === 'campfire' && b.fuel > 0 && distance(game.player.x, game.player.y, b.x, b.y) < 120);
    const ok = afford && fireOk;
    ctx.fillStyle = ok ? '#f2f2f2' : '#8a8f96';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText(recipe.name, x + 14, ry);
    ctx.fillStyle = ok ? '#f7c948' : '#666';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText(costText(recipe) + (recipe.needsFire ? ' · needs fire' : ''), x + 14, ry + 17);
    ctx.fillStyle = '#b9bec6';
    ctx.fillText(recipe.hint, x + 14, ry + 34);
    ry += 62;
  }
}

function drawToasts(ctx, game, view) {
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'right';
  let y = view.h - 96;
  for (const m of game.messages.slice(-4)) {
    ctx.fillStyle = `rgba(0,0,0,${0.55 * Math.min(1, m.life)})`;
    const w = ctx.measureText(m.text).width + 18;
    ctx.fillRect(view.w - w - 16, y - 16, w, 22);
    ctx.fillStyle = `rgba(242,242,242,${Math.min(1, m.life)})`;
    ctx.fillText(m.text, view.w - 24, y);
    y -= 26;
  }
  ctx.textAlign = 'left';
}

function drawPrompt(ctx, game, view) {
  const prompt = game.prompt;
  if (!prompt) return;
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const w = ctx.measureText(prompt).width + 24;
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect((view.w - w) / 2, view.h - 96, w, 30);
  ctx.fillStyle = '#f7c948';
  ctx.fillText(prompt, view.w / 2, view.h - 76);
  ctx.textAlign = 'left';
}

function drawTitle(ctx, game, view) {
  ctx.fillStyle = 'rgba(6,12,20,0.72)';
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f7c948';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('TIDEHOLLOW', view.w / 2, 220);
  ctx.fillStyle = '#f2f2f2';
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillText('Survive three nights on the drowned coast', view.w / 2, 262);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#c9ced6';
  const lines = [
    'WASD / arrows — move      Mouse — chop, mine, fight',
    'E — gather berries & driftwood      B — craft      F — stoke the fire',
    'Gather wood and stone, build a campfire before dark,',
    'and do not let the tide-wolves — or the cold — take you.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, view.w / 2, 330 + i * 26));
  ctx.fillStyle = '#f7c948';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText(game.shotMode ? '— screenshot scene —' : 'Click to begin', view.w / 2, 500);
  ctx.textAlign = 'left';
}

function drawEnd(ctx, game, view) {
  ctx.fillStyle = game.screen === 'win' ? 'rgba(20,40,24,0.78)' : 'rgba(20,8,10,0.78)';
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f7c948';
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText(game.screen === 'win' ? 'DAWN BREAKS' : 'THE HOLLOW KEEPS YOU', view.w / 2, 300);
  ctx.fillStyle = '#f2f2f2';
  ctx.font = '20px system-ui, sans-serif';
  if (game.screen === 'win') {
    ctx.fillText(`You survived ${3} nights on the drowned coast. The rescue boat comes with the tide.`, view.w / 2, 348);
  } else {
    ctx.fillText(`You fell on day ${game.clock.day} — ${game.player.causeOfDeath || 'the island won'}.`, view.w / 2, 348);
  }
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#c9ced6';
  ctx.fillText(
    `Gathered ${game.stats.gathered} · Built ${game.stats.built} · Wolves slain ${game.stats.kills}`,
    view.w / 2,
    392,
  );
  ctx.fillStyle = '#f7c948';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText('Press R to try again', view.w / 2, 450);
  ctx.textAlign = 'left';
}

/** The whole frame: world, weather, light, HUD and screens. */
export function drawGame(ctx, game, view) {
  const cam = game.camera;
  ctx.clearRect(0, 0, view.w, view.h);
  if (terrainCanvas === null) createTerrain(game.world);
  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  ctx.drawImage(terrainCanvas, 0, 0);
  const drawables = [];
  for (const t of game.world.trees) if (t.hits > 0) drawables.push({ y: t.y, fn: () => drawTree(ctx, t, game.time) });
  for (const r of game.world.rocks) if (r.hits > 0) drawables.push({ y: r.y, fn: () => drawRock(ctx, r) });
  for (const b of game.world.bushes) drawables.push({ y: b.y, fn: () => drawBush(ctx, b) });
  for (const d of game.world.drifts) if (!d.taken) drawables.push({ y: d.y, fn: () => drawDrift(ctx, d) });
  for (const b of game.builds) {
    if (b.type === 'campfire') drawables.push({ y: b.y, fn: () => drawCampfire(ctx, b, game.time) });
    else drawables.push({ y: b.y, fn: () => drawPalisade(ctx, b) });
  }
  for (const w of game.wolves) drawables.push({ y: w.y, fn: () => drawWolf(ctx, w, game.time) });
  drawables.push({ y: game.player.y, fn: () => drawPlayer(ctx, game.player, game.time) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.fn();
  drawParticles(ctx, game.particles);
  ctx.restore();

  // Weather on top of the world, under the HUD.
  if (game.clock.weather === 'rain') drawRain(ctx, view, game.clock.weatherSeed, game.time);
  else if (game.clock.weather === 'drizzle') {
    ctx.save();
    ctx.globalAlpha = 0.5;
    drawRain(ctx, view, game.clock.weatherSeed, game.time);
    ctx.restore();
  } else if (game.clock.weather === 'fog') drawFog(ctx, view, game.clock.weatherSeed, game.time);

  drawLighting(ctx, game, view, cam);

  if (game.player.hurtFlash > 0) {
    ctx.fillStyle = `rgba(200,30,40,${game.player.hurtFlash * 0.5})`;
    ctx.fillRect(0, 0, view.w, view.h);
  }

  // HUD, in screen space.
  if (game.screen === 'play') {
    const player = game.player;
    bar(ctx, 16, 16, 260, 18, player.health / 100, '#c93b3b', 'HEALTH', `${Math.ceil(player.health)}`);
    bar(ctx, 16, 40, 260, 18, player.hunger / 100, '#e08a2e', 'HUNGER', `${Math.ceil(player.hunger)}`);
    bar(ctx, 16, 64, 260, 18, player.warmth / 100, '#3b8ac9', 'WARMTH', `${Math.ceil(player.warmth)}`);
    drawClockDial(ctx, game, view.w / 2, 34, 22);
    ctx.fillStyle = '#f2f2f2';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(objectiveText(game), view.w - 16, 24);
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillStyle = '#c9ced6';
    ctx.fillText(`Wolves slain ${game.stats.kills} · Built ${game.stats.built}`, view.w - 16, 44);
    ctx.textAlign = 'left';
    drawHotbar(ctx, game, view);
    if (game.craftOpen) drawCraftMenu(ctx, game, view);
    drawToasts(ctx, game, view);
    drawPrompt(ctx, game, view);
  }
  if (game.screen === 'title') drawTitle(ctx, game, view);
  if (game.screen === 'over' || game.screen === 'win') drawEnd(ctx, game, view);
}
