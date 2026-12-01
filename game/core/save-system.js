// localStorage save/load
import { SCHEMA_VERSION, snapshot, restore, on, state } from './game-state.js';
export const SAVE_KEY = 'ashen-tides-save-v1';
const providers = new Map();
export function registerSaveProvider(name, serialize, restoreFn) {
  providers.set(name, { serialize, restore: restoreFn });
}
export function saveGame() {
  try {
    const data = snapshot();
    data.savedAtDay = state.day;
    data.extras = {};
    for (const [name, p] of providers) data.extras[name] = p.serialize();
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    return true;
  } catch (err) {
    return false;
  }
}
export function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || data.version !== SCHEMA_VERSION) return null;
    if (!restore(data)) return null;
    if (data.extras) {
      for (const [name, p] of providers) {
        if (data.extras[name] !== undefined) p.restore(data.extras[name]);
      }
    }
    return data;
  } catch (err) {
    return null;
  }
}
export function hasSave() {
  try {
    return localStorage.getItem(SAVE_KEY) !== null;
  } catch (err) {
    return false;
  }
}
export function clearSave() {
  try {
    localStorage.removeItem(SAVE_KEY);
    return true;
  } catch (err) {
    return false;
  }
}
export function initAutosave() {
  on('phase:change', () => {
    if (state.scene === 'play') saveGame();
  });
}
