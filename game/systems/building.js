// placeable structures + repair
import { state, emit, addLog } from '../core/game-state.js';
import { TILE_SIZE } from '../world/world-generator.js';
export const CAMPFIRE_WARM_RADIUS = 170;
export const CAMPFIRE_FUEL_MAX = 100;
export const CAMPFIRE_FUEL_DRAIN = 0.22; // per second while lit (~450 s)
export const CAMPFIRE_REFUEL = 25; // fuel per Driftwood
export const REFUEL_RADIUS = 80;
export const WALL_HP_MAX = 60;
export const SHELTER_HP_MAX = 100;
export const REPAIR_RADIUS = 80;
export const REPAIR_PER_WOOD = 25; // durability per Driftwood
export const SHELTER_WARM_RADIUS = 120;
export const STRUCTURE_HIT_RADIUS = 50; // enemy bite reach vs a structure
export const PLACEABLE = Object.freeze({
  campfire: { name: 'Campfire' },
  'wooden-wall': { name: 'Wooden Wall' },
  'lean-to': { name: 'Lean-to Shelter' },
  'fishing-trap': { name: 'Fishing Trap' },
});
export class Building {
  constructor({ world, player, input, inventory, hud, camera }) {
    this.world = world;
    this.player = player;
    this.input = input;
    this.inventory = inventory;
    this.hud = hud;
    this.camera = camera;
    this.structures = []; // {kind, x, y, fuel?, hp?, maxHp?, flash?}
    this.placing = null; // null | 'campfire' | 'wooden-wall' | 'lean-to'
    this.refuelTarget = null;
    this.repairTarget = null;
    this._t = 0;
  }
  reset() {
    this.structures.length = 0;
    this.placing = null;
    this.refuelTarget = null;
    this.repairTarget = null;
  }
  nearestFire(x, y) {
    let best = null;
    let bestD = CAMPFIRE_WARM_RADIUS * CAMPFIRE_WARM_RADIUS;
    for (const s of this.structures) {
      if (s.kind !== 'campfire' || s.fuel <= 0) continue;
      const dx = s.x - x;
      const dy = s.y - y;
      const d = dx * dx + dy * dy;
      if (d < bestD) { bestD = d; best = s; }
    }
    return best;
  }
  isNearFire(x, y) { return this.nearestFire(x, y) !== null; }
  nearestShelter(x, y) {
    let best = null;
    let bestD = SHELTER_WARM_RADIUS * SHELTER_WARM_RADIUS;
    for (const s of this.structures) {
      if (s.kind !== 'lean-to' || (s.hp !== undefined && s.hp <= 0)) continue;
      const dx = s.x - x;
      const dy = s.y - y;
      const d = dx * dx + dy * dy;
      if (d < bestD) { bestD = d; best = s; }
    }
    return best;
  }
  isNearShelter(x, y) { return this.nearestShelter(x, y) !== null; }
  nearestStructure(x, y, r = STRUCTURE_HIT_RADIUS) {
    let best = null;
    let bestD = r * r;
    for (const s of this.structures) {
      if (s.kind !== 'wooden-wall' && s.kind !== 'lean-to') continue;
      const dx = s.x - x;
      const dy = s.y - y;
      const d = dx * dx + dy * dy;
      if (d < bestD) { bestD = d; best = s; }
    }
    return best;
  }
  damageNearest(x, y, dmg) {
    const s = this.nearestStructure(x, y);
    if (!s) return null;
    s.hp = Math.max(0, (s.hp || 0) - dmg);
    s.flash = this._t;
    if (s.hp <= 0) {
      const name = s.kind === 'wooden-wall' ? 'Wooden Wall' : 'Lean-to Shelter';
      this.structures.splice(this.structures.indexOf(s), 1);
      addLog('A ' + name + ' was torn apart by the Hollowfang!');
      emit('structure:break', { kind: s.kind, x: s.x, y: s.y });
    } else {
      emit('structure:damage', { kind: s.kind, hp: s.hp, maxHp: s.maxHp, x: s.x, y: s.y });
    }
    return s;
  }
  placeCampfire(x, y, fuel = CAMPFIRE_FUEL_MAX) {
    const s = { kind: 'campfire', x: Math.round(x), y: Math.round(y), fuel };
    this.structures.push(s);
    emit('build', { kind: 'campfire', x: s.x, y: s.y });
    return s;
  }
  placeWall(x, y) {
    const s = { kind: 'wooden-wall', x: Math.round(x), y: Math.round(y), hp: WALL_HP_MAX, maxHp: WALL_HP_MAX };
    this.structures.push(s);
    emit('build', { kind: 'wooden-wall', x: s.x, y: s.y });
    return s;
  }
  placeLeanTo(x, y) {
    const s = { kind: 'lean-to', x: Math.round(x), y: Math.round(y), hp: SHELTER_HP_MAX, maxHp: SHELTER_HP_MAX };
    this.structures.push(s);
    emit('build', { kind: 'lean-to', x: s.x, y: s.y });
    return s;
  }
  place(kind, x, y) {
    if (kind === 'campfire') return this.placeCampfire(x, y);
    if (kind === 'wooden-wall') return this.placeWall(x, y);
    if (kind === 'lean-to') return this.placeLeanTo(x, y);
    if (kind === 'fishing-trap') return this.placeTrap(x, y);
    return null;
  }
  placeTrap(x, y) {
    const s = { kind: 'fishing-trap', x: Math.round(x), y: Math.round(y), yieldIn: 90 };
    this.structures.push(s);
    emit('build', { kind: 'fishing-trap', x: s.x, y: s.y });
    return s;
  }
  drainNearestFire(x, y, rate, dt) {
    const s = this.nearestFire(x, y);
    if (!s) return null;
    s.fuel = Math.max(0, s.fuel - rate * dt);
    return s;
  }
  update(dt) {
    if (state.scene !== 'play' || state.frozen || state.uiOpen) {
      this.refuelTarget = null;
      this.repairTarget = null;
      return;
    }
    this._t += dt;
    for (const s of this.structures) {
      if (s.kind === 'campfire' && s.fuel > 0) {
        s.fuel = Math.max(0, s.fuel - CAMPFIRE_FUEL_DRAIN * dt);
        if (s.fuel <= 0) addLog('The campfire burned out — feed it Driftwood.');
      }
    }
    this.refuelTarget = null;
    if (!this.placing && this.inventory.count('driftwood') > 0) {
      let bestD = REFUEL_RADIUS * REFUEL_RADIUS;
      for (const s of this.structures) {
        if (s.kind !== 'campfire' || s.fuel >= CAMPFIRE_FUEL_MAX) continue;
        const dx = s.x - this.player.x;
        const dy = s.y - this.player.y;
        const d = dx * dx + dy * dy;
        if (d < bestD) { bestD = d; this.refuelTarget = s; }
      }
    }
    this.repairTarget = null;
    if (!this.placing && this.inventory.count('driftwood') > 0) {
      let bestD = REPAIR_RADIUS * REPAIR_RADIUS;
      for (const s of this.structures) {
        if ((s.kind !== 'wooden-wall' && s.kind !== 'lean-to') || s.hp >= s.maxHp) continue;
        const dx = s.x - this.player.x;
        const dy = s.y - this.player.y;
        const d = dx * dx + dy * dy;
        if (d < bestD) { bestD = d; this.repairTarget = s; }
      }
    }
    if (this.repairTarget && this.input.wasPressed('interact')) {
      this.inventory.removeItem('driftwood', 1);
      this.repairTarget.hp = Math.min(this.repairTarget.maxHp, this.repairTarget.hp + REPAIR_PER_WOOD);
      addLog('Repaired ' + (this.repairTarget.kind === 'wooden-wall' ? 'Wooden Wall' : 'Lean-to Shelter') +
        ' (+' + REPAIR_PER_WOOD + ' durability).');
    } else if (this.refuelTarget && this.input.wasPressed('interact')) {
      this.inventory.removeItem('driftwood', 1);
      this.refuelTarget.fuel = Math.min(CAMPFIRE_FUEL_MAX, this.refuelTarget.fuel + CAMPFIRE_REFUEL);
      addLog('Fed the campfire (+' + CAMPFIRE_REFUEL + ' fuel).');
    }
    if (this.input.wasPressed('build')) {
      if (this.placing) {
        this.placing = null;
      } else {
        const sel = this.inventory.selectedItemId();
        if (sel && PLACEABLE[sel]) {
          this.placing = sel;
        } else {
          addLog('Select a placeable item in your hotbar (1–8), then press B.');
        }
      }
    }
    if (this.placing) {
      const name = PLACEABLE[this.placing].name;
      this.hud.setPrompt('E — Place ' + name + ' here   ·   B — Cancel');
      if (this.input.wasPressed('interact')) {
        const tx = Math.floor((this.player.x + this.player.facing * 44) / TILE_SIZE);
        const ty = Math.floor(this.player.y / TILE_SIZE);
        if (!this.world.walkable(tx, ty)) {
          addLog('No solid ground here — move onto the shore.');
        } else if (this.inventory.removeItem(this.placing, 1) > 0) {
          const kind = this.placing;
          this.place(kind, this.player.x + this.player.facing * 44, this.player.y);
          addLog(name + ' raised. The Haven grows.');
          this.placing = null;
        } else {
          addLog('No ' + name + ' in your pack.');
          this.placing = null;
        }
      }
    } else if (this.repairTarget) {
      this.hud.setPrompt('E — Repair with Driftwood (+' + REPAIR_PER_WOOD + ' durability)');
    } else if (this.refuelTarget) {
      this.hud.setPrompt('E — Add Driftwood to the campfire (+' + CAMPFIRE_REFUEL + ' fuel)');
    }
  }
  serialize() {
    return this.structures.map((s) => {
      const base = { kind: s.kind, x: s.x, y: s.y };
      if (s.kind === 'campfire') base.fuel = Math.round(s.fuel);
      else if (s.hp !== undefined) base.hp = Math.round(s.hp);
      return base;
    });
  }
  restore(data) {
    if (!Array.isArray(data)) return false;
    this.structures.length = 0;
    for (const s of data) {
      if (s.kind === 'campfire') {
        this.structures.push({ kind: 'campfire', x: s.x | 0, y: s.y | 0, fuel: Math.max(0, s.fuel | 0) });
      } else if (s.kind === 'wooden-wall') {
        this.structures.push({ kind: 'wooden-wall', x: s.x | 0, y: s.y | 0, hp: Math.max(0, s.hp ?? WALL_HP_MAX), maxHp: WALL_HP_MAX });
      } else if (s.kind === 'lean-to') {
        this.structures.push({ kind: 'lean-to', x: s.x | 0, y: s.y | 0, hp: Math.max(0, s.hp ?? SHELTER_HP_MAX), maxHp: SHELTER_HP_MAX });
      } else if (s.kind === 'fishing-trap') {
        this.structures.push({ kind: 'fishing-trap', x: s.x | 0, y: s.y | 0, yieldIn: 90 });
      }
    }
    return true;
  }
  render(ctx) {
    const camera = this.camera;
    for (const s of this.structures) {
      if (!camera.visible(s.x - 90, s.y - 90, 180, 180)) continue;
      const p = camera.worldToScreen(s.x, s.y);
      if (s.kind === 'campfire') this._renderCampfire(ctx, s, p);
      else if (s.kind === 'wooden-wall') this._renderWall(ctx, s, p);
      else if (s.kind === 'lean-to') this._renderLeanTo(ctx, s, p);
      else if (s.kind === 'fishing-trap') this._renderTrap(ctx, s, p);
      if (s.kind !== 'campfire' && s.hp !== undefined) {
        const dp = Math.hypot(this.player.x - s.x, this.player.y - s.y);
        if (dp < 220) {
          ctx.fillStyle = 'rgba(10,20,34,0.7)';
          ctx.fillRect(p.x - 20, p.y - 46, 40, 6);
          ctx.fillStyle = s.hp > s.maxHp * 0.4 ? '#ffc46e' : '#e74c3c';
          ctx.fillRect(p.x - 19, p.y - 45, 38 * (s.hp / s.maxHp), 4);
        }
      }
    }
    if (this.placing) {
      const gx = this.player.x + this.player.facing * 44;
      const gy = this.player.y;
      const p = camera.worldToScreen(gx, gy);
      const tx = Math.floor(gx / TILE_SIZE);
      const ty = Math.floor(gy / TILE_SIZE);
      const ok = this.world.walkable(tx, ty);
      ctx.strokeStyle = ok ? 'rgba(120,255,150,0.9)' : 'rgba(255,90,70,0.9)';
      ctx.lineWidth = 2;
      if (this.placing === 'wooden-wall') {
        ctx.beginPath();
        ctx.moveTo(p.x - 22, p.y - 14);
        ctx.lineTo(p.x + 22, p.y - 14);
        ctx.moveTo(p.x - 22, p.y + 8);
        ctx.lineTo(p.x + 22, p.y + 8);
        ctx.stroke();
      } else if (this.placing === 'lean-to') {
        ctx.beginPath();
        ctx.moveTo(p.x - 24, p.y + 8);
        ctx.lineTo(p.x, p.y - 20);
        ctx.lineTo(p.x + 24, p.y + 8);
        ctx.closePath();
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 20, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255,180,80,0.45)';
      ctx.beginPath();
      ctx.arc(p.x, p.y - 6, 9, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  _renderCampfire(ctx, s, p) {
    const lit = s.fuel > 0;
    if (lit) {
      const glow = ctx.createRadialGradient(p.x, p.y - 8, 4, p.x, p.y - 8, 110);
      glow.addColorStop(0, 'rgba(255,180,80,0.50)');
      glow.addColorStop(0.6, 'rgba(255,140,50,0.18)');
      glow.addColorStop(1, 'rgba(255,140,50,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(p.x, p.y - 8, 110, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#6b6f7a';
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.ellipse(p.x + Math.cos(a) * 14, p.y + Math.sin(a) * 9, 5, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#5a3d28';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p.x - 10, p.y + 2);
    ctx.lineTo(p.x + 10, p.y - 4);
    ctx.moveTo(p.x + 10, p.y + 2);
    ctx.lineTo(p.x - 10, p.y - 4);
    ctx.stroke();
    if (lit) {
      const f = Math.sin(this._t * 9) * 1.5;
      const flames = [
        { w: 12, h: 22, c: '#ff7a3d' },
        { w: 8, h: 16, c: '#ffb13d' },
        { w: 4.5, h: 10, c: '#ffe9a8' },
      ];
      for (const fl of flames) {
        ctx.fillStyle = fl.c;
        ctx.beginPath();
        ctx.moveTo(p.x - fl.w / 2, p.y - 2);
        ctx.quadraticCurveTo(p.x - fl.w / 2, p.y - fl.h, p.x + f, p.y - fl.h - 6);
        ctx.quadraticCurveTo(p.x + fl.w / 2, p.y - fl.h, p.x + fl.w / 2, p.y - 2);
        ctx.closePath();
        ctx.fill();
      }
    } else {
      ctx.fillStyle = 'rgba(60,64,76,0.8)';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y - 2, 8, 3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    const dp = Math.hypot(this.player.x - s.x, this.player.y - s.y);
    if (dp < 220) {
      ctx.fillStyle = 'rgba(10,20,34,0.7)';
      ctx.fillRect(p.x - 20, p.y - 40, 40, 6);
      ctx.fillStyle = s.fuel > 25 ? '#ffb13d' : '#e74c3c';
      ctx.fillRect(p.x - 19, p.y - 39, 38 * (s.fuel / CAMPFIRE_FUEL_MAX), 4);
    }
  }
  _renderTrap(ctx, s, p) {
    ctx.fillStyle = 'rgba(8,24,16,0.35)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 8, 20, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#a8845a';
    ctx.lineWidth = 2.5;
    for (let k = -2; k <= 2; k++) {
      ctx.beginPath();
      ctx.moveTo(p.x + k * 7, p.y + 8);
      ctx.lineTo(p.x + k * 4, p.y - 12);
      ctx.stroke();
    }
    ctx.strokeStyle = '#6e4f30';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y - 2, 14, 6, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 4, 16, 6, 0, 0, Math.PI * 2);
    ctx.stroke();
    if (s.yieldIn !== undefined && s.yieldIn < 20) {
      ctx.fillStyle = '#d8e4ea';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 2, 5, 2.5, 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  _damageTint(ctx, s, p, w, h) {
    if (s.flash !== undefined && this._t - s.flash < 0.3) {
      ctx.fillStyle = `rgba(231,76,60,${0.45 * (1 - (this._t - s.flash) / 0.3)})`;
      ctx.fillRect(p.x - w / 2, p.y - h, w, h);
    }
    if (s.hp !== undefined && s.hp < s.maxHp * 0.6) {
      ctx.strokeStyle = 'rgba(20,12,8,0.8)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(p.x - w / 4, p.y - h + 4);
      ctx.lineTo(p.x - w / 8, p.y - h / 2);
      ctx.lineTo(p.x - w / 4, p.y - 2);
      ctx.moveTo(p.x + w / 5, p.y - h + 6);
      ctx.lineTo(p.x + w / 10, p.y - h / 2);
      ctx.lineTo(p.x + w / 4, p.y - 4);
      ctx.stroke();
    }
  }
  _renderWall(ctx, s, p) {
    ctx.fillStyle = 'rgba(8,24,16,0.35)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 10, 26, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    for (let k = -2; k <= 2; k++) {
      const lx = p.x + k * 11;
      const top = -30 - ((k + 2) % 2) * 3;
      const g = ctx.createLinearGradient(lx - 5, p.y + 10, lx + 5, p.y + 10);
      g.addColorStop(0, '#8a6a42');
      g.addColorStop(0.5, '#b99a68');
      g.addColorStop(1, '#6e4f30');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(lx - 5, p.y + 10);
      ctx.lineTo(lx - 5, p.y + top + 6);
      ctx.lineTo(lx, p.y + top);
      ctx.lineTo(lx + 5, p.y + top + 6);
      ctx.lineTo(lx + 5, p.y + 10);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = '#5a3d28';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x - 26, p.y - 6);
    ctx.lineTo(p.x + 26, p.y - 6);
    ctx.stroke();
    this._damageTint(ctx, s, p, 52, 44);
  }
  _renderLeanTo(ctx, s, p) {
    ctx.fillStyle = 'rgba(8,24,16,0.35)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 10, 30, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#241a10';
    ctx.beginPath();
    ctx.moveTo(p.x - 24, p.y + 10);
    ctx.lineTo(p.x, p.y - 22);
    ctx.lineTo(p.x + 24, p.y + 10);
    ctx.closePath();
    ctx.fill();
    const roof = ctx.createLinearGradient(p.x - 26, p.y - 24, p.x + 26, p.y + 10);
    roof.addColorStop(0, '#c9a86a');
    roof.addColorStop(0.5, '#7fb84e');
    roof.addColorStop(1, '#4a7a34');
    ctx.fillStyle = roof;
    ctx.beginPath();
    ctx.moveTo(p.x - 28, p.y + 10);
    ctx.lineTo(p.x, p.y - 26);
    ctx.lineTo(p.x + 28, p.y + 10);
    ctx.lineTo(p.x + 20, p.y + 10);
    ctx.lineTo(p.x, p.y - 16);
    ctx.lineTo(p.x - 20, p.y + 10);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#5a3d28';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x - 24, p.y + 10);
    ctx.lineTo(p.x, p.y - 24);
    ctx.moveTo(p.x + 24, p.y + 10);
    ctx.lineTo(p.x, p.y - 24);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,180,80,0.5)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 6, 8, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    this._damageTint(ctx, s, p, 56, 40);
  }
}
