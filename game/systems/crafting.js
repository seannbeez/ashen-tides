// recipes + craft checks
import { state, emit, addLog } from '../core/game-state.js';
import { ITEMS } from '../player/inventory.js';
export const RECIPES = Object.freeze([
  {
    id: 'stone-axe', name: 'Stone Axe', result: 'stone-axe', qty: 1,
    desc: 'Flint edge bound to driftwood. Chops Driftwood twice as fast.',
    cost: { driftwood: 2, flint: 1 },
  },
  {
    id: 'torch', name: 'Torch', result: 'torch', qty: 1,
    desc: 'Reed wick wrapped in driftwood. Light for the long night.',
    cost: { driftwood: 1, 'reed-fiber': 1 },
  },
  {
    id: 'bandage', name: 'Bandage', result: 'bandage', qty: 1,
    desc: 'Clean reed-fibre wrap. Restores 30 Health when used.',
    cost: { herb: 2 },
  },
  {
    id: 'campfire', name: 'Campfire', result: 'campfire', qty: 1,
    desc: 'Stone ring and dry wood. Warmth and light — press B to place.',
    cost: { driftwood: 3, flint: 2 },
  },
  {
    id: 'flint-spear', name: 'Flint Spear', result: 'flint-spear', qty: 1,
    desc: 'Driftwood shaft, flint head. Click to thrust at the Hollowfang.',
    cost: { driftwood: 2, flint: 1 },
  },
  {
    id: 'reinforced-spear', name: 'Reinforced Spear', result: 'reinforced-spear', qty: 1,
    desc: 'Hide-bound spear. Harder hits, longer reach, tougher shaft.',
    cost: { 'flint-spear': 1, 'animal-hide': 2, flint: 1 },
  },
  {
    id: 'wooden-wall', name: 'Wooden Wall', result: 'wooden-wall', qty: 1,
    desc: 'Driftwood palisade. Press B to raise it — bites land on the wall first.',
    cost: { driftwood: 4 },
  },
  {
    id: 'lean-to', name: 'Lean-to Shelter', result: 'lean-to', qty: 1,
    desc: 'Reed-and-wood shelter. Press B to raise it — warmth and fast rest.',
    cost: { driftwood: 6, 'reed-fiber': 4 },
  },
  {
    id: 'fishing-trap', name: 'Fishing Trap', result: 'fishing-trap', qty: 1,
    desc: 'Woven reed trap. Press B at the shore — it catches a fish on its own.',
    cost: { driftwood: 2, 'reed-fiber': 2 },
  },
]);
export class Crafting {
  constructor(inventory) {
    this.inventory = inventory;
  }
  recipe(id) { return RECIPES.find((r) => r.id === id) || null; }
  missing(id) {
    const r = this.recipe(id);
    if (!r) return [];
    return Object.entries(r.cost).map(([itemId, need]) => ({
      id: itemId,
      name: ITEMS[itemId].name,
      have: this.inventory.count(itemId),
      need,
      enough: this.inventory.count(itemId) >= need,
    }));
  }
  canCraft(id) {
    const r = this.recipe(id);
    if (!r) return false;
    return Object.entries(r.cost).every(([itemId, need]) => this.inventory.count(itemId) >= need);
  }
  craft(id) {
    const r = this.recipe(id);
    if (!r) return false;
    if (!this.canCraft(id)) {
      const lacking = this.missing(id).filter((m) => !m.enough)
        .map((m) => m.need - m.have + ' more ' + m.name).join(', ');
      addLog('Cannot craft ' + r.name + ' — need ' + lacking + '.');
      return false;
    }
    for (const [itemId, need] of Object.entries(r.cost)) this.inventory.removeItem(itemId, need);
    this.inventory.addItem(r.result, r.qty);
    addLog('Crafted ' + r.name + '.');
    emit('craft', { id, result: r.result, qty: r.qty });
    return true;
  }
}
