import { TILE_SIZE } from '../world/world-generator.js';
import { state } from '../core/game-state.js';
export const PLAYER_RADIUS = 14;
const WALK_SPEED = 150;
const RUN_SPEED = 235;
const DODGE_SPEED = 420;
const DODGE_TIME = 0.22;
export class Player {
  constructor(world, inventory) {
    this.world = world;
    this.inventory = inventory || null;
    this.x = world.spawn.x;
    this.y = world.spawn.y;
    this.prevX = this.x;
    this.prevY = this.y;
    this.vx = 0;
    this.vy = 0;
    this.facing = 1; // 1 right, -1 left
    this.moving = false;
    this.dodgeTime = 0;
    this.dodgeX = 0;
    this.dodgeY = 0;
    this.walkPhase = 0;
    this.stamina = 100;
    this.iframes = 0; // dodge invulnerability timer (combat reads it)
    this.kx = 0; // knockback impulse (enemy bites)
    this.ky = 0;
    this.building = null; // set by main.js: shelter rest bonus
  }
  init() {
    this.x = this.world.spawn.x;
    this.y = this.world.spawn.y;
    this.prevX = this.x;
    this.prevY = this.y;
  }
  resetToSpawn() {
    this.x = this.world.spawn.x;
    this.y = this.world.spawn.y;
    this.vx = 0;
    this.vy = 0;
  }
  spendStamina(n) {
    this.stamina = Math.max(0, this.stamina - n);
  }
  applyKnockback(kx, ky) {
    this.kx += kx;
    this.ky += ky;
  }
  _collides(nx, ny) {
    const r = PLAYER_RADIUS * 0.7;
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
  _biomeUnder() {
    return this.world.biomeAt(Math.floor(this.x / TILE_SIZE), Math.floor(this.y / TILE_SIZE));
  }
  update(dt, input) {
    this.prevX = this.x;
    this.prevY = this.y;
    if (this.iframes > 0) this.iframes -= dt;
    const mv = input.moveVector();
    this.moving = mv.x !== 0 || mv.y !== 0;
    if (this.moving) this.facing = mv.x !== 0 ? Math.sign(mv.x) : this.facing;
    if (this.dodgeTime > 0) {
      this.dodgeTime -= dt;
      const nx = this.x + this.dodgeX * DODGE_SPEED * dt;
      const ny = this.y + this.dodgeY * DODGE_SPEED * dt;
      if (!this._collides(nx, this.y)) this.x = nx;
      if (!this._collides(this.x, ny)) this.y = ny;
    } else {
      if (input.wasPressed('dodge') && this.moving && this.stamina > 10) {
        this.dodgeTime = DODGE_TIME;
        this.iframes = DODGE_TIME + 0.12; // i-frames through the roll
        this.dodgeX = mv.x;
        this.dodgeY = mv.y;
        this.stamina = Math.max(0, this.stamina - 12);
      }
      const running = input.isHeld('run') && this.stamina > 0;
      let speed = running ? RUN_SPEED : WALK_SPEED;
      const nearBridge = this.building && this.building.isNearBridge(this.x, this.y);
      if (this._biomeUnder() === 1 && !nearBridge) speed *= 0.6; // wading shallow sea
      const boots = state.metaLevel ? state.metaLevel('boots') : 0;
      if (boots > 0) speed *= 1 + 0.06 * boots;
      this.vx = mv.x * speed;
      this.vy = mv.y * speed;
      const nx = this.x + this.vx * dt;
      const ny = this.y + this.vy * dt;
      if (!this._collides(nx, this.y)) this.x = nx;
      if (!this._collides(this.x, ny)) this.y = ny;
      if (running && this.moving) this.stamina = Math.max(0, this.stamina - 14 * dt);
      else if (this.building && this.building.isNearShelter(this.x, this.y)) this.stamina = Math.min(100, this.stamina + 18 * dt);
      else this.stamina = Math.min(100, this.stamina + 9 * dt);
      if (this.moving) this.walkPhase += dt * (running ? 13 : 9);
    }
    if (this.kx !== 0 || this.ky !== 0) {
      const decay = Math.exp(-5 * dt);
      this.kx *= decay;
      this.ky *= decay;
      const nx2 = this.x + this.kx * dt;
      const ny2 = this.y + this.ky * dt;
      if (!this._collides(nx2, this.y)) this.x = nx2;
      if (!this._collides(this.x, ny2)) this.y = ny2;
      if (Math.abs(this.kx) < 2) this.kx = 0;
      if (Math.abs(this.ky) < 2) this.ky = 0;
    }
    state.stats.stamina = Math.round(this.stamina);
  }
  render(ctx, camera, alpha) {
    const ix = this.prevX + (this.x - this.prevX) * alpha;
    const iy = this.prevY + (this.y - this.prevY) * alpha;
    const s = camera.worldToScreen(ix, iy);
    if (!camera.visible(ix - 60, iy - 70, 120, 120)) return;
    const bob = this.moving ? Math.sin(this.walkPhase) * 2 : Math.sin(this.walkPhase * 0.2) * 0.8;
    const dodgeRoll = this.dodgeTime > 0 ? Math.sin((1 - this.dodgeTime / DODGE_TIME) * Math.PI) * 6 : 0;
    ctx.save(); ctx.translate(s.x, s.y); ctx.scale(1.53, 1.53); ctx.translate(-s.x, -s.y);
    ctx.fillStyle = 'rgba(8,24,16,0.35)';
    ctx.beginPath();
    ctx.ellipse(s.x, s.y + 16, 18, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,196,110,0.85)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(s.x, s.y + 14, 24, 10, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,196,110,0.25)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(s.x, s.y + 14, 24, 10, 0, 0, Math.PI * 2);
    ctx.stroke();
    const top = s.y - 34 + bob - dodgeRoll;
    const cloak = ctx.createLinearGradient(s.x - 14, top, s.x + 14, s.y + 14);
    cloak.addColorStop(0, '#c96f3f');
    cloak.addColorStop(0.55, '#a34d28');
    cloak.addColorStop(1, '#6e2f16');
    ctx.fillStyle = cloak;
    ctx.strokeStyle = 'rgba(40,16,8,0.6)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(s.x - 13, s.y + 14);
    ctx.quadraticCurveTo(s.x - 16, top + 18, s.x - 9, top + 6);
    ctx.quadraticCurveTo(s.x, top - 2, s.x + 9, top + 6);
    ctx.quadraticCurveTo(s.x + 16, top + 18, s.x + 13, s.y + 14);
    ctx.quadraticCurveTo(s.x, s.y + 18, s.x - 13, s.y + 14);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#3d2b1a';
    ctx.fillRect(s.x - 11, s.y - 2, 22, 4);
    const sw = this.moving ? Math.sin(this.walkPhase) * 5 : 0;
    ctx.strokeStyle = '#2c2118';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(s.x - 5, s.y + 10);
    ctx.lineTo(s.x - 5 + sw, s.y + 22);
    ctx.moveTo(s.x + 5, s.y + 10);
    ctx.lineTo(s.x + 5 - sw, s.y + 22);
    ctx.stroke();
    ctx.fillStyle = '#7a5a38';
    ctx.beginPath();
    ctx.roundRect(s.x + (this.facing > 0 ? 4 : -12), s.y + 2, 9, 11, 2);
    ctx.fill();
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(s.x, top + 2, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8b98a';
    ctx.beginPath();
    ctx.arc(s.x + this.facing * 2, top + 4, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(s.x + this.facing * 2, top + 1, 7, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#1a2234';
    ctx.beginPath();
    ctx.arc(s.x + this.facing * 3 - 2.5, top + 4, 1.2, 0, Math.PI * 2);
    ctx.arc(s.x + this.facing * 3 + 2.5, top + 4, 1.2, 0, Math.PI * 2);
    ctx.fill();
    const held = this.inventory ? this.inventory.selectedItemId() : null;
    const lx = s.x + this.facing * 16;
    const ly = s.y - 6 + bob * 0.5;
    const glowR = held === 'torch' ? 48 : 26;
    const glowA = held === 'torch' ? 0.75 : 0.55;
    const glow = ctx.createRadialGradient(lx, ly, 2, lx, ly, glowR);
    glow.addColorStop(0, `rgba(255,196,110,${glowA})`);
    glow.addColorStop(1, 'rgba(255,196,110,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(lx, ly, glowR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2c2f3a';
    ctx.beginPath();
    ctx.roundRect(lx - 3, ly - 6, 6, 10, 2);
    ctx.fill();
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath();
    ctx.arc(lx, ly - 1, 2.5, 0, Math.PI * 2);
    ctx.fill();
    if (held === 'stone-axe') {
      const ax = s.x - this.facing * 16;
      const ay = s.y + 2;
      ctx.strokeStyle = '#5a3d28';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(ax, ay + 8);
      ctx.lineTo(ax + this.facing * 4, ay - 10);
      ctx.stroke();
      ctx.fillStyle = '#8d93a3';
      ctx.beginPath();
      ctx.moveTo(ax + this.facing * 4, ay - 12);
      ctx.lineTo(ax + this.facing * 12, ay - 8);
      ctx.lineTo(ax + this.facing * 4, ay - 4);
      ctx.closePath();
      ctx.fill();
    }
    if (held === 'flint-spear' || held === 'reinforced-spear') {
      const sx = s.x + this.facing * 14;
      const sy = s.y + 4;
      ctx.strokeStyle = '#6e4a2a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(sx - this.facing * 18, sy + 12);
      ctx.lineTo(sx + this.facing * 16, sy - 14);
      ctx.stroke();
      ctx.fillStyle = held === 'reinforced-spear' ? '#c8ccd8' : '#8d93a3';
      ctx.beginPath();
      ctx.moveTo(sx + this.facing * 16, sy - 14);
      ctx.lineTo(sx + this.facing * 24, sy - 6);
      ctx.lineTo(sx + this.facing * 16, sy - 4);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}
