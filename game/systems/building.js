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
import { PLACEABLE } from '../data/tables.min.js';
import { STRUCT_DEFS } from '../data/tables.min.js';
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
  warmRadius() { return CAMPFIRE_WARM_RADIUS + (state.metaLevel ? state.metaLevel('hearth') * 30 : 0); }
  nearestFire(x, y) {
    let best = null;
    let bestD = this.warmRadius() * this.warmRadius();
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
      if (!['wooden-wall', 'lean-to', 'spike-trap', 'defensive-gate', 'watchtower'].includes(s.kind)) continue;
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
      const name = (PLACEABLE[s.kind] || STRUCT_DEFS[s.kind] || { name: s.kind }).name;
      this.structures.splice(this.structures.indexOf(s), 1);
      this.syncCrateBonus();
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
    const def = STRUCT_DEFS[kind];
    if (!def) return null;
    const s = { kind, x: Math.round(x), y: Math.round(y), hp: def.hp, maxHp: def.hp };
    if (kind === 'herb-garden') s.yieldIn = 90;
    if (kind === 'drying-rack') s.yieldIn = 60;
    this.structures.push(s);
    this.syncCrateBonus();
    emit('build', { kind, x: s.x, y: s.y });
    return s;
  }
  countKind(kind) { let n = 0; for (const s of this.structures) if (s.kind === kind) n++; return n; }
  syncCrateBonus() { state.crateBonus = this.countKind('storage-crate'); }
  _nearKind(kind, x, y, r) { const r2 = r * r; for (const s of this.structures) { if (s.kind !== kind) continue; const dx = s.x - x, dy = s.y - y; if (dx * dx + dy * dy < r2) return true; } return false; }
  isNearCollector(x, y, r = 120) { return this._nearKind('rain-collector', x, y, r); }
  isNearBridge(x, y, r = 90) { return this._nearKind('wooden-bridge', x, y, r); }
  isNearTower(x, y, r = 220) { return this._nearKind('watchtower', x, y, r); }
  isNearGarden(x, y, r = 120) { return this._nearKind('herb-garden', x, y, r); }
  shelterQuality() {
    const roofs = this.countKind('lean-to');
    const walls = this.countKind('wooden-wall') + this.countKind('defensive-gate');
    if (!roofs) return 'None';
    if (roofs >= 2 || walls >= 4) return 'Fortified';
    if (walls >= 2) return 'Sturdy';
    return 'Basic';
  }
  startPlacing(kind) {
    if (!PLACEABLE[kind]) return false;
    if (this.inventory.count(kind) <= 0) { addLog('No ' + PLACEABLE[kind].name + ' in your pack — craft one first.'); return false; }
    this.placing = kind;
    return true;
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
      if (s.kind === 'herb-garden') {
        s.yieldIn -= dt;
        if (s.yieldIn <= 0) {
          if (this.inventory.addItem('herb', 1) > 0) { s.yieldIn = 90; addLog('The Herb Garden grew a Medicinal Herb.'); }
          else s.yieldIn = 10;
        }
      }
      if (s.kind === 'drying-rack') {
        s.yieldIn -= dt;
        if (s.yieldIn <= 0) {
          s.yieldIn = 60;
          if (this.inventory.removeItem('raw-fish', 1) > 0) { this.inventory.addItem('cooked-fish', 1); addLog('The Drying Rack dried a fish into Cooked Fish.'); }
        }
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
        if (s.hp === undefined || s.hp >= s.maxHp) continue;
        const dx = s.x - this.player.x;
        const dy = s.y - this.player.y;
        const d = dx * dx + dy * dy;
        if (d < bestD) { bestD = d; this.repairTarget = s; }
      }
    }
    const nearBeacon = Math.hypot(this.player.x - this.world.beacon.x, this.player.y - this.world.beacon.y) < 90;
    if (!nearBeacon && this.repairTarget && this.input.wasPressed('interact')) {
      this.inventory.removeItem('driftwood', 1);
      this.repairTarget.hp = Math.min(this.repairTarget.maxHp, this.repairTarget.hp + REPAIR_PER_WOOD);
      addLog('Repaired ' + (PLACEABLE[this.repairTarget.kind] || { name: this.repairTarget.kind }).name +
        ' (+' + REPAIR_PER_WOOD + ' durability).');
    } else if (!nearBeacon && this.refuelTarget && this.input.wasPressed('interact')) {
      this.inventory.removeItem('driftwood', 1);
      this.refuelTarget.fuel = Math.min(CAMPFIRE_FUEL_MAX, this.refuelTarget.fuel + CAMPFIRE_REFUEL);
      addLog('Fed the campfire (+' + CAMPFIRE_REFUEL + ' fuel).');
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
      } else if (STRUCT_DEFS[s.kind]) {
        const d = STRUCT_DEFS[s.kind];
        const ns = { kind: s.kind, x: s.x | 0, y: s.y | 0, hp: Math.max(0, s.hp ?? d.hp), maxHp: d.hp };
        if (s.kind === 'herb-garden') ns.yieldIn = 90;
        if (s.kind === 'drying-rack') ns.yieldIn = 60;
        this.structures.push(ns);
      }
    }
    this.syncCrateBonus();
    return true;
  }
  render(ctx) {
    const camera = this.camera;
    camera.zoomIn(ctx);
    for (const s of this.structures) {
      if (!camera.visible(s.x - 90, s.y - 90, 180, 180)) continue;
      const p = camera.worldToScreen(s.x, s.y);
      if (this._renderStructure) this._renderStructure(ctx, s, p, this._t, this.player);
      else { ctx.fillStyle = '#b99a68'; ctx.fillRect(p.x - 12, p.y - 12, 24, 24); }
      if (s.kind !== 'campfire' && s.hp !== undefined && state.scene === 'play') {
        const dp = Math.hypot(this.player.x - s.x, this.player.y - s.y);
        if (dp < 220) {
          ctx.fillStyle = 'rgba(10,20,34,0.7)';
          ctx.fillRect(p.x - 20, p.y - 46, 40, 6);
          ctx.fillStyle = s.hp > s.maxHp * 0.4 ? '#ffc46e' : '#e74c3c';
          ctx.fillRect(p.x - 19, p.y - 45, 38 * (s.hp / s.maxHp), 4);
        }
      }
    }
    if (this._renderFootpaths) this._renderFootpaths(ctx, this.structures, camera, this._t);
    if (this.placing && this._renderGhost) this._renderGhost(ctx, this.placing, this.player, this.world, camera);
    camera.zoomOut(ctx);
  }
  // Warm light that punches through the night grade: drawn AFTER the
  // day/night overlay (main.js calls it there), so lit fires stay warm in the dark.
  renderGlow(ctx) {
    if (this._renderGlow) this._renderGlow(ctx, this.structures, this.camera, this._t);
  }
  setRenderer(r) {
    this._renderStructure = r.structure || null;
    this._renderFootpaths = r.footpaths || null;
    this._renderGhost = r.ghost || null;
    this._renderGlow = r.glow || null;
  }
}