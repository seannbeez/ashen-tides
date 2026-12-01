// crafting panel
import { RECIPES } from '../systems/crafting.js';
import { ITEMS } from '../player/inventory.js';
import { on } from '../core/game-state.js';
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
    this._rowsEl.innerHTML = '';
    for (const r of RECIPES) {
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
