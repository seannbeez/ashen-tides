// spear thrust + bleeding + dodge
import { state, on, addLog, emit } from '../core/game-state.js';
export const WEAPONS = Object.freeze({
  'flint-spear': {
    id: 'flint-spear', name: 'Flint Spear',
    damage: 22, reach: 66, arc: 1.9, cooldown: 0.45,
    stamina: 8, durPerHit: 6, maxDur: 100,
  },
  'reinforced-spear': {
    id: 'reinforced-spear', name: 'Reinforced Spear',
    damage: 34, reach: 78, arc: 2.0, cooldown: 0.35,
    stamina: 6, durPerHit: 4, maxDur: 150,
  },
});
const BLEED_CHANCE = 0.4; // a Hollowfang bite may open a bleeding wound
const BLEED_DPS = 0.8;
const BLEED_TIME = 8;
export class Combat {
  constructor({ player, input, inventory, camera, world }) {
    this.player = player;
    this.input = input;
    this.inventory = inventory;
    this.camera = camera;
    this.world = world;
    this._enemies = () => [];
    this.cooldown = 0;
    this.swingT = 0; // swing arc visible timer
    this.swingAngle = 0;
    this.swingWeapon = null;
    this.hurtFlash = 0;
    this.bleeding = false;
    this.bleedTime = 0;
    this.durability = {}; // weapon id -> remaining durability
    this.numbers = []; // floating damage numbers {x,y,text,life}
    this._sparks = [];
    this._healNote = false;
    on('heal', () => {
      if (this.bleeding) {
        this.bleeding = false;
        this.bleedTime = 0;
        addLog('Bleeding stopped.');
      }
    });
  }
  setEnemies(fn) { this._enemies = fn; }
  reset() {
    this.cooldown = 0;
    this.swingT = 0;
    this.hurtFlash = 0;
    this.bleeding = false;
    this.bleedTime = 0;
    this.durability = {};
    this.numbers.length = 0;
    this._sparks.length = 0;
  }
  durabilityFor(id) {
    const w = WEAPONS[id];
    if (!w) return null;
    const cur = this.durability[id] !== undefined ? this.durability[id] : w.maxDur;
    return { cur, max: w.maxDur };
  }
  get hasWeapon() {
    const id = this.inventory.selectedItemId();
    return id && !!WEAPONS[id];
  }
  applyEnemyHit(dmg, fx, fy, source = 'Hollowfang') {
    if (this.player.iframes > 0) return false;
    state.deathCause = source;
    emit('damage:taken', { source, amount: dmg });
    const s = state.stats;
    s.health = Math.max(0, s.health - dmg);
    this.hurtFlash = 0.35;
    const dx = this.player.x - fx;
    const dy = this.player.y - fy;
    const d = Math.hypot(dx, dy) || 1;
    this.player.applyKnockback((dx / d) * 170, (dy / d) * 170);
    this.camera.shake(7, 0.2);
    if (Math.random() < BLEED_CHANCE && !this.bleeding) {
      this.bleeding = true;
      this.bleedTime = BLEED_TIME;
      addLog('You are bleeding — use a Bandage (F).');
      emit('bleed:start', { dps: BLEED_DPS });
    }
    return true;
  }
  _aimAngle() {
    const m = this.input.mouse;
    const w = this.camera.screenToWorld(m.x, m.y);
    return Math.atan2(w.y - this.player.y, w.x - this.player.x);
  }
  _swing() {
    const id = this.inventory.selectedItemId();
    const w = WEAPONS[id];
    if (!w) return;
    if (this.cooldown > 0) return;
    if (this.player.stamina < w.stamina) {
      if (!this._healNote) { this._healNote = true; addLog('Too tired to thrust — let Stamina recover.'); }
      return;
    }
    this._healNote = false;
    this.player.spendStamina(w.stamina);
    this.cooldown = w.cooldown;
    this.swingT = 0.14;
    this.swingAngle = this._aimAngle();
    this.swingWeapon = id;
    this.player.facing = Math.cos(this.swingAngle) >= 0 ? 1 : -1;
    emit('noise', { x: this.player.x, y: this.player.y, radius: 280 });
    let hitAny = false;
    for (const e of this._enemies()) {
      if (e.dead || e.despawning) continue;
      const dx = e.x - this.player.x;
      const dy = e.y - this.player.y;
      const d = Math.hypot(dx, dy);
      if (d > w.reach + 13) continue;
      const ang = Math.atan2(dy, dx);
      let diff = Math.abs(ang - this.swingAngle);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      if (diff > w.arc / 2) continue;
      const killed = e.takeHit(w.damage, this.player.x, this.player.y);
      this.numbers.push({
        x: e.x, y: e.y - 26, text: String(w.damage),
        life: 0.8, max: 0.8, crit: killed,
      });
      for (let k = 0; k < 6; k++) this._sparks.push({ x: e.x, y: e.y - 10, vx: (Math.random() - 0.5) * 180, vy: -30 - Math.random() * 90, life: 0.35 });
      this.camera.shake(5, 0.12);
      hitAny = true;
      const cur = this.durability[id] !== undefined ? this.durability[id] : w.maxDur;
      const next = cur - w.durPerHit;
      this.durability[id] = next;
      if (next <= 25 && next > 0) addLog(w.name + ' is cracking — craft a new one soon.');
      if (next <= 0) {
        this.inventory.removeItem(id, 1);
        delete this.durability[id];
        addLog(w.name + ' broke!');
      }
    }
    if (!hitAny) {
    }
  }
  update(dt) {
    if (state.scene !== 'play' || state.frozen || state.uiOpen) return;
    if (this.cooldown > 0) this.cooldown -= dt;
    if (this.swingT > 0) this.swingT -= dt;
    if (this.hurtFlash > 0) this.hurtFlash -= dt;
    for (let i = this.numbers.length - 1; i >= 0; i--) {
      const n = this.numbers[i];
      n.life -= dt;
      n.y -= 34 * dt;
      if (n.life <= 0) this.numbers.splice(i, 1);
    }
    for (let i = this._sparks.length - 1; i >= 0; i--) {
      const s = this._sparks[i];
      s.life -= dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 260 * dt;
      if (s.life <= 0) this._sparks.splice(i, 1);
    }
    if (this.bleeding) {
      this.bleedTime -= dt;
      state.stats.health = Math.max(0, state.stats.health - BLEED_DPS * dt);
      if (state.stats.health <= 0) state.deathCause = 'Bleeding';
      if (this.bleedTime <= 0) {
        this.bleeding = false;
        addLog('The bleeding stopped on its own.');
      }
    }
    if (this.input.mouse.clicked && this.hasWeapon) this._swing();
    else if (this.input.mouse.clicked && !this.hasWeapon) {
      if (!this._hintT || this._hintT <= 0) {
        addLog('Select a spear in your hotbar (1–8) to fight — craft one with C.');
        this._hintT = 1.5;
      }
    }
    if (this._hintT > 0) this._hintT -= dt;
  }
  render(ctx, camera) {
    const p = this.player;
    const s = camera.worldToScreen(p.x, p.y);
    if (this.swingT > 0 && this.swingWeapon) {
      const a = this.swingAngle;
      const w = WEAPONS[this.swingWeapon];
      const alpha = Math.max(0, this.swingT / 0.14);
      ctx.save();
      ctx.globalAlpha = alpha * 0.75;
      ctx.strokeStyle = '#ffe9a8';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(s.x, s.y - 8, w.reach * 0.85, a - w.arc / 2, a + w.arc / 2);
      ctx.stroke();
      ctx.globalAlpha = alpha * 0.4;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(s.x, s.y - 8, w.reach * 0.85, a - w.arc / 2, a + w.arc / 2);
      ctx.stroke();
      ctx.restore();
    }
    if (this.numbers.length > 0) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.font = '800 17px "Segoe UI", system-ui, sans-serif';
      for (const n of this.numbers) {
        const sp = camera.worldToScreen(n.x, n.y);
        const a = Math.max(0, n.life / n.max);
        ctx.globalAlpha = a;
        ctx.fillStyle = n.crit ? '#ff9d3d' : '#ffffff';
        ctx.strokeStyle = 'rgba(10,16,26,0.85)';
        ctx.lineWidth = 3;
        ctx.strokeText(n.text, sp.x, sp.y);
        ctx.fillText(n.text, sp.x, sp.y);
      }
      ctx.restore();
    }
    for (const s of this._sparks) {
      const sp = camera.worldToScreen(s.x, s.y);
      ctx.fillStyle = `rgba(255,190,90,${(s.life / 0.35).toFixed(2)})`;
      ctx.fillRect(sp.x - 2, sp.y - 2, 4, 4);
    }
    if (this.hurtFlash > 0) {
      const a = Math.max(0, this.hurtFlash / 0.35) * 0.28;
      const w = camera.viewWidth;
      const h = camera.viewHeight;
      const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.7);
      g.addColorStop(0, 'rgba(180,20,20,0)');
      g.addColorStop(1, `rgba(180,20,20,${a})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
    if (this.bleeding) {
      const pulse = 0.5 + 0.3 * Math.sin(performance.now() / 130);
      ctx.strokeStyle = `rgba(231,76,60,${pulse})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(s.x, s.y + 14, 26, 11, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  serialize() {
    return {
      durability: { ...this.durability },
      bleeding: this.bleeding,
      bleedTime: Math.round(this.bleedTime * 10) / 10,
    };
  }
  restore(data) {
    if (!data || typeof data !== 'object') return false;
    this.durability = { ...(data.durability || {}) };
    this.bleeding = !!data.bleeding;
    this.bleedTime = Math.max(0, data.bleedTime || 0);
    return true;
  }
}
