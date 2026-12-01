import { Terrain } from './world/terrain.js';
import { Weather } from './world/weather.js';
import { TideSystem } from './world/tide-system.js';
import { DayNight } from './world/day-night.js';
import { Vegetation } from './world/vegetation.js';
import { Gathering } from './systems/gathering.js';
import { Crafting } from './systems/crafting.js';
import { Building } from './systems/building.js';
import { Fishing } from './systems/fishing.js';
import { Player } from './player/player.js';
import { Inventory, ITEMS } from './player/inventory.js';
import { SurvivalStats } from './player/survival-stats.js';
import { Combat } from './player/combat.js';
import { EnemyManager } from './enemies/enemy-manager.js';
import { Quests } from './systems/quests.js';
import { Events } from './systems/events.js';
import { Progression } from './systems/progression.js';
import { Corruption } from './world/corruption.js';
import { Hud } from './ui/hud.js';
import { Journal } from './ui/journal.js';
import { MapOverlay } from './ui/map.js';
import { Callouts } from './ui/callouts.js';
import { Banner } from './ui/banner.js';
import { CraftingMenu } from './ui/crafting-menu.js';
import { InventoryMenu } from './ui/inventory-menu.js';
import { Engine } from './core/engine.js';
import { state, setScene, addLog, on, emit, SCENES } from './core/game-state.js';
import { InputManager } from './core/input-manager.js';
import { Camera } from './core/camera.js';
import { saveGame, loadGame, hasSave, initAutosave, registerSaveProvider, clearSave } from './core/save-system.js';
import { generateWorld, WORLD_SIZE } from './world/world-generator.js';
import { loadSettings, applySettings, dailySeed } from './systems/settings.js';
import { loadMeta, awardRun, totalStars } from './systems/meta.js';
import { AudioEngine } from './systems/audio.js';
import { SettingsScreen } from './ui/settings-screen.js';
import { ModeSelect, loadMode } from './ui/mode-select.js';
import { UpgradesScreen } from './ui/upgrades-screen.js';
import { BuildMenu } from './ui/build-menu.js';
import { applyShot } from './ui/shot-presets.js';
import { drawDecor, drawWreck } from './world/decor-render.js';
import { renderStructure, renderFootpaths, renderGhost, renderGlow } from './systems/building-render.js';
import { radialGlow, verticalBand, vignette, beamSprite } from './core/sprite-cache.js';
const BEACON_LIT_SPRITE = radialGlow('beacon-lit', 340, [[0, 'rgba(255,200,110,0.85)'], [1, 'rgba(255,200,110,0)']]);
const BEACON_NIGHT_SPRITE = radialGlow('beacon-night', 170, [[0, 'rgba(120,180,255,0.20)'], [1, 'rgba(255,200,110,0)']]);
const BEAM_SPRITE = beamSprite('beacon-beam');
const TORCH_HALO_SPRITE = radialGlow('torch-halo', 170, [[0, 'rgba(255,196,110,0.34)'], [1, 'rgba(255,196,110,0)']]);
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot'); // start | play | end | null
const settings = loadSettings();
const meta = loadMeta();
state.settings = settings;
state.meta = meta;
state.metaLevel = (id) => (state.meta && state.meta.upgrades[id]) || 0;
state.mode = params.get('mode') || loadMode() || 'campaign';
const seed = Number(params.get('seed')) || (state.mode === 'daily' ? dailySeed() : 0) || settings.seed || 20261130;
const audio = new AudioEngine(() => settings);
applySettings(settings, audio);
const canvas = document.getElementById('game');
const engine = new Engine(canvas);
const input = new InputManager(canvas);
const world = generateWorld(seed);
const terrain = new Terrain(world);
const dayNight = new DayNight();
const weather = new Weather(world);
const inventory = new Inventory();
const player = new Player(world, inventory);
const camera = new Camera(window.innerWidth, window.innerHeight, WORLD_SIZE, WORLD_SIZE);
const vegetation = new Vegetation(world);
vegetation.setDecorRenderer(drawDecor, drawWreck);
const tide = new TideSystem(world, vegetation);
const crafting = new Crafting(inventory);
const building = new Building({ world, player, input, inventory, hud: null, camera });
building.setRenderer({ structure: renderStructure, footpaths: renderFootpaths, ghost: renderGhost, glow: renderGlow });
player.building = building; // shelter rest bonus reads it
const survival = new SurvivalStats(player, building, weather, () => enemyManager.chillNear(player.x, player.y));
const gathering = new Gathering({ player, input, inventory, vegetation, hud: null, building, camera });
const combat = new Combat({ player, input, inventory, camera, world });
const enemyManager = new EnemyManager({ world, player, building, inventory, camera, weather });
combat.setEnemies(() => enemyManager.enemies);
enemyManager.damagePlayer = (dmg, fx, fy, source) => combat.applyEnemyHit(dmg, fx, fy, source);
const quests = new Quests();
const hud = new Hud(world, player, dayNight, inventory, quests);
building.hud = hud;
gathering.hud = hud;
const corruption = new Corruption(world, inventory, input, hud);
enemyManager.corruption = corruption;
const fishing = new Fishing({ player, input, inventory, building, gathering, world, vegetation });
fishing.hud = hud;
fishing.corruption = corruption;
const events = new Events({ world, vegetation, weather, hud });
const progression = new Progression();
const banner = new Banner();
const journal = new Journal({ quests, progression, events, weather, tide, corruption, survival });
const mapOverlay = new MapOverlay({ world, player, building });
const callouts = new Callouts();
hud.setCombat(combat);
hud.setEnemyList(() => enemyManager.list());
hud.setSystems({ weather, building, engine, map: mapOverlay, survival });
const craftingMenu = new CraftingMenu(crafting, inventory);
const inventoryMenu = new InventoryMenu(inventory);
inventoryMenu.setCombat(combat);
const settingsScreen = new SettingsScreen({ settings, audio });
const upgradesScreen = new UpgradesScreen({ meta, audio });
const modeSelect = new ModeSelect({ meta, settingsScreen, upgradesScreen });
modeSelect.build();
const buildMenu = new BuildMenu({ building, inventory, crafting, input });
window.addEventListener('pointerdown', () => audio.unlock(), { once: true });
window.addEventListener('keydown', () => audio.unlock(), { once: true });
state.seed = seed;
terrain.build();
initAutosave();
registerSaveProvider('inventory', () => inventory.serialize(), (d) => inventory.restore(d));
registerSaveProvider('vegetation', () => vegetation.serialize(), (d) => vegetation.restore(d));
registerSaveProvider('building', () => building.serialize(), (d) => building.restore(d));
registerSaveProvider('quests', () => quests.serialize(), (d) => quests.restore(d));
registerSaveProvider('enemies', () => enemyManager.serialize(), (d) => enemyManager.restore(d));
registerSaveProvider('combat', () => combat.serialize(), (d) => combat.restore(d));
registerSaveProvider('player', () => ({ x: Math.round(player.x), y: Math.round(player.y) }), (d) => {
  if (d && typeof d.x === 'number' && typeof d.y === 'number') {
    player.x = d.x;
    player.y = d.y;
    player.prevX = d.x;
    player.prevY = d.y;
    return true;
  }
  return false;
});
const menuMain = document.getElementById('menu-main');
const menuPause = document.getElementById('menu-pause');
const menuEnd = document.getElementById('menu-end');
const btnContinue = document.getElementById('btn-continue');
function showOnly(el) {
  for (const m of [menuMain, menuPause, menuEnd]) m.classList.add('hidden');
  if (el) el.classList.remove('hidden');
}
function panelsOpen() { return craftingMenu.open || inventoryMenu.open || journal.open || mapOverlay.open || buildMenu.open || settingsScreen.open || upgradesScreen.open; }
function syncUiOpen() { state.uiOpen = panelsOpen(); }
function closePanels() {
  craftingMenu.closePanel();
  inventoryMenu.closePanel();
  journal.close();
  mapOverlay.close();
  buildMenu.closePanel();
  settingsScreen.close();
  upgradesScreen.close();
  syncUiOpen();
}
function resetRun() {
  state.day = 1;
  state.clockMinutes = 7 * 60;
  state.stats.health = 100;
  state.stats.hunger = 100;
  state.stats.temperature = 100;
  state.stats.stamina = 100;
  state.flags.beaconLit = false;
  state.flags.havenBuilt = false;
  state.flags.rescueSignalled = false;
  state.journey = 0;
  state.log.length = 0;
  state.deathCause = null;
  inventory.reset();
  vegetation.reset();
  building.reset();
  quests.reset();
  enemyManager.reset();
  combat.reset();
  survival.reset();
  weather.reset();
  corruption.reset();
  fishing.reset();
  events.reset();
  progression.reset();
  journal.reset();
  mapOverlay.reset();
  document.getElementById('night-report').classList.add('hidden');
  player.stamina = 100;
  player.resetToSpawn();
  camera.snapTo(player.x, player.y);
}
function startNewGame() {
  clearSave();
  resetRun();
  endKind = null;
  document.getElementById('btn-again').textContent = 'Try Again';
  addLog('Day 1 — Dawn breaks over the drowned isles of Veyra.');
  addLog('Find the Ancient Beacon. Build your Haven. Survive to Day 7.');
  setScene(SCENES.PLAY);
  engine.setPaused(false);
  showOnly(null);
}
function continueGame() {
  if (shot) return;
  const data = loadGame();
  if (data) {
    camera.snapTo(player.x, player.y);
    addLog('Welcome back, Haven-keeper. Day ' + state.day + ' continues.');
  } else {
    startNewGame();
    return;
  }
  setScene(SCENES.PLAY);
  engine.setPaused(false);
  showOnly(null);
}
document.getElementById('btn-new').addEventListener('click', startNewGame);
btnContinue.addEventListener('click', continueGame);
document.getElementById('btn-resume').addEventListener('click', () => {
  setScene(SCENES.PLAY);
  engine.setPaused(false);
  showOnly(null);
});
document.getElementById('btn-quit').addEventListener('click', () => {
  saveGame();
  closePanels();
  setScene(SCENES.MENU);
  engine.setPaused(false);
  showOnly(menuMain);
  btnContinue.disabled = !hasSave();
});
document.getElementById('btn-again').addEventListener('click', () => {
  if (endKind === 'win') startNewGame();
  else if (hasSave()) continueGame();
  else startNewGame();
});
on('scene:change', ({ to }) => {
  if (to === SCENES.PAUSE) showOnly(menuPause);
  if (to === SCENES.MENU) showOnly(menuMain);
});
let endKind = null;
const DEATH_PENALTY_IDS = ['driftwood', 'reed-fiber', 'flint', 'herb', 'seashell', 'glowmoss', 'ancient-shard', 'animal-hide', 'bandage', 'torch', 'raw-fish', 'cooked-fish', 'iron-scrap', 'salt-crystal', 'crystal-core', 'clay', 'bone'];
function applyDeathPenalty() {
  const lost = [];
  for (const id of DEATH_PENALTY_IDS) {
    const n = inventory.count(id);
    if (n <= 0) continue;
    const take = Math.round(n * 0.3);
    if (take <= 0) continue;
    inventory.removeItem(id, take);
    lost.push(take + ' ' + (ITEMS[id] ? ITEMS[id].name : id));
  }
  return lost;
}
on('death', () => {
  const day = state.day;
  const lost = applyDeathPenalty();
  state.clockMinutes = 7 * 60;
  state.stats.health = 100;
  state.stats.hunger = 60;
  state.stats.temperature = 80;
  state.stats.stamina = 100;
  player.stamina = 100;
  player.resetToSpawn();
  camera.snapTo(player.x, player.y);
  enemyManager.reset();
  combat.reset();
  survival.reset();
  dayNight.syncPhase();
  saveGame(); // penalized save: Try Again continues from here
  endKind = 'lose';
  setScene(SCENES.GAMEOVER);
  engine.setPaused(true);
  const earned = awardRun(meta, { mode: state.mode, day, kills: progression.run.kills, stars: totalStars(progression.stars), built: progression.run.built });
  const dl = progression.deathLines(day, lost);
  document.getElementById('end-title').textContent = state.mode === 'endless'
    ? 'THE TIDE TOOK YOU — DAY ' + day : 'THE TIDE TOOK YOU';
  document.getElementById('end-text').textContent = dl.text;
  document.getElementById('end-cause').textContent = dl.cause;
  document.getElementById('end-stats').innerHTML = progression.endCardHtml(earned);
  document.getElementById('btn-again').textContent = 'Try Again — Dawn of Day ' + day;
  showOnly(menuEnd);
});
on('day:change', ({ day }) => {
  if (state.scene !== SCENES.PLAY) return;
  if (state.mode === 'endless') {
    addLog('Endless Tide — Day ' + day + ' survived. The water climbs higher.');
    return;
  }
  if (day >= state.rescueDay + 1 && state.flags.beaconLit) {
    endKind = 'win';
    setScene(SCENES.WIN);
    engine.setPaused(true);
    const earned = awardRun(meta, { mode: state.mode, day: state.rescueDay, kills: progression.run.kills, stars: totalStars(progression.stars), built: progression.run.built });
    const wl = progression.winLines();
    document.getElementById('end-title').textContent = 'RESCUE AT DAWN';
    document.getElementById('end-text').textContent = wl.text;
    document.getElementById('end-cause').textContent = '';
    document.getElementById('end-stats').innerHTML = progression.endCardHtml(earned);
    document.getElementById('btn-again').textContent = 'Play Again';
    banner.show('RESCUE AT DAWN', 'The Haven held — you survived Veyra');
    // End menu only AFTER the 3 s banner fades — showing both at once
    // renders the same title twice, overlapping (layered-text bug).
    setTimeout(() => { showOnly(menuEnd); }, 3200);
  } else if (day >= state.rescueDay + 1 && !state.flags.beaconLit) {
    addLog('Day ' + (state.rescueDay + 1) + ' — the rescue window passed with the Beacon dark. Light it, and the next dawn brings the ship.');
  }
});
function tryLightBeacon() {
  if (state.flags.beaconLit) {
    addLog('The beacon burns. Hold the Haven until dawn.');
    return;
  }
  const need = [];
  const gm = inventory.count('glowmoss');
  const sh = inventory.count('ancient-shard');
  if (gm < 2) need.push((2 - gm) + ' more Glowmoss');
  if (sh < 1) need.push('1 Ancient Shard');
  if (need.length > 0) {
    addLog('The Beacon is cold — it needs ' + need.join(' and ') + '.');
    return;
  }
  inventory.removeItem('glowmoss', 2);
  inventory.removeItem('ancient-shard', 1);
  state.flags.beaconLit = true;
  state.flags.rescueSignalled = true;
  addLog('The Ancient Beacon IGNITES — its light climbs into the night sky.');
  banner.show('BEACON LIT', 'Hold the Haven — rescue comes at dawn');
  emit('beacon:lit', {});
}
let lastNightReport = null;
on('night:report', (report) => {
  if (state.scene !== SCENES.PLAY || state.frozen) return;
  lastNightReport = report;
  const body = document.getElementById('night-report-body');
  body.innerHTML = progression.nightReportHtml(report);
  document.getElementById('night-report').classList.remove('hidden');
  state.uiOpen = true;
  engine.setPaused(true);
});
document.getElementById('btn-close-night-report').addEventListener('click', () => {
  document.getElementById('night-report').classList.add('hidden');
  state.uiOpen = panelsOpen();
  engine.setPaused(false);
  if (lastNightReport) {
    banner.show('NIGHT ' + lastNightReport.night + ' SURVIVED',
      'Day ' + (lastNightReport.night + 1) + ' begins — the Beacon waits.');
  }
});
let attractAngle = 0;
const worldView = {
  update(dt) {
    if (state.frozen) return;
    camera.update(dt);
    if (state.scene === SCENES.MENU) {
      attractAngle += dt * 0.05;
      const r = WORLD_SIZE * 0.18;
      const cx = WORLD_SIZE / 2 + Math.cos(attractAngle) * r;
      const cy = WORLD_SIZE / 2 + Math.sin(attractAngle * 0.7) * r;
      camera.follow(cx, cy, 0, 0, dt);
    } else if (state.scene === SCENES.PLAY) {
      camera.follow(player.x, player.y, player.vx, player.vy, dt);
    }
  },
  render(ctx, alpha) {
    ctx.fillStyle = '#0a1a2e';
    ctx.fillRect(0, 0, engine.width, engine.height);
    camera.zoomIn(ctx);
    terrain.render(ctx, camera);
    tide.render(ctx, camera);
    vegetation.render(ctx, camera);
    const b = world.beacon;
    const bs = camera.worldToScreen(b.x, b.y);
    const lit = state.flags.beaconLit;
    const night = dayNight.isNight;
    if (lit || night) {
      const glowR = lit ? 340 : 170;
      ctx.drawImage(lit ? BEACON_LIT_SPRITE : BEACON_NIGHT_SPRITE, bs.x - glowR, bs.y - 60 - glowR);
      if (lit && bs.y > 60) ctx.drawImage(BEAM_SPRITE, bs.x - 26, 0, 52, bs.y - 60);
    }
    player.render(ctx, camera, alpha);
    enemyManager.render(ctx, camera, alpha);
    camera.zoomOut(ctx);
    dayNight.render(ctx, engine.width, engine.height);
    if (dayNight.phase.id === 'dawn' || dayNight.phase.id === 'dusk') {
      ctx.drawImage(verticalBand('day-band', engine.width, engine.height, [[0, 'rgba(255,150,80,0)'], [1, 'rgba(255,120,50,0.22)']]), 0, 0);
    }
    if (dayNight.isNight) ctx.drawImage(vignette('vig', engine.width, engine.height), 0, 0);
    camera.zoomIn(ctx);
    enemyManager.renderGlow(ctx, camera, alpha);
    building.renderGlow(ctx);
    combat.render(ctx, camera);
    fishing.render(ctx, camera);
    camera.zoomOut(ctx);
    weather.render(ctx, camera, engine.width, engine.height);
    if (inventory.selectedItemId() === 'torch') {
      const tp = camera.worldToScreen(player.x, player.y);
      ctx.drawImage(TORCH_HALO_SPRITE, tp.x - 170, tp.y - 6 - 170);
    }
  },
};
const gameplay = {
  update(dt) {
    if (state.frozen) return;
    if (state.scene !== SCENES.PLAY) return;
    if (input.wasPressed('craft')) {
      if (inventoryMenu.open) inventoryMenu.closePanel();
      craftingMenu.toggle();
      syncUiOpen();
      return;
    }
    if (input.wasPressed('inventory')) {
      if (craftingMenu.open) craftingMenu.closePanel();
      inventoryMenu.toggle();
      syncUiOpen();
      return;
    }
    if (input.wasPressed('journal')) {
      journal.toggle();
      syncUiOpen();
      return;
    }
    if (input.wasPressed('map')) {
      mapOverlay.toggle();
      syncUiOpen();
      return;
    }
    if (input.wasPressed('pause')) {
      if (panelsOpen()) closePanels();
      else {
        setScene(SCENES.PAUSE);
        engine.setPaused(true);
      }
      return;
    }
    if (panelsOpen()) return;
    for (let i = 0; i < 8; i++) {
      if (input.wasPressed('hotbar' + (i + 1))) inventory.selectHotbar(i);
    }
    if (input.wasPressed('use')) inventory.useSelected();
    if (input.wasPressed('drop')) inventory.dropSelected();
    player.update(dt, input);
    const cd = Math.hypot(player.x - corruption.heart.x, player.y - corruption.heart.y);
    const dx = player.x - world.beacon.x;
    const dy = player.y - world.beacon.y;
    const nearBeacon = dx * dx + dy * dy < 90 * 90;
    if (nearBeacon) {
      // Beacon first: refuel/repair prompts never cover it, and E lights it
      // even with Driftwood in the pack (building.update skips E near the Beacon).
      hud.setPrompt(state.flags.beaconLit ? 'The Ancient Beacon burns — rescue comes at dawn of Day ' + (state.rescueDay + 1) : 'Press E — Light the Ancient Beacon (2 Glowmoss + 1 Ancient Shard)');
      if (input.wasPressed('interact')) tryLightBeacon();
    } else if (gathering.nearestNode || building.placing || building.refuelTarget || building.repairTarget || fishing.promptActive || cd < 100) {
    } else {
      hud.setPrompt('');
    }
  },
};
const pauseKeys = {
  updateWhenPaused: true,
  update() {
    if (state.scene === SCENES.PAUSE && input.wasPressed('pause')) {
      if (settingsScreen.open || upgradesScreen.open) {
        settingsScreen.close();
        upgradesScreen.close();
        input.endFrame();
        return;
      }
      setScene(SCENES.PLAY);
      engine.setPaused(false);
      showOnly(null);
      input.endFrame(); // drop edges pressed while paused
    }
  },
};
const inputFlush = { update() { input.endFrame(); } };
const shotCtx = { shot, world, player, camera, dayNight, inventory, crafting, building, tide,
  enemyManager, quests, hud, showOnly, menuMain, btnContinue, hasSave };
