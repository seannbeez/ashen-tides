// journal + discovery log + stars
import { state, on } from '../core/game-state.js';
import { NODE_TYPES } from '../world/vegetation.js';
import { RECIPES } from '../systems/crafting.js';
import { ACHIEVEMENTS } from '../systems/events.js';
import { QUEST_STEPS } from '../systems/quests.js';
const CREATURES = ['hollowfang', 'mire-crawler', 'wisp'];
const CREATURE_NAMES = { hollowfang: 'Hollowfang', 'mire-crawler': 'Mire Crawler', wisp: 'Wisp' };
export class Journal {
  constructor({ quests, progression, events, weather, tide, corruption }) {
    this.quests = quests;
    this.progression = progression;
    this.events = events;
    this.weather = weather || null;
    this.tide = tide || null;
    this.corruption = corruption || null;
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
      ['Day', state.day + ' / 7  ·  ' + (state.flags.beaconLit ? 'Beacon lit' : 'Beacon dark')],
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
