import { BIOME, TILE_SIZE, WORLD_TILES, mulberry32 } from './world-generator.js';
import { state, emit } from '../core/game-state.js';
import { NODE_TYPES, SPAWN_PLAN, DECOR_COUNT, DECOR_LAND, DECOR_SEA, DECOR_SAND, DECOR_CLUSTERS, PATCHES, LANDMARKS } from '../data/tables.min.js';
export { NODE_TYPES };
export class Vegetation {
  constructor(world) {
    this.world = world;
    this.nodes = [];
    this._t = 0;
    this._spawn();
  }
  setDecorRenderer(drawDecor, drawWreck) {
    this._drawDecor = drawDecor || null;
    this._drawWreck = drawWreck || null;
  }
  _spawn() {
    const rng = mulberry32(this.world.seed + 501);
    const N = WORLD_TILES;
    let id = 0;
    for (const plan of SPAWN_PLAN) {
      let placed = 0;
      for (let attempt = 0; attempt < 1500 && placed < plan.count; attempt++) {
        const tx = Math.floor(rng() * N);
        const ty = Math.floor(rng() * N);
        if (!plan.biomes.includes(this.world.biomeAt(tx, ty))) continue;
        if (plan.nearSea) {
          const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) =>
            this.world.biomeAt(tx + dx, ty + dy) === BIOME.SHALLOW_SEA);
          if (!near) continue;
        }
        const px = (tx + 0.5) * TILE_SIZE;
        const py = (ty + 0.5) * TILE_SIZE;
        const db = Math.hypot(px - this.world.beacon.x, py - this.world.beacon.y);
        const ds = Math.hypot(px - this.world.spawn.x, py - this.world.spawn.y);
        if (db < 90 || ds < 48) continue;
        if (plan.nearBeacon) {
          if (db < plan.nearBeacon[0] || db > plan.nearBeacon[1]) continue;
        }
        this.nodes.push({
          id: id++,
          type: plan.type,
          x: px + (rng() - 0.5) * 16,
          y: py + (rng() - 0.5) * 16,
          state: plan.tideLocked ? 'locked' : 'ready',
          tideLocked: !!plan.tideLocked,
          respawnIn: 0,
          wobble: rng() * Math.PI * 2,
        });
        placed++;
      }
    }
    this.decor = [];
    const drng = mulberry32(this.world.seed + 777);
    const pushDecor = (tx, ty, kind) => {
      const b = this.world.biomeAt(tx, ty);
      if (b === BIOME.DEEP_SEA) return;
      const kinds = kind ? [kind] : b === BIOME.SHALLOW_SEA ? DECOR_SEA : b === BIOME.SAND ? DECOR_SAND : DECOR_LAND;
      this.decor.push({
        kind: kinds[Math.floor(drng() * kinds.length)],
        x: (tx + 0.5) * TILE_SIZE + (drng() - 0.5) * 20,
        y: (ty + 0.5) * TILE_SIZE + (drng() - 0.5) * 20,
        s: 0.6 + drng() * 1.1,
        r: drng() * Math.PI,
      });
    };
    for (const [fx, fy, kind, r] of PATCHES) this.decor.push({ kind: 'patch-' + kind, x: fx * N * TILE_SIZE, y: fy * N * TILE_SIZE, s: r / 40, r: 0 });
    for (const [dx, dy, kind, s] of LANDMARKS) this.decor.push({ kind, x: this.world.beacon.x + dx, y: this.world.beacon.y + dy, s, r: 0 });
    for (let i = 0; i < DECOR_COUNT; i++) pushDecor(Math.floor(drng() * N), Math.floor(drng() * N));
    for (const [fx, fy, n, r, kind] of DECOR_CLUSTERS) {
      for (let k = 0; k < n; k++) {
        pushDecor(Math.floor(fx * N + (drng() - 0.5) * r), Math.floor(fy * N + (drng() - 0.5) * r), kind);
      }
    }
    this.wreck = null;
    for (let attempt = 0; attempt < 800 && !this.wreck; attempt++) {
      const ring = attempt < 500;
      const tx = ring ? Math.floor((this.world.beacon.x + (drng() - 0.5) * 1100) / TILE_SIZE) : Math.floor(drng() * N);
      const ty = ring ? Math.floor((this.world.beacon.y + (drng() - 0.5) * 1100) / TILE_SIZE) : Math.floor(drng() * N);
      if (this.world.biomeAt(tx, ty) !== BIOME.SAND) continue;
      const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) =>
        this.world.biomeAt(tx + dx, ty + dy) === BIOME.SHALLOW_SEA);
      if (!near) continue;
      this.wreck = { x: (tx + 0.5) * TILE_SIZE, y: (ty + 0.5) * TILE_SIZE };
    }
  }
  applyTideLock(isLow) {
    const locked = !isLow;
    if (this._tideWasLocked !== undefined && locked !== this._tideWasLocked) {
      emit(locked ? 'tide:closed' : 'tide:open', {});
    }
    this._tideWasLocked = locked;
    for (const n of this.nodes) {
      if (!n.tideLocked || n.state === 'gone') continue;
      n.state = isLow ? 'ready' : 'locked';
    }
  }
  addEventNodes(type, count) {
    const rng = mulberry32(this.world.seed + 2024 + this.nodes.length);
    let placed = 0;
    const cx = this.wreck ? this.wreck.x : this.world.beacon.x;
    const cy = this.wreck ? this.wreck.y : this.world.beacon.y;
    for (let attempt = 0; attempt < 60 && placed < count; attempt++) {
      const a = rng() * Math.PI * 2;
      const r = 40 + rng() * 160;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      const tx = Math.floor(x / TILE_SIZE);
      const ty = Math.floor(y / TILE_SIZE);
      if (this.world.biomeAt(tx, ty) !== BIOME.SAND) continue;
      this.nodes.push({
        id: this.nodes.length,
        type,
        x, y,
        state: 'ready',
        tideLocked: false,
        respawnIn: 0,
        wobble: rng() * Math.PI * 2,
      });
      placed++;
    }
    return placed;
  }
  respawnAll() {
    for (const n of this.nodes) {
      if (n.state === 'gone') { n.state = n.tideLocked ? 'locked' : 'ready'; n.respawnIn = 0; }
    }
  }
  reset() {
    for (const n of this.nodes) { n.state = 'ready'; n.respawnIn = 0; }
  }
  update(dt) {
    if (state.scene !== 'play' || state.frozen || state.uiOpen) return;
    this._t += dt;
    for (const n of this.nodes) {
      if (n.state === 'gone') {
        n.respawnIn -= dt;
        if (n.respawnIn <= 0) { n.state = 'ready'; n.respawnIn = 0; }
      }
    }
  }
  nearest(x, y, r) {
    let best = null;
    let bestD = r * r;
    for (const n of this.nodes) {
      if (n.state !== 'ready') continue;
      const dx = n.x - x;
      const dy = n.y - y;
      const d = dx * dx + dy * dy;
      if (d < bestD) { bestD = d; best = n; }
    }
    return best;
  }
  harvest(node) {
    if (!node || node.state !== 'ready') return 0;
    node.state = 'gone';
    node.respawnIn = NODE_TYPES[node.type].respawn;
    return NODE_TYPES[node.type].yield;
  }
  serialize() {
    return this.nodes.map((n) => ({ id: n.id, state: n.state, respawnIn: Math.round(n.respawnIn) }));
  }
  restore(data) {
    if (!Array.isArray(data)) return false;
    for (const saved of data) {
      const n = this.nodes[saved.id];
      if (!n) continue;
      n.state = saved.state === 'gone' ? 'gone' : 'ready';
      n.respawnIn = Math.max(0, saved.respawnIn | 0);
    }
    return true;
  }
  render(ctx, camera) {
    for (const d of this.decor) {
      if (!camera.visible(d.x - 40 * d.s, d.y - 40 * d.s, 80 * d.s, 80 * d.s)) continue;
      const s = camera.worldToScreen(d.x, d.y);
      if (this._drawDecor) this._drawDecor(ctx, d, s, this._t);
      else { ctx.fillStyle = '#7fb84e'; ctx.beginPath(); ctx.arc(s.x, s.y, 4, 0, Math.PI * 2); ctx.fill(); }
    }
    if (this.wreck && this._drawWreck) this._drawWreck(ctx, this.wreck, camera);
    for (const n of this.nodes) {
      if (!camera.visible(n.x - 40, n.y - 46, 80, 80)) continue;
      const s = camera.worldToScreen(n.x, n.y);
      ctx.fillStyle = 'rgba(8,24,16,0.30)';
      ctx.beginPath();
      ctx.ellipse(s.x, s.y + 6, 14, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      if (n.state === 'locked') {
        ctx.fillStyle = 'rgba(120,200,220,0.35)';
        ctx.beginPath();
        ctx.arc(s.x, s.y - 6, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(220,240,245,0.6)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(s.x, s.y - 6, 13, 0, Math.PI * 2);
        ctx.stroke();
        this._drawNode(ctx, s, n, true);
        continue;
      }
      if (n.state === 'gone') {
        ctx.strokeStyle = '#6fae5e';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y + 6);
        ctx.quadraticCurveTo(s.x - 2, s.y - 2, s.x - 5, s.y - 6);
        ctx.moveTo(s.x, s.y + 6);
        ctx.quadraticCurveTo(s.x + 2, s.y - 2, s.x + 5, s.y - 6);
        ctx.stroke();
        continue;
      }
      this._drawNode(ctx, s, n);
      const pulse = 0.45 + 0.3 * Math.sin(this._t * 3 + n.wobble);
      ctx.fillStyle = `rgba(255,196,110,${pulse.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y - 26, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(255,196,110,${(pulse * 0.5).toFixed(2)})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(s.x, s.y - 26, 7, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  _drawNode(ctx, s, n, dimmed = false) {
    if (dimmed) ctx.save(), ctx.globalAlpha = 0.45;
    switch (n.type) {
      case 'iron-scrap': {
        ctx.fillStyle = '#7a4a28';
        ctx.strokeStyle = '#4a2c16';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(s.x - 10, s.y + 6);
        ctx.lineTo(s.x - 6, s.y - 10);
        ctx.lineTo(s.x + 4, s.y - 12);
        ctx.lineTo(s.x + 10, s.y + 4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#c98a5a';
        ctx.beginPath();
        ctx.moveTo(s.x - 6, s.y - 10);
        ctx.lineTo(s.x + 4, s.y - 12);
        ctx.lineTo(s.x, s.y - 2);
        ctx.closePath();
        ctx.fill();
        break;
      }
      case 'salt-crystal': {
        ctx.fillStyle = '#f2f6f8';
        ctx.strokeStyle = '#b8c8d0';
        ctx.lineWidth = 1.2;
        for (const [dx, h] of [[-6, 10], [0, 16], [6, 9]]) {
          ctx.beginPath();
          ctx.moveTo(s.x + dx - 3, s.y + 4);
          ctx.lineTo(s.x + dx, s.y + 4 - h);
          ctx.lineTo(s.x + dx + 3, s.y + 4);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        break;
      }
      case 'crystal-core': {
        const core = ctx.createLinearGradient(s.x - 8, s.y - 18, s.x + 8, s.y + 6);
        core.addColorStop(0, '#fdf6d8');
        core.addColorStop(0.5, '#7fd8c9');
        core.addColorStop(1, '#2a7a8c');
        ctx.fillStyle = core;
        ctx.strokeStyle = '#d8f6ff';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y - 20);
        ctx.lineTo(s.x + 8, s.y - 4);
        ctx.lineTo(s.x + 4, s.y + 6);
        ctx.lineTo(s.x - 6, s.y + 6);
        ctx.lineTo(s.x - 8, s.y - 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.beginPath();
        ctx.arc(s.x, s.y - 6, 2.5, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'driftwood': {
        const g = ctx.createLinearGradient(s.x - 14, s.y - 8, s.x + 14, s.y + 4);
        g.addColorStop(0, '#e8d5a8');
        g.addColorStop(0.5, '#b99a68');
        g.addColorStop(1, '#7a5a38');
        ctx.strokeStyle = g;
        ctx.lineWidth = 7;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(s.x - 14, s.y + 2);
        ctx.quadraticCurveTo(s.x, s.y - 10, s.x + 14, s.y);
        ctx.stroke();
        ctx.strokeStyle = '#8a6a42';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(s.x - 10, s.y + 6);
        ctx.quadraticCurveTo(s.x + 2, s.y - 2, s.x + 12, s.y + 5);
        ctx.stroke();
        break;
      }
      case 'reed-fiber': {
        ctx.strokeStyle = '#7fb84e';
        ctx.lineWidth = 2.5;
        for (let k = -2; k <= 2; k++) {
          ctx.beginPath();
          ctx.moveTo(s.x + k * 4, s.y + 6);
          ctx.quadraticCurveTo(s.x + k * 6, s.y - 14, s.x + k * 8, s.y - 24 - Math.abs(k) * -2);
          ctx.stroke();
        }
        ctx.fillStyle = '#c9a86a';
        ctx.beginPath();
        ctx.ellipse(s.x, s.y - 24, 3, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'flint': {
        ctx.fillStyle = '#8d93a3';
        ctx.strokeStyle = '#565b68';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(s.x - 10, s.y + 6);
        ctx.lineTo(s.x - 4, s.y - 12);
        ctx.lineTo(s.x + 6, s.y - 8);
        ctx.lineTo(s.x + 11, s.y + 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#c8ccd8';
        ctx.beginPath();
        ctx.moveTo(s.x - 4, s.y - 12);
        ctx.lineTo(s.x + 6, s.y - 8);
        ctx.lineTo(s.x + 1, s.y - 2);
        ctx.closePath();
        ctx.fill();
        break;
      }
      case 'herb': {
        ctx.fillStyle = '#2f7d46';
        ctx.beginPath();
        ctx.ellipse(s.x - 6, s.y - 2, 8, 6, -0.4, 0, Math.PI * 2);
        ctx.ellipse(s.x + 6, s.y - 2, 8, 6, 0.4, 0, Math.PI * 2);
        ctx.ellipse(s.x, s.y - 8, 8, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e74c3c';
        for (const [bx, by] of [[-5, -6], [4, -10], [0, -3]]) {
          ctx.beginPath();
          ctx.arc(s.x + bx, s.y + by, 2.4, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }
      case 'seashell': {
        ctx.fillStyle = '#f2c9b8';
        ctx.strokeStyle = '#c98a7a';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(s.x, s.y - 2, 10, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#e8a898';
        ctx.beginPath();
        ctx.arc(s.x, s.y - 2, 6, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(s.x, s.y - 2, 3, Math.PI * 1.2, Math.PI * 1.8);
        ctx.stroke();
        break;
      }
      case 'glowmoss': {
        const glow = ctx.createRadialGradient(s.x, s.y - 8, 1, s.x, s.y - 8, 20);
        glow.addColorStop(0, 'rgba(94,200,232,0.55)');
        glow.addColorStop(1, 'rgba(94,200,232,0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(s.x, s.y - 8, 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#7fd8c9';
        ctx.beginPath();
        ctx.ellipse(s.x - 6, s.y, 8, 5, -0.3, 0, Math.PI * 2);
        ctx.ellipse(s.x + 6, s.y, 8, 5, 0.3, 0, Math.PI * 2);
        ctx.ellipse(s.x, s.y - 5, 8, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#d8f6ff';
        for (const [dx, dy] of [[-4, -6], [3, -9], [0, -2]]) {
          ctx.beginPath();
          ctx.arc(s.x + dx, s.y + dy, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }
      case 'ancient-shard': {
        const shard = ctx.createLinearGradient(s.x - 8, s.y - 18, s.x + 8, s.y + 6);
        shard.addColorStop(0, '#e8e0ff');
        shard.addColorStop(0.5, '#9b8fd4');
        shard.addColorStop(1, '#5d5490');
        ctx.fillStyle = shard;
        ctx.strokeStyle = '#d8d0f6';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y - 20);
        ctx.lineTo(s.x + 8, s.y - 4);
        ctx.lineTo(s.x + 4, s.y + 6);
        ctx.lineTo(s.x - 6, s.y + 6);
        ctx.lineTo(s.x - 8, s.y - 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.beginPath();
        ctx.moveTo(s.x, s.y - 20);
        ctx.lineTo(s.x + 3, s.y - 6);
        ctx.lineTo(s.x - 3, s.y - 6);
        ctx.closePath();
        ctx.fill();
        break;
      }
      case 'clay': {
        ctx.fillStyle = '#8a6a58';
        ctx.beginPath();
        ctx.ellipse(s.x, s.y + 2, 11, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#a8876e';
        ctx.beginPath();
        ctx.ellipse(s.x - 3, s.y - 2, 6, 4, -0.3, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'bone': {
        ctx.strokeStyle = '#e8e0cc';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(s.x - 10, s.y + 4);
        ctx.lineTo(s.x + 10, s.y - 4);
        ctx.stroke();
        ctx.fillStyle = '#e8e0cc';
        ctx.beginPath();
        ctx.arc(s.x - 10, s.y + 4, 3, 0, Math.PI * 2);
        ctx.arc(s.x + 10, s.y - 4, 3, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      default:
        break;
    }
    if (dimmed) ctx.restore();
  }
}
