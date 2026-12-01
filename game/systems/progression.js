// night stars + day records
import { state, on, emit } from '../core/game-state.js';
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
    on('damage:taken', ({ source, amount }) => {
      this._lastDamageSource = source || 'the wilds';
      this.run.damageBySource[source] = (this.run.damageBySource[source] || 0) + (amount || 0);
      this.night.damage += amount || 0;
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
        };
        this.stars[report.night] = report.stars;
        this.night = this._freshNight();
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
