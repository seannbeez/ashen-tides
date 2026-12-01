// dynamic events + achievements
import { state, on, addLog, emit } from '../core/game-state.js';
import { mulberry32 } from '../world/world-generator.js';
export const ACHIEVEMENTS = Object.freeze([
  { id: 'first-gather', name: 'First Harvest', desc: 'Gather your first resource.' },
  { id: 'first-craft', name: 'First Craft', desc: 'Craft your first tool.' },
  { id: 'first-kill', name: 'First Blood', desc: 'Slay a Hollowfang.' },
  { id: 'crawler-slayer', name: 'Reed Stalker', desc: 'Slay a Mire Crawler.' },
  { id: 'wisp-banisher', name: 'Lightkeeper', desc: 'Banish a Wisp.' },
  { id: 'beacon-lit', name: 'Light in the Dark', desc: 'Light the Ancient Beacon.' },
  { id: 'night-3', name: 'Three Nights', desc: 'Survive to Day 4.' },
  { id: 'hunter-10', name: 'Hunter of Veyra', desc: 'Slay 10 creatures.' },
  { id: 'cleanser', name: 'Cleanser', desc: 'Cleanse the corruption.' },
  { id: 'angler', name: 'Angler', desc: 'Catch a fish.' },
]);
export class Events {
  constructor({ world, vegetation, weather, hud }) {
    this.world = world;
    this.vegetation = vegetation;
    this.weather = weather;
    this.hud = hud || null;
    this.unlocked = new Set();
    this._kills = 0;
    this._day = state.day;
    on('gather', ({ type }) => {
      this._unlock('first-gather');
      if (type === 'raw-fish') this._unlock('angler');
    });
    on('craft', () => this._unlock('first-craft'));
    on('enemy:kill', ({ type }) => {
      this._kills++;
      if (type === 'hollowfang') this._unlock('first-kill');
      if (type === 'mire-crawler') this._unlock('crawler-slayer');
      if (type === 'wisp') this._unlock('wisp-banisher');
      if (this._kills >= 10) this._unlock('hunter-10');
    });
    on('beacon:lit', () => this._unlock('beacon-lit'));
    on('corruption:cleansed', () => this._unlock('cleanser'));
    on('day:change', ({ day }) => {
      if (day >= 4) this._unlock('night-3');
      if (day !== this._day) {
        this._day = day;
        this._rollDaily(day);
      }
    });
  }
  reset() {
    this.unlocked.clear();
    this._kills = 0;
    this._day = state.day;
  }
  _unlock(id) {
    if (this.unlocked.has(id)) return;
    const a = ACHIEVEMENTS.find((x) => x.id === id);
    if (!a) return;
    this.unlocked.add(id);
    addLog('Achievement — ' + a.name + ': ' + a.desc);
    if (this.hud) this.hud.notify('Achievement: ' + a.name);
    emit('achievement', { id: a.id, name: a.name });
  }
  unlock(id) { this._unlock(id); }
  _rollDaily(day) {
    if (state.scene !== 'play') return;
    const rng = mulberry32(this.world.seed + day * 977);
    const r = rng();
    if (r < 0.3) {
      const n = this.vegetation ? this.vegetation.addEventNodes('iron-scrap', 3) : 0;
      addLog('A shipwreck washed ashore — iron scrap on the beach' + (n ? ' (+' + n + ' Iron Scrap).' : '.'));
    } else if (r < 0.55) {
      if (this.vegetation) this.vegetation.respawnAll();
      addLog('Resource bloom — the isles regrow overnight. Every node is ready.');
    } else if (r < 0.8) {
      if (this.weather) this.weather.flash();
      const n = this.vegetation ? this.vegetation.addEventNodes('crystal-core', 1) : 0;
      addLog('Meteor shower over Veyra — something starlit fell on the beach' + (n ? '.' : '.'));
    }
  }
}
