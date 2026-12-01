// light-follower: drains campfire fuel
import { TILE_SIZE } from '../world/world-generator.js';
export const WISP_RADIUS = 10;
let NEXT_ID = 5000;
export class Wisp {
  constructor(world, x, y) {
    this.id = NEXT_ID++;
    this.type = 'wisp';
    this.world = world;
    this.x = x;
    this.y = y;
    this.prevX = x;
    this.prevY = y;
    this.maxHp = 20;
    this.hp = 20;
    this.state = 'drift';
    this.stateTime = 0;
    this.tx = x;
    this.ty = y;
    this.walkPhase = Math.random() * Math.PI * 2;
    this.scale = 1.63; // sprite +25% (Tahap 5B) — readable at 300px
    this.flash = 0;
    this.kx = 0;
    this.ky = 0;
    this._despawn = 0;
    this._dead = false;
    this._feedTarget = null;
    this._wait = 0;
  }
  get dead() { return this._dead; }
  get despawning() { return this._despawn > 0; }
  beginDespawn() {
    if (this._despawn <= 0) this._despawn = 1.5;
  }
  takeHit(dmg, fx, fy) {
    if (this._dead) return false;
    this.hp -= dmg;
    this.flash = 0.16;
    const dx = this.x - fx;
    const dy = this.y - fy;
    const d = Math.hypot(dx, dy) || 1;
    this.kx += (dx / d) * 320;
    this.ky += (dy / d) * 320;
    if (this.hp <= 0) {
      this.hp = 0;
      this.state = 'dying';
      this.stateTime = 0;
      return true;
    }
    this.state = 'flee';
    this.stateTime = 0;
    return false;
  }
  _moveToward(tx, ty, speed, dt) {
    const dx = tx - this.x;
    const dy = ty - this.y;
    const d = Math.hypot(dx, dy);
    if (d < 4) return 0;
    const vx = (dx / d) * speed;
    const vy = (dy / d) * speed;
    const nx = this.x + vx * dt;
    const ny = this.y + vy * dt;
    this.x = nx;
    this.y = ny;
    this.walkPhase += dt * (speed / 12);
    return d;
  }
  _setState(s) {
    if (this.state === s) return;
    this.state = s;
    this.stateTime = 0;
  }
  _nearestLight(ctx) {
    if (!ctx.lights) return null;
    const lights = ctx.lights();
    let best = null;
    let bestD = Infinity;
    for (const l of lights) {
      const d = Math.hypot(l.x - this.x, l.y - this.y);
      if (d < bestD) { bestD = d; best = l; }
    }
    return best;
  }
  update(dt, ctx) {
    this.prevX = this.x;
    this.prevY = this.y;
    this.stateTime += dt;
    if (this.flash > 0) this.flash -= dt;
    if (this.kx !== 0 || this.ky !== 0) {
      const decay = Math.exp(-6 * dt);
      this.kx *= decay;
      this.ky *= decay;
      this.x += this.kx * dt;
      this.y += this.ky * dt;
      if (Math.abs(this.kx) < 2) this.kx = 0;
      if (Math.abs(this.ky) < 2) this.ky = 0;
    }
    if (this._despawn > 0) {
      this._despawn -= dt;
      if (this._despawn <= 0) this._dead = true;
      return;
    }
    if (this.state === 'dying') {
      if (this.stateTime > 0.4) this._dead = true;
      return;
    }
    const light = this._nearestLight(ctx);
    switch (this.state) {
      case 'drift': {
        if (!light) {
          if (this._wait > 0) { this._wait -= dt; break; }
          const d = this._moveToward(this.tx, this.ty, 40, dt);
          if (d === 0) {
            this._wait = 1 + Math.random() * 2;
            const a = Math.random() * Math.PI * 2;
            this.tx = this.x + Math.cos(a) * 120;
            this.ty = this.y + Math.sin(a) * 120;
          }
          break;
        }
        const d = Math.hypot(light.x - this.x, light.y - this.y);
        if (light.kind === 'campfire' && d < 120) {
          this._feedTarget = light;
          this._setState('feed');
          break;
        }
        this._moveToward(light.x, light.y, 85, dt);
        break;
      }
      case 'feed': {
        if (!this._feedTarget || this._feedTarget.fuel <= 0) {
          this._feedTarget = null;
          this._setState('drift');
          break;
        }
        const d = Math.hypot(this._feedTarget.x - this.x, this._feedTarget.y - this.y);
        if (d > 130) { this._feedTarget = null; this._setState('drift'); break; }
        this._moveToward(this._feedTarget.x, this._feedTarget.y - 20, 60, dt);
        if (ctx.drainFire) ctx.drainFire(this._feedTarget, 0.66, dt);
        break;
      }
      case 'flee': {
        const p = ctx.player;
        const dx = this.x - p.x;
        const dy = this.y - p.y;
        const d = Math.hypot(dx, dy) || 1;
        this._moveToward(this.x + (dx / d) * 120, this.y + (dy / d) * 120, 200, dt);
        if (this.stateTime > 1.5) this._setState('drift');
        break;
      }
      default:
        break;
    }
  }
  render(ctx, camera, alpha) {
    const ix = this.prevX + (this.x - this.prevX) * alpha;
    const iy = this.prevY + (this.y - this.prevY) * alpha;
    const s = camera.worldToScreen(ix, iy);
    if (!camera.visible(ix - 60, iy - 70, 120, 120)) return;
    let fade = 1;
    if (this._despawn > 0) fade = Math.max(0, this._despawn / 1.5);
    if (this.state === 'dying') fade = Math.max(0, 1 - this.stateTime / 0.4);
    const flicker = 0.75 + 0.25 * Math.sin(this.walkPhase * 3 + this.id);
    ctx.save();
    ctx.save(); ctx.translate(s.x, s.y); ctx.scale(this.scale, this.scale); ctx.translate(-s.x, -s.y);
    ctx.globalAlpha = fade * flicker;
    ctx.strokeStyle = 'rgba(94,200,232,0.5)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.quadraticCurveTo(s.x - 10, s.y + 10, s.x - 16, s.y + 22);
    ctx.stroke();
    const g = ctx.createRadialGradient(s.x, s.y - 4, 1, s.x, s.y - 4, 18);
    g.addColorStop(0, 'rgba(220,245,255,0.95)');
    g.addColorStop(0.4, 'rgba(94,200,232,0.7)');
    g.addColorStop(1, 'rgba(94,200,232,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(s.x, s.y - 4, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(s.x, s.y - 4, 3.5, 0, Math.PI * 2);
    ctx.fill();
    if (this.flash > 0) {
      ctx.globalAlpha = fade * Math.min(1, this.flash / 0.16) * 0.7;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(s.x, s.y - 4, 12, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.restore();
  }
  renderGlow(ctx, camera, alpha) {
    const ix = this.prevX + (this.x - this.prevX) * alpha;
    const iy = this.prevY + (this.y - this.prevY) * alpha;
    const s = camera.worldToScreen(ix, iy);
    if (!camera.visible(ix - 60, iy - 70, 120, 120)) return;
    if (this.hp < this.maxHp && this.state !== 'dying') {
      ctx.fillStyle = 'rgba(10,20,34,0.7)';
      ctx.fillRect(s.x - 14, s.y - 36, 28, 4);
      ctx.fillStyle = '#5ec8e8';
      ctx.fillRect(s.x - 13, s.y - 27, 26 * (this.hp / this.maxHp), 2);
    }
  }
}
