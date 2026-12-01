import { state, emit } from '../core/game-state.js';
import { mulberry32 } from './world-generator.js';
import { WEATHER_KINDS } from '../data/tables.min.js';
function forecastFor(seed, day) {
  const rng = mulberry32(seed + day * 31 + 7);
  const windows = [];
  if (rng() < 0.45) return windows;
  const start = 360 + Math.floor(rng() * 600);
  const dur = 120 + Math.floor(rng() * 180);
  const r = rng();
  const kind = r < 0.4 ? WEATHER_KINDS.RAIN : r < 0.7 ? WEATHER_KINDS.FOG : WEATHER_KINDS.STORM;
  windows.push({ start, end: Math.min(1439, start + dur), kind });
  if (rng() < 0.3) {
    const s2 = Math.min(1439, start + dur + 60 + Math.floor(rng() * 120));
    const kind2 = rng() < 0.5 ? WEATHER_KINDS.RAIN : WEATHER_KINDS.FOG;
    windows.push({ start: s2, end: Math.min(1439, s2 + 90), kind: kind2 });
  }
  return windows;
}
export class Weather {
  constructor(world) {
    this.world = world;
    this.current = WEATHER_KINDS.CLEAR;
    this._day = state.day;
    this._windows = forecastFor(world.seed, state.day);
    this._override = null;
    this._flash = 0; // lightning flash alpha (0..1)
    this._flashT = 0;
    this._t = 0;
    const rng = mulberry32(world.seed + 913);
    this._drops = [];
    for (let i = 0; i < 130; i++) {
      this._drops.push({
        x: rng(), y: rng(), len: 10 + rng() * 14, sp: 620 + rng() * 260,
      });
    }
    this._blobs = [];
    for (let i = 0; i < 9; i++) {
      this._blobs.push({
        x: rng(), y: 0.15 + rng() * 0.7, rx: 220 + rng() * 260,
        ry: 60 + rng() * 90, sp: (rng() - 0.5) * 14, a: 0.10 + rng() * 0.08,
      });
    }
    this._bolt = null;
    this._motes = [];
    for (let i = 0; i < 56; i++) {
      this._motes.push({
        x: rng(), y: rng(), ph: rng() * 9, sp: 0.3 + rng() * 0.7,
        k: i < 28 ? 0 : i < 40 ? 1 : 2,
      });
    }
  }
  setWeather(kind) {
    this._override = kind || null;
    if (kind) this._apply(kind);
  }
  reset() {
    this._override = null;
    this._flash = 0;
    this._flashT = 0;
    this._day = state.day;
    this._windows = forecastFor(this.world.seed, state.day);
    this._apply(this._scheduleFor(state.clockMinutes));
  }
  clearOverride() { this._override = null; }
  _apply(kind) {
    if (kind === this.current) return;
    this.current = kind;
    state.weather = kind;
    emit('weather:change', { kind });
  }
  _scheduleFor(minutes) {
    for (const w of this._windows) {
      if (minutes >= w.start && minutes < w.end) return w.kind;
    }
    return WEATHER_KINDS.CLEAR;
  }
  update(dt) {
    if (state.scene !== 'play' || state.frozen || state.uiOpen) return;
    this._t += dt;
    if (state.day !== this._day) {
      this._day = state.day;
      this._windows = forecastFor(this.world.seed, state.day);
    }
    if (!this._override) this._apply(this._scheduleFor(state.clockMinutes));
    if (this.current === WEATHER_KINDS.STORM) {
      this._flashT -= dt;
      if (this._flashT <= 0) {
        this._flash = (state.settings && state.settings.reduceFlash) ? 0.15 : 0.55;
        this._flashT = 4 + Math.random() * 5;
        const bx = 0.15 + Math.random() * 0.7;
        this._bolt = [[bx, 0]];
        let px = bx;
        for (let k = 1; k <= 7; k++) {
          px += (Math.random() - 0.5) * 0.12;
          this._bolt.push([px, k / 7 * 0.55]);
        }
      }
    }
    if (this._flash > 0) this._flash = Math.max(0, this._flash - dt * 1.4);
    if (this._flash <= 0) this._bolt = null;
    for (const m of this._motes) {
      if (m.k === 0) {
        m.x += Math.sin(this._t * 0.4 + m.ph) * 0.00012 * m.sp;
        m.y += Math.cos(this._t * 0.3 + m.ph) * 0.0001 * m.sp;
      } else if (m.k === 1) {
        m.x += 0.00004 * m.sp;
        if (m.x > 1.05) m.x = -0.05;
      } else {
        m.y += 0.00022 * m.sp;
        m.x += Math.sin(this._t * 1.2 + m.ph) * 0.00025;
        if (m.y > 1.05) { m.y = -0.05; m.x = Math.random(); }
      }
    }
    if (this.current === WEATHER_KINDS.RAIN || this.current === WEATHER_KINDS.STORM) {
      for (const d of this._drops) {
        d.y += (d.sp * dt) / 720;
        if (d.y > 1.05) { d.y = -0.05; d.x = Math.random(); }
      }
    }
    if (this.current === WEATHER_KINDS.FOG) {
      for (const b of this._blobs) {
        b.x += (b.sp * dt) / 1280;
        if (b.x > 1.3) b.x = -0.3;
        if (b.x < -0.3) b.x = 1.3;
      }
    }
  }
  isRaining() { return this.current === WEATHER_KINDS.RAIN || this.current === WEATHER_KINDS.STORM; }
  tempDrain() {
    if (this.current === WEATHER_KINDS.RAIN) return 0.5;
    if (this.current === WEATHER_KINDS.STORM) return 0.8;
    if (this.current === WEATHER_KINDS.FOG) return 0.1;
    return 0;
  }
  detectFactor() { return this.current === WEATHER_KINDS.FOG ? 0.6 : 1; }
  spawnFactor() { return this.current === WEATHER_KINDS.STORM ? 1.6 : 1; }
  flash() { this._flash = (state.settings && state.settings.reduceFlash) ? 0.15 : 0.7; }
  render(ctx, camera, width, height) {
    const m = state.clockMinutes;
    const night = m >= 1200 || m < 300;
    const day = m >= 480 && m < 1020;
    for (const p of this._motes) {
      if (p.k === 0 && (!night || this.current === WEATHER_KINDS.RAIN || this.current === WEATHER_KINDS.STORM)) continue;
      if (p.k === 1 && !day) continue;
      if (p.k === 2 && this.isRaining()) continue; // embers/leaves wash out in rain — skip the arcs
      const x = p.x * width, y = p.y * height;
      if (p.k === 0) {
        const tw = 0.35 + 0.4 * Math.abs(Math.sin(this._t * 2 + p.ph));
        ctx.fillStyle = `rgba(190,255,140,${(tw * 0.5).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(x, y, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(220,255,170,${tw.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(x, y, 1.8, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.k === 1) {
        ctx.fillStyle = 'rgba(255,240,200,0.25)';
        ctx.beginPath();
        ctx.arc(x, y, 1.2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = p.ph > 4.5 ? 'rgba(200,150,60,0.7)' : 'rgba(90,160,80,0.7)';
        ctx.beginPath();
        ctx.ellipse(x, y, 3.5, 1.8, Math.sin(this._t + p.ph) * 0.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (this.current === WEATHER_KINDS.CLEAR) return;
    if (this.current === WEATHER_KINDS.RAIN || this.current === WEATHER_KINDS.STORM) {
      ctx.strokeStyle = this.current === WEATHER_KINDS.STORM
        ? 'rgba(174,194,224,0.55)' : 'rgba(150,190,220,0.5)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (const d of this._drops) {
        const x = d.x * width;
        const y = d.y * height;
        ctx.moveTo(x, y);
        ctx.lineTo(x - 3, y + d.len);
      }
      ctx.stroke();
      ctx.fillStyle = 'rgba(10,20,40,0.10)';
      ctx.fillRect(0, 0, width, height);
    }
    if (this.current === WEATHER_KINDS.FOG) {
      for (const b of this._blobs) {
        const g = ctx.createRadialGradient(
          b.x * width, b.y * height, 4, b.x * width, b.y * height, b.rx);
        g.addColorStop(0, `rgba(200,210,220,${b.a})`);
        g.addColorStop(1, 'rgba(200,210,220,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(b.x * width, b.y * height, b.rx, b.ry, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(190,200,212,0.10)';
      ctx.fillRect(0, 0, width, height);
    }
    if (this._flash > 0) {
      ctx.fillStyle = `rgba(230,240,255,${this._flash.toFixed(2)})`;
      ctx.fillRect(0, 0, width, height);
    }
    if (this._bolt && this._flash > 0.2) {
      ctx.lineJoin = 'round';
      ctx.strokeStyle = `rgba(190,210,255,${(this._flash * 0.5).toFixed(2)})`;
      ctx.lineWidth = 7;
      ctx.beginPath();
      this._bolt.forEach(([bx, by], k) => k === 0 ? ctx.moveTo(bx * width, by * height) : ctx.lineTo(bx * width, by * height));
      ctx.stroke();
      ctx.strokeStyle = `rgba(255,255,255,${this._flash.toFixed(2)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      this._bolt.forEach(([bx, by], k) => k === 0 ? ctx.moveTo(bx * width, by * height) : ctx.lineTo(bx * width, by * height));
      ctx.stroke();
    }
  }
}
