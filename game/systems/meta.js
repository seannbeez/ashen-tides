// meta-progression: Salvage Points + permanent Haven upgrades + records
// (localStorage, offline). IN files read levels via state.metaLevel(id).
const KEY = 'ashen-tides-meta-v1';
export const UPGRADES = Object.freeze([
  { id: 'pack', name: 'Deep Pack', max: 3, desc: '+8 max carry weight per level.' },
  { id: 'spear', name: 'Tempered Spear', max: 3, desc: '+6 spear durability per level.' },
  { id: 'hearth', name: 'Bright Hearth', max: 3, desc: '+30 campfire warm radius per level.' },
  { id: 'tide', name: 'Slow Tide', max: 3, desc: 'Endless tide rises 15% slower per level.' },
  { id: 'stomach', name: 'Iron Stomach', max: 3, desc: 'Hunger drains 10% slower per level.' },
  { id: 'boots', name: 'Swift Boots', max: 2, desc: '+6% move speed per level.' },
]);
export function upgradeCost(u, level) { return 40 + 60 * level; } // L1 40, L2 100, L3 160
function normRec(v) {
  if (v && typeof v === 'object') return { day: v.day | 0 || 0, stars: v.stars | 0 || 0 };
  return { day: v | 0 || 0, stars: 0 }; // legacy: plain number = best day
}
export function loadMeta() {
  const empty = () => ({ campaign: { day: 0, stars: 0 }, endless: { day: 0, stars: 0 }, daily: { day: 0, stars: 0 } });
  try {
    const raw = localStorage.getItem(KEY);
    const d = raw ? JSON.parse(raw) : {};
    const recs = empty();
    for (const k of ['campaign', 'endless', 'daily']) recs[k] = normRec((d.records || {})[k]);
    return {
      salvage: d.salvage | 0 || 0,
      upgrades: { ...(d.upgrades || {}) },
      records: recs,
      history: Array.isArray(d.history) ? d.history.slice(0, 5) : [],
    };
  } catch (e) {
    return { salvage: 0, upgrades: {}, records: empty(), history: [] };
  }
}
export function saveMeta(m) {
  try { localStorage.setItem(KEY, JSON.stringify(m)); } catch (e) {}
}
export function levelOf(m, id) { return (m.upgrades[id] | 0) || 0; }
export function buyUpgrade(m, id) {
  const u = UPGRADES.find((x) => x.id === id);
  if (!u) return false;
  const lv = levelOf(m, id);
  if (lv >= u.max) return false;
  const cost = upgradeCost(u, lv);
  if (m.salvage < cost) return false;
  m.salvage -= cost;
  m.upgrades[id] = lv + 1;
  saveMeta(m);
  return true;
}
// Salvage earned at the end of a run: days + kills + stars + structures.
export function awardRun(m, run) {
  const earned = (run.day | 0) * 10 + (run.kills | 0) * 2 + (run.stars | 0) * 5 + (run.built | 0) * 3;
  m.salvage += earned;
  if (run.mode && m.records[run.mode] !== undefined) {
    const rec = m.records[run.mode];
    if ((run.day | 0) > rec.day) { rec.day = run.day | 0; rec.stars = run.stars | 0; }
    else if ((run.day | 0) === rec.day) rec.stars = Math.max(rec.stars, run.stars | 0);
  }
  m.history.unshift({
    mode: run.mode || 'campaign', day: run.day | 0, kills: run.kills | 0,
    stars: run.stars | 0, built: run.built | 0, salvage: earned,
    date: new Date().toISOString().slice(0, 10),
  });
  m.history.length = Math.min(5, m.history.length);
  saveMeta(m);
  return earned;
}
export function totalStars(stars) {
  let n = 0;
  for (const k in stars) n += stars[k] | 0;
  return n;
}
