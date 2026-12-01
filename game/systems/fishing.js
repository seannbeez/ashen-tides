// fishing + trap + cooking
import { state, emit, addLog } from '../core/game-state.js';
import { BIOME, TILE_SIZE } from '../world/world-generator.js';
import { ITEMS } from '../player/inventory.js';
export const FISH_TRAP_YIELD_EVERY = 90; // seconds per catch
export class Fishing {
  constructor({ player, input, inventory, building, gathering, world, vegetation }) {
    this.player = player;
    this.input = input;
    this.inventory = inventory;
    this.building = building;
    this.gathering = gathering;
    this.world = world;
    this.vegetation = vegetation;
    this.corruption = null; // set by main.js (constructed after fishing)
    this.hud = null; // set by main.js after the HUD exists
    this.promptActive = false; // true while a fishing prompt is shown
    this._casting = false; // timing mini-game active
    this._marker = 0; // 0..1 ping-pong
    this._dir = 1;
    this._castT = 0;
    this._bobX = 0;
    this._bobY = 0;
  }
  reset() {
    this._casting = false;
    this._marker = 0;
    this._castT = 0;
    this.promptActive = false;
  }
  nearWater() {
    const tx = Math.floor(this.player.x / TILE_SIZE);
    const ty = Math.floor(this.player.y / TILE_SIZE);
    const b = this.world.biomeAt(tx, ty);
    if (b === BIOME.SHALLOW_SEA) return true;
    if (b !== BIOME.SAND) return false;
    return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) =>
      this.world.biomeAt(tx + dx, ty + dy) === BIOME.SHALLOW_SEA);
  }
  _eFree() {
    if (this.building && (this.building.refuelTarget || this.building.repairTarget || this.building.placing)) return false;
    if (this.gathering && this.gathering.nearestNode) return false;
    if (this.world && this.world.beacon) {
      const dx = this.player.x - this.world.beacon.x;
      const dy = this.player.y - this.world.beacon.y;
      if (dx * dx + dy * dy < 90 * 90) return false;
    }
    if (this.corruption && this.corruption.heart) {
      const dx = this.player.x - this.corruption.heart.x;
      const dy = this.player.y - this.corruption.heart.y;
      if (dx * dx + dy * dy < 100 * 100) return false;
    }
    return true;
  }
  update(dt) {
    if (state.scene !== 'play' || state.frozen || state.uiOpen) {
      this._casting = false;
      this.promptActive = false;
      return;
    }
    if (this.building) {
      for (const s of this.building.structures) {
        if (s.kind !== 'fishing-trap') continue;
        s.yieldIn = (s.yieldIn === undefined ? FISH_TRAP_YIELD_EVERY : s.yieldIn) - dt;
        if (s.yieldIn <= 0) {
          s.yieldIn = FISH_TRAP_YIELD_EVERY;
          const tx = Math.floor(s.x / TILE_SIZE);
          const ty = Math.floor(s.y / TILE_SIZE);
          const b = this.world.biomeAt(tx, ty);
          const nearSea = b === BIOME.SHALLOW_SEA || [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) =>
            this.world.biomeAt(tx + dx, ty + dy) === BIOME.SHALLOW_SEA);
          if (nearSea) {
            const added = this.inventory.addItem('raw-fish', 1);
            if (added > 0) addLog('The fishing trap caught a fish (+1 Raw Fish).');
          }
        }
      }
    }
    if (this._casting) {
      this._marker += this._dir * dt * 2.4;
      if (this._marker >= 1) { this._marker = 1; this._dir = -1; }
      if (this._marker <= 0) { this._marker = 0; this._dir = 1; }
      this._castT += dt;
      if (this.hud) this.hud.setPrompt('E — reel in when the marker is in the green!');
      this.promptActive = true;
      if (this.input.wasPressed('interact')) {
        this._casting = false;
        if (this._marker >= 0.42 && this._marker <= 0.62) {
          if (Math.random() < 0.75) {
            const added = this.inventory.addItem('raw-fish', 1);
            if (added > 0) {
              addLog('Caught a fish! (+1 Raw Fish — cook it at a campfire.)');
              emit('gather', { type: 'raw-fish', qty: added });
            }
          } else {
            addLog('A big one slipped off the hook.');
          }
        } else {
          addLog('Too early — the fish scattered.');
        }
      } else if (this._castT > 6) {
        this._casting = false;
        addLog('The line went slack — nothing bit.');
      }
      return;
    }
    if (this.nearWater() && this._eFree() && this.input.wasPressed('interact')) {
      this._casting = true;
      this._marker = 0;
      this._dir = 1;
      this._castT = 0;
      const p = this.player;
      this._bobX = p.x + p.facing * 70;
      this._bobY = p.y + 30;
      addLog('Line cast — press E again in the green zone!');
      return;
    }
    const fire = this.building ? this.building.nearestFire(this.player.x, this.player.y) : null;
    if (this.nearWater() && this._eFree()) {
      if (this.hud) this.hud.setPrompt('E — Cast a line');
      this.promptActive = true;
    } else if (fire && this.inventory.count('raw-fish') > 0 && this._eFree()) {
      if (this.hud) this.hud.setPrompt('E — Cook Raw Fish at the campfire');
      this.promptActive = true;
    } else {
      this.promptActive = false;
    }
    if (fire && this.inventory.count('raw-fish') > 0 && this._eFree() && this.input.wasPressed('interact')) {
      this.inventory.removeItem('raw-fish', 1);
      this.inventory.addItem('cooked-fish', 1);
      addLog('Cooked a fish over the campfire (+1 Cooked Fish).');
      emit('cook', { id: 'cooked-fish' });
    }
  }
  render(ctx, camera) {
    if (!this._casting) return;
    const s = camera.worldToScreen(this._bobX, this._bobY);
    ctx.fillStyle = '#e74c3c';
    ctx.beginPath();
    ctx.arc(s.x, s.y, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 8, 0, Math.PI * 2);
    ctx.stroke();
    const p = camera.worldToScreen(this.player.x, this.player.y - 52);
    const W = 90;
    ctx.fillStyle = 'rgba(10,20,34,0.75)';
    ctx.fillRect(p.x - W / 2, p.y - 8, W, 10);
    ctx.fillStyle = '#2ecc71';
    ctx.fillRect(p.x - W / 2 + W * 0.42, p.y - 8, W * 0.2, 10);
    ctx.fillStyle = '#ffc46e';
    ctx.fillRect(p.x - W / 2 + this._marker * W - 2, p.y - 10, 4, 14);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('E — in the green!', p.x, p.y - 14);
  }
}
