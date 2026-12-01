// crafting panel
import { RECIPES } from '../systems/crafting.js';
import { ITEMS } from '../player/inventory.js';
import { on } from '../core/game-state.js';
const RES_CATS = Object.freeze({
  Food: ['seashell', 'raw-fish', 'cooked-fish', 'herb'],
  Materials: ['driftwood', 'reed-fiber', 'flint', 'clay', 'bone'],
  Rare: ['glowmoss', 'ancient-shard', 'iron-scrap', 'salt-crystal', 'crystal-core'],
  'Craft Items': ['stone-axe', 'torch', 'bandage', 'campfire', 'flint-spear', 'reinforced-spear', 'wooden-wall', 'lean-to', 'fishing-trap', 'spike-trap', 'defensive-gate', 'storage-crate', 'herb-garden', 'rain-collector', 'watchtower', 'drying-rack', 'wooden-bridge'],
});
const GROUP_OF = (r) => (ITEMS[r.result] && ITEMS[r.result].use === 'place' ? 'STRUCTURES' : 'TOOLS & GEAR');
export class CraftingMenu {
  constructor(crafting, inventory) {
    this.crafting = crafting;
    this.inventory = inventory;
    this.open = false;
    this.el = null;
    this._rowsEl = null;
  }
  init() {
    this.el = document.getElementById('panel-crafting');
    this._rowsEl = document.getElementById('crafting-recipes');
    if (!this.el || !this._rowsEl) return;
    const closeBtn = document.getElementById('btn-close-crafting');
    if (closeBtn) closeBtn.addEventListener('click', () => this.closePanel());
    const legend = document.createElement('div');
    legend.id = 'crafting-legend';
    const tree = document.createElement('div');
    tree.id = 'crafting-tree';
    tree.innerHTML = '<div class="craft-tree-title">DEPENDENCY TREE — materials → tools → buildings</div>' +
      '<div class="craft-tree-line">Driftwood + Flint → Stone Axe</div>' +
      '<div class="craft-tree-line">Flint Spear + Hide + Flint → Reinforced Spear</div>' +
      '<div class="craft-tree-line">Driftwood + Reed Fiber → Torch · Campfire · Wall · Lean-to</div>' +
      '<div class="craft-tree-line">Driftwood + Iron Scrap → Watchtower · Defensive Gate</div>' +
      '<div class="craft-tree-line">Herb → Bandage · Herb Garden grows Herb every 90 s</div>';
    this.el.insertBefore(tree, this._rowsEl);
    this.el.insertBefore(legend, tree);
    this._legendEl = legend;
    on('inventory:change', () => { if (this.open) this.refresh(); });
  }
  toggle() { if (this.open) this.closePanel(); else this.openPanel(); }
  openPanel() {
    this.open = true;
    this.refresh();
    if (this.el) this.el.classList.remove('hidden');
  }
  closePanel() {
    this.open = false;
    if (this.el) this.el.classList.add('hidden');
  }
  refresh() {
    if (!this._rowsEl) return;
    if (this._legendEl) {
      const parts = [];
      for (const [cat, ids] of Object.entries(RES_CATS)) {
        let n = 0;
        for (const id of ids) n += this.inventory.count(id);
        parts.push('<span class="res-cat"><b>' + cat + '</b> ' + n + '</span>');
      }
      this._legendEl.innerHTML = parts.join('');
    }
    this._rowsEl.innerHTML = '';
    // ANCIENT BEACON tier (not craftable — it is lit at the Beacon with E):
    // show the real lighting cost as Owned / Required, like any recipe.
    const bHead = document.createElement('div');
    bHead.className = 'recipe-group-head';
    bHead.textContent = 'ANCIENT BEACON (1)';
    this._rowsEl.appendChild(bHead);
    const gm = this.inventory.count('glowmoss'), sh = this.inventory.count('ancient-shard');
    const bRow = document.createElement('div');
    bRow.className = 'recipe-row';
    bRow.innerHTML =
      '<div class="recipe-head"><span class="recipe-icon icon-shard"></span>' +
      '<span class="recipe-name">Light the Ancient Beacon</span></div>' +
      '<div class="recipe-desc">The rescue comes when the Beacon burns. Light it at the Beacon (E) — it drinks Glowmoss light.</div>' +
      '<div class="recipe-costs"><span class="cost-line ' + (gm >= 2 ? 'ok' : 'lack') + '">Glowmoss ' + gm + '/2</span>' +
      '<span class="cost-line ' + (sh >= 1 ? 'ok' : 'lack') + '">Ancient Shard ' + sh + '/1</span></div>';
    this._rowsEl.appendChild(bRow);
    const groups = ['TOOLS & GEAR', 'STRUCTURES'];
    for (const g of groups) {
      const head = document.createElement('div');
      head.className = 'recipe-group-head';
      head.textContent = g + ' (' + RECIPES.filter((r) => GROUP_OF(r) === g).length + ')';
      this._rowsEl.appendChild(head);
      for (const r of RECIPES.filter((r) => GROUP_OF(r) === g)) {
      const row = document.createElement('div');
      row.className = 'recipe-row';
      const can = this.crafting.canCraft(r.id);
      const costLines = this.crafting.missing(r.id).map((m) =>
        '<span class="cost-line ' + (m.enough ? 'ok' : 'lack') + '">' +
        m.name + ' ' + m.have + '/' + m.need + '</span>').join('');
      row.innerHTML =
        '<div class="recipe-head"><span class="recipe-icon icon-' + ITEMS[r.result].icon + '"></span>' +
        '<span class="recipe-name">' + r.name + '</span>' +
        '<button class="recipe-craft" data-recipe="' + r.id + '"' + (can ? '' : ' disabled') + '>Craft</button></div>' +
        '<div class="recipe-desc">' + r.desc + '</div>' +
        '<div class="recipe-costs">' + costLines + '</div>';
      const btn = row.querySelector('.recipe-craft');
      btn.addEventListener('click', () => {
        if (this.crafting.craft(r.id)) this.refresh();
        else this.refresh();
      });
      this._rowsEl.appendChild(row);
      }
    }
  }
}
