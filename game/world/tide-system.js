import { state } from '../core/game-state.js';
import { BIOME, TILE_SIZE, mulberry32 } from './world-generator.js';
const th = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
export class TideSystem {
  constructor(world, vegetation) {
    this.world = world;
    this.vegetation = vegetation || null;
    this.level = 0.5; // 0 = low water, 1 = high water
    this._t = 0;
    const rng = mulberry32(world.seed + 414);
    this.pools = [];
    for (let attempt = 0; attempt < 400 && this.pools.length < 6; attempt++) {
      const tx = Math.floor(rng() * 128);
      const ty = Math.floor(rng() * 128);
      if (world.biomeAt(tx, ty) !== BIOME.SAND) continue;
      const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) =>
        world.biomeAt(tx + dx, ty + dy) === BIOME.SHALLOW_SEA);
      if (!near) continue;
      this.pools.push({ x: (tx + 0.5) * TILE_SIZE, y: (ty + 0.5) * TILE_SIZE, r: 26 + rng() * 18 });
    }
    this.posts = [];
    for (let attempt = 0; attempt < 400 && this.posts.length < 8; attempt++) {
      const tx = Math.floor(rng() * 128);
      const ty = Math.floor(rng() * 128);
      if (world.biomeAt(tx, ty) !== BIOME.SAND) continue;
      const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) =>
        world.biomeAt(tx + dx, ty + dy) === BIOME.SHALLOW_SEA);
      if (!near) continue;
      this.posts.push({ x: (tx + 0.5) * TILE_SIZE, y: (ty + 0.5) * TILE_SIZE, h: 26 + rng() * 16, lean: (rng() - 0.5) * 0.2 });
    }
    this.seaWreck = null;
    for (let attempt = 0; attempt < 800 && !this.seaWreck; attempt++) {
      const tx = Math.floor(rng() * 128);
      const ty = Math.floor(rng() * 128);
      if (world.biomeAt(tx, ty) !== BIOME.SHALLOW_SEA) continue;
      this.seaWreck = { x: (tx + 0.5) * TILE_SIZE, y: (ty + 0.5) * TILE_SIZE, rot: (rng() - 0.5) * 0.5 };
    }
  }
  levelFor(minutes) {
    const m = ((minutes % 1440) + 1440) % 1440;
    let level = (1 - Math.cos((2 * Math.PI * (m - 360)) / 1440)) / 2;
    if (state.mode === 'endless') {
      const tideLvl = state.metaLevel ? state.metaLevel('tide') : 0;
      const floor = Math.min(0.5, (state.day - 1) * 0.06 * (1 - 0.15 * tideLvl));
      level = Math.max(level, floor);
    }
    return level;
  }
  get isLow() { return this.level < 0.35; }
  update(dt) {
    if (state.scene !== 'play' || state.frozen || state.uiOpen) return;
    this._t += dt;
    this.level = this.levelFor(state.clockMinutes);
    state.tideLevel = this.level;
    if (this.vegetation) this.vegetation.applyTideLock(this.isLow);
  }
  render(ctx, camera) {
    const w = camera.width || 1280;
    const h = camera.height || 720;
    const x0 = Math.max(0, Math.floor(camera.x / TILE_SIZE) - 1);
    const y0 = Math.max(0, Math.floor(camera.y / TILE_SIZE) - 1);
    const x1 = Math.min(127, x0 + Math.ceil(w / TILE_SIZE) + 2);
    const y1 = Math.min(127, y0 + Math.ceil(h / TILE_SIZE) + 2);
    const wash = 0.10 + this.level * 0.34;
    ctx.fillStyle = `rgba(27,127,142,${wash.toFixed(2)})`;
    const foamA = 0.3 + 0.2 * Math.sin(this._t * 1.4);
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        if (this.world.biomeAt(tx, ty) !== BIOME.SAND) continue;
        const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) =>
          this.world.biomeAt(tx + dx, ty + dy) === BIOME.SHALLOW_SEA);
        if (!near) continue;
        const s = camera.worldToScreen(tx * TILE_SIZE, ty * TILE_SIZE);
            ctx.beginPath();
        ctx.ellipse(s.x + 16 + (th(tx, ty) - 0.5) * 8, s.y + 16 + (th(tx, ty + 9) - 0.5) * 8,
          20 + th(tx + 3, ty) * 7, 17 + th(tx, ty + 4) * 6, 0, 0, Math.PI * 2);
        ctx.fill();
              for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = tx + dx, ny = ty + dy;
          if (nx < 0 || ny < 0 || nx > 127 || ny > 127) continue;
          if (this.world.biomeAt(nx, ny) !== BIOME.SAND) continue;
          const dry = ![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([ax, ay]) =>
            this.world.biomeAt(nx + ax, ny + ay) === BIOME.SHALLOW_SEA);
          if (!dry) continue;
          ctx.strokeStyle = `rgba(255,252,240,${foamA.toFixed(2)})`;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          if (dx !== 0) {
            const ex = dx > 0 ? s.x + 31 : s.x + 1;
            ctx.moveTo(ex, s.y + 3);
            ctx.quadraticCurveTo(ex + (dx > 0 ? 3 : -3), s.y + 16, ex, s.y + 29);
          } else {
            const ey = dy > 0 ? s.y + 31 : s.y + 1;
            ctx.moveTo(s.x + 3, ey);
            ctx.quadraticCurveTo(s.x + 16, ey + (dy > 0 ? 3 : -3), s.x + 29, ey);
          }
          ctx.stroke();
        }
      }
    }
    for (const p of this.posts) {
      const s = camera.worldToScreen(p.x, p.y);
      if (!camera.visible(p.x - 40, p.y - 60, 80, 90)) continue;
      if (this.isLow) {
        ctx.fillStyle = 'rgba(8,24,16,0.3)';
        ctx.beginPath();
        ctx.ellipse(s.x, s.y + 4, 10, 3.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(p.lean);
        ctx.fillStyle = '#5a3d28';
        ctx.fillRect(-3, -p.h, 6, p.h + 4);
        ctx.fillStyle = '#7a5a38';
        ctx.fillRect(-3, -p.h, 6, 4);
        ctx.fillStyle = '#c8ccd8';
        ctx.beginPath();
        ctx.arc(-1, -p.h + 8, 1.4, 0, Math.PI * 2);
        ctx.arc(2, -p.h + 14, 1.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        ctx.strokeStyle = 'rgba(220,240,245,0.5)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(s.x, s.y, 10 + Math.sin(this._t * 1.5 + p.x) * 2, 4, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#7a5a38';
        ctx.fillRect(s.x - 3, s.y - 7, 6, 8);
      }
    }
      if (this.seaWreck) {
      const w = this.seaWreck;
      const s = camera.worldToScreen(w.x, w.y);
      if (camera.visible(w.x - 90, w.y - 60, 180, 120)) {
        ctx.fillStyle = 'rgba(255,252,240,0.35)';
        ctx.beginPath();
        ctx.ellipse(s.x, s.y + 10, 66, 12, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(w.rot);
        ctx.fillStyle = 'rgba(8,24,16,0.35)';
        ctx.beginPath();
        ctx.ellipse(0, 16, 60, 12, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#4a2c16';
        ctx.beginPath();
        ctx.moveTo(-56, 2);
        ctx.quadraticCurveTo(0, 22, 56, -2);
        ctx.lineTo(50, -14);
        ctx.quadraticCurveTo(0, 6, -50, -10);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#2c1a0c';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-4, -8);
        ctx.lineTo(2, -46);
        ctx.stroke();
        ctx.fillStyle = 'rgba(232,224,204,0.7)';
        ctx.beginPath();
        ctx.moveTo(1, -44);
        ctx.lineTo(24, -26);
        ctx.lineTo(3, -24);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
    if (this.isLow) {
      const shimmer = 0.5 + 0.2 * Math.sin(this._t * 2);
      for (const p of this.pools) {
        const s = camera.worldToScreen(p.x, p.y);
        if (!camera.visible(p.x - 60, p.y - 60, 120, 120)) continue;
        const g = ctx.createRadialGradient(s.x, s.y, 2, s.x, s.y, p.r);
        g.addColorStop(0, `rgba(120,200,220,${(0.55 * shimmer).toFixed(2)})`);
        g.addColorStop(1, 'rgba(27,127,142,0.15)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(s.x, s.y, p.r, p.r * 0.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(220,240,245,0.5)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(s.x, s.y, p.r * 0.7, p.r * 0.42, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }
}
