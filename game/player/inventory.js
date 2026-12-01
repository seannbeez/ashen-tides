// items + hotbar + weight
import { state, emit, addLog } from '../core/game-state.js';
export const MAX_WEIGHT = 40;
export const HOTBAR_SIZE = 8;
export const INVENTORY_SLOTS = 24;
export const ITEMS = Object.freeze({
  driftwood: { id: 'driftwood', name: 'Driftwood', weight: 1.2, stack: 99, icon: 'driftwood', desc: 'Pale storm-tossed wood. Burns well, builds better.' },
  'reed-fiber': { id: 'reed-fiber', name: 'Reed Fiber', weight: 0.3, stack: 99, icon: 'reed', desc: 'Tough swamp reed. Twine, wicks and bindings.' },
  flint: { id: 'flint', name: 'Flint', weight: 0.8, stack: 99, icon: 'flint', desc: 'Sharp grey stone. Edge, spark and tool.' },
  herb: { id: 'herb', name: 'Medicinal Herb', weight: 0.2, stack: 99, icon: 'herb', use: 'heal-small', desc: 'Bitter green leaves. Chew to close a wound (+10 Health).' },
  seashell: { id: 'seashell', name: 'Seashell', weight: 0.4, stack: 99, icon: 'shell', use: 'food', desc: 'A fat tide clam. Eat it raw (+12 Hunger).' },
  'stone-axe': { id: 'stone-axe', name: 'Stone Axe', weight: 2.5, stack: 1, icon: 'axe', use: 'tool', desc: 'Flint edge bound to driftwood. Chops Driftwood twice as fast.' },
  torch: { id: 'torch', name: 'Torch', weight: 0.8, stack: 99, icon: 'torch', use: 'light', desc: 'Reed wick wrapped in wood. Burns while selected in the hotbar.' },
  bandage: { id: 'bandage', name: 'Bandage', weight: 0.3, stack: 99, icon: 'bandage', use: 'heal', desc: 'Clean reed-fibre wrap (+30 Health).' },
  campfire: { id: 'campfire', name: 'Campfire', weight: 6, stack: 5, icon: 'campfire', use: 'place', desc: 'A ring of stone and dry wood. Press B to place it — warmth and light.' },
  'animal-hide': { id: 'animal-hide', name: 'Animal Hide', weight: 1.5, stack: 99, icon: 'hide', desc: 'Tough Hollowfang hide. Reinforces a spear.' },
  'flint-spear': { id: 'flint-spear', name: 'Flint Spear', weight: 2.2, stack: 1, icon: 'spear', use: 'weapon', durability: 100, desc: 'Driftwood shaft, flint head. Click to thrust (22 damage).' },
  'reinforced-spear': { id: 'reinforced-spear', name: 'Reinforced Spear', weight: 2.8, stack: 1, icon: 'spear', use: 'weapon', durability: 150, desc: 'Hide-bound flint spear. Click to thrust (34 damage).' },
  glowmoss: { id: 'glowmoss', name: 'Glowmoss', weight: 0.4, stack: 99, icon: 'glowmoss', desc: 'Pale swamp moss that glows faint blue. The Beacon drinks its light.' },
  'ancient-shard': { id: 'ancient-shard', name: 'Ancient Shard', weight: 1.0, stack: 99, icon: 'shard', desc: 'A shard of the old Beacon. Cold, humming, starlit.' },
  'wooden-wall': { id: 'wooden-wall', name: 'Wooden Wall', weight: 8, stack: 5, icon: 'wall', use: 'place', desc: 'A driftwood palisade. Press B to raise it — the Hollowfang must chew through it.' },
  'lean-to': { id: 'lean-to', name: 'Lean-to Shelter', weight: 10, stack: 3, icon: 'lean-to', use: 'place', desc: 'Reed-and-wood shelter. Press B to raise it — warmth and rest inside.' },
  'raw-fish': { id: 'raw-fish', name: 'Raw Fish', weight: 0.6, stack: 99, icon: 'fish', use: 'food-raw', desc: 'Fresh from the tide line. Edible raw (+6 Hunger, -4 Health) — cook it at a campfire.' },
  'cooked-fish': { id: 'cooked-fish', name: 'Cooked Fish', weight: 0.6, stack: 99, icon: 'fish', use: 'food-cooked', desc: 'Roasted over the campfire. A real meal (+30 Hunger).' },
  'fishing-trap': { id: 'fishing-trap', name: 'Fishing Trap', weight: 4, stack: 3, icon: 'trap', use: 'place', desc: 'Woven reed trap. Press B at the shore — it catches a fish on its own.' },
  'iron-scrap': { id: 'iron-scrap', name: 'Iron Scrap', weight: 1.4, stack: 99, icon: 'scrap', desc: 'Rusted ship iron from the tide pools. The old world, salvaged.' },
  'salt-crystal': { id: 'salt-crystal', name: 'Salt Crystal', weight: 0.5, stack: 99, icon: 'salt', desc: 'White crystals left by the low tide. Preserves, seasons, trades.' },
  'crystal-core': { id: 'crystal-core', name: 'Crystal Core', weight: 1.2, stack: 99, icon: 'core', desc: 'A starlit core from a fallen meteor. Hums with old light.' },
});
export class Inventory {
  constructor() {
    this.slots = new Array(INVENTORY_SLOTS).fill(null); // {id, qty} | null
    this.hotbar = new Array(HOTBAR_SIZE).fill(null); // item id | null
    this.selected = 0; // hotbar index 0..7
  }
  reset() {
    this.slots.fill(null);
    this.hotbar.fill(null);
    this.selected = 0;
    emit('inventory:change', { reason: 'reset' });
  }
  weight() {
    let w = 0;
    for (const s of this.slots) if (s) w += ITEMS[s.id].weight * s.qty;
    return w;
  }
  count(id) {
    let n = 0;
    for (const s of this.slots) if (s && s.id === id) n += s.qty;
    return n;
  }
  has(id, qty = 1) { return this.count(id) >= qty; }
  addItem(id, qty = 1) {
    const def = ITEMS[id];
    if (!def || qty <= 0) return 0;
    const room = Math.floor((MAX_WEIGHT - this.weight()) / def.weight);
    let toAdd = Math.min(qty, room);
    if (toAdd <= 0) {
      addLog('Pack too heavy — cannot carry ' + def.name + '.');
      return 0;
    }
    let left = toAdd;
    for (const s of this.slots) {
      if (left <= 0) break;
      if (s && s.id === id && s.qty < def.stack) {
        const take = Math.min(left, def.stack - s.qty);
        s.qty += take;
        left -= take;
      }
    }
    for (let i = 0; i < this.slots.length && left > 0; i++) {
      if (!this.slots[i]) {
        const take = Math.min(left, def.stack);
        this.slots[i] = { id, qty: take };
        left -= take;
      }
    }
    const added = toAdd - left;
    if (added > 0) {
      if (!this.hotbar.includes(id)) {
        const free = this.hotbar.indexOf(null);
        if (free >= 0) this.hotbar[free] = id;
      }
      emit('inventory:add', { id, qty: added });
      emit('inventory:change', { reason: 'add', id });
    }
    return added;
  }
  removeItem(id, qty = 1) {
    let left = qty;
    for (let i = 0; i < this.slots.length && left > 0; i++) {
      const s = this.slots[i];
      if (s && s.id === id) {
        const take = Math.min(left, s.qty);
        s.qty -= take;
        left -= take;
        if (s.qty <= 0) this.slots[i] = null;
      }
    }
    const removed = qty - left;
    if (removed > 0) {
      if (this.count(id) <= 0) {
        const hb = this.hotbar.indexOf(id);
        if (hb >= 0) this.hotbar[hb] = null;
      }
      emit('inventory:change', { reason: 'remove', id });
    }
    return removed;
  }
  selectHotbar(i) {
    if (i < 0 || i >= HOTBAR_SIZE) return;
    this.selected = i;
    emit('inventory:change', { reason: 'select' });
  }
  selectedItemId() {
    const id = this.hotbar[this.selected];
    if (!id || this.count(id) <= 0) return null;
    return id;
  }
  selectedItem() {
    const id = this.selectedItemId();
    return id ? ITEMS[id] : null;
  }
  useSelected() {
    const id = this.selectedItemId();
    if (!id) {
      addLog('Hotbar slot is empty.');
      return false;
    }
    const def = ITEMS[id];
    const s = state.stats;
    switch (def.use) {
      case 'heal':
        if (s.health >= 100) { addLog('Already at full health.'); return false; }
        this.removeItem(id, 1);
        s.health = Math.min(100, s.health + 30);
        addLog('Used Bandage (+30 Health).');
        emit('heal', { id });
        return true;
      case 'heal-small':
        if (s.health >= 100) { addLog('Already at full health.'); return false; }
        this.removeItem(id, 1);
        s.health = Math.min(100, s.health + 10);
        addLog('Chewed Medicinal Herb (+10 Health).');
        emit('heal', { id });
        return true;
      case 'food':
        if (s.hunger >= 100) { addLog('Already full.'); return false; }
        this.removeItem(id, 1);
        s.hunger = Math.min(100, s.hunger + 12);
        addLog('Ate Seashell (+12 Hunger).');
        return true;
      case 'food-raw':
        if (s.hunger >= 100) { addLog('Already full.'); return false; }
        this.removeItem(id, 1);
        s.hunger = Math.min(100, s.hunger + 6);
        s.health = Math.max(1, s.health - 4);
        addLog('Ate Raw Fish (+6 Hunger, -4 Health — cook it next time).');
        return true;
      case 'food-cooked':
        if (s.hunger >= 100) { addLog('Already full.'); return false; }
        this.removeItem(id, 1);
        s.hunger = Math.min(100, s.hunger + 30);
        addLog('Ate Cooked Fish (+30 Hunger).');
        return true;
      case 'tool':
        addLog('Stone Axe is a tool — hold E near Driftwood to chop faster.');
        return false;
      case 'weapon':
        addLog('Spear is ready — click toward a Hollowfang to thrust.');
        return false;
      case 'light':
        addLog('Torch burns while selected — it pushes back the dark.');
        return false;
      case 'place':
        addLog('Press B to place the Campfire.');
        return false;
      default:
        return false;
    }
  }
  dropSelected() {
    const id = this.selectedItemId();
    if (!id) {
      addLog('Nothing to drop.');
      return false;
    }
    this.removeItem(id, 1);
    addLog('Dropped 1 ' + ITEMS[id].name + '.');
    return true;
  }
  serialize() {
    return {
      slots: this.slots.map((s) => (s ? { id: s.id, qty: s.qty } : null)),
      hotbar: [...this.hotbar],
      selected: this.selected,
    };
  }
  restore(data) {
    if (!data || !Array.isArray(data.slots)) return false;
    this.slots = data.slots.map((s) => (s && ITEMS[s.id] ? { id: s.id, qty: s.qty | 0 } : null));
    while (this.slots.length < INVENTORY_SLOTS) this.slots.push(null);
    this.slots.length = INVENTORY_SLOTS;
    this.hotbar = (Array.isArray(data.hotbar) ? data.hotbar : []).map((id) => (ITEMS[id] ? id : null));
    while (this.hotbar.length < HOTBAR_SIZE) this.hotbar.push(null);
    this.hotbar.length = HOTBAR_SIZE;
    this.selected = (data.selected | 0) || 0;
    emit('inventory:change', { reason: 'restore' });
    return true;
  }
}
