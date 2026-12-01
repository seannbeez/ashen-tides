// health/hunger/temp/stamina
import { state, emit, addLog } from '../core/game-state.js';
import { phaseFor } from '../world/day-night.js';
export const RATES = Object.freeze({
  hungerDrain: 0.22, // per second
  tempNightDrain: 0.9, // per second, away from fire
  tempFireWarm: 3.0, // per second, inside a campfire radius
  tempShelterWarm: 1.5, // per second, inside a lean-to at night
  tempDayDrift: 0.4, // per second toward the phase target
  healthStarve: 1.0, // per second at Hunger 0
  healthFreeze: 1.2, // per second at Temperature < 25
  healthFreezeHard: 1.8, // extra per second at Temperature 0
  healthRegen: 0.8, // per second while fed and warm
});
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
    s.hunger = Math.max(0, s.hunger - RATES.hungerDrain * dt);
    const phase = phaseFor(state.clockMinutes).id;
    const nearFire = this.building ? this.building.isNearFire(this.player.x, this.player.y) : false;
    const nearShelter = this.building ? this.building.isNearShelter(this.player.x, this.player.y) : false;
    if (nearFire) {
      s.temperature = Math.min(100, s.temperature + RATES.tempFireWarm * dt);
    } else if ((phase === 'night' || phase === 'midnight') && nearShelter) {
      s.temperature = Math.min(100, s.temperature + RATES.tempShelterWarm * dt);
    } else if (phase === 'night' || phase === 'midnight') {
      s.temperature = Math.max(0, s.temperature - RATES.tempNightDrain * dt);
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
