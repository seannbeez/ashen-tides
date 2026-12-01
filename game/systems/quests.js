// quest chain Day 1-7
import { state, on, addLog, emit } from '../core/game-state.js';
export const QUEST_STEPS = Object.freeze([
  { id: 'gather-wood', text: 'Gather Driftwood', target: { gather: 'driftwood', count: 3 } },
  { id: 'gather-flint', text: 'Gather Flint', target: { gather: 'flint', count: 1 } },
  { id: 'craft-axe', text: 'Craft a Stone Axe', target: { craft: 'stone-axe', count: 1 } },
  { id: 'craft-fire', text: 'Craft a Campfire', target: { craft: 'campfire', count: 1 } },
  { id: 'place-fire', text: 'Place the Campfire (B)', target: { build: 'campfire', count: 1 } },
  { id: 'survive-night', text: 'Survive the first night', target: { surviveNight: true } },
  { id: 'craft-spear', text: 'Craft a Flint Spear', target: { craft: 'flint-spear', count: 1 } },
  { id: 'kill-fang', text: 'Slay a Hollowfang', target: { kill: 'hollowfang', count: 1 } },
  { id: 'build-wall', text: 'Raise a Wooden Wall (B)', target: { build: 'wooden-wall', count: 1 } },
  { id: 'build-tower', text: 'Raise a Watchtower (B)', target: { build: 'watchtower', count: 1 } },
  { id: 'set-trap', text: 'Set a Spike Trap (B)', target: { build: 'spike-trap', count: 1 } },
  { id: 'gather-glow', text: 'Gather Glowmoss', target: { gather: 'glowmoss', count: 2 } },
  { id: 'gather-shard', text: 'Find an Ancient Shard', target: { gather: 'ancient-shard', count: 1 } },
  { id: 'light-beacon', text: 'Light the Ancient Beacon', target: { beacon: 'beacon', count: 1 } },
  { id: 'survive-day-7', text: 'Survive to Day 7 — the pack is hunting', target: { surviveDay: 7 } },
  { id: 'survive-final', text: 'Hold the Beacon — last night', target: { surviveDay: 8 } },
]);
export class Quests {
  constructor() {
    this.step = 0;
    this.counts = {};
    this.done = false;
    on('gather', ({ type, qty }) => this._onEvent('gather', type, qty));
    on('craft', ({ result }) => this._onEvent('craft', result, 1));
    on('build', ({ kind }) => this._onEvent('build', kind, 1));
    on('enemy:kill', ({ type }) => this._onEvent('kill', type, 1));
    on('beacon:lit', () => this._onEvent('beacon', 'beacon', 1));
    on('day:change', ({ day }) => {
      if (this.done || this.step >= QUEST_STEPS.length) return;
      const target = QUEST_STEPS[this.step].target;
      if (target.surviveNight && day >= 2) this._completeStep();
      else if (target.surviveDay && day >= target.surviveDay) this._completeStep();
    });
  }
  reset() {
    this.step = 0;
    this.counts = {};
    this.done = false;
  }
  _onEvent(kind, id, qty) {
    if (this.done || this.step >= QUEST_STEPS.length) return;
    const target = QUEST_STEPS[this.step].target;
    if (target[kind] !== id) return;
    this.counts[this.step] = (this.counts[this.step] || 0) + qty;
    if (this.counts[this.step] >= (target.count || 1)) this._completeStep();
  }
  _completeStep() {
    const finished = QUEST_STEPS[this.step];
    this.step += 1;
    if (this.step >= QUEST_STEPS.length) {
      this.done = true;
      addLog('Quest complete — the Beacon held the night. Rescue is here.');
      emit('quest:complete', {});
    } else {
      addLog('Quest: ' + finished.text + ' — done.');
    }
    emit('quest:step', { step: this.step, done: this.done });
  }
  currentObjective() {
    if (this.done) return 'Rescue is here — the Haven held';
    const step = QUEST_STEPS[this.step];
    const target = step.target;
    if (target.count) {
      const have = Math.min(target.count, this.counts[this.step] || 0);
      return step.text + '  (' + have + '/' + target.count + ')';
    }
    return step.text;
  }
  progress() {
    return this.done ? 1 : this.step / QUEST_STEPS.length;
  }
  update() {
    const dayPart = Math.min(1, (state.day - 1) / 6) * 0.3;
    state.journey = Math.max(0, Math.min(1, this.progress() * 0.7 + dayPart));
  }
  serialize() {
    return { step: this.step, counts: { ...this.counts }, done: this.done };
  }
  restore(data) {
    if (!data || typeof data !== 'object') return false;
    this.step = Math.max(0, Math.min(QUEST_STEPS.length, data.step | 0));
    this.counts = { ...(data.counts || {}) };
    this.done = !!data.done;
    return true;
  }
}
