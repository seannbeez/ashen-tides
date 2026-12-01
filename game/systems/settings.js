// settings: persisted player preferences (localStorage, offline)
import { state, DIFF } from '../core/game-state.js';
const KEY = 'ashen-tides-settings-v1';
export const DEFAULT_SETTINGS = Object.freeze({
  musicVol: 60, sfxVol: 80, difficulty: 'survivor',
  uiScale: 'normal', highContrast: false, reduceFlash: false,
  showHints: true, showFps: false, seed: 0,
});
export function loadSettings() {
  try {
    const raw = localStorage.getItem(KEY);
    const d = raw ? JSON.parse(raw) : {};
    return { ...DEFAULT_SETTINGS, ...d };
  } catch (e) { return { ...DEFAULT_SETTINGS }; }
}
export function saveSettings(s) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {}
}
export function applySettingsToDom(s) {
  const b = document.body;
  b.classList.toggle('ui-lg', s.uiScale === 'large');
  b.classList.toggle('ui-sm', s.uiScale === 'compact');
  b.classList.toggle('hc', !!s.highContrast);
  b.classList.toggle('hide-hints', !s.showHints);
}
// Push difficulty + display prefs into live state + DOM + audio. Called at boot
// and on every settings change. IN files read state.difficulty / state.settings.
export function applySettings(s, audio) {
  const d = DIFF[s.difficulty] || DIFF.survivor;
  state.difficulty = s.difficulty;
  state.rescueDay = d.rescueDay;
  state.settings = s;
  applySettingsToDom(s);
  if (audio) audio.applyVolumes();
  saveSettings(s);
}
export function dailySeed() {
  const d = new Date();
  return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
}
export const MODES = Object.freeze([
  { id: 'campaign', name: 'Campaign', tag: 'Day 1–7', desc: 'Survive 7 days, light the Ancient Beacon, escape at dawn of Day 8.' },
  { id: 'endless', name: 'Endless Tide', tag: 'No deadline', desc: 'No rescue. The tide rises a little higher every dawn — how many days can you hold?' },
  { id: 'daily', name: 'Daily Seed', tag: 'One world a day', desc: 'The same island for everyone today — seed from the calendar date.' },
]);
