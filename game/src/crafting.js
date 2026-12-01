// Crafting and building: the recipes, what they cost, and what they make.
// A recipe either lands in the inventory or is placed in the world.
import { FIRE, ITEM_NAMES, RECIPES } from './config.js';
import { distance } from './random.js';

export function recipeById(id) {
  return RECIPES.find((r) => r.id === id) ?? null;
}

export function canAfford(inventory, recipe) {
  for (const [item, amount] of Object.entries(recipe.cost)) {
    if ((inventory[item] ?? 0) < amount) return false;
  }
  return true;
}

export function nearLitFire(game) {
  for (const b of game.builds) {
    if (b.type === 'campfire' && b.fuel > 0 && distance(game.player.x, game.player.y, b.x, b.y) < FIRE.cookRadius) {
      return b;
    }
  }
  return null;
}

function pay(inventory, recipe) {
  for (const [item, amount] of Object.entries(recipe.cost)) {
    inventory[item] -= amount;
  }
}

/**
 * Craft a recipe. Placed recipes (campfire, palisade) go into the world at
 * the spot the player is facing; the rest land in the inventory.
 * Returns the build that was placed, or null.
 */
export function craft(game, recipeId) {
  const recipe = recipeById(recipeId);
  if (recipe === null) return null;
  if (!canAfford(game.inventory, recipe)) {
    game.messages.push({ text: `Need ${costText(recipe)} for ${recipe.name}`, life: 2.5 });
    return null;
  }
  if (recipe.needsFire && nearLitFire(game) === null) {
    game.messages.push({ text: `${recipe.name} needs a lit campfire nearby`, life: 2.5 });
    return null;
  }
  pay(game.inventory, recipe);
  const player = game.player;
  if (recipe.place === 'campfire') {
    const spot = facingSpot(player, 64);
    const build = { type: 'campfire', x: spot.x, y: spot.y, radius: 16, fuel: FIRE.fuelSeconds, maxFuel: FIRE.fuelSeconds, flicker: Math.random() * 10 };
    game.builds.push(build);
    game.stats.built += 1;
    game.messages.push({ text: 'Campfire built — light and warmth', life: 3 });
    return build;
  }
  if (recipe.place === 'palisade') {
    const spot = facingSpot(player, 74);
    const build = { type: 'palisade', x: spot.x, y: spot.y, radius: 26, health: 40, maxHealth: 40 };
    game.builds.push(build);
    game.stats.built += 1;
    game.messages.push({ text: 'Palisade raised', life: 3 });
    return build;
  }
  if (recipe.id === 'torch') {
    game.inventory.torch += 1;
    player.hasTorch = true;
    player.torchLit = true;
    game.messages.push({ text: 'Torch lit — the dark keeps its distance', life: 3 });
    return null;
  }
  if (recipe.id === 'spear') {
    game.inventory.spear += 1;
    player.hasSpear = true;
    player.equipped = 'spear';
    game.messages.push({ text: 'Spear ready — long reach, heavy hit', life: 3 });
    return null;
  }
  if (recipe.id === 'roast') {
    game.inventory.roasted += 2;
    game.messages.push({ text: 'Roasted 2 berries over the fire', life: 3 });
    return null;
  }
  if (recipe.id === 'bandage') {
    game.inventory.bandage += 1;
    game.messages.push({ text: '+1 Bandage', life: 2 });
    return null;
  }
  if (recipe.id === 'cloak') {
    game.inventory.cloak += 1;
    player.hasCloak = true;
    game.messages.push({ text: 'Pelt cloak worn — night cold bites half as hard', life: 3 });
    return null;
  }
  return null;
}

function facingSpot(player, dist) {
  return {
    x: player.x + Math.cos(player.facing) * dist,
    y: player.y + Math.sin(player.facing) * dist,
  };
}

export function costText(recipe) {
  return Object.entries(recipe.cost)
    .map(([item, amount]) => `${amount} ${ITEM_NAMES[item] ?? item}`)
    .join(', ');
}

/** Feed a campfire wood to keep it burning; returns false when nothing fed. */
export function stokeFire(game, fire) {
  if (game.inventory.wood <= 0) {
    game.messages.push({ text: 'No wood to feed the fire', life: 2 });
    return false;
  }
  game.inventory.wood -= 1;
  fire.fuel = Math.min(fire.maxFuel, fire.fuel + FIRE.refuelSeconds);
  game.messages.push({ text: 'Fed the fire (+75s of light)', life: 2 });
  return true;
}
