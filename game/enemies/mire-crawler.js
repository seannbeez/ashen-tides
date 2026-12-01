// swamp ambusher: lurk/ambush/chase
import { TILE_SIZE } from '../world/world-generator.js';
export const MIRE_CRAWLER_RADIUS = 15;
let _body = null;
function _bodySprite() {
  if (_body) return _body;
  const c = document.createElement('canvas');
  c.width = 56; c.height = 46;
  const g = c.getContext('2d');
  const b = g.createLinearGradient(6, 2, 50, 38);
  b.addColorStop(0, '#5a6b3a'); b.addColorStop(0.55, '#3d4a26'); b.addColorStop(1, '#232d16');
  g.fillStyle = b; g.strokeStyle = 'rgba(16,22,10,0.6)'; g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(6, 36); g.quadraticCurveTo(2, 12, 20, 6); g.quadraticCurveTo(38, 2, 48, 18);
  g.quadraticCurveTo(52, 30, 42, 38); g.quadraticCurveTo(28, 42, 6, 36);
  g.fill(); g.stroke();
  g.fillStyle = 'rgba(60,44,26,0.7)';
  g.beginPath();
  g.ellipse(20, 16, 8, 5, -0.3, 0, Math.PI * 2);
  g.ellipse(36, 20, 6, 4, 0.4, 0, Math.PI * 2);
  g.fill();
  return (_body = c);
}
let _eye = null;
function _eyeSprite() {
  if (_eye) return _eye;
  const c = document.createElement('canvas');
  c.width = 26; c.height = 26;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(13, 13, 1, 13, 13, 13);
  gr.addColorStop(0, 'rgba(150,230,120,0.5)'); gr.addColorStop(1, 'rgba(150,230,120,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 26, 26);
  return (_eye = c);
}
export function mireCrawlerStats(day) {
  return {
    hp: 90 + day * 10,
    damage: 16 + day,
    chaseSpeed: 72 + Math.min(18, day * 2),
  };
}
let NEXT_ID = 1000;
export class MireCrawler {
  constructor(world, x, y, day = 1) {
    this.id = NEXT_ID++;
    this.type = 'mire-crawler';
    this.world = world;
    this.x = x;
    this.y = y;
    this.prevX = x;
    this.prevY = y;
    this.homeX = x;
    this.homeY = y;
    const s = mireCrawlerStats(day);
    this.maxHp = s.hp;
    this.hp = s.hp;
    this.damage = s.damage;
    this.chaseSpeed = s.chaseSpeed;
    this.state = 'lurk';
    this.stateTime = 0;
    this.tx = x;
    this.ty = y;
    this.facing = 1;
    this.walkPhase = Math.random() * Math.PI * 2;
    this.scale = 1.56; // sprite +25% (Tahap 5B) — readable at 300px
    this.flash = 0;
    this.kx = 0;
    this.ky = 0;
    this.attackCd = 0;
    this._struck = false;
    this._despawn = 0;
    this._dead = false;
    this._lungeT = 0;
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
    this.kx += (dx / d) * 200;
    this.ky += (dy / d) * 200;
    if (this.hp <= 0) {
      this.hp = 0;
      this.state = 'dying';
      this.stateTime = 0;
      return true;
    }
    if (this.state === 'lurk' || this.state === 'ambush') {
      this.state = 'chase';
      this.stateTime = 0;
    }
    return false;
  }
  _collides(nx, ny) {
    const r = MIRE_CRAWLER_RADIUS * 0.7;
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
      case 'lurk': {
        if (distP < 140) { this._setState('ambush'); this._lungeT = 0.45; break; }
        if (light && lightDist < light.r) { this._rememberFire(light); this._setState('retreat'); break; }
        break;
      }
      case 'ambush': {
        this._lungeT -= dt;
        this._moveToward(p.x, p.y, 260, dt);
        if (this._lungeT <= 0) this._setState('chase');
        break;
      }
      case 'chase': {
        if (light && lightDist < light.r) { this._rememberFire(light); this._setState('retreat'); break; }
        if (distP > 420) { this._setState('lurk'); break; }
        if (distP < 42 && this.attackCd <= 0) {
          this._setState('attack');
          this._struck = false;
          break;
        }
        this._moveToward(p.x, p.y, this.chaseSpeed, dt);
        break;
      }
      case 'attack': {
        this.facing = dx !== 0 ? Math.sign(dx) : this.facing;
        if (!this._struck && this.stateTime > 0.22) {
          this._struck = true;
          const hit = ctx.damageStructure ? ctx.damageStructure(this.damage, this.x, this.y) : null;
          if (hit) {
            if (hit.kind === 'spike-trap') this.takeHit(15, hit.x, hit.y); // thorns: the trap wounds the biter
          } else if (distP < 54) {
            ctx.damagePlayer(this.damage, this.x, this.y, 'Mire Crawler');
          }
        }
        if (this.stateTime > 0.5) {
          this.attackCd = 1.8;
          this._setState(distP > 420 ? 'lurk' : 'chase');
        }
        break;
      }
      case 'retreat': {
        const fx = this._fleeX ?? this.x;
        const fy = this._fleeY ?? this.y;
        const fr = this._fleeR ?? 200;
        const dFire = Math.hypot(this.x - fx, this.y - fy);
        if (dFire > fr + 110 || this.stateTime > 2.2) {
          this._setState('lurk');
          break;
        }
        const ax = this.x - fx;
        const ay = this.y - fy;
        const ad = Math.hypot(ax, ay) || 1;
        this._moveToward(this.x + (ax / ad) * 120, this.y + (ay / ad) * 120, 130, dt);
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
    if (this.state === 'lurk') fade *= 0.38;
    const dyingTilt = this.state === 'dying' ? this.stateTime * 1.6 : 0;
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.translate(s.x, s.y);
    ctx.scale(this.scale, this.scale);
    ctx.rotate(dyingTilt * this.facing);
    const bob = Math.sin(this.walkPhase) * 1.2;
    const lunge = this.state === 'ambush' ? 8 : this.state === 'attack' ? Math.sin((this.stateTime / 0.5) * Math.PI) * 7 : 0;
    const fx = this.facing;
    ctx.fillStyle = 'rgba(8,16,24,0.4)';
    ctx.beginPath();
    ctx.ellipse(0, 14, 24, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.drawImage(_bodySprite(), -28, -28);
    ctx.strokeStyle = '#7fb84e';
    ctx.lineWidth = 2.5;
    for (let k = -2; k <= 2; k++) {
      ctx.beginPath();
      ctx.moveTo(-10 + k * 9, -18);
      ctx.quadraticCurveTo(-8 + k * 10, -32, -4 + k * 11, -36 - Math.abs(k) * -2);
      ctx.stroke();
    }
    const hx = fx * 18 + lunge * fx;
    const hy = -14 + bob * 0.4;
    ctx.fillStyle = '#4a5a30';
    ctx.beginPath();
    ctx.arc(hx, hy, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(16,22,10,0.55)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#33401e';
    ctx.beginPath();
    ctx.moveTo(hx + fx * 4, hy + 2);
    ctx.lineTo(hx + fx * 16, hy + 4);
    ctx.lineTo(hx + fx * 5, hy + 9);
    ctx.closePath();
    ctx.fill();
    if (this.state === 'chase' || this.state === 'attack' || this.state === 'ambush') {
      ctx.fillStyle = '#f6f2e9';
      ctx.beginPath();
      ctx.moveTo(hx + fx * 10, hy + 4);
      ctx.lineTo(hx + fx * 14, hy + 4);
      ctx.lineTo(hx + fx * 12, hy + 9);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = '#2c3818';
    ctx.lineWidth = 5;
    for (let k = 0; k < 2; k++) {
      const ph = this.walkPhase + k * Math.PI;
      const swing = Math.sin(ph) * 2.5;
      ctx.beginPath();
      ctx.moveTo(-10 + k * 20, 4);
      ctx.lineTo(-10 + k * 20 + swing, 14);
      ctx.stroke();
    }
    if (this.flash > 0) {
      ctx.globalAlpha = fade * Math.min(1, this.flash / 0.16) * 0.65;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(0, -6, 24, 18, 0, 0, Math.PI * 2);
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
    if (this.state === 'lurk') fade *= 0.5;
    if (fade <= 0) return;
    const fx = this.facing;
    const hx = s.x + fx * 22;
    const hy = s.y - 14 + Math.sin(this.walkPhase) * 0.5;
    const pulse = 0.7 + 0.3 * Math.sin(this.walkPhase * 2 + this.id);
    ctx.save();
    ctx.globalAlpha = pulse * fade;
    ctx.drawImage(_eyeSprite(), hx - 13, hy - 15);
    ctx.restore();
    ctx.fillStyle = `rgba(220,255,190,${fade})`;
    ctx.beginPath();
    ctx.arc(hx + fx * 3 - 2.5, hy - 2, 1.8, 0, Math.PI * 2);
    ctx.arc(hx + fx * 3 + 2.5, hy - 2, 1.8, 0, Math.PI * 2);
    ctx.fill();
    if (this.state === 'ambush' || this.state === 'chase') {
      const bobY = Math.sin(this.walkPhase * 3) * 2;
      ctx.fillStyle = `rgba(231,76,60,${fade})`;
      ctx.font = '800 16px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', s.x, s.y - 48 + bobY);
    }
    if (this.hp < this.maxHp && this.state !== 'dying') {
      ctx.fillStyle = 'rgba(10,20,34,0.7)';
      ctx.fillRect(s.x - 25, s.y - 48, 50, 6);
      ctx.fillStyle = '#e74c3c';
      ctx.fillRect(s.x - 19, s.y - 37, 38 * (this.hp / this.maxHp), 3);
    }
  }
}
