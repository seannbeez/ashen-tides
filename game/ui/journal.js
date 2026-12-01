// journal + discovery log + stars
import { state, on } from '../core/game-state.js';
import { NODE_TYPES } from '../world/vegetation.js';
import { RECIPES } from '../systems/crafting.js';
import { ACHIEVEMENTS } from '../systems/events.js';
import { QUEST_STEPS } from '../systems/quests.js';
const CREATURES = ['hollowfang', 'mire-crawler', 'wisp'];
const CREATURE_NAMES = { hollowfang: 'Hollowfang', 'mire-crawler': 'Mire Crawler', wisp: 'Wisp' };
export class Journal {
  constructor({ quests, progression, events, weather, tide, corruption, survival }) {
    this.quests = quests;
    this.progression = progression;
    this.events = events;
    this.weather = weather || null;
    this.tide = tide || null;
    this.corruption = corruption || null;
    this.survival = survival || null;
    this.tab = 'journal'; // journal | board
    this.open = false;
    this.resources = new Set();
    this.recipes = new Set();
    this.creatures = new Set();
    this.el = document.getElementById('journal-overlay');
    this.body = document.getElementById('journal-body');
    on('gather', ({ type }) => { this.resources.add(type); });
    on('craft', ({ result }) => { if (result) this.recipes.add(result); });
    on('cook', () => { this.resources.add('cooked-fish'); });
    on('enemy:kill', ({ type }) => { if (type) this.creatures.add(type); });
    on('achievement', () => { if (this.open) this.render(); });
    const closeBtn = document.getElementById('btn-close-journal');
    if (closeBtn) closeBtn.addEventListener('click', () => this.close());
    if (this.el && this.body) {
      const tabs = document.createElement('div');
      tabs.className = 'journal-tabs';
      tabs.innerHTML = '<button class="journal-tab" data-tab="journal">JOURNAL</button>' +
        '<button class="journal-tab" data-tab="board">SURVIVAL BOARD</button>';
      tabs.addEventListener('click', (e) => {
        const t = e.target && e.target.dataset ? e.target.dataset.tab : null;
        if (t) { this.tab = t; this.render(); }
      });
      this.el.querySelector('.overlay-panel').insertBefore(tabs, this.body);
      this._tabsEl = tabs;
    }
  }
  reset() {
    this.resources.clear();
    this.recipes.clear();
    this.creatures.clear();
  }
  toggle() {
    if (this.open) this.close();
    else this.openPanel();
  }
  openPanel() {
    this.open = true;
    state.uiOpen = true;
    this.render();
    if (this.el) this.el.classList.remove('hidden');
  }
  close() {
    this.open = false;
    state.uiOpen = false;
    if (this.el) this.el.classList.add('hidden');
  }
  render() {
    if (!this.body) return;
    if (this._tabsEl) {
      for (const b of this._tabsEl.querySelectorAll('.journal-tab')) {
        b.classList.toggle('active', b.dataset.tab === this.tab);
      }
    }
    if (this.tab === 'board') { this.body.innerHTML = this._boardHtml(); return; }
    const p = this.progression ? this.progression.run : { kills: 0, gathered: 0, crafted: 0, built: 0 };
    const ach = this.events ? this.events.unlocked.size : 0;
    const q = this.quests ? this.quests.step : 0;
    const resTotal = Object.keys(NODE_TYPES).length + 2; // nodes + raw/cooked fish
    const resFound = [...this.resources].filter((r) => NODE_TYPES[r] || r === 'raw-fish' || r === 'cooked-fish').length;
    const rows = [
      ['Discovery — resources found', resFound + ' / ' + resTotal],
      ['Creatures slain', this.creatures.size + ' / ' + CREATURES.length + '  (' + CREATURES.map((c) => (this.creatures.has(c) ? CREATURE_NAMES[c] : '???')).join(', ') + ')'],
      ['Recipes unlocked', this.recipes.size + ' / ' + RECIPES.length],
      ['Achievements', ach + ' / ' + ACHIEVEMENTS.length],
      ['Quest chain', q + ' / ' + QUEST_STEPS.length + (this.quests && this.quests.done ? ' — done' : '')],
      ['Day', (state.mode === 'endless' ? 'Day ' + state.day + ' (Endless)' : 'Day ' + state.day + ' / ' + state.rescueDay) + '  ·  ' + (state.flags.beaconLit ? 'Beacon lit' : 'Beacon dark')],
    ];
    const records = [
      ['Kills', p.kills],
      ['Items gathered', p.gathered],
      ['Items crafted', p.crafted],
      ['Structures built', p.built],
    ];
    let html = '<div class="journal-sec">THE DROWNING — THE SEA TAKES BACK VEYRA</div>';
    html += this._drowningRows();
    html += '<div class="journal-sec">SEVEN DAYS — STARS</div>';
    html += this._starsRows();
    html += '<div class="journal-sec">PROGRESS</div>';
    for (const [k, v] of rows) html += '<div class="journal-row"><span>' + k + '</span><b>' + v + '</b></div>';
    html += '<div class="journal-sec">DAY RECORDS — THIS RUN</div>';
    for (const [k, v] of records) html += '<div class="journal-row"><span>' + k + '</span><b>' + v + '</b></div>';
    this.body.innerHTML = html;
  }
  _boardHtml() {
    const r = this.survival ? this.survival.drainRates() : null;
    const fmt = (v) => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(2) + '/s';
    let html = '<div class="journal-sec">SURVIVAL BOARD — DRAIN RATES / SECOND</div>';
    if (!r) { html += '<div class="journal-row"><span>Drain data</span><b>unavailable</b></div>'; }
    else {
      const rows = [
        ['Hunger', fmt(-r.hunger), 'Difficulty ' + r.difficulty + (r.nearCollector && r.raining ? ' · Rain Collector +0.30/s now' : ''), r.hunger, 200, '#e8a13c'],
        ['Temperature — night, away from fire', fmt(-r.tempNight), 'Night drain' + (r.weatherDrain > 0 ? ' + weather −' + r.weatherDrain.toFixed(1) + '/s unsheltered' : ''), r.tempNight, 50, '#7d8fd4'],
        ['Temperature — near campfire', fmt(r.tempFire), 'Warmth radius — fire must be lit', r.tempFire, 33, '#ff7a3d'],
        ['Temperature — in shelter at night', fmt(r.tempShelter), 'Lean-to, night only', r.tempShelter, 66, '#ffc46e'],
        ['Stamina — running', fmt(-r.staminaRun), 'Shift to run', r.staminaRun, 7, '#e74c3c'],
        ['Stamina — resting', fmt(r.staminaRegen), '+18/s inside a shelter', r.staminaRegen, 11, '#7ed491'],
      ];
      for (const [k, v, why, rt, mu, c] of rows) {
        html += '<div class="journal-row board-row"><span><i class="bd-dot" style="color:' + c + '">●</i>' + k + '<i>' + why + '</i></span><b>' + v + '</b></div>' +
          '<div class="bd-bar"><i style="width:' + Math.min(100, Math.round(Math.abs(rt) * mu)) + '%"></i></div>';
      }
      html += '<div class="journal-sec">CONDITIONS NOW</div>';
      const cond = [
        ['Phase', r.phase + ' · ' + r.weather],
        ['Near fire', r.nearFire ? 'yes — warming' : 'no'],
        ['Near shelter', r.nearShelter ? 'yes' : 'no'],
        ['Near rain collector', r.nearCollector ? 'yes' + (r.raining ? ' · catching rain +0.30 Hunger/s' : ' · dry now') : 'no'],
        ['Near herb garden', r.nearGarden ? 'yes · +0.15 Health/s' : 'no'],
      ];
      for (const [k, v] of cond) html += '<div class="journal-row"><span>' + k + '</span><b>' + v + '</b></div>';
    }
    html += '<div class="journal-sec">HONOURS — ACHIEVEMENTS</div>';
    const unlocked = this.events ? this.events.unlocked : new Set();
    html += '<div class="journal-row"><span>Honours</span><b>' + unlocked.size + ' / ' + ACHIEVEMENTS.length + '</b></div>' +
      '<div class="bd-bar"><i style="width:' + Math.round(unlocked.size / ACHIEVEMENTS.length * 100) + '%"></i></div>';
    for (const a of ACHIEVEMENTS) {
      html += '<div class="journal-row hon-row"><span>' + (unlocked.has(a.id) ? '✓' : '○') + ' ' + a.name +
        '<i>' + a.desc + '</i></span><b>' + (unlocked.has(a.id) ? 'earned' : '—') + '</b></div>';
    }
    html += '<div class="journal-sec">DAY RECORDS — BEST PER MODE</div>';
    const meta = state.meta;
    if (meta && meta.records) {
      const modes = [['campaign', 'Campaign'], ['endless', 'Endless Tide'], ['daily', 'Daily Seed']];
      for (const [k, label] of modes) {
        const rec = meta.records[k] || { day: 0, stars: 0 };
        html += '<div class="journal-row"><span>' + label + '</span><b>' + (rec.day > 0 ? 'Day ' + rec.day + ' · ' + rec.stars + '★' : '—') + '</b></div>';
      }
      html += '<div class="journal-row"><span>Salvage Points</span><b>' + meta.salvage + '</b></div>';
      if (meta.history && meta.history.length > 0) {
        html += '<div class="journal-sec">RUN HISTORY</div>';
        for (const h of meta.history) {
          html += '<div class="journal-row"><span>' + h.mode + ' · Day ' + h.day + '</span><b>' + h.kills + ' kills · ' + '★'.repeat(h.stars) + ' · +' + h.salvage + ' Salvage</b></div>';
        }
      }
    } else {
      html += '<div class="journal-row"><span>Day Records</span><b>no runs yet</b></div>';
    }
    return html;
  }
  _drowningRows() {
    const w = this.weather;
    const wKind = w ? w.current : state.weather;
    const wDrain = w ? w.tempDrain() : 0;
    const wLine = wKind === 'Clear'
      ? 'Clear — the sea waits. The waterline is quiet, for now.'
      : wKind + ' — the sea pushes harder: Temperature falls ' + wDrain + '/s faster.';
    const lvl = typeof state.tideLevel === 'number' ? Math.round(state.tideLevel * 100) : 50;
    const tLine = 'Tide ' + lvl + '% ' + state.tide +
      ' — high water takes back the shore; the pools close until low tide.';
    const cLine = this.corruption && this.corruption.cleansed
      ? 'Corruption — cleansed. The drowned rot is gone from the swamp.'
      : 'Corruption — the drowned rot spreads where the sea has already won. Cleanse it with 1 Glowmoss.';
    return '<div class="journal-row"><span>Weather</span><b>' + wLine + '</b></div>' +
      '<div class="journal-row"><span>Tide</span><b>' + tLine + '</b></div>' +
      '<div class="journal-row"><span>Corruption</span><b>' + cLine + '</b></div>';
  }
  _starsRows() {
    let out = '';
    for (let d = 1; d <= 7; d++) {
      let v;
      if (d < state.day) {
        const s = this.progression ? this.progression.starsFor(d) : 0;
        v = '★'.repeat(s) + '☆'.repeat(3 - s) + '  (' + s + '/3)';
      } else if (d === state.day) {
        v = 'tonight — hold the Haven';
      } else {
        v = '—';
      }
      out += '<div class="journal-row"><span>Day ' + d + '</span><b>' + v + '</b></div>';
    }
    return out;
  }
}
