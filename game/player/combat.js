import { state, on, addLog, emit } from '../core/game-state.js';
import { WEAPONS } from '../data/tables.min.js';
export { WEAPONS };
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
  maxDurFor(id) {
    const w = WEAPONS[id];
    return w ? w.maxDur + (state.metaLevel ? state.metaLevel('spear') * 6 : 0) : 0;
  }
  durabilityFor(id) {
    const w = WEAPONS[id];
    if (!w) return null;
    const max = this.maxDurFor(id);
    const cur = this.durability[id] !== undefined ? this.durability[id] : max;
    return { cur, max };
  }
  repairWeapon(id) {
    const w = WEAPONS[id];
    if (!w) return false;
    const max = this.maxDurFor(id);
    const cur = this.durability[id] !== undefined ? this.durability[id] : max;
    if (cur >= max) return false;
    if (this.inventory.count('flint') < 2 || this.inventory.count('driftwood') < 1) return false;
    this.inventory.removeItem('flint', 2);
    this.inventory.removeItem('driftwood', 1);
    this.durability[id] = Math.min(max, cur + 50);
    addLog('Repaired ' + w.name + ' (+50 durability).');
    return true;
  }
  get hasWeapon() {
    const id = this.inventory.selectedItemId();
    return id && !!WEAPONS[id];
  }
  applyEnemyHit(dmg, fx, fy, source = 'Hollowfang') {
    if (this.player.iframes > 0) return false;
    state.deathCause = source;
    emit('damage:taken', { source, amount: dmg, dist: Math.round(Math.hypot(this.player.x - fx, this.player.y - fy)) });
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
      for (let k = 0; k < 10; k++) this._sparks.push({ x: e.x, y: e.y - 10, vx: (Math.random() - 0.5) * 180, vy: -30 - Math.random() * 90, life: 0.35 });
      this._sparks.push({ x: e.x, y: e.y - 10, vx: 0, vy: 0, life: 0.3, ring: true });
      this.camera.shake(5, 0.12);
      hitAny = true;
      const cur = this.durability[id] !== undefined ? this.durability[id] : this.maxDurFor(id);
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
      for (let i = Math.max(0, this.numbers.length - 6); i < this.numbers.length; i++) {
        const n = this.numbers[i];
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
      if (s.ring) {
        const r = 8 + (1 - s.life / 0.3) * 26;
        ctx.strokeStyle = `rgba(255,220,140,${(s.life / 0.3).toFixed(2)})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, r, 0, Math.PI * 2);
        ctx.stroke();
        continue;
      }
      ctx.fillStyle = `rgba(255,190,90,${(s.life / 0.35).toFixed(2)})`;
      ctx.fillRect(sp.x - 2, sp.y - 2, 4, 4);
    }
    if (this.hurtFlash > 0) {
      const w = camera.viewWidth, h = camera.viewHeight;
      let sp = this._hurtSprite;
      if (!sp || sp.width !== w || sp.height !== h) {
        sp = document.createElement('canvas'); sp.width = w; sp.height = h;
        const g = sp.getContext('2d');
        const gr = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.7);
        gr.addColorStop(0, 'rgba(180,20,20,0)'); gr.addColorStop(1, 'rgba(180,20,20,0.28)');
        g.fillStyle = gr; g.fillRect(0, 0, w, h);
        this._hurtSprite = sp;
      }
      ctx.save(); ctx.globalAlpha = Math.max(0, this.hurtFlash / 0.35);
      ctx.drawImage(sp, 0, 0); ctx.restore();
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
