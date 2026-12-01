// Main-menu mode cards + menu buttons (Settings / Haven Upgrades).
// Campaign & Endless switch live; Daily Seed reloads the page with ?seed=&mode=.
import { state } from '../core/game-state.js';
import { MODES, dailySeed } from '../systems/settings.js';
const MODE_KEY = 'ashen-tides-mode-v1';
export function loadMode() {
  try { return localStorage.getItem(MODE_KEY) || 'campaign'; } catch (e) { return 'campaign'; }
}
export function saveMode(m) {
  try { localStorage.setItem(MODE_KEY, m); } catch (e) {}
}
export class ModeSelect {
  constructor({ meta, settingsScreen, upgradesScreen }) {
    this.meta = meta || null;
    this.settingsScreen = settingsScreen || null;
    this.upgradesScreen = upgradesScreen || null;
    this._built = false;
  }
  build() {
    if (this._built) return;
    this._built = true;
    const menu = document.getElementById('menu-main');
    const btns = menu ? menu.querySelector('.menu-buttons') : null;
    if (btns) {
      const sBtn = document.createElement('button');
      sBtn.className = 'menu-btn secondary';
      sBtn.textContent = 'Settings';
      sBtn.addEventListener('click', () => { if (this.settingsScreen) this.settingsScreen.openPanel(); });
      btns.appendChild(sBtn);
      const uBtn = document.createElement('button');
      uBtn.className = 'menu-btn secondary';
      uBtn.textContent = 'Haven Upgrades';
      uBtn.addEventListener('click', () => { if (this.upgradesScreen) this.upgradesScreen.openPanel(); });
      btns.appendChild(uBtn);
    }
    const pause = document.getElementById('menu-pause');
    const pBtns = pause ? pause.querySelector('.menu-buttons') : null;
    if (pBtns) {
      const sBtn = document.createElement('button');
      sBtn.className = 'menu-btn secondary';
      sBtn.textContent = 'Settings';
      sBtn.addEventListener('click', () => { if (this.settingsScreen) this.settingsScreen.openPanel(); });
      pBtns.appendChild(sBtn);
    }
    const hint = menu ? menu.querySelector('.menu-hint') : null;
    const wrap = document.createElement('div');
    wrap.className = 'mode-cards';
    wrap.id = 'mode-cards';
    for (const m of MODES) {
      const card = document.createElement('button');
      card.className = 'mode-card' + (state.mode === m.id ? ' selected' : '');
      card.dataset.mode = m.id;
      const rec = this.meta && this.meta.records ? this.meta.records[m.id] : null;
      const best = rec ? rec.day : 0;
      // Campaign tag/desc follow the chosen difficulty's rescue day (Survivor/Castaway: Day 7 -> dawn Day 8; Drowned: Day 6 -> dawn Day 7).
      const tag = m.id === 'campaign' ? 'Day 1–' + state.rescueDay : m.tag;
      const desc = m.id === 'campaign'
        ? 'Survive to Day ' + state.rescueDay + ', light the Ancient Beacon, escape at dawn of Day ' + (state.rescueDay + 1) + '.'
        : m.desc;
      card.innerHTML = '<b>' + m.name + '</b><span class="mode-tag">' + tag + '</span>' +
        '<span class="mode-desc">' + desc + '</span>' +
        '<span class="mode-best">' + (best > 0 ? 'Best: Day ' + best : 'Not played yet') + '</span>';
      card.addEventListener('click', () => this._pick(m.id, card));
      wrap.appendChild(card);
    }
    if (hint) menu.insertBefore(wrap, hint);
    else if (menu) menu.appendChild(wrap);
  }
  _pick(id, card) {
    if (id === 'daily') {
      state.mode = 'daily';
      saveMode('daily');
      window.location.search = '?seed=' + dailySeed() + '&mode=daily';
      return;
    }
    state.mode = id;
    saveMode(id);
    const wrap = document.getElementById('mode-cards');
    if (wrap) {
      wrap.querySelectorAll('.mode-card').forEach((x) => x.classList.toggle('selected', x.dataset.mode === id));
    }
    void card;
  }
}
