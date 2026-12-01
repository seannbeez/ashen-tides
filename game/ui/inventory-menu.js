// inventory panel
import { ITEMS, MAX_WEIGHT, INVENTORY_SLOTS } from '../player/inventory.js';
import { on } from '../core/game-state.js';
export class InventoryMenu {
  constructor(inventory) {
    this.inventory = inventory;
    this.open = false;
    this.selectedSlot = 0;
    this.el = null;
    this._gridEl = null;
    this._weightEl = null;
    this._descEl = null;
  }
  init() {
    this.el = document.getElementById('panel-inventory');
    this._gridEl = document.getElementById('inventory-grid');
    this._weightEl = document.getElementById('inventory-weight');
    this._descEl = document.getElementById('inventory-desc');
    if (!this.el || !this._gridEl) return;
    const closeBtn = document.getElementById('btn-close-inventory');
    if (closeBtn) closeBtn.addEventListener('click', () => this.closePanel());
    const useBtn = document.getElementById('btn-inv-use');
    if (useBtn) useBtn.addEventListener('click', () => this._useSelectedSlot());
    const dropBtn = document.getElementById('btn-inv-drop');
    if (dropBtn) dropBtn.addEventListener('click', () => this._dropSelectedSlot());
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
  _useSelectedSlot() {
    const slot = this.inventory.slots[this.selectedSlot];
    if (!slot) return;
    const hb = this.inventory.hotbar.indexOf(slot.id);
    if (hb >= 0) {
      this.inventory.selectHotbar(hb);
      this.inventory.useSelected();
    } else {
      const prev = this.inventory.selected;
      const free = this.inventory.hotbar.indexOf(null);
      if (free >= 0) {
        this.inventory.hotbar[free] = slot.id;
        this.inventory.selected = free;
        this.inventory.useSelected();
        this.inventory.selected = prev;
      }
    }
    this.refresh();
  }
  _dropSelectedSlot() {
    const slot = this.inventory.slots[this.selectedSlot];
    if (!slot) return;
    this.inventory.removeItem(slot.id, 1);
    this.refresh();
  }
  refresh() {
    if (!this._gridEl) return;
    this._gridEl.innerHTML = '';
    for (let i = 0; i < INVENTORY_SLOTS; i++) {
      const s = this.inventory.slots[i];
      const cell = document.createElement('div');
      cell.className = 'inv-slot' + (i === this.selectedSlot ? ' selected' : '');
      if (s) {
        const def = ITEMS[s.id];
        cell.innerHTML = '<span class="inv-icon icon-' + def.icon + '"></span>' +
          '<span class="inv-name">' + def.name + '</span>' +
          (s.qty > 1 ? '<span class="inv-count">' + s.qty + '</span>' : '');
      } else {
        cell.innerHTML = '<span class="inv-empty"></span>';
      }
      cell.addEventListener('click', () => {
        this.selectedSlot = i;
        this.refresh();
      });
      this._gridEl.appendChild(cell);
    }
    const w = this.inventory.weight();
    if (this._weightEl) {
      this._weightEl.textContent = 'Weight ' + w.toFixed(1) + ' / ' + MAX_WEIGHT;
      const fill = document.getElementById('inventory-weight-fill');
      if (fill) fill.style.width = Math.min(100, (w / MAX_WEIGHT) * 100) + '%';
    }
    const slot = this.inventory.slots[this.selectedSlot];
    if (this._descEl) {
      this._descEl.textContent = slot
        ? ITEMS[slot.id].name + ' ×' + slot.qty + ' — ' + ITEMS[slot.id].desc
        : 'Click a slot to inspect it. Use and Drop act on the selected slot.';
    }
  }
}
