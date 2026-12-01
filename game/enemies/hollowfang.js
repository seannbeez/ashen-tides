import { TILE_SIZE } from '../world/world-generator.js';
export const HOLLOWFANG_RADIUS = 13;
let _body = null;
function _bodySprite() {
  if (_body) return _body;
  const c = document.createElement('canvas');
  c.width = 48; c.height = 42;
  const g = c.getContext('2d');
  const b = g.createLinearGradient(6, 4, 42, 34);
  b.addColorStop(0, '#cfc9dd'); b.addColorStop(0.55, '#9b94b5'); b.addColorStop(1, '#6e6a85');
  g.fillStyle = b; g.strokeStyle = 'rgba(30,26,48,0.55)'; g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(6, 32); g.quadraticCurveTo(4, 12, 18, 8); g.quadraticCurveTo(32, 4, 40, 18);
  g.quadraticCurveTo(44, 28, 36, 34); g.quadraticCurveTo(24, 38, 6, 32);
  g.fill(); g.stroke();
  g.fillStyle = 'rgba(58,52,84,0.75)';
  g.beginPath();
  g.ellipse(16, 12, 7, 4, -0.4, 0, Math.PI * 2);
  g.ellipse(30, 14, 5, 3.5, 0.3, 0, Math.PI * 2);
  g.fill();
  return (_body = c);
}
export function hollowfangStats(day) {
  return {
    hp: 50 + day * 8,
    damage: 9 + day,
    chaseSpeed: 165 + Math.min(25, day * 2),
  };
}
let NEXT_ID = 1;
export class Hollowfang {
  constructor(world, x, y, day = 1) {
    this.id = NEXT_ID++;
    this.world = world;
    this.x = x;
    this.y = y;
    this.prevX = x;
    this.prevY = y;
    this.homeX = x;
    this.homeY = y;
    const s = hollowfangStats(day);
    this.maxHp = s.hp;
    this.hp = s.hp;
    this.damage = s.damage;
    this.chaseSpeed = s.chaseSpeed;
    this.state = 'patrol';
    this.stateTime = 0;
    this.tx = x; // patrol / investigate target
    this.ty = y;
    this.facing = 1;
    this.walkPhase = Math.random() * Math.PI * 2;
    this.scale = 1.56; // sprite +25% (Tahap 5B) — readable at 300px
    this.flash = 0; // hit flash timer
    this.kx = 0; // knockback impulse
    this.ky = 0;
    this.attackCd = 0;
    this._struck = false;
    this._wait = 0; // patrol waypoint pause
    this._despawn = 0; // dawn fade-out timer (0 = not despawning)
    this._dead = false;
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
    this.kx += (dx / d) * 260;
    this.ky += (dy / d) * 260;
    if (this.hp <= 0) {
      this.hp = 0;
      this.state = 'dying';
      this.stateTime = 0;
      return true;
    }
    if (this.state === 'patrol' || this.state === 'investigate') {
      this.state = 'detect';
      this.stateTime = 0;
    }
    return false;
  }
  _collides(nx, ny) {
    const r = HOLLOWFANG_RADIUS * 0.7;
    const corners = [
      [nx - r, ny - r], [nx + r, ny - r],
      [nx - r, ny + r], [nx + r, ny + r],
    ];
    for (const [cx, cy] of corners) {
      const tx = Math.floor(cx / TILE_SIZE);
      const ty = Math.floor(cy / TILE_SIZE);
      if (!this.world.walkable(tx, ty)) return true;
    }
    return false;
  }
  _moveToward(tx, ty, speed, dt) {
    const dx = tx - this.x;
    const dy = ty - this.y;
    const d = Math.hypot(dx, dy);
    if (d < 4) return 0;
    const vx = (dx / d) * speed;
    const vy = (dy / d) * speed;
    this.facing = vx !== 0 ? Math.sign(vx) : this.facing;
    const nx = this.x + vx * dt;
    const ny = this.y + vy * dt;
    if (!this._collides(nx, this.y)) this.x = nx;
    if (!this._collides(this.x, ny)) this.y = ny;
    this.walkPhase += dt * (speed / 14);
    return d;
  }
  _rememberFire(light) {
    this._fleeX = light.x;
    this._fleeY = light.y;
    this._fleeR = light.r;
  }
  _setState(s) {
    if (this.state === s) return;
    this.state = s;
    this.stateTime = 0;
  }
  update(dt, ctx) {
    this.prevX = this.x;
    this.prevY = this.y;
    this.stateTime += dt;
    if (this.flash > 0) this.flash -= dt;
    if (this.attackCd > 0) this.attackCd -= dt;
    if (this.kx !== 0 || this.ky !== 0) {
      const decay = Math.exp(-6 * dt);
      this.kx *= decay;
      this.ky *= decay;
      const nx = this.x + this.kx * dt;
      const ny = this.y + this.ky * dt;
      if (!this._collides(nx, this.y)) this.x = nx;
      if (!this._collides(this.x, ny)) this.y = ny;
      if (Math.abs(this.kx) < 2) this.kx = 0;
      if (Math.abs(this.ky) < 2) this.ky = 0;
    }
    if (this._despawn > 0) {
      this._despawn -= dt;
      if (this._despawn <= 0) this._dead = true;
      return;
    }
    if (this.state === 'dying') {
      if (this.stateTime > 0.5) this._dead = true;
      return;
    }
    const p = ctx.player;
    const dx = p.x - this.x;
    const dy = p.y - this.y;
    const distP = Math.hypot(dx, dy);
    const light = ctx.lightAt ? ctx.lightAt(this.x, this.y) : null;
    const lightDist = light ? Math.hypot(light.x - this.x, light.y - this.y) : Infinity;
    const detectRange = ctx.detectRange || 260;
    switch (this.state) {
      case 'patrol': {
        if (ctx.noise) {
          const nd = Math.hypot(ctx.noise.x - this.x, ctx.noise.y - this.y);
          if (nd < ctx.noise.radius) {
            this.tx = ctx.noise.x;
            this.ty = ctx.noise.y;
            this._setState('investigate');
            break;
          }
        }
        if (distP < detectRange) { this._setState('detect'); break; }
        if (this._wait > 0) {
          this._wait -= dt;
          break;
        }
        const d = this._moveToward(this.tx, this.ty, 55, dt);
        if (d === 0) {
          this._wait = 1.5 + Math.random() * 2.5;
          const a = Math.random() * Math.PI * 2;
          const r = 60 + Math.random() * 180;
          this.tx = this.homeX + Math.cos(a) * r;
          this.ty = this.homeY + Math.sin(a) * r;
        }
        break;
      }
      case 'detect': {
        this.facing = dx !== 0 ? Math.sign(dx) : this.facing;
        if (light && lightDist < light.r) { this._rememberFire(light); this._setState('retreat'); break; }
        if (this.stateTime > 0.45) this._setState('chase');
        break;
      }
      case 'chase': {
        if (light && lightDist < light.r) { this._rememberFire(light); this._setState('retreat'); break; }
        if (distP > 520) { this._setState('patrol'); break; }
        if (distP < 38 && this.attackCd <= 0) {
          this._setState('attack');
          this._struck = false;
          break;
        }
        this._moveToward(p.x, p.y, this.chaseSpeed, dt);
        break;
      }
      case 'attack': {
        this.facing = dx !== 0 ? Math.sign(dx) : this.facing;
        if (!this._struck && this.stateTime > 0.15) {
          this._struck = true;
          const hit = ctx.damageStructure ? ctx.damageStructure(this.damage, this.x, this.y) : null;
          if (hit) {
            if (hit.kind === 'spike-trap') this.takeHit(15, hit.x, hit.y); // thorns: the trap wounds the biter
          } else if (distP < 48) {
            ctx.damagePlayer(this.damage, this.x, this.y, 'Hollowfang');
          }
        }
        if (this.stateTime > 0.34) {
          this.attackCd = 1.15;
          this._setState(distP > 520 ? 'patrol' : 'chase');
        }
        break;
      }
      case 'retreat': {
        const fx = this._fleeX ?? this.x;
        const fy = this._fleeY ?? this.y;
        const fr = this._fleeR ?? 200;
        const dFire = Math.hypot(this.x - fx, this.y - fy);
        if (dFire > fr + 110 || this.stateTime > 2.2) {
          this._setState('patrol');
          break;
        }
        const ax = this.x - fx;
        const ay = this.y - fy;
        const ad = Math.hypot(ax, ay) || 1;
        this._moveToward(this.x + (ax / ad) * 120, this.y + (ay / ad) * 120, 195, dt);
        break;
      }
      case 'investigate': {
        if (distP < detectRange) { this._setState('detect'); break; }
        if (light && lightDist < light.r) { this._rememberFire(light); this._setState('retreat'); break; }
        const d = this._moveToward(this.tx, this.ty, 120, dt);
        if (d === 0) {
          if (this.stateTime > 1.2) this._setState('patrol');
        } else {
          this.stateTime = Math.min(this.stateTime, 0.4);
        }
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
    if (this.state === 'dying') fade = Math.max(0, 1 - this.stateTime / 0.5);
    const dyingTilt = this.state === 'dying' ? this.stateTime * 1.6 : 0;
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.translate(s.x, s.y);
    ctx.scale(this.scale, this.scale);
    ctx.rotate(dyingTilt * this.facing);
    const bob = Math.sin(this.walkPhase) * 1.5;
    const lunge = this.state === 'attack' ? Math.sin((this.stateTime / 0.34) * Math.PI) * 6 : 0;
    const fx = this.facing;
    ctx.fillStyle = 'rgba(8,16,24,0.4)';
    ctx.beginPath();
    ctx.ellipse(0, 12, 20, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8d88a3';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-fx * 16, -2);
    ctx.quadraticCurveTo(-fx * 28, -6 + Math.sin(this.walkPhase * 0.7) * 4, -fx * 34, 4 + Math.cos(this.walkPhase * 0.7) * 4);
    ctx.stroke();
    ctx.strokeStyle = '#5d5972';
    ctx.lineWidth = 4;
    for (let k = 0; k < 2; k++) {
      const ph = this.walkPhase + k * Math.PI;
      const swing = Math.sin(ph) * 4;
      ctx.beginPath();
      ctx.moveTo(-8 + k * 16, 2);
      ctx.lineTo(-8 + k * 16 + swing, 12);
      ctx.stroke();
    }
    ctx.drawImage(_bodySprite(), -24, -26);
    const hx = fx * 16 + lunge * fx;
    const hy = -14 + bob * 0.4;
    ctx.fillStyle = '#b5aec9';
    ctx.beginPath();
    ctx.arc(hx, hy, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(30,26,48,0.5)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#9b94b5';
    ctx.beginPath();
    ctx.moveTo(hx + fx * 6, hy - 2);
    ctx.lineTo(hx + fx * 15, hy + 1);
    ctx.lineTo(hx + fx * 6, hy + 5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#6e6a85';
    ctx.beginPath();
    ctx.moveTo(hx - 5, hy - 7);
    ctx.lineTo(hx - 7, hy - 15);
    ctx.lineTo(hx - 1, hy - 9);
    ctx.closePath();
    ctx.moveTo(hx + 3, hy - 8);
    ctx.lineTo(hx + 5, hy - 16);
    ctx.lineTo(hx + 8, hy - 8);
    ctx.closePath();
    ctx.fill();
    if (this.state === 'chase' || this.state === 'attack' || this.state === 'detect') {
      ctx.fillStyle = '#f6f2e9';
      ctx.beginPath();
      ctx.moveTo(hx + fx * 10, hy + 2);
      ctx.lineTo(hx + fx * 13, hy + 2);
      ctx.lineTo(hx + fx * 11.5, hy + 7);
      ctx.closePath();
      ctx.fill();
    }
    if (this.flash > 0) {
      ctx.globalAlpha = fade * Math.min(1, this.flash / 0.16) * 0.65;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(0, -6, 20, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = fade;
    }
    ctx.restore();
  }
  renderGlow(ctx, camera, alpha) {
    const ix = this.prevX + (this.x - this.prevX) * alpha;
    const iy = this.prevY + (this.y - this.prevY) * alpha;
    const s = camera.worldToScreen(ix, iy);
    if (!camera.visible(ix - 60, iy - 70, 120, 120)) return;
    let fade = 1;
    if (this._despawn > 0) fade = Math.max(0, this._despawn / 1.5);
    if (this.state === 'dying') fade = Math.max(0, 1 - this.stateTime / 0.5);
    if (fade <= 0) return;
    const fx = this.facing;
    const hx = s.x + fx * 20;
    const hy = s.y - 14 + Math.sin(this.walkPhase) * 0.6;
    const pulse = 0.75 + 0.25 * Math.sin(this.walkPhase * 2 + this.id);
    const glow = ctx.createRadialGradient(hx, hy - 2, 1, hx, hy - 2, 14);
    glow.addColorStop(0, `rgba(255,177,61,${0.55 * pulse * fade})`);
    glow.addColorStop(1, 'rgba(255,177,61,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(hx, hy - 2, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(255,220,130,${fade})`;
    ctx.beginPath();
    ctx.arc(hx + fx * 3 - 2.5, hy - 2, 1.8, 0, Math.PI * 2);
    ctx.arc(hx + fx * 3 + 2.5, hy - 2, 1.8, 0, Math.PI * 2);
    ctx.fill();
    if (this.state === 'detect' || this.state === 'chase') {
      const bobY = Math.sin(this.walkPhase * 3) * 2;
      ctx.fillStyle = `rgba(231,76,60,${fade})`;
      ctx.font = '800 16px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', s.x, s.y - 44 + bobY);
    }
    if (this.hp < this.maxHp && this.state !== 'dying') {
      ctx.fillStyle = 'rgba(10,20,34,0.7)';
      ctx.fillRect(s.x - 22, s.y - 44, 45, 6);
      ctx.fillStyle = '#e74c3c';
      ctx.fillRect(s.x - 17, s.y - 33, 34 * (this.hp / this.maxHp), 3);
    }
  }
}
