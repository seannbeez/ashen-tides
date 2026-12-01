// Haven Upgrades: spend Salvage Points on permanent upgrades (meta.js).
// Opened from the main menu. Shows balance, 6 upgrades, day records, run history.
import { state } from '../core/game-state.js';
import { UPGRADES, levelOf, upgradeCost, buyUpgrade } from '../systems/meta.js';
const UP_DOT = ['#e8a13c', '#7ed491', '#ff7a3d', '#5ec8e8', '#ffc46e', '#b48ce8'];
export class UpgradesScreen {
  constructor({ meta, audio }) {
    this.meta = meta || null;
    this.audio = audio || null;
    this.open = false;
    this.el = null;
    this._body = null;
    this._built = false;
  }
  _build() {
    if (this._built) return;
    this._built = true;
    const ov = document.createElement('div');
    ov.className = 'overlay hidden';
    ov.id = 'upgrades-overlay';
    ov.innerHTML =
      '<div class="overlay-panel upg-panel">' +
      '<div class="panel-title">HAVEN UPGRADES</div>' +
      '<div class="upg-balance">Salvage Points: <b id="upg-salvage">0</b></div>' +
      '<div class="panel-hint">Earn Salvage at the end of every run: +10 per day, +2 per kill, +5 per star, +3 per structure.</div>' +
      '<div id="upg-list"></div>' +
      '<div class="set-sec">DAY RECORDS</div><div id="upg-records"></div>' +
      '<div class="set-sec">RUN HISTORY</div><div id="upg-history"></div>' +
      '<button class="btn-primary" id="btn-close-upgrades">CLOSE</button></div>';
    document.body.appendChild(ov);
    this.el = ov;
    this._body = ov.querySelector('#upg-list');
    ov.querySelector('#btn-close-upgrades').addEventListener('click', () => this.close());
  }
  openPanel() {
    this._build();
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
    const m = this.meta;
    if (!m || !this._body) return;
    this.el.querySelector('#upg-salvage').textContent = String(m.salvage);
    this._body.innerHTML = '';
    for (const u of UPGRADES) {
      const lv = levelOf(m, u.id);
      const maxed = lv >= u.max;
      const cost = maxed ? 0 : upgradeCost(u, lv);
      const row = document.createElement('div');
      row.className = 'upg-row';
      row.innerHTML =
        '<div class="upg-info"><b><i class="bd-dot" style="color:' + UP_DOT[UPGRADES.indexOf(u)] + '">●</i>' + u.name + '</b><span>' + u.desc + '</span>' +
        '<span class="upg-pips">' + '●'.repeat(lv) + '○'.repeat(u.max - lv) + '  Lv ' + lv + '/' + u.max + '</span>' +
        '<div class="bd-bar"><i style="width:' + Math.round(lv / u.max * 100) + '%"></i></div></div>' +
        '<button class="recipe-craft" data-upg="' + u.id + '"' + (maxed || m.salvage < cost ? ' disabled' : '') + '>' +
        (maxed ? 'MAX' : 'Buy ' + cost + ' SP') + '</button>';
      const btn = row.querySelector('.recipe-craft');
      btn.addEventListener('click', () => {
        if (buyUpgrade(m, u.id)) {
          if (this.audio) this.audio.click();
          this.render();
        }
      });
      this._body.appendChild(row);
    }
    const rec = this.el.querySelector('#upg-records');
    rec.innerHTML = ['campaign', 'endless', 'daily'].map((k) =>
      '<div class="journal-row"><span>' + k[0].toUpperCase() + k.slice(1) + '</span><b>Best Day ' + (m.records[k].day | 0) + ' · ' + (m.records[k].stars | 0) + '★</b></div>').join('');
    const hist = this.el.querySelector('#upg-history');
    hist.innerHTML = m.history.length === 0
      ? '<div class="journal-row"><span>No runs yet — finish a run to earn Salvage.</span><b>—</b></div>'
      : m.history.map((h) =>
        '<div class="journal-row"><span>' + h.date + ' · ' + h.mode + ' · Day ' + h.day + ' · ' + h.kills + ' kills · ' + h.stars + '★</span><b>+' + h.salvage + ' SP</b></div>').join('');
  }
}
