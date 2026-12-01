import { state, emit, addLog, DIFF } from '../core/game-state.js';
import { phaseFor } from '../world/day-night.js';
import { RATES } from '../data/tables.min.js';
export { RATES };
const LOW_AT = 30;
export class SurvivalStats {
  constructor(player, building, weather = null, chillFn = null) {
    this.player = player;
    this.building = building;
    this.weather = weather;
    this.chillFn = chillFn;
    this._dead = false;
    this._low = { health: false, hunger: false, temperature: false };
    this._zero = { hunger: false, temperature: false };
  }
  reset() {
    this._dead = false;
    this._low = { health: false, hunger: false, temperature: false };
    this._zero = { hunger: false, temperature: false };
  }
  update(dt) {
    if (state.scene !== 'play' || state.frozen || state.uiOpen) return;
    if (this._dead) return;
    const s = state.stats;
    const prev = { health: s.health, hunger: s.hunger, temperature: s.temperature };
    const diff = DIFF[state.difficulty] || DIFF.survivor;
    const stomach = state.metaLevel ? state.metaLevel('stomach') : 0;
    s.hunger = Math.max(0, s.hunger - RATES.hungerDrain * diff.drain * (1 - 0.1 * stomach) * dt);
    const phase = phaseFor(state.clockMinutes).id;
    const nearFire = this.building ? this.building.isNearFire(this.player.x, this.player.y) : false;
    const nearShelter = this.building ? this.building.isNearShelter(this.player.x, this.player.y) : false;
    const nearGarden = this.building ? this.building.isNearGarden(this.player.x, this.player.y) : false;
    const nearCollector = this.building ? this.building.isNearCollector(this.player.x, this.player.y) : false;
    if (nearFire) {
      s.temperature = Math.min(100, s.temperature + RATES.tempFireWarm * dt);
    } else if ((phase === 'night' || phase === 'midnight') && nearShelter) {
      s.temperature = Math.min(100, s.temperature + RATES.tempShelterWarm * dt);
    } else if (phase === 'night' || phase === 'midnight') {
      s.temperature = Math.max(0, s.temperature - RATES.tempNightDrain * diff.drain * dt);
    } else {
      const target = phase === 'day' ? 85 : phase === 'dawn' ? 70 : 45; // dusk
      const d = target - s.temperature;
      const step = Math.min(Math.abs(d), RATES.tempDayDrift * dt);
      s.temperature += Math.sign(d) * step;
    }
    const sheltered = nearFire || nearShelter;
    if (!sheltered && this.weather) {
      s.temperature = Math.max(0, s.temperature - this.weather.tempDrain() * dt);
    }
    if (this.chillFn && this.chillFn()) {
      s.temperature = Math.max(0, s.temperature - 0.5 * dt);
    }
    if (this.weather && this.weather.isRaining() && nearCollector) {
      s.hunger = Math.min(100, s.hunger + 0.3 * dt);
    }
    s.temperature = Math.max(0, Math.min(100, s.temperature));
    let dmg = 0;
    if (s.hunger <= 0) dmg += RATES.healthStarve;
    if (s.temperature < 25) dmg += RATES.healthFreeze;
    if (s.temperature <= 0) dmg += RATES.healthFreezeHard;
    if (dmg > 0) {
      s.health = Math.max(0, s.health - dmg * dt);
    } else if (s.health > 0 && s.hunger > 60 && s.temperature > 50 && s.health < 100) {
      s.health = Math.min(100, s.health + RATES.healthRegen * dt);
    }
    if (dmg <= 0 && s.health > 0 && s.health < 100 && nearGarden) {
      s.health = Math.min(100, s.health + 0.15 * dt);
    }
    this._threshold('hunger', prev.hunger, s.hunger, 'You are starving — eat something.');
    this._threshold('temperature', prev.temperature, s.temperature, 'You are freezing — find fire or shelter.');
    this._threshold('health', prev.health, s.health, 'You are badly hurt — bandage up.');
    if (s.health <= 0 && !this._dead) {
      this._dead = true;
      if (s.hunger <= 0) state.deathCause = 'Starvation';
      else if (s.temperature < 25) state.deathCause = 'Freezing';
      addLog('The cold and the hunger took you.');
      emit('death', { day: state.day });
    }
  }
  drainRates() {
    const diff = DIFF[state.difficulty] || DIFF.survivor;
    const stomach = state.metaLevel ? state.metaLevel('stomach') : 0;
    const phase = phaseFor(state.clockMinutes).id;
    return {
      hunger: RATES.hungerDrain * diff.drain * (1 - 0.1 * stomach),
      tempNight: RATES.tempNightDrain * diff.drain,
      tempFire: RATES.tempFireWarm, tempShelter: RATES.tempShelterWarm,
      phase, weather: this.weather ? this.weather.current : 'Clear',
      weatherDrain: this.weather ? this.weather.tempDrain() : 0,
      raining: this.weather ? this.weather.isRaining() : false,
      nearFire: this.building ? this.building.isNearFire(this.player.x, this.player.y) : false,
      nearShelter: this.building ? this.building.isNearShelter(this.player.x, this.player.y) : false,
      nearCollector: this.building ? this.building.isNearCollector(this.player.x, this.player.y) : false,
      nearGarden: this.building ? this.building.isNearGarden(this.player.x, this.player.y) : false,
      staminaRun: 14, staminaRegen: 9, difficulty: diff.label,
    };
  }
  _threshold(key, before, after, warning) {
    if (before > LOW_AT && after <= LOW_AT && !this._low[key]) {
      this._low[key] = true;
      addLog(warning);
      emit('stat-low', { stat: key, value: Math.round(after) });
    } else if (after > LOW_AT) {
      this._low[key] = false;
    }
    if (key !== 'health') {
      if (before > 0 && after <= 0 && !this._zero[key]) {
        this._zero[key] = true;
        emit('stat-zero', { stat: key });
      } else if (after > 0) {
        this._zero[key] = false;
      }
    }
  }
}
