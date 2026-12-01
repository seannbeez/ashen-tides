// cause-effect callouts (max 2, ~4s)
import { state, on } from '../core/game-state.js';
const LIFETIME_MS = 4000;
const COOLDOWN_MS = 8000;
const MAX_SHOWN = 1;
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
        // C2 sacrifice, surfaced by the storm itself: refuel (1 Driftwood = +25
        // fuel, E at a campfire) or save the wood — a Wooden Wall costs 4 Driftwood.
        if (state.day >= 2) this.show('Storm choice — burn 2 Driftwood for +50 fuel, or save it: Wall costs 4 Driftwood.', 'warn', 'sacrifice');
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
    // Panel-aware: a side panel (right, default) covers the badge's right end,
    // so narrow + left-align the badge into the free space while one is open.
    const panelOpen = ['panel-crafting', 'panel-build'].some((id) => { const e = document.getElementById(id); return e && !e.classList.contains('hidden'); });
    this.el.classList.toggle('with-panel', panelOpen);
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
    if (this._shown.length === 0) this.el.classList.remove('with-panel');
  }
  clear() {
    while (this._shown.length > 0) this._remove(this._shown[0]);
  }
  list() {
    return this._shown.map((r) => r.node.textContent);
  }
  // C3: pulsing red edge arrows + distance for off-screen enemies (canvas, screen space).
  drawThreatArrows(ctx, camera, enemyManager) {
    if (state.scene !== 'play' || !enemyManager) return;
    const W = ctx.canvas.width, H = ctx.canvas.height, M = 30;
    const z = camera.zoom || 1;
    const off = [];
    for (const e of enemyManager.list()) {
      if (e.dead || e.despawning) continue;
      const p = camera.worldToScreen(e.x, e.y);
      if (p.x < -M || p.x > W + M || p.y < -M || p.y > H + M) {
        const dx = p.x - W / 2, dy = p.y - H / 2;
        off.push({ d: Math.hypot(dx, dy), a: Math.atan2(dy, dx), x: p.x, y: p.y });
      }
    }
    off.sort((a, b) => a.d - b.d);
    const pulse = 0.55 + 0.45 * Math.sin(performance.now() / 180);
    ctx.save();
    for (const o of off.slice(0, 3)) {
      const cx = Math.max(M, Math.min(W - M, o.x)), cy = Math.max(M, Math.min(H - M, o.y));
      ctx.globalAlpha = pulse;
      ctx.fillStyle = '#ff4d3d';
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(o.a) * 16, cy + Math.sin(o.a) * 16);
      ctx.lineTo(cx + Math.cos(o.a + 2.5) * 11, cy + Math.sin(o.a + 2.5) * 11);
      ctx.lineTo(cx + Math.cos(o.a - 2.5) * 11, cy + Math.sin(o.a - 2.5) * 11);
      ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#ffd9d4';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(Math.round(o.d / (z * 50)) + 'm', cx, Math.min(H - 8, cy + 30));
    }
    ctx.restore();
  }
}
