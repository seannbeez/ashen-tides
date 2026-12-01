import { state, emit, on } from '../core/game-state.js';
export const DAY_LENGTH_SECONDS = 240;
import { PHASES } from '../data/tables.min.js';
export function phaseFor(minutes) {
  const m = ((minutes % 1440) + 1440) % 1440;
  for (const p of PHASES) if (m >= p.start && m < p.end) return p;
  return PHASES[1];
}
export function formatClock(minutes) {
  const m = ((minutes % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60);
  const mm = Math.floor(m % 60);
  return String(h).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
}
export class DayNight {
  constructor() {
    this.phase = phaseFor(state.clockMinutes);
    this.overlayAlpha = 0.5;
    this._tide = 'Rising';
  }
  init() {
    on('scene:change', ({ to }) => {
      if (to === 'play') this.phase = phaseFor(state.clockMinutes);
    });
  }
  syncPhase() {
    this.phase = phaseFor(state.clockMinutes);
  }
  update(dt) {
    if (state.frozen) {
      this.phase = phaseFor(state.clockMinutes);
      return;
    }
    if (state.uiOpen) return;
    if (state.scene !== 'play' && state.scene !== 'menu') return;
    const rate = 1440 / DAY_LENGTH_SECONDS;
    state.clockMinutes += dt * rate;
    if (state.clockMinutes >= 1440) {
      state.clockMinutes -= 1440;
      state.day += 1;
      emit('day:change', { day: state.day });
    }
    const next = phaseFor(state.clockMinutes);
    if (next.id !== this.phase.id) {
      const prev = this.phase;
      this.phase = next;
      emit('phase:change', { from: prev.id, to: next.id, label: next.label });
    }
    const m = state.clockMinutes;
    this._tide = (m >= 360 && m < 1080) ? 'Rising' : 'Falling';
    state.tide = this._tide;
    this.overlayAlpha += (0.5 - this.overlayAlpha) * Math.min(1, dt * 0.5);
  }
  render(ctx, width, height) {
    const p = this.phase;
    ctx.fillStyle = p.sky;
    ctx.fillRect(0, 0, width, height);
  }
  get label() { return this.phase.label; }
  get tint() { return this.phase.tint; }
  get glow() { return this.phase.glow; }
  get isNight() { return this.phase.id === 'night' || this.phase.id === 'midnight'; }
}
