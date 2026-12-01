// Build menu: grid of placeables by category (Shelter / Defense / Utility),
// with material costs, owned counts and Place buttons. Key B toggles it.
// The old direct-B placing in building.js is replaced by this menu.
import { state } from '../core/game-state.js';
import { ITEMS } from '../player/inventory.js';
const CATS = Object.freeze([
  { id: 'shelter', name: 'SHELTER', kinds: ['lean-to', 'herb-garden', 'watchtower', 'wooden-bridge'] },
  { id: 'defense', name: 'DEFENSE', kinds: ['wooden-wall', 'defensive-gate', 'spike-trap'] },
  { id: 'utility', name: 'UTILITY', kinds: ['campfire', 'fishing-trap', 'storage-crate', 'rain-collector', 'drying-rack'] },
]);
export class BuildMenu {
  constructor({ building, inventory, crafting, input }) {
    this.building = building;
    this.inventory = inventory;
    this.crafting = crafting;
    this.input = input;
    this.open = false;
    this.el = null;
    this._rowsEl = null;
    this._built = false;
  }
  init() {
    if (this._built) return;
    this._built = true;
    const el = document.createElement('div');
    el.className = 'side-panel hidden';
    el.id = 'panel-build';
    el.innerHTML =
      '<div class="panel-head"><span>Build</span><button id="btn-close-build" class="panel-close">✕</button></div>' +
      '<div id="build-grid"></div>' +
      '<div class="panel-hint">Place costs one item from your pack. Press B to close.</div>';
    document.body.appendChild(el);
    this.el = el;
    this._rowsEl = el.querySelector('#build-grid');
    el.querySelector('#btn-close-build').addEventListener('click', () => this.closePanel());
  }
  update() {
    if (state.scene !== 'play' || state.frozen) return;
    if (!this.input.wasPressed('build')) return;
    if (this.building.placing) { this.building.placing = null; return; }
    if (this.open) { this.closePanel(); return; }
    if (state.uiOpen) return;
    this.openPanel();
  }
  toggle() { if (this.open) this.closePanel(); else this.openPanel(); }
  openPanel() {
    this.init();
    this.open = true;
    state.uiOpen = true;
    this.refresh();
    if (this.el) this.el.classList.remove('hidden');
  }
  closePanel() {
    this.open = false;
    state.uiOpen = false;
    if (this.el) this.el.classList.add('hidden');
  }
  refresh() {
    if (!this._rowsEl) return;
    this._rowsEl.innerHTML = '';
    for (const cat of CATS) {
      const head = document.createElement('div');
      head.className = 'build-cat';
      head.textContent = cat.name;
      this._rowsEl.appendChild(head);
      for (const kind of cat.kinds) {
        const def = ITEMS[kind];
        if (!def) continue;
        const owned = this.inventory.count(kind);
        const costLines = this.crafting.missing(kind).map((m) =>
          '<span class="cost-line ' + (m.enough ? 'ok' : 'lack') + '">' + m.name + ' ' + m.have + '/' + m.need + '</span>').join('');
        const row = document.createElement('div');
        row.className = 'build-row';
        row.title = def.desc;
        row.innerHTML =
          '<span class="recipe-icon icon-' + def.icon + '"></span>' +
          '<span class="build-info"><b>' + def.name + '</b><span class="build-desc">' + def.desc + '</span>' +
          '<span class="recipe-costs">' + costLines + '</span></span>' +
          '<span class="build-owned">×' + owned + '</span>' +
          '<button class="recipe-craft" data-kind="' + kind + '"' + (owned > 0 ? '' : ' disabled') + '>' +
          (owned > 0 ? 'Place' : 'Craft (C)') + '</button>';
        const btn = row.querySelector('.recipe-craft');
        btn.addEventListener('click', () => {
          if (this.inventory.count(kind) <= 0) return;
          this.building.startPlacing(kind);
          this.closePanel();
        });
        this._rowsEl.appendChild(row);
      }
    }
  }
}
