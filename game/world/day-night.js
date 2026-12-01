// day/night cycle + colour grade
import { state, emit, on } from '../core/game-state.js';
export const DAY_LENGTH_SECONDS = 240;
export const PHASES = Object.freeze([
  { id: 'dawn', label: 'Dawn', start: 5 * 60, end: 8 * 60,
    sky: 'rgba(255,196,130,0.20)', tint: '#ffd9a0', glow: '#ffb36b' },
  { id: 'day', label: 'Day', start: 8 * 60, end: 17 * 60,
    sky: 'rgba(64,190,190,0.10)', tint: '#bff3e2', glow: '#ffe9a8' },
  { id: 'dusk', label: 'Dusk', start: 17 * 60, end: 20 * 60,
    sky: 'rgba(255,110,60,0.26)', tint: '#ff9d5c', glow: '#ff7a3d' },
  { id: 'night', label: 'Night', start: 20 * 60, end: 24 * 60,
    sky: 'rgba(8,11,36,0.58)', tint: '#7d8fd4', glow: '#5ec8e8' },
  { id: 'midnight', label: 'Midnight', start: 0, end: 5 * 60,
    sky: 'rgba(5,7,24,0.66)', tint: '#5d6fb8', glow: '#4aa8d8' },
]);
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
    if (p.id === 'dawn' || p.id === 'dusk') {
      const band = ctx.createLinearGradient(0, height * 0.55, 0, height);
      band.addColorStop(0, 'rgba(255,150,80,0)');
      band.addColorStop(1, 'rgba(255,120,50,0.16)');
      ctx.fillStyle = band;
      ctx.fillRect(0, 0, width, height);
      ctx.save();
      ctx.globalAlpha = 0.09;
      ctx.fillStyle = '#ffcf8a';
      for (let k = 0; k < 4; k++) {
        ctx.save();
        ctx.translate(width * (0.12 + k * 0.24), -20);
        ctx.rotate(0.45);
        ctx.fillRect(-24, 0, 48, height);
        ctx.restore();
      }
      ctx.restore();
    }
    if (p.id === 'night' || p.id === 'midnight') {
      const vig = ctx.createRadialGradient(
        width / 2, height / 2, Math.min(width, height) * 0.32,
        width / 2, height / 2, Math.max(width, height) * 0.72);
      vig.addColorStop(0, 'rgba(8,10,34,0)');
      vig.addColorStop(1, 'rgba(8,10,34,0.62)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, width, height);
    }
  }
  get label() { return this.phase.label; }
  get tint() { return this.phase.tint; }
  get glow() { return this.phase.glow; }
  get isNight() { return this.phase.id === 'night' || this.phase.id === 'midnight'; }
}
