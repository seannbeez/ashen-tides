// gather nodes + decor + tide locks
import { BIOME, TILE_SIZE, WORLD_TILES, mulberry32 } from './world-generator.js';
import { state, emit } from '../core/game-state.js';
export const NODE_TYPES = Object.freeze({
  driftwood: { name: 'Driftwood', yield: 3, channel: 1.8, channelWithAxe: 0.8, respawn: 120 },
  'reed-fiber': { name: 'Reed Fiber', yield: 2, channel: 1.0, respawn: 90 },
  flint: { name: 'Flint', yield: 2, channel: 1.2, respawn: 120 },
  herb: { name: 'Medicinal Herb', yield: 2, channel: 1.0, respawn: 90 },
  seashell: { name: 'Seashell', yield: 2, channel: 0.8, respawn: 75 },
  glowmoss: { name: 'Glowmoss', yield: 2, channel: 1.2, respawn: 150 },
  'ancient-shard': { name: 'Ancient Shard', yield: 1, channel: 2.5, respawn: 300 },
  'iron-scrap': { name: 'Iron Scrap', yield: 2, channel: 1.5, respawn: 150 },
  'salt-crystal': { name: 'Salt Crystal', yield: 2, channel: 1.0, respawn: 120 },
  'crystal-core': { name: 'Crystal Core', yield: 1, channel: 2.0, respawn: 300 },
});
const SPAWN_PLAN = [
  { type: 'driftwood', biomes: [BIOME.SAND], count: 22 },
  { type: 'reed-fiber', biomes: [BIOME.SWAMP], count: 16 },
  { type: 'flint', biomes: [BIOME.ROCK, BIOME.SAND], count: 14 },
  { type: 'herb', biomes: [BIOME.FOREST], count: 12 },
  { type: 'seashell', biomes: [BIOME.SAND], count: 14, nearSea: true },
  { type: 'glowmoss', biomes: [BIOME.SWAMP], count: 8 },
  { type: 'ancient-shard', biomes: [BIOME.SAND, BIOME.FOREST], count: 3, nearBeacon: [120, 420] },
  { type: 'iron-scrap', biomes: [BIOME.SAND], count: 6, nearSea: true, tideLocked: true },
  { type: 'salt-crystal', biomes: [BIOME.SAND], count: 5, nearSea: true, tideLocked: true },
  { type: 'crystal-core', biomes: [BIOME.SAND], count: 3, nearSea: true, tideLocked: true },
];
export class Vegetation {
  constructor(world) {
    this.world = world;
    this.nodes = [];
    this._t = 0;
    this._spawn();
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
    const land = ['rock', 'bone', 'ruin', 'plank', 'shroom', 'shell', 'bush', 'flower', 'grass', 'log', 'fern'];
    const sea = ['coral', 'starfish', 'coral', 'shell'];
    const sand = ['shell', 'log', 'bone', 'pool', 'rock'];
    for (let i = 0; i < 420; i++) {
      const tx = Math.floor(drng() * N);
      const ty = Math.floor(drng() * N);
      const b = this.world.biomeAt(tx, ty);
      if (b === BIOME.DEEP_SEA) continue;
      const kinds = b === BIOME.SHALLOW_SEA ? sea : b === BIOME.SAND ? sand : land;
      this.decor.push({
        kind: kinds[Math.floor(drng() * kinds.length)],
        x: (tx + 0.5) * TILE_SIZE + (drng() - 0.5) * 20,
        y: (ty + 0.5) * TILE_SIZE + (drng() - 0.5) * 20,
        s: 0.7 + drng() * 0.7,
        r: drng() * Math.PI,
      });
    }
    this.wreck = null;
    for (let attempt = 0; attempt < 800 && !this.wreck; attempt++) {
      const tx = Math.floor(drng() * N);
      const ty = Math.floor(drng() * N);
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
      if (!camera.visible(d.x - 30, d.y - 30, 60, 60)) continue;
      const s = camera.worldToScreen(d.x, d.y);
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(d.r);
      ctx.scale(d.s, d.s);
      if (d.kind === 'rock') {
        ctx.fillStyle = '#8d93a3';
        ctx.beginPath();
        ctx.moveTo(-8, 4);
        ctx.lineTo(-3, -7);
        ctx.lineTo(6, -4);
        ctx.lineTo(8, 4);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#c8ccd8';
        ctx.beginPath();
        ctx.moveTo(-3, -7);
        ctx.lineTo(6, -4);
        ctx.lineTo(2, 0);
        ctx.closePath();
        ctx.fill();
      } else if (d.kind === 'bone') {
        ctx.strokeStyle = '#e8e0cc';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(-8, 3);
        ctx.lineTo(8, -3);
        ctx.stroke();
        ctx.fillStyle = '#e8e0cc';
        ctx.beginPath();
        ctx.arc(-8, 3, 3, 0, Math.PI * 2);
        ctx.arc(8, -3, 3, 0, Math.PI * 2);
        ctx.fill();
      } else if (d.kind === 'ruin') {
        ctx.fillStyle = '#7a7568';
        ctx.fillRect(-7, -8, 5, 12);
        ctx.fillRect(1, -11, 5, 15);
        ctx.fillStyle = '#9a9484';
        ctx.fillRect(-7, -8, 5, 3);
        ctx.fillRect(1, -11, 5, 3);
      } else if (d.kind === 'plank') {
        ctx.fillStyle = '#8a6a42';
        ctx.fillRect(-10, -2, 20, 4);
        ctx.fillStyle = '#b99a68';
        ctx.fillRect(-10, -2, 20, 1.5);
      } else if (d.kind === 'shroom') {
        ctx.fillStyle = '#e8e0cc';
        ctx.fillRect(-1, -2, 2, 6);
        ctx.fillStyle = '#c96a5a';
        ctx.beginPath();
        ctx.arc(0, -2, 5, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
      } else if (d.kind === 'bush') {
        ctx.fillStyle = '#2f7d46';
        ctx.beginPath();
        ctx.arc(-5, 0, 6, 0, Math.PI * 2);
        ctx.arc(4, -2, 7, 0, Math.PI * 2);
        ctx.arc(6, 3, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#4da85e';
        ctx.beginPath();
        ctx.arc(0, -3, 4, 0, Math.PI * 2);
        ctx.fill();
      } else if (d.kind === 'flower') {
        ctx.strokeStyle = '#2f7d46';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, 4);
        ctx.lineTo(0, -4);
        ctx.stroke();
        ctx.fillStyle = '#e86a9a';
        for (let k = 0; k < 5; k++) {
          const a = k / 5 * Math.PI * 2;
          ctx.beginPath();
          ctx.arc(Math.cos(a) * 4, -6 + Math.sin(a) * 4, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#ffe9a8';
        ctx.beginPath();
        ctx.arc(0, -6, 2, 0, Math.PI * 2);
        ctx.fill();
      } else if (d.kind === 'grass' || d.kind === 'fern') {
        ctx.strokeStyle = d.kind === 'fern' ? '#3f9e58' : '#7fb84e';
        ctx.lineWidth = 1.5;
        for (let k = -1; k <= 1; k++) {
          ctx.beginPath();
          ctx.moveTo(k * 4, 5);
          ctx.quadraticCurveTo(k * 5, -4, k * 8, -8 - Math.abs(k) * 2);
          ctx.stroke();
        }
      } else if (d.kind === 'log') {
        ctx.fillStyle = '#6e4a2a';
        ctx.beginPath();
        ctx.roundRect(-12, -3, 24, 6, 3);
        ctx.fill();
        ctx.fillStyle = '#8a6a42';
        ctx.beginPath();
        ctx.arc(11, 0, 3, 0, Math.PI * 2);
        ctx.fill();
      } else if (d.kind === 'coral') {
        ctx.strokeStyle = '#e87a8a';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(0, 5);
        ctx.lineTo(-2, -6);
        ctx.moveTo(0, 5);
        ctx.lineTo(4, -8);
        ctx.moveTo(-2, -6);
        ctx.lineTo(-7, -10);
        ctx.moveTo(4, -8);
        ctx.lineTo(9, -12);
        ctx.stroke();
      } else if (d.kind === 'starfish') {
        ctx.fillStyle = '#e8a04c';
        ctx.beginPath();
        for (let k = 0; k < 5; k++) {
          const a = k / 5 * Math.PI * 2 - Math.PI / 2;
          ctx.lineTo(Math.cos(a) * 7, Math.sin(a) * 7);
          ctx.lineTo(Math.cos(a + 0.63) * 3, Math.sin(a + 0.63) * 3);
        }
        ctx.closePath();
        ctx.fill();
      } else if (d.kind === 'pool') {
        ctx.fillStyle = 'rgba(38,140,170,0.85)';
        ctx.beginPath();
        ctx.ellipse(0, 0, 13, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(120,210,230,0.7)';
        ctx.beginPath();
        ctx.ellipse(-3, -1, 7, 3.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f2c9b8';
        ctx.beginPath();
        ctx.arc(6, 2, 2.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#f2c9b8';
        ctx.beginPath();
        ctx.arc(0, 0, 5, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
    if (this.wreck) {
      const w = camera.worldToScreen(this.wreck.x, this.wreck.y);
      if (camera.visible(this.wreck.x - 90, this.wreck.y - 60, 180, 120)) {
        ctx.fillStyle = 'rgba(8,24,16,0.35)';
        ctx.beginPath();
        ctx.ellipse(w.x, w.y + 14, 62, 14, -0.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.save();
        ctx.translate(w.x, w.y);
        ctx.rotate(-0.15);
        ctx.fillStyle = '#5a3d28';
        ctx.beginPath();
        ctx.moveTo(-58, 0);
        ctx.quadraticCurveTo(0, 22, 58, -4);
        ctx.lineTo(52, -16);
        ctx.quadraticCurveTo(0, 6, -52, -12);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#7a5a38';
        ctx.fillRect(-40, -12, 80, 5);
        ctx.strokeStyle = '#3a2418';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-6, -10);
        ctx.lineTo(-2, -52);
        ctx.stroke();
        ctx.fillStyle = 'rgba(232,224,204,0.85)';
        ctx.beginPath();
        ctx.moveTo(0, -50);
        ctx.lineTo(30, -30);
        ctx.lineTo(2, -28);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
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
      default:
        break;
    }
    if (dimmed) ctx.restore();
  }
}
