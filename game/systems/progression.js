// night stars + day records
import { state, on, emit } from '../core/game-state.js';
import { UPGRADES } from './meta.js';
const TIPS = Object.freeze({
  Hollowfang: 'Fight near fire — the pack fears the light. Keep a spear and a lit torch.',
  'Mire Crawler': 'Crawlers lurk in the swamp reeds — watch the waterline and keep a spear ready.',
  Wisp: 'Wisps drink campfire fuel. Chase them off before they eat your light.',
  Starvation: 'Eat before night falls — cook fish at a campfire for a real meal.',
  Freezing: 'Stay near fire or shelter when Temperature drops — the night is not free.',
  Bleeding: 'Bandage bleeding wounds fast (F) — a slow bleed kills as surely as a bite.',
  default: 'The isles are patient. Gather, build, and hold the light.',
});
export class Progression {
  constructor() {
    this.run = this._freshRun();
    this.night = this._freshNight();
    this.stars = {};
    this._lastDamageSource = null;
    this.firstHit = null; // first damaging hit of the current night {source, amount, dist}
    this.lastReport = null; // last night report (First Hit survives the dawn reset)
    on('gather', ({ qty }) => {
      this.run.gathered += qty || 1;
      this.night.gathered += qty || 1;
    });
    on('craft', () => { this.run.crafted += 1; });
    on('build', () => { this.run.built += 1; });
    on('cook', () => { this.run.crafted += 1; });
    on('enemy:kill', ({ type }) => {
      this.run.kills += 1;
      this.run.killsByType[type] = (this.run.killsByType[type] || 0) + 1;
      this.night.kills += 1;
    });
    on('damage:taken', ({ source, amount, dist }) => {
      this._lastDamageSource = source || 'the wilds';
      this.run.damageBySource[source] = (this.run.damageBySource[source] || 0) + (amount || 0);
      this.night.damage += amount || 0;
      if (!this.firstHit) {
        this.firstHit = { source: source || 'the wilds', amount: amount || 0, dist: dist || 0 };
      }
    });
    on('structure:break', () => { this.night.breaks += 1; });
    on('death', () => { this.night.died = true; });
    on('phase:change', ({ to }) => {
      if (to === 'dawn' && state.day >= 2 && state.scene === 'play') {
        if (state.day >= 8 && state.flags.beaconLit) return;
        const report = {
          night: state.day - 1,
          kills: this.night.kills,
          damage: Math.round(this.night.damage),
          gathered: this.night.gathered,
          stars: this._starsForNight(),
          firstHit: this.firstHit,
        };
        this.stars[report.night] = report.stars;
        this.lastReport = report;
        this.night = this._freshNight();
        this.firstHit = null;
        emit('night:report', report);
      }
    });
  }
  _freshRun() {
    return { kills: 0, gathered: 0, crafted: 0, built: 0, killsByType: {}, damageBySource: {} };
  }
  _freshNight() {
    return { kills: 0, damage: 0, gathered: 0, breaks: 0, died: false };
  }
  _starsForNight() {
    let s = 1; // the dawn itself: the night was survived
    if (this.night.breaks === 0) s += 1; // every structure still stands
    if (!this.night.died) s += 1; // nothing lost to the tide
    return s;
  }
  starsFor(day) {
    return this.stars[day] || 0;
  }
  reset() {
    this.run = this._freshRun();
    this.night = this._freshNight();
    this.stars = {};
    this._lastDamageSource = null;
    this.firstHit = null;
    this.lastReport = null;
  }
  // Night score: kills 10, gathered 1, crafted 5, built 5, stars 20 each.
  nightScore(report) {
    return (report.kills | 0) * 10 + (report.gathered | 0) + this.run.crafted * 5 +
      this.run.built * 5 + (report.stars | 0) * 20;
  }
  // Night Report body HTML (moved out of main.js to keep the dossier lean).
  nightReportHtml(report) {
    const rows = [
      ['Night survived', report.night + ' / 7'],
      ['Night stars', '★'.repeat(report.stars || 0) + '☆'.repeat(3 - (report.stars || 0)) + '  (' + (report.stars || 0) + '/3)'],
      ['Creatures slain', String(report.kills)],
      ['Damage taken', String(report.damage)],
      ['Items gathered', String(report.gathered)],
      ['Night score', String(this.nightScore(report))],
    ];
    let html = '';
    for (const [k, v] of rows) html += '<div class="nr-row"><span>' + k + '</span><b>' + v + '</b></div>';
    if (report.firstHit) {
      const fh = report.firstHit;
      const tip = TIPS[fh.source] || TIPS.default;
      html += '<div class="nr-row"><span>First hit</span><b>' + fh.source + ' · −' + fh.amount +
        ' HP · ' + fh.dist + ' px away</b></div>' +
        '<div class="nr-row"><span>Fix it</span><b>' + tip + '</b></div>';
    } else {
      html += '<div class="nr-row"><span>First hit</span><b>None — a clean night.</b></div>';
    }
    html += '<div class="nr-row"><span>Day ahead</span><b>Day ' + (report.night + 1) +
      (report.night + 1 >= state.rescueDay + 1 ? ' — rescue dawn' : '') + '</b></div>';
    return html;
  }
  // End-of-run score card (win + lose): stars, run totals, First Hit,
  // Salvage earned, upgrades owned, best record. Rendered into #end-stats.
  endCardHtml(earned) {
    const r = this.run;
    let st = 0;
    for (const k in this.stars) st += this.stars[k] | 0;
    const score = r.kills * 10 + r.gathered + r.crafted * 5 + r.built * 5;
    const fh = this.firstHit || (this.lastReport && this.lastReport.firstHit);
    const m = state.meta || {};
    const ups = m.upgrades || {};
    const owned = UPGRADES.filter((u) => (ups[u.id] | 0) > 0);
    const rec = (m.records && m.records.campaign) || { day: 0, stars: 0 };
    const names = { hollowfang: 'Hollowfang', 'mire-crawler': 'Crawler', wisp: 'Wisp' };
    const byType = Object.keys(r.killsByType);
    const won = state.scene === 'win';
    const finalStars = won ? this._starsForNight() : ((this.lastReport && this.lastReport.stars) || 0);
    const total = Math.min(21, st + (won ? finalStars : 0));
    let html = '<div class="end-card"><div class="end-card-stars"><span class="end-card-big">' +
      '★'.repeat(finalStars) + '☆'.repeat(3 - finalStars) + '</span>  (' + total + '/21 ★)</div>';
    const rows = [
      ['Day', 'Day ' + state.day + ' / ' + state.rescueDay + (state.flags.beaconLit ? ' · Beacon lit' : ' · Beacon dark')],
      ['Creatures slain', r.kills + (byType.length ? '  (' + byType.map((k) => (names[k] || k) + ' ×' + r.killsByType[k]).join(', ') + ')' : '')],
      ['Items gathered', String(r.gathered)],
      ['Items crafted', String(r.crafted)],
      ['Structures built', String(r.built)],
      ['Run score', String(score)],
      ['First hit', fh ? fh.source + ' · −' + fh.amount + ' HP · ' + fh.dist + ' px away' : 'None — a clean run.'],
      ['Salvage earned', '+' + earned + '  (balance ' + (m.salvage | 0) + ')'],
      ['Haven upgrades', owned.length ? owned.map((u) => u.name + ' Lv' + (ups[u.id] | 0)).join(', ') : 'None yet — spend Salvage in Haven Upgrades.'],
      ['Best record', rec.day > 0 ? 'Campaign — Day ' + rec.day + ' · ' + rec.stars + '★' : 'No record yet — finish a run.'],
    ];
    for (const [k, v] of rows) html += '<div class="journal-row"><span>' + k + '</span><b>' + v + '</b></div>';
    return html + '</div>';
  }
  // Death screen lines (moved out of main.js).
  deathLines(day, lost) {
    const dr = this.getDeathReport();
    return {
      cause: 'Cause of death: ' + dr.cause + '  ·  Tip: ' + dr.tip,
      stats: 'Day ' + dr.day + '  ·  ' + dr.kills + ' kills  ·  ' + dr.gathered + ' gathered  ·  ' +
        dr.crafted + ' crafted  ·  ' + dr.built + ' built  ·  Score ' +
        (dr.kills * 10 + dr.gathered + dr.crafted * 5 + dr.built * 5),
      text: 'Veyra keeps its dead. Day ' + day +
        (lost.length ? ' — the tide took ' + lost.join(', ') + '.' : '.') +
        ' Dawn comes again; your Haven still stands.',
    };
  }
  // Win screen lines (moved out of main.js). Day label follows the rescue day (state.day at dawn of rescueDay + 1).
  winLines() {
    const dr = this.getDeathReport();
    return {
      text: 'Day ' + state.day + ' — the Beacon\'s light brought the rescue ship through the drowned isles. The Haven held. You survived Veyra.',
      stats: 'Day ' + state.day + '  ·  ' + dr.kills + ' kills  ·  ' + dr.gathered + ' gathered  ·  ' +
        dr.crafted + ' crafted  ·  ' + dr.built + ' built  ·  Score ' +
        (dr.kills * 10 + dr.gathered + dr.crafted * 5 + dr.built * 5),
    };
  }
  deathCause() {
    if (state.deathCause) return state.deathCause;
    if (this._lastDamageSource) return this._lastDamageSource;
    return 'the wilds';
  }
  getDeathReport() {
    const cause = this.deathCause();
    const tip = TIPS[cause] || TIPS.default;
    return {
      cause,
      tip,
      kills: this.run.kills,
      gathered: this.run.gathered,
      crafted: this.run.crafted,
      built: this.run.built,
      day: state.day,
    };
  }
}
