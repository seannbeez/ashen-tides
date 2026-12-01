// corruption zone + cleanse
import { state, addLog, emit } from '../core/game-state.js';
import { BIOME, TILE_SIZE, mulberry32 } from './world-generator.js';
export const CORRUPTION_RADIUS = 260;
export class Corruption {
  constructor(world, inventory, input, hud) {
    this.world = world;
    this.inventory = inventory;
    this.input = input;
    this.hud = hud || null;
    this.cleansed = false;
    this._t = 0;
    const rng = mulberry32(world.seed + 99);
    let best = null;
    for (let attempt = 0; attempt < 500; attempt++) {
      const tx = Math.floor(rng() * 128);
      const ty = Math.floor(rng() * 128);
      if (world.biomeAt(tx, ty) !== BIOME.SWAMP) continue;
      const x = (tx + 0.5) * TILE_SIZE;
      const y = (ty + 0.5) * TILE_SIZE;
      const db = Math.hypot(x - world.beacon.x, y - world.beacon.y);
      const ds = Math.hypot(x - world.spawn.x, y - world.spawn.y);
      if (db < 500 || ds < 400) continue;
      best = { x, y };
      break;
    }
    this.heart = best || { x: world.beacon.x + 800, y: world.beacon.y + 600 };
    this.blotches = [];
    for (let i = 0; i < 14; i++) {
      const a = rng() * Math.PI * 2;
      const r = rng() * CORRUPTION_RADIUS * 0.85;
      this.blotches.push({
        dx: Math.cos(a) * r, dy: Math.sin(a) * r,
        rx: 30 + rng() * 70, ry: 20 + rng() * 44,
      });
    }
  }
  reset() {
    this.cleansed = false;
  }
  boostAt(x, y) {
    if (this.cleansed) return 1;
    return Math.hypot(x - this.heart.x, y - this.heart.y) < CORRUPTION_RADIUS ? 2 : 1;
  }
  inside(x, y) {
    return !this.cleansed && Math.hypot(x - this.heart.x, y - this.heart.y) < CORRUPTION_RADIUS;
  }
  update(dt, player) {
    if (state.scene !== 'play' || state.frozen || state.uiOpen) return;
    this._t += dt;
    if (this.cleansed) return;
    const d = Math.hypot(player.x - this.heart.x, player.y - this.heart.y);
    if (d < 90) {
      if (this.hud) this.hud.setPrompt('E — Cleanse the corruption (1 Glowmoss)');
      if (this.input && this.input.wasPressed('interact') && this.inventory.count('glowmoss') >= 1) {
        this.inventory.removeItem('glowmoss', 1);
        this.cleansed = true;
        addLog('The corruption lifts — the swamp breathes again.');
        emit('corruption:cleansed', {});
      }
    }
  }
  render(ctx, camera) {
    if (this.cleansed) return;
    const s = camera.worldToScreen(this.heart.x, this.heart.y);
    if (!camera.visible(this.heart.x - 320, this.heart.y - 320, 640, 640)) return;
    const pulse = 0.5 + 0.15 * Math.sin(this._t * 1.5);
    for (const b of this.blotches) {
      const g = ctx.createRadialGradient(
        s.x + b.dx, s.y + b.dy, 4, s.x + b.dx, s.y + b.dy, b.rx);
      g.addColorStop(0, `rgba(88,28,120,${(0.5 * pulse).toFixed(2)})`);
      g.addColorStop(1, 'rgba(88,28,120,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(s.x + b.dx, s.y + b.dy, b.rx, b.ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    const hg = ctx.createRadialGradient(s.x, s.y - 10, 2, s.x, s.y - 10, 46);
    hg.addColorStop(0, `rgba(190,120,255,${(0.8 * pulse).toFixed(2)})`);
    hg.addColorStop(1, 'rgba(120,40,180,0)');
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.arc(s.x, s.y - 10, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(230,200,255,${pulse.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y - 10, 6, 0, Math.PI * 2);
    ctx.fill();
  }
}
