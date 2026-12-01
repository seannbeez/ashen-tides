// Settings overlay (menu + pause): volume, difficulty, UI scale, contrast,
// lightning, hints, seed, FPS. Stored in localStorage via systems/settings.js.
import { state } from '../core/game-state.js';
import { DIFF } from '../core/game-state.js';
import { applySettings } from '../systems/settings.js';
export class SettingsScreen {
  constructor({ settings, audio }) {
    this.settings = settings;
    this.audio = audio || null;
    this.open = false;
    this.el = null;
    this._built = false;
  }
  _build() {
    if (this._built) return;
    this._built = true;
    const ov = document.createElement('div');
    ov.className = 'overlay hidden';
    ov.id = 'settings-overlay';
    ov.innerHTML =
      '<div class="overlay-panel set-panel">' +
      '<div class="panel-title">SETTINGS</div>' +
      '<div class="set-row"><span>Music volume</span><input type="range" id="set-music" min="0" max="100" step="5"><b id="set-music-v"></b></div>' +
      '<div class="set-row"><span>Effects volume</span><input type="range" id="set-sfx" min="0" max="100" step="5"><b id="set-sfx-v"></b></div>' +
      '<div class="set-sec">DIFFICULTY — drain, creatures, rescue day</div>' +
      '<div class="set-diff" id="set-diff"></div>' +
      '<div class="set-row"><span>UI scale</span><span class="set-btns" id="set-scale"></span></div>' +
      '<div class="set-row"><span>High contrast</span><input type="checkbox" id="set-hc"></div>' +
      '<div class="set-row"><span>Reduce lightning</span><input type="checkbox" id="set-flash"></div>' +
      '<div class="set-row"><span>Show button hints</span><input type="checkbox" id="set-hints"></div>' +
      '<div class="set-row"><span>Show FPS</span><input type="checkbox" id="set-fps"></div>' +
      '<div class="set-row"><span>World seed (0 = default)</span><input type="number" id="set-seed" min="0" max="99999999"></div>' +
      '<div class="panel-hint">Seed applies on New Game. Difficulty applies at once.</div>' +
      '<button class="btn-primary" id="btn-close-settings">CLOSE</button></div>';
    document.body.appendChild(ov);
    this.el = ov;
    const s = this.settings;
    const q = (id) => ov.querySelector(id);
    const music = q('#set-music');
    const sfx = q('#set-sfx');
    music.value = s.musicVol;
    sfx.value = s.sfxVol;
    const syncVols = () => {
      q('#set-music-v').textContent = s.musicVol + '%';
      q('#set-sfx-v').textContent = s.sfxVol + '%';
    };
    syncVols();
    music.addEventListener('input', () => { s.musicVol = +music.value; syncVols(); applySettings(s, this.audio); });
    sfx.addEventListener('input', () => { s.sfxVol = +sfx.value; syncVols(); applySettings(s, this.audio); if (this.audio) this.audio.click(); });
    const diffWrap = q('#set-diff');
    for (const [id, d] of Object.entries(DIFF)) {
      const b = document.createElement('button');
      b.className = 'set-diff-btn' + (s.difficulty === id ? ' selected' : '');
      b.innerHTML = '<b>' + d.label + '</b><span>' + d.desc + '</span>';
      b.addEventListener('click', () => {
        s.difficulty = id;
        applySettings(s, this.audio);
        diffWrap.querySelectorAll('.set-diff-btn').forEach((x) => x.classList.remove('selected'));
        b.classList.add('selected');
      });
      diffWrap.appendChild(b);
    }
    const scaleWrap = q('#set-scale');
    for (const [id, label] of [['compact', 'Compact'], ['normal', 'Normal'], ['large', 'Large']]) {
      const b = document.createElement('button');
      b.className = 'set-mini-btn' + (s.uiScale === id ? ' selected' : '');
      b.textContent = label;
      b.addEventListener('click', () => {
        s.uiScale = id;
        applySettings(s, this.audio);
        scaleWrap.querySelectorAll('.set-mini-btn').forEach((x) => x.classList.remove('selected'));
        b.classList.add('selected');
      });
      scaleWrap.appendChild(b);
    }
    const bind = (id, key) => {
      const el = q(id);
      el.checked = !!s[key];
      el.addEventListener('change', () => { s[key] = el.checked; applySettings(s, this.audio); });
    };
    bind('#set-hc', 'highContrast');
    bind('#set-flash', 'reduceFlash');
    bind('#set-hints', 'showHints');
    bind('#set-fps', 'showFps');
    const seedEl = q('#set-seed');
    seedEl.value = s.seed | 0;
    seedEl.addEventListener('change', () => { s.seed = Math.max(0, +seedEl.value | 0); applySettings(s, this.audio); });
    q('#btn-close-settings').addEventListener('click', () => this.close());
  }
  openPanel() {
    this._build();
    this.open = true;
    state.uiOpen = true;
    if (this.el) this.el.classList.remove('hidden');
  }
  close() {
    this.open = false;
    state.uiOpen = false;
    if (this.el) this.el.classList.add('hidden');
  }
}
