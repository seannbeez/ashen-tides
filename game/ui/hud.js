// HUD panels + drowning bar + callouts wiring
import { state, on, addLog } from '../core/game-state.js';
import { formatClock } from '../world/day-night.js';
import { ITEMS } from '../player/inventory.js';
import { WEAPONS } from '../player/combat.js';
import { RATES } from '../player/survival-stats.js';
import { QUEST_STEPS } from '../systems/quests.js';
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
    this.weather = null; this.building = null; this.engine = null;
    this.map = null; this.survival = null;
  }
  setCombat(c) { this.combat = c; }
  setEnemyList(fn) { this._enemyList = fn; }
  setSystems({ weather, building, engine, map, survival }) {
    this.weather = weather || null;
    this.building = building || null;
    this.engine = engine || null;
    this.map = map || null;
    this.survival = survival || null;
  }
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
    this.el.minimapLabel = q('hud-minimap-label');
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
    this._buildStatRates();
    this._buildQuestList();
    this._buildGearPanel();
    this._buildHints();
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
  _buildStatRates() {
    this.el.rates = {};
    for (const def of STAT_DEFS) {
      const bar = this.el.bars[def.key];
      if (!bar || !bar.num || !bar.num.parentNode) continue;
      const span = document.createElement('span');
      span.className = 'stat-rate';
      span.textContent = '';
      bar.num.parentNode.appendChild(span);
      this.el.rates[def.key] = span;
    }
  }
  _buildQuestList() {
    if (!this.el.questText) return;
    const list = document.createElement('div');
    list.id = 'hud-quest-list';
    this.el.questText.parentNode.replaceChild(list, this.el.questText);
    this.el.questList = list;
    this.el.questText = null;
  }
  _buildGearPanel() {
    const panel = document.createElement('div');
    panel.id = 'hud-gear';
    panel.className = 'hud-panel';
    panel.innerHTML = '<div class="hud-gear-title">GEAR</div>' +
      '<div class="hud-gear-row"><span class="hud-gear-label">Weapon</span><span id="hud-gear-weapon">—</span></div>' +
      '<div class="hud-gear-row"><span class="hud-gear-label">Weight</span><span id="hud-gear-weight">—</span></div>' +
      '<div class="hud-gear-row"><span class="hud-gear-label">Shelter</span><span id="hud-gear-shelter">—</span></div>' +
      '<div class="hud-gear-row"><span class="hud-gear-label">Salvage</span><span id="hud-gear-salvage">—</span></div>' +
      '<div class="hud-gear-row" id="hud-gear-fps-row"><span class="hud-gear-label">FPS</span><span id="hud-gear-fps">—</span></div>';
    this.el.gearWeapon = panel.querySelector('#hud-gear-weapon');
    this.el.gearWeight = panel.querySelector('#hud-gear-weight');
    this.el.gearShelter = panel.querySelector('#hud-gear-shelter');
    this.el.gearSalvage = panel.querySelector('#hud-gear-salvage');
    this.el.gearFpsRow = panel.querySelector('#hud-gear-fps-row');
    this.el.gearFps = panel.querySelector('#hud-gear-fps');
    const anchor = document.getElementById('hud-minimap-wrap');
    if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(panel, anchor.nextSibling);
    else this.el.hud.appendChild(panel);
  }
  _buildHints() {
    const bar = document.createElement('div');
    bar.id = 'hud-hints';
    bar.textContent = 'B Build · C Craft · I Pack · J Journal · M Map · F Use · Q Drop · Esc Menu';
    this.el.hud.appendChild(bar);
    this.el.hints = bar;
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
    if (this.el.rates) this._updateRates(s);
    if (this.el.questList) this._updateQuestList();
    if (this.el.gearWeapon) this._updateGear();
    if (this.el.minimapLabel) {
      const tx = Math.floor(this.player.x / 32);
      const ty = Math.floor(this.player.y / 32);
      // Single source of truth for weather: state.weather (set by Weather._apply).
      // Top-right panel already shows state.weather; the footer must match it.
      const w = state.weather || 'Clear';
      this.el.minimapLabel.textContent = 'Veyra · (' + tx + ', ' + ty + ') · ' +
        formatClock(state.clockMinutes) + ' · ' + Math.round(s.temperature) + '° · ' + w;
    }
    if (this.el.hints) {
      const showHints = !state.settings || state.settings.showHints !== false;
      this.el.hints.classList.toggle('hidden', !showHints);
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
      if (state.mode === 'endless') {
        this.el.drowning.textContent = 'THE DROWNING — Endless Tide · Day ' + state.day +
          ' survived · Tide ' + lvl + '% ' + state.tide;
      } else {
        const daysLeft = Math.max(0, state.rescueDay + 1 - state.day);
        this.el.drowning.textContent = state.flags.beaconLit
          ? 'THE DROWNING — Beacon lit · hold the Haven to Day ' + (state.rescueDay + 1) + ' dawn'
          : 'THE DROWNING — the sea takes back Veyra · Tide ' + lvl + '% ' + state.tide +
            ' · Rescue in ' + daysLeft + ' day' + (daysLeft === 1 ? '' : 's');
      }
    }
    const journey = Math.max(0, Math.min(1, state.journey));
    if (this.el.journeyFill) this.el.journeyFill.style.width = Math.round(journey * 100) + '%';
    if (this.el.journeyLabel) {
      if (state.mode === 'endless') {
        this.el.journeyLabel.textContent = 'Endless Tide — Day ' + state.day + ' survived · no rescue comes';
      } else {
        this.el.journeyLabel.textContent = state.flags.beaconLit
          ? 'Beacon lit — survive to Day ' + state.rescueDay
          : 'Journey to the Ancient Beacon — Day ' + state.day + ' / ' + state.rescueDay;
      }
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
  _updateRates(s) {
    const r = this.survival ? this.survival.drainRates() : null;
    let hRate = '—';
    if (r) {
      const net = -r.hunger + ((r.raining && r.nearCollector) ? 0.3 : 0);
      hRate = (net >= 0 ? '+' : '−') + Math.abs(net).toFixed(2) + '/s';
    }
    let tRate = '—';
    if (r) {
      if (r.nearFire) tRate = '+' + r.tempFire.toFixed(1) + '/s';
      else if ((r.phase === 'night' || r.phase === 'midnight') && r.nearShelter) tRate = '+' + r.tempShelter.toFixed(1) + '/s';
      else if (r.phase === 'night' || r.phase === 'midnight') tRate = '−' + (r.tempNight + r.weatherDrain).toFixed(1) + '/s';
      else tRate = '→' + (r.phase === 'day' ? '85°' : r.phase === 'dawn' ? '70°' : '45°');
    }
    let hpRate = '—';
    let dmg = 0;
    if (s.hunger <= 0) dmg += RATES.healthStarve;
    if (s.temperature < 25) dmg += RATES.healthFreeze;
    if (s.temperature <= 0) dmg += RATES.healthFreezeHard;
    if (dmg > 0) hpRate = '−' + dmg.toFixed(1) + '/s';
    else if (s.health < 100 && s.hunger > 60 && s.temperature > 50) hpRate = '+' + RATES.healthRegen.toFixed(1) + '/s';
    const stRate = (this.building && this.building.isNearShelter(this.player.x, this.player.y)) ? '+18/s' : '+9/s';
    const rates = { health: hpRate, hunger: hRate, temperature: tRate, stamina: stRate };
    for (const k in rates) if (this.el.rates[k]) this.el.rates[k].textContent = rates[k];
  }
  _updateQuestList() {
    if (!this.quests || !this.el.questList) return;
    const q = this.quests;
    if (q.done) {
      this.el.questList.innerHTML = '<div class="quest-row done"><span class="quest-mark">✓</span><span class="quest-text">All quests complete — the Beacon held.</span></div>';
      return;
    }
    let html = '';
    for (let i = q.step; i < Math.min(q.step + 3, QUEST_STEPS.length); i++) {
      const step = QUEST_STEPS[i];
      const t = step.target;
      let count = '';
      if (t.count) count = ((q.counts[i] || 0)) + '/' + t.count;
      else if (t.surviveDay) count = 'Day ' + state.day + '/' + t.surviveDay;
      else if (t.surviveNight) count = 'Night ' + state.day;
      html += '<div class="quest-row' + (i === q.step ? ' current' : '') + '"><span class="quest-mark">' +
        (i === q.step ? '▸' : '○') + '</span><span class="quest-text">' + step.text + '</span>' +
        (count ? '<span class="quest-count">' + count + '</span>' : '') + '</div>';
    }
    this.el.questList.innerHTML = html;
  }
  _updateGear() {
    const sel = this.inventory ? this.inventory.selectedItemId() : null;
    if (sel && WEAPONS[sel] && this.combat) {
      const d = this.combat.durabilityFor(sel);
      this.el.gearWeapon.textContent = d ? WEAPONS[sel].name + ' ' + d.cur + '/' + d.max : WEAPONS[sel].name;
    } else if (sel) {
      this.el.gearWeapon.textContent = (ITEMS[sel] ? ITEMS[sel].name : sel) + ' ×' + (this.inventory ? this.inventory.count(sel) : 0);
    } else {
      this.el.gearWeapon.textContent = '—';
    }
    if (this.inventory) {
      this.el.gearWeight.textContent = this.inventory.weight().toFixed(1) + ' / ' + this.inventory.maxWeight();
    }
    if (this.building) this.el.gearShelter.textContent = this.building.shelterQuality();
    this.el.gearSalvage.textContent = state.meta ? String(state.meta.salvage) : '0';
    const showFps = state.settings ? state.settings.showFps : false;
    if (this.el.gearFpsRow) this.el.gearFpsRow.classList.toggle('hidden', !showFps);
    if (showFps && this.el.gearFps) this.el.gearFps.textContent = this.engine ? String(this.engine.fps) : '—';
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
