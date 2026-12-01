import { state, emit, addLog } from '../core/game-state.js';
import { ITEMS } from '../player/inventory.js';
import { RECIPES } from '../data/tables.min.js';
export { RECIPES };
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
