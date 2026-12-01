// shared state + event bus
export const SCHEMA_VERSION = 1;
export const SCENES = Object.freeze({
  MENU: 'menu',
  PLAY: 'play',
  PAUSE: 'pause',
  GAMEOVER: 'gameover',
  WIN: 'win',
});
export function defaultStats() {
  return { health: 100, hunger: 100, temperature: 100, stamina: 100 };
}
export const state = {
  scene: SCENES.MENU,
  day: 1,
  clockMinutes: 7 * 60, // 07:00 — dawn of Day 1
  seed: 20261130,
  flags: {
    beaconLit: false,
    havenBuilt: false,
    rescueSignalled: false,
    threatNear: false,
  },
  weather: 'Clear',
  tide: 'Rising',
  tideLevel: 0.5, // 0 = low water, 1 = high water
  deathCause: null, // last damage source, for the WHY YOU DIED panel
  stats: defaultStats(),
  log: [],
  journey: 0,
  frozen: false,
  uiOpen: false,
};
const listeners = new Map();
export function on(event, fn) {
  if (!listeners.has(event)) listeners.set(event, []);
  listeners.get(event).push(fn);
  return () => {
    const arr = listeners.get(event);
    const i = arr.indexOf(fn);
    if (i >= 0) arr.splice(i, 1);
  };
}
export function emit(event, data) {
  const arr = listeners.get(event);
  if (!arr) return;
  for (const fn of arr.slice()) fn(data);
}
export function setScene(scene) {
  if (state.scene === scene) return;
  const prev = state.scene;
  state.scene = scene;
  emit('scene:change', { from: prev, to: scene });
}
export function setFlag(name, value) {
  state.flags[name] = !!value;
  emit('flag:change', { name, value: !!value });
}
export function addLog(text) {
  state.log.push(text);
  if (state.log.length > 40) state.log.shift();
  emit('log:add', text);
}
export function setDay(day) {
  state.day = day;
  emit('day:change', { day });
}
export function snapshot() {
  return {
    version: SCHEMA_VERSION,
    scene: state.scene,
    day: state.day,
    clockMinutes: state.clockMinutes,
    seed: state.seed,
    flags: { ...state.flags },
    stats: { ...state.stats },
    journey: state.journey,
  };
}
export function restore(data) {
  if (!data || typeof data !== 'object' || data.version !== SCHEMA_VERSION) return false;
  state.day = data.day | 0 || 1;
  state.clockMinutes = data.clockMinutes | 0;
  state.seed = data.seed | 0 || 20261130;
  Object.assign(state.flags, data.flags || {});
  Object.assign(state.stats, data.stats || {});
  state.journey = typeof data.journey === 'number' ? data.journey : 0;
  return true;
}
