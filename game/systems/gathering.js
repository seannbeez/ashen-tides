// hold-E gathering channels
import { state, emit, addLog } from '../core/game-state.js';
import { NODE_TYPES } from '../world/vegetation.js';
import { ITEMS } from '../player/inventory.js';
export const INTERACT_RADIUS = 78;
const STAMINA_COST = { driftwood: 10, 'reed-fiber': 6, flint: 6, herb: 6, seashell: 6, 'iron-scrap': 6, 'salt-crystal': 6, 'crystal-core': 8 };
export class Gathering {
  constructor({ player, input, inventory, vegetation, hud, building, camera }) {
    this.player = player;
    this.input = input;
    this.inventory = inventory;
    this.vegetation = vegetation;
    this.hud = hud;
    this.building = building;
    this.camera = camera;
    this._nearest = null;
    this._channel = 0;
    this._duration = 1;
  }
  get nearestNode() { return this._nearest; }
  get isChanneling() { return this._channel > 0; }
  get progress() { return this._duration > 0 ? this._channel / this._duration : 0; }
  update(dt) {
    if (state.scene !== 'play' || state.frozen || state.uiOpen) {
      this._nearest = null;
      this._channel = 0;
      return;
    }
    const refuel = this.building && this.building.refuelTarget;
    this._nearest = refuel ? null : this.vegetation.nearest(this.player.x, this.player.y, INTERACT_RADIUS);
    const node = this._nearest;
    if (!node) {
      this._channel = Math.max(0, this._channel - dt * 2);
      return;
    }
    const def = NODE_TYPES[node.type];
    const hasAxe = this.inventory.count('stone-axe') > 0;
    this._duration = node.type === 'driftwood' && hasAxe ? def.channelWithAxe : def.channel;
    const holding = this.input.isHeld('interact');
    if (holding && !this.player.moving) {
      this._channel += dt;
      if (this._channel >= this._duration) this._complete(node);
    } else {
      this._channel = Math.max(0, this._channel - dt * 2);
    }
    if (this.isChanneling) {
      this.hud.setPrompt('Gathering ' + def.name + '… ' + Math.round(this.progress * 100) + '%');
    } else if (holding) {
      this.hud.setPrompt('Stand still to gather ' + def.name);
    } else {
      let text = 'Hold E — Gather ' + def.name;
      if (node.type === 'driftwood' && !hasAxe) text += '  (Stone Axe chops faster)';
      this.hud.setPrompt(text);
    }
  }
  _complete(node) {
    this._channel = 0;
    const qty = this.vegetation.harvest(node);
    if (qty <= 0) return;
    const added = this.inventory.addItem(node.type, qty);
    if (added > 0) {
      this.player.spendStamina(STAMINA_COST[node.type] || 6);
      emit('gather', { type: node.type, qty: added });
      addLog('Gathered +' + added + ' ' + ITEMS[node.type].name + '.');
      if (node.type === 'driftwood' && this.inventory.count('stone-axe') > 0) {
        emit('noise', { x: node.x, y: node.y, radius: 320 });
      }
    }
  }
  render(ctx) {
    if (!this._nearest || this._channel <= 0) return;
    const n = this._nearest;
    const s = this.camera.worldToScreen(n.x, n.y - 34);
    ctx.strokeStyle = 'rgba(10,20,34,0.65)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 13, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#ffc46e';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 13, -Math.PI / 2, -Math.PI / 2 + this.progress * Math.PI * 2);
    ctx.stroke();
  }
}