input.init();
engine.onResize = (w, h) => camera.resize(w, h);
const dayNightModule = {
  init: () => dayNight.init(),
  update: (dt) => dayNight.update(dt),
};
const vegetationModule = {
  update: (dt) => vegetation.update(dt),
};
const enemyModule = {
  update: (dt) => enemyManager.update(dt),
};
const combatModule = {
  update: (dt) => combat.update(dt),
};
const weatherModule = { update: (dt) => weather.update(dt) };
const tideModule = { update: (dt) => tide.update(dt) };
const fishingModule = { update: (dt) => fishing.update(dt) };
const corruptionModule = { update: (dt) => corruption.update(dt, player) };
const mapModule = { update: (dt) => mapOverlay.update(dt) };
engine.register(dayNightModule).register(vegetationModule).register(worldView)
  .register(building).register(gathering).register(enemyModule).register(combatModule).register(survival).register(quests)
  .register(weatherModule).register(tideModule).register(fishingModule).register(corruptionModule).register(mapModule)
  .register(gameplay).register(hud).register(buildMenu).register(pauseKeys).register(inputFlush);
craftingMenu.init();
inventoryMenu.init();
engine.init(state);
applyShot(shotCtx);
engine.start();
applyShot(shotCtx); // re-assert the preset after start (defense in depth)
window.__ashenDebug = {
  state,
  player,
  inventory,
  vegetation,
  gathering,
  crafting,
  building,
  quests,
  dayNight,
  camera,
  engine,
  enemies: enemyManager,
  combat,
  spawnEnemy: (x, y, opts) => enemyManager.spawnAt(x, y, opts || {}),
  clearEnemies: () => enemyManager.reset(),
  enemiesList: () => enemyManager.list(),
  combatState: () => ({
    bleeding: combat.bleeding, bleedTime: Math.round(combat.bleedTime * 10) / 10,
    cooldown: Math.round(combat.cooldown * 100) / 100,
    durability: { ...combat.durability },
  }),
  nodes: () => vegetation.nodes.map((n) => ({ id: n.id, type: n.type, x: Math.round(n.x), y: Math.round(n.y), state: n.state })),
  structures: () => building.structures.map((s) => ({ ...s })),
  stats: () => ({ ...state.stats }),
  quest: () => ({ step: quests.step, done: quests.done, objective: quests.currentObjective(), journey: state.journey }),
  inv: () => ({
    slots: inventory.slots.filter(Boolean).map((s) => ({ ...s })),
    hotbar: [...inventory.hotbar],
    selected: inventory.selected,
    weight: inventory.weight(),
  }),
  teleport: (x, y) => {
    player.x = x;
    player.y = y;
    player.prevX = x;
    player.prevY = y;
    camera.snapTo(x, y);
  },
  setClock: (m) => { state.clockMinutes = m; dayNight.syncPhase(); },
  setStats: (patch) => { Object.assign(state.stats, patch); },
  give: (id, qty) => inventory.addItem(id, qty || 1),
  lightBeacon: () => tryLightBeacon(),
  endKind: () => endKind,
  beacon: () => ({ lit: state.flags.beaconLit, x: world.beacon.x, y: world.beacon.y }),
  weather,
  tide,
  fishing,
  events,
  progression,
  corruption,
  journal,
  mapOverlay,
  banner,
  callouts,
  calloutState: () => callouts.list(),
  stars: () => ({ ...progression.stars }),
  setWeather: (kind) => weather.setWeather(kind),
  weatherState: () => ({ kind: weather.kind, tempDrain: weather.tempDrain(), detectFactor: weather.detectFactor(), spawnFactor: weather.spawnFactor(), lightning: weather._flash }),
  tideState: () => ({ level: Math.round(state.tideLevel * 100) / 100, isLow: tide.isLow, tide: state.tide }),
  fishingState: () => ({ casting: fishing._casting, marker: Math.round(fishing._marker * 100) / 100, nearWater: fishing.nearWater(), promptActive: fishing.promptActive }),
  journalState: () => ({ open: journal.open, resources: [...journal.resources], recipes: [...journal.recipes], creatures: [...journal.creatures], achievements: events.unlocked.size }),
  nightReport: () => lastNightReport,
  deathReport: () => progression.getDeathReport(),
  corruptionState: () => ({ cleansed: corruption.cleansed, heart: { x: Math.round(corruption.heart.x), y: Math.round(corruption.heart.y) } }),
};
