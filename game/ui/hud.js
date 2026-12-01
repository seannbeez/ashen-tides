// HUD panels + drowning bar + callouts wiring
import { state, on, addLog } from '../core/game-state.js';
import { formatClock } from '../world/day-night.js';
import { ITEMS } from '../player/inventory.js';
const STAT_DEFS = [
  { key: 'health', label: 'Health', cls: 'stat-health' },
  { key: 'hunger', label: 'Hunger', cls: 'stat-hunger' },
  { key: 'temperature', label: 'Temperature', cls: 'stat-temp' },
  { key: 'stamina', label: 'Stamina', cls: 'stat-stamina' },
];
export class Hud {
  constructor(world, player, dayNight, inventory, quests) {
    this.world = world;
    this.player = player;
    this.dayNight = dayNight;
    this.inventory = inventory || null;
    this.quests = quests || null;
    this.el = {};
    this._refresh = 0;
    this._mapCanvas = null;
    this._mapImage = null;
    this._logCount = 0;
    this.promptText = '';
    this._suppressNotify = false; // set while shot presets run
    this.combat = null; // set by main.js: durability bars in the hotbar
    this._enemyList = null; // set by main.js: threat badge + minimap dots
  }
  setCombat(c) { this.combat = c; }
  setEnemyList(fn) { this._enemyList = fn; }
  init() {
    const q = (id) => document.getElementById(id);
    this.el.hud = q('hud');
    this.el.dayNum = q('hud-day-num');
    this.el.clock = q('hud-clock');
    this.el.phase = q('hud-phase');
    this.el.weather = q('hud-weather');
    this.el.tide = q('hud-tide');
    this.el.drowning = q('hud-drowning');
    this.el.journeyFill = q('hud-journey-fill');
    this.el.journeyLabel = q('hud-journey-label');
    this.el.log = q('hud-log');
    this.el.prompt = q('hud-prompt');
    this.el.hotbar = q('hud-hotbar');
    this.el.questText = q('hud-quest-text');
    this.el.threat = q('hud-threat');
    this.el.threatText = q('hud-threat-text');
    this.el.toasts = q('hud-toasts');
    this._mapCanvas = q('hud-minimap');
    this.el.bars = {};
    for (const def of STAT_DEFS) {
      this.el.bars[def.key] = {
        fill: q('bar-' + def.key),
        num: q('num-' + def.key),
      };
    }
    this._buildHotbar();
    this._buildMinimapImage();
    this._buildChips();
    this._buildTideMeter();
    on('log:add', (text) => this._pushLog(text));
    for (const line of state.log) this._pushLog(line);
    on('inventory:add', ({ id, qty }) => this.notify('+' + qty + ' ' + (this._itemName(id))));
    on('craft', ({ result }) => this.notify('Crafted ' + this._itemName(result)));
    if (this.inventory) on('inventory:change', () => this._buildHotbar());
  }
  _itemName(id) {
    return ITEMS[id] ? ITEMS[id].name : id;
  }
  notify(text) {
    if (!this.el.toasts || !text || this._suppressNotify) return;
    const el = document.createElement('div');
    el.className = 'hud-toast';
    el.textContent = text;
    this.el.toasts.appendChild(el);
    while (this.el.toasts.children.length > 4) this.el.toasts.removeChild(this.el.toasts.firstChild);
    window.setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 3000);
  }
  _buildHotbar() {
    if (!this.el.hotbar) return;
    this.el.hotbar.innerHTML = '';
    for (let i = 0; i < 8; i++) {
      const id = this.inventory ? this.inventory.hotbar[i] : null;
      const def = id ? ITEMS[id] : null;
      const qty = id && this.inventory ? this.inventory.count(id) : 0;
      const slot = document.createElement('div');
      const selected = this.inventory && this.inventory.selected === i;
      slot.className = 'hotbar-slot' + (selected ? ' selected' : '');
      let durBar = '';
      if (def && def.durability && this.combat) {
        const d = this.combat.durabilityFor(id);
        if (d) durBar = '<span class="hotbar-dur"><i style="width:' + Math.round((d.cur / d.max) * 100) + '%"></i></span>';
      }
      slot.innerHTML = '<span class="hotbar-key">' + (i + 1) + '</span>' +
        (def
          ? '<span class="hotbar-icon icon-' + def.icon + '"></span>' +
            '<span class="hotbar-name">' + def.name + '</span>' +
            (qty > 1 ? '<span class="hotbar-count">' + qty + '</span>' : '') + durBar
          : '<span class="hotbar-empty"></span>');
      this.el.hotbar.appendChild(slot);
    }
  }
  _buildChips() {
    const wrap = document.createElement('div');
    wrap.id = 'hud-chips';
    wrap.className = 'hud-panel';
    this.el.chips = {};
    const defs = [
      ['driftwood', 'Driftwood'], ['flint', 'Flint'], ['glowmoss', 'Glowmoss'],
      ['iron-scrap', 'Iron Scrap'], ['bandage', 'Bandage'],
    ];
    for (const [id, label] of defs) {
      const chip = document.createElement('span');
      chip.className = 'hud-chip';
      chip.innerHTML = '<span class="hud-chip-icon icon-' + (ITEMS[id] ? ITEMS[id].icon : id) + '"></span>' +
        '<span class="hud-chip-label">' + label + '</span> ×<span class="hud-chip-count">0</span>';
      this.el.chips[id] = chip.querySelector('.hud-chip-count');
      wrap.appendChild(chip);
    }
    this.el.hotbar.parentNode.insertBefore(wrap, this.el.hotbar);
  }
  _buildTideMeter() {
    const meter = document.createElement('div');
    meter.id = 'hud-tide-meter';
    meter.innerHTML = '<span id="hud-tide-meter-label">TIDE</span><div id="hud-tide-meter-track"><div id="hud-tide-meter-fill"></div></div>';
    this.el.tideFill = meter.querySelector('#hud-tide-meter-fill');
    const d = this.el.drowning;
    d.parentNode.insertBefore(meter, d.nextSibling);
  }
  _buildMinimapImage() {
    if (!this._mapCanvas) return;
    const S = 128;
    const off = document.createElement('canvas');
    off.width = S;
    off.height = S;
    const g = off.getContext('2d');
    const colors = ['#0b3d5c', '#1b7f8e', '#d9b380', '#1e6b3a', '#4a6b2f', '#6b6f7a'];
    for (let ty = 0; ty < S; ty++) {
      for (let tx = 0; tx < S; tx++) {
        g.fillStyle = colors[this.world.biomeAt(tx, ty)];
        g.fillRect(tx, ty, 1, 1);
      }
    }
    this._mapImage = off;
  }
  _pushLog(text) {
    if (!this.el.log) return;
    const line = document.createElement('div');
    line.className = 'log-line';
    line.textContent = text;
    this.el.log.appendChild(line);
    while (this.el.log.children.length > 6) this.el.log.removeChild(this.el.log.firstChild);
    this._logCount++;
  }
  setPrompt(text) {
    this.promptText = text || '';
  }
  show() { if (this.el.hud) this.el.hud.classList.remove('hidden'); }
  hide() { if (this.el.hud) this.el.hud.classList.add('hidden'); }
  update(dt) {
    this._refresh -= dt;
    const visible = state.scene === 'play' || state.scene === 'pause';
    if (visible) this.show(); else this.hide();
    if (!visible) return;
    if (this.el.prompt) {
      if (this.promptText) {
        this.el.prompt.textContent = this.promptText;
        this.el.prompt.classList.remove('hidden');
      } else {
        this.el.prompt.classList.add('hidden');
      }
    }
    if (this._refresh > 0) return;
    this._refresh = 0.12;
    const s = state.stats;
    for (const def of STAT_DEFS) {
      const v = Math.max(0, Math.min(100, Math.round(s[def.key])));
      const bar = this.el.bars[def.key];
      if (bar && bar.fill) bar.fill.style.width = v + '%';
      if (bar && bar.num) bar.num.textContent = String(v);
    }
    if (this.el.dayNum) this.el.dayNum.textContent = String(state.day);
    if (this.el.clock) this.el.clock.textContent = formatClock(state.clockMinutes);
    if (this.el.phase) this.el.phase.textContent = this.dayNight.label;
    if (this.el.weather) this.el.weather.textContent = state.weather;
    if (this.el.tide) {
      const lvl = typeof state.tideLevel === 'number' ? Math.round(state.tideLevel * 100) : null;
      this.el.tide.textContent = 'Tide ' + state.tide + (lvl !== null ? ' ' + lvl + '%' : '');
    }
    if (this.el.tideFill) {
      const lvl = typeof state.tideLevel === 'number' ? Math.round(state.tideLevel * 100) : 50;
      this.el.tideFill.style.width = lvl + '%';
    }
    if (this.el.chips && this.inventory) {
      for (const id in this.el.chips) {
        this.el.chips[id].textContent = String(this.inventory.count(id));
      }
    }
    if (this.el.drowning) {
      const lvl = typeof state.tideLevel === 'number' ? Math.round(state.tideLevel * 100) : 50;
      const daysLeft = Math.max(0, 8 - state.day);
      this.el.drowning.textContent = state.flags.beaconLit
        ? 'THE DROWNING — Beacon lit · hold the Haven to Day 8 dawn'
        : 'THE DROWNING — the sea takes back Veyra · Tide ' + lvl + '% ' + state.tide +
          ' · Rescue in ' + daysLeft + ' day' + (daysLeft === 1 ? '' : 's');
    }
    const journey = Math.max(0, Math.min(1, state.journey));
    if (this.el.journeyFill) this.el.journeyFill.style.width = Math.round(journey * 100) + '%';
    if (this.el.journeyLabel) {
      this.el.journeyLabel.textContent = state.flags.beaconLit
        ? 'Beacon lit — survive to Day 7'
        : 'Journey to the Ancient Beacon — Day ' + state.day + ' / 7';
    }
    if (this.el.questText && this.quests) {
      this.el.questText.textContent = this.quests.currentObjective();
    }
    if (this.el.hotbar && this.inventory) {
      const slots = this.el.hotbar.children;
      for (let i = 0; i < slots.length && i < 8; i++) {
        slots[i].classList.toggle('selected', this.inventory.selected === i);
        const bar = slots[i].querySelector('.hotbar-dur i');
        if (bar && this.combat) {
          const id = this.inventory.hotbar[i];
          const d = id ? this.combat.durabilityFor(id) : null;
          if (d) bar.style.width = Math.round((d.cur / d.max) * 100) + '%';
        }
      }
    }
    if (this.el.threat && this._enemyList) {
      const counts = {};
      for (const e of this._enemyList()) {
        if (e.state !== 'chase' && e.state !== 'attack' && e.state !== 'detect') continue;
        if (Math.hypot(e.x - this.player.x, e.y - this.player.y) >= 520) continue;
        const t = e.type === 'mire-crawler' ? 'CRAWLER' : e.type === 'wisp' ? 'WISP' : 'HOLLOWFANG';
        counts[t] = (counts[t] || 0) + 1;
      }
      const parts = Object.keys(counts).map((t) => t + ' ×' + counts[t]);
      if (parts.length > 0) {
        this.el.threat.classList.remove('hidden');
        if (this.el.threatText) this.el.threatText.textContent = parts.join(' · ') + ' NEAR';
      } else {
        this.el.threat.classList.add('hidden');
      }
    }
    this._drawMinimap();
  }
  _drawMinimap() {
    const c = this._mapCanvas;
    if (!c || !this._mapImage) return;
    const g = c.getContext('2d');
    const W = c.width;
    const H = c.height;
    g.clearRect(0, 0, W, H);
    g.drawImage(this._mapImage, 0, 0, W, H);
    const scale = W / 128;
    const b = this.world.beacon;
    const bx = (b.x / 32) * scale;
    const by = (b.y / 32) * scale;
    g.fillStyle = '#ffc46e';
    g.beginPath();
    g.moveTo(bx, by - 5);
    g.lineTo(bx + 4, by);
    g.lineTo(bx, by + 5);
    g.lineTo(bx - 4, by);
    g.closePath();
    g.fill();
    const px = (this.player.x / 32) * scale;
    const py = (this.player.y / 32) * scale;
    g.fillStyle = '#1a2234';
    g.beginPath();
    g.arc(px, py, 4, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(px, py, 2.5, 0, Math.PI * 2);
    g.fill();
    if (this._enemyList) {
      g.fillStyle = '#e74c3c';
      for (const e of this._enemyList()) {
        g.beginPath();
        g.arc((e.x / 32) * scale, (e.y / 32) * scale, 2.5, 0, Math.PI * 2);
        g.fill();
      }
    }
  }
}
