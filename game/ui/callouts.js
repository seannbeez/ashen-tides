// cause-effect callouts (max 2, ~4s)
import { state, on } from '../core/game-state.js';
const LIFETIME_MS = 4000;
const COOLDOWN_MS = 8000;
const MAX_SHOWN = 2;
const STRUCTURE_NAMES = { 'wooden-wall': 'Wooden Wall', 'lean-to': 'Lean-to Shelter' };
export class Callouts {
  constructor() {
    this.el = document.getElementById('hud-callouts');
    this._shown = []; // {node, key, timer}
    this._lastAt = {}; // key -> performance.now() of last show
    on('damage:taken', ({ source, amount }) => {
      const dmg = Math.round(amount || 0);
      this.show((source || 'Something') + ' bite −' + dmg + ' HP — light a Torch or fall back to the fire', 'danger', 'damage');
    });
    on('bleed:start', ({ dps }) => {
      this.show('Bleeding — losing ' + (dps || 0.8) + ' HP/s. Press F to use a Bandage.', 'danger', 'bleed');
    });
    on('stat-low', ({ stat, value }) => {
      if (stat === 'temperature') {
        this.show('Temperature ' + value + ' — the cold is closing in. Get to a fire or shelter.', 'warn', 'temp');
      } else if (stat === 'hunger') {
        this.show('Hunger ' + value + ' — eat something. Cook fish at a campfire for a real meal.', 'warn', 'hunger');
      } else if (stat === 'health') {
        this.show('Health ' + value + ' — bandage up or fall back to the fire.', 'danger', 'health');
      }
    });
    on('weather:change', ({ kind }) => {
      if (kind === 'Heavy Rain') {
        this.show('Heavy Rain — Temperature falls 0.5/s faster. The sea pushes harder.', 'warn', 'weather');
      } else if (kind === 'Thunderstorm') {
        this.show('Thunderstorm — more hunters, lightning. The Drowning surges.', 'danger', 'weather');
      } else if (kind === 'Dense Fog') {
        this.show('Dense Fog — hunters see less far. Use the murk.', 'info', 'weather');
      }
    });
    on('structure:damage', ({ kind, hp, maxHp }) => {
      const name = STRUCTURE_NAMES[kind] || kind;
      this.show(name + ' hit — ' + hp + '/' + maxHp + ' HP left. Repair with Driftwood (E).', 'warn', 'structure-dmg');
    });
    on('structure:break', ({ kind }) => {
      const name = STRUCTURE_NAMES[kind] || kind;
      this.show(name + ' torn apart! Rebuild before nightfall.', 'danger', 'structure-break');
    });
    on('tide:closed', () => {
      this.show('High tide — the pools are closed. The sea takes back the shore.', 'warn', 'tide');
    });
    on('tide:open', () => {
      this.show('Low tide — the pools are open. Iron Scrap and Salt Crystal wait on the sand.', 'info', 'tide');
    });
  }
  show(text, kind = 'info', key = '') {
    if (!this.el || !text) return false;
    if (state.frozen) return false;
    if (state.scene !== 'play' && state.scene !== 'pause') return false;
    const now = performance.now();
    if (key && this._lastAt[key] && now - this._lastAt[key] < COOLDOWN_MS) return false;
    if (key) this._lastAt[key] = now;
    while (this._shown.length >= MAX_SHOWN) this._remove(this._shown[0]);
    const node = document.createElement('div');
    node.className = 'callout callout-' + kind;
    node.textContent = text;
    this.el.appendChild(node);
    const rec = { node, key, timer: null };
    rec.timer = window.setTimeout(() => this._remove(rec), LIFETIME_MS);
    this._shown.push(rec);
    return true;
  }
  _remove(rec) {
    if (rec.timer) window.clearTimeout(rec.timer);
    if (rec.node.parentNode) rec.node.parentNode.removeChild(rec.node);
    const i = this._shown.indexOf(rec);
    if (i >= 0) this._shown.splice(i, 1);
  }
  clear() {
    while (this._shown.length > 0) this._remove(this._shown[0]);
  }
  list() {
    return this._shown.map((r) => r.node.textContent);
  }
}
