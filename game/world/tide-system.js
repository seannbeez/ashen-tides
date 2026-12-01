// tide level + pool open/close
import { state } from '../core/game-state.js';
import { BIOME, TILE_SIZE, mulberry32 } from './world-generator.js';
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
  }
  levelFor(minutes) {
    const m = ((minutes % 1440) + 1440) % 1440;
    return (1 - Math.cos((2 * Math.PI * (m - 360)) / 1440)) / 2;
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
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        if (this.world.biomeAt(tx, ty) !== BIOME.SAND) continue;
        const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) =>
          this.world.biomeAt(tx + dx, ty + dy) === BIOME.SHALLOW_SEA);
        if (!near) continue;
        const s = camera.worldToScreen(tx * TILE_SIZE, ty * TILE_SIZE);
        ctx.fillRect(s.x, s.y, TILE_SIZE + 1, TILE_SIZE + 1);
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
