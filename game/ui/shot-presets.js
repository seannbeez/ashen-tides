// Screenshot presets (?shot=start|play|end). Moved out of main.js: render-only
// scaffolding, not game logic. main.js passes a context object with the live
// instances; behaviour is identical to the original inline version.
import { state, emit, addLog, setScene, SCENES } from '../core/game-state.js';
import { BIOME, TILE_SIZE } from '../world/world-generator.js';
let shotApplied = false;
// Shared village staging for the dense screenshots: 21 structures around
// the Beacon — full palisade + gate, 2 watchtowers, 3 shelters, garden,
// drying-rack, rain collector, storage crate, spike trap, campfire.
function stageVillage(b, building) {
  building.placeCampfire(b.x - 119, b.y + 68, 100);
  for (const [dx, dy] of [[187, 119], [264, 119], [187, 196], [264, 196], [111, 119], [340, 119], [340, 196], [111, 196]]) building.placeWall(b.x + dx, b.y + dy);
  building.place('defensive-gate', b.x + 224, b.y + 272);
  building.placeLeanTo(b.x - 272, b.y + 51);
  building.placeLeanTo(b.x - 272, b.y + 153);
  building.placeLeanTo(b.x - 204, b.y - 102);
  building.place('watchtower', b.x + 340, b.y - 102);
  building.place('watchtower', b.x - 340, b.y - 136);
  building.place('herb-garden', b.x - 323, b.y + 204);
  building.place('drying-rack', b.x - 102, b.y + 204);
  building.place('rain-collector', b.x + 102, b.y - 153);
  building.place('storage-crate', b.x - 238, b.y + 238);
  building.place('spike-trap', b.x + 400, b.y + 68);
}
export function applyShot(ctx) {
  const first = !shotApplied;
  shotApplied = true;
  const { shot, world, player, camera, dayNight, inventory, crafting, building, tide,
    enemyManager, quests, hud, showOnly, menuMain, btnContinue, hasSave } = ctx;
  if (shot === 'start') {
    state.frozen = true;
    state.clockMinutes = 6 * 60 + 30; // dawn
    state.day = 1;
    camera.snapTo(world.beacon.x, world.beacon.y);
    dayNight.syncPhase();
    setScene(SCENES.MENU);
    showOnly(menuMain);
  } else if (shot === 'play') {
    state.frozen = true;
    state.clockMinutes = 12 * 60; // mid-day
    state.day = 2;
    if (first) {
      hud._suppressNotify = true;
      inventory.addItem('driftwood', 3);
      inventory.addItem('flint', 2);
      inventory.addItem('reed-fiber', 1);
      inventory.addItem('herb', 2);
      emit('gather', { type: 'driftwood', qty: 3 });
      emit('gather', { type: 'flint', qty: 1 });
      crafting.craft('stone-axe');
      crafting.craft('torch');
      inventory.selectHotbar(inventory.hotbar.indexOf('stone-axe'));
      hud._suppressNotify = false;
      addLog('Day 2 — The sun stands high over Veyra.');
      addLog('Gather wood and stone. The Haven site waits near the Beacon.');
    }
    player.resetToSpawn();
    camera.snapTo(player.x, player.y);
    dayNight.syncPhase();
    setScene(SCENES.PLAY);
    showOnly(null);
  } else if (shot === 'end') {
    state.frozen = true;
    state.clockMinutes = 21 * 60 + 30; // night
    state.day = 6;
    state.flags.beaconLit = true;
    if (first) {
      hud._suppressNotify = true; // see the play preset: no toasts in a render
      inventory.addItem('stone-axe', 1);
      inventory.addItem('torch', 2);
      inventory.addItem('bandage', 1);
      hud._suppressNotify = false;
      building.placeCampfire(world.beacon.x - 70, world.beacon.y + 40, 80);
      building.placeWall(world.beacon.x + 110, world.beacon.y + 70);
      building.placeWall(world.beacon.x + 155, world.beacon.y + 70);
      building.placeWall(world.beacon.x + 110, world.beacon.y + 115);
      building.placeLeanTo(world.beacon.x - 160, world.beacon.y + 30);
      enemyManager.spawnAt(world.beacon.x + 170, world.beacon.y + 60, { state: 'retreat' });
      quests.restore({ step: 15, counts: {}, done: false });
      state.stats.health = 88;
      state.stats.hunger = 62;
      state.stats.temperature = 78;
      state.stats.stamina = 100;
      addLog('Day 6 — Night falls. The Beacon burns against the dark.');
      addLog('One more dawn. Hold the Haven until rescue.');
    }
    player.x = world.beacon.x - 70;
    player.y = world.beacon.y + 90;
    player.prevX = player.x;
    player.prevY = player.y;
    camera.snapTo(world.beacon.x, world.beacon.y);
    dayNight.syncPhase();
    setScene(SCENES.PLAY);
    showOnly(null);
  } else if (shot === 'base') {
    state.frozen = true;
    state.clockMinutes = 19 * 60; // early night — firelight pops, threat reads
    state.day = 5;
    if (first) {
      hud._suppressNotify = true;
      stageVillage(world.beacon, building);
      // One real Hollowfang in frame, near the fire: C1 wants a threat on screen.
      enemyManager.spawnAt(world.beacon.x + 180, world.beacon.y + 180, { type: 'hollowfang' });
      inventory.addItem('driftwood', 3);
      inventory.addItem('flint', 2);
      inventory.addItem('reed-fiber', 1);
      inventory.addItem('herb', 2);
      emit('gather', { type: 'driftwood', qty: 4 });
      emit('gather', { type: 'flint', qty: 3 });
      crafting.craft('stone-axe');
      crafting.craft('torch');
      inventory.selectHotbar(inventory.hotbar.indexOf('stone-axe'));
      inventory.addItem('glowmoss', 2);
      inventory.addItem('bandage', 1);
      inventory.addItem('raw-fish', 2);
      inventory.addItem('cooked-fish', 1);
      quests.restore({ step: 9, counts: {}, done: false });
      hud._suppressNotify = false;
      // Fresh pickup toast: toasts ignore frozen, so this shows in the cover.
      inventory.addItem('driftwood', 2);
      addLog('Day 5 — Night falls over the Haven. The palisade stands; the Beacon waits.');
      addLog('Gather wood and stone. The Haven site waits near the Beacon.');
    }
    player.x = world.beacon.x - 40;
    player.y = world.beacon.y + 120;
    player.prevX = player.x;
    player.prevY = player.y;
    camera.snapTo(player.x, player.y);
    camera.zoom = 1.25;
    dayNight.syncPhase();
    setScene(SCENES.PLAY);
    showOnly(null);
  } else if (shot === 'storm') {
    state.frozen = true;
    state.clockMinutes = 22 * 60; // night
    state.day = 5;
    if (first) {
      hud._suppressNotify = true;
      const b = world.beacon;
      stageVillage(b, building);
      const walls = building.structures.filter((s) => s.kind === 'wooden-wall');
      if (walls.length) walls[0].hp = 22; // one wall already mauled — HP bar reads mid-fight
      inventory.addItem('flint-spear', 1);
      inventory.addItem('bandage', 2);
      inventory.addItem('torch', 1);
      inventory.addItem('driftwood', 3); // stock for the storm sacrifice choice
      inventory.selectHotbar(inventory.hotbar.indexOf('flint-spear'));
      quests.restore({ step: 9, counts: {}, done: false });
      hud._suppressNotify = false;
      addLog('Day 5 — The storm breaks over the Haven. Hold the palisade.');
      const foes = ['hollowfang', 'hollowfang', 'mire-crawler', 'hollowfang', 'wisp', 'mire-crawler', 'hollowfang', 'wisp'];
      for (let k = 0; k < foes.length; k++) {
        enemyManager.spawnAt(b.x + 280 + (k % 3) * 45, b.y - 20 + Math.floor(k / 3) * 55, { type: foes[k] });
      }
      // Bottom-left cluster fills the dark corner: torch + glowing shelter + pool.
      building.placeCampfire(b.x - 460, b.y + 330, 100);
      building.placeLeanTo(b.x - 520, b.y + 300);
    }
    player.x = world.beacon.x - 40;
    player.y = world.beacon.y + 120;
    player.prevX = player.x;
    player.prevY = player.y;
    camera.snapTo(player.x, player.y);
    camera.zoom = 1.25;
    dayNight.syncPhase();
    setScene(SCENES.PLAY);
    showOnly(null);
  } else if (shot === 'drowning') {
    // THE DROWNING: high tide (18:00 = level 1.0) + storm. The shore outpost
    // stands on real sand at the waterline: the tide wash + foam cover it,
    // the wreck floats offshore, enemies wade in from the sea. The capture
    // script sets the storm + the banner (real state: tide 100% + storm).
    state.frozen = true;
    state.clockMinutes = 18 * 60; // levelFor(1080) = 1.0
    state.day = 5;
    if (first) {
      hud._suppressNotify = true;
      const b = world.beacon;
      stageVillage(b, building);
      // Shore nearest the wreck: walk from the wreck toward the beacon until
      // sand — the outpost + the boat share one frame. Falls back to the
      // nearest shore in 8 directions if there is no wreck.
      let shore = null;
      const w = tide && tide.seaWreck;
      if (w) {
        const dx = b.x - w.x, dy = b.y - w.y, dist = Math.hypot(dx, dy) || 1;
        for (let d = 0; d <= 700; d += 32) {
          const x = w.x + (dx / dist) * d, y = w.y + (dy / dist) * d;
          const bi = world.biomeAt(Math.floor(x / TILE_SIZE), Math.floor(y / TILE_SIZE));
          if (bi === BIOME.SAND) { shore = { x, y, a: Math.atan2(dy, dx) }; break; }
        }
      }
      if (!shore) {
        for (let ang = 0; ang < 8 && !shore; ang++) {
          const a = (ang / 8) * Math.PI * 2;
          for (let d = 320; d <= 1200; d += 32) {
            const x = b.x + Math.cos(a) * d, y = b.y + Math.sin(a) * d;
            const bi = world.biomeAt(Math.floor(x / TILE_SIZE), Math.floor(y / TILE_SIZE));
            if (bi === BIOME.SAND || bi === BIOME.SHALLOW_SEA) { shore = { x, y, a }; break; }
          }
        }
      }
      if (shore) {
        const sx = shore.x, sy = shore.y;
        const ux = Math.cos(shore.a), uy = Math.sin(shore.a);
        // Outpost on the sand: palisade + tower + campfire at the waterline.
        for (let k = 0; k < 4; k++) building.placeWall(sx - ux * 40 + -uy * (k - 1.5) * 55, sy - uy * 40 + ux * (k - 1.5) * 55);
        building.place('watchtower', sx - ux * 90, sy - uy * 90);
        building.placeCampfire(sx - ux * 60 + -uy * 90, sy - uy * 60 + ux * 90, 100);
        building.placeWall(sx - ux * 40 + -uy * 2.5 * 55, sy - uy * 40 + ux * 2.5 * 55).hp = 30;
        inventory.addItem('flint-spear', 1);
        inventory.addItem('bandage', 2);
        inventory.addItem('torch', 1);
        inventory.selectHotbar(inventory.hotbar.indexOf('flint-spear'));
        const foes = ['hollowfang', 'mire-crawler', 'hollowfang', 'mire-crawler', 'wisp'];
        for (let k = 0; k < foes.length; k++) {
          enemyManager.spawnAt(sx + ux * (60 + k * 35), sy + uy * (60 + k * 35), { type: foes[k] });
        }
        player.x = sx - ux * 110; player.y = sy - uy * 110;
        player.prevX = player.x; player.prevY = player.y;
        if (w) { camera.snapTo((sx + w.x) / 2, (sy + w.y) / 2); camera.zoom = 1.1; }
        else { camera.snapTo((player.x + sx) / 2, (player.y + sy) / 2); camera.zoom = 1.2; }
        state._drownShore = { x: Math.round(sx), y: Math.round(sy) };
      } else {
        camera.snapTo(b.x, b.y);
        camera.zoom = 1.2;
      }
      quests.restore({ step: 9, counts: {}, done: false });
      hud._suppressNotify = false;
      addLog('Day 5 — The tide is at its highest. The sea takes back Veyra.');
    }
    dayNight.syncPhase();
    setScene(SCENES.PLAY);
    showOnly(null);
  } else if (shot === 'win') {
    state.frozen = true;
    state.clockMinutes = 12 * 60; // mid-day
    state.day = 7;
    if (first) {
      hud._suppressNotify = true;
      const b = world.beacon;
      stageVillage(b, building);
      // A developed run, staged through the game's own counters.
      for (let k = 0; k < 7; k++) emit('enemy:kill', { type: 'hollowfang' });
      for (let k = 0; k < 3; k++) emit('enemy:kill', { type: 'mire-crawler' });
      emit('damage:taken', { source: 'Hollowfang', amount: 18, dist: 29 });
      emit('gather', { type: 'driftwood', qty: 12 });
      emit('gather', { type: 'flint', qty: 8 });
      emit('gather', { type: 'herb', qty: 4 });
      for (let k = 0; k < 9; k++) emit('craft', { result: 'torch' });
      inventory.addItem('driftwood', 3);
      inventory.addItem('flint', 2);
      inventory.addItem('reed-fiber', 1);
      inventory.addItem('herb', 2);
      inventory.addItem('glowmoss', 2);
      inventory.addItem('ancient-shard', 1);
      inventory.addItem('bandage', 2);
      inventory.addItem('cooked-fish', 2);
      crafting.craft('stone-axe');
      inventory.selectHotbar(inventory.hotbar.indexOf('stone-axe'));
      if (state.meta) {
        state.meta.upgrades = { pack: 2, spear: 1, hearth: 1 };
        state.meta.records.campaign = { day: 5, stars: 11 };
        state.meta.history = [
          { mode: 'campaign', day: 5, kills: 6, stars: 11, built: 12, salvage: 91, date: '2026-11-30' },
          { mode: 'campaign', day: 3, kills: 2, stars: 5, built: 6, salvage: 48, date: '2026-11-29' },
        ];
      }
      quests.restore({ step: 15, counts: {}, done: false });
      hud._suppressNotify = false;
      addLog('Day 7 — The Beacon is ready. Light it, and the rescue comes at dawn.');
    }
    player.x = world.beacon.x - 50;
    player.y = world.beacon.y + 50;
    player.prevX = player.x;
    player.prevY = player.y;
    camera.snapTo(world.beacon.x, world.beacon.y);
    camera.zoom = 1.2;
    dayNight.syncPhase();
    setScene(SCENES.PLAY);
    showOnly(null);
  } else if (shot === 'noon') {
    // Shot 1 — bright noon cover: shore outpost, full hotbar, 1 Hollowfang at
    // the forest edge. Enemies melt at dawn (1.5 s fade) — capture fast after unfreeze.
    state.frozen = true;
    state.clockMinutes = 12 * 60; // noon
    state.day = 2;
    if (first) {
      hud._suppressNotify = true;
      const b = world.beacon;
      let shore = null;
      for (let ang = 0; ang < 8 && !shore; ang++) {
        const a = (ang / 8) * Math.PI * 2;
        for (let d = 320; d <= 1200; d += 32) {
          const x = b.x + Math.cos(a) * d, y = b.y + Math.sin(a) * d;
          const bi = world.biomeAt(Math.floor(x / TILE_SIZE), Math.floor(y / TILE_SIZE));
          if (bi === BIOME.SAND) { shore = { x, y, a }; break; }
        }
      }
      const sx = shore ? shore.x : b.x, sy = shore ? shore.y : b.y;
      const sa = shore ? shore.a : 0;
      building.placeCampfire(sx - 60, sy + 40, 100);
      building.placeWall(sx + 80, sy - 20);
      building.placeWall(sx + 80, sy + 40);
      building.placeLeanTo(sx - 140, sy - 60);
      // Hollowfang inland from the player (toward the beacon/forest), 180 px —
      // close enough to read clearly at 300 px, far enough not to touch the player.
      enemyManager.spawnAt(sx - 40 - Math.cos(sa) * 180, sy + 90 - Math.sin(sa) * 180, { type: 'hollowfang' });
      inventory.addItem('flint-spear', 1);
      inventory.addItem('reinforced-spear', 1);
      inventory.addItem('torch', 2);
      inventory.addItem('bandage', 2);
      inventory.addItem('cooked-fish', 2);
      inventory.addItem('glowmoss', 2);
      inventory.addItem('ancient-shard', 1);
      inventory.addItem('iron-scrap', 2);
      inventory.selectHotbar(inventory.hotbar.indexOf('reinforced-spear'));
      quests.restore({ step: 3, counts: {}, done: false });
      hud._suppressNotify = false;
      addLog('Day 2 — The sun stands high over Veyra. The shore is rich; the forest watches.');
      state._noonShore = { x: Math.round(sx), y: Math.round(sy) };
    }
    const sh = state._noonShore || { x: world.beacon.x, y: world.beacon.y };
    player.x = sh.x - 40; player.y = sh.y + 90;
    player.prevX = player.x; player.prevY = player.y;
    camera.snapTo(player.x, player.y);
    camera.zoom = 1.25;
    dayNight.syncPhase();
    setScene(SCENES.PLAY);
    showOnly(null);
  } else if (shot === 'hero') {
    // Shot 1 — HERO COVER (Tahap 11): Day 4, 10:30 Morning, CLEAR. The full
    // Haven in one frame: Beacon + 21-structure village on the left, the
    // foamy shore + driftwood/shell/shard nodes on the right, 2 Hollowfang
    // + 1 Mire Crawler lurking at the west treeline. Camera centre
    // (2832,2020) zoom 1.0 was picked from the probed layout (beacon
    // 2576,2032; shore 3088,2032; giant-rock 2956,2332; flint 3055,1708).
    // Enemies are spawned while frozen, so the daytime despawn never runs
    // and they stay at full opacity for the capture.
    state.frozen = true;
    state.clockMinutes = 10 * 60 + 30; // 10:30 morning
    state.day = 4;
    if (first) {
      hud._suppressNotify = true;
      const b = world.beacon;
      stageVillage(b, building);
      // Threats at the west treeline, inside the frame, outside the firelight.
      enemyManager.spawnAt(b.x - 226, b.y - 132, { type: 'hollowfang' });
      enemyManager.spawnAt(b.x - 196, b.y + 168, { type: 'hollowfang' });
      enemyManager.spawnAt(b.x - 256, b.y + 18, { type: 'mire-crawler' });
      inventory.addItem('flint-spear', 1);
      inventory.addItem('reinforced-spear', 1);
      inventory.addItem('torch', 2);
      inventory.addItem('bandage', 2);
      inventory.addItem('cooked-fish', 2);
      inventory.addItem('glowmoss', 2);
      inventory.addItem('ancient-shard', 1);
      inventory.addItem('iron-scrap', 2);
      inventory.selectHotbar(inventory.hotbar.indexOf('reinforced-spear'));
      quests.restore({ step: 9, counts: {}, done: false });
      hud._suppressNotify = false;
      inventory.addItem('driftwood', 2); // fresh pickup toast, top-left
      addLog('Day 4 — Morning over the Haven. The Beacon stands; the forest watches.');
      addLog('The shore is rich. The tide is coming — build, and hold the gate.');
    }
    player.x = world.beacon.x + 224; player.y = world.beacon.y + 148;
    player.prevX = player.x; player.prevY = player.y;
    camera.snapTo(world.beacon.x + 256, world.beacon.y - 12);
    camera.zoom = 1.0;
    dayNight.syncPhase();
    setScene(SCENES.PLAY);
    showOnly(null);
  } else if (shot === 'craft') {
    // Shot 2 — dusk crafting: full Haven staged, materials in the pack so the
    // recipe costs read green. The panel itself is opened by the capture script.
    state.frozen = true;
    state.clockMinutes = 17 * 60 + 15; // dusk
    state.day = 4;
    if (first) {
      hud._suppressNotify = true;
      const b = world.beacon;
      stageVillage(b, building);
      // Hotbar first (8 diverse real items), then crafting stock.
      inventory.addItem('flint-spear', 1);
      inventory.addItem('reinforced-spear', 1);
      inventory.addItem('torch', 2);
      inventory.addItem('bandage', 2);
      inventory.addItem('cooked-fish', 2);
      inventory.addItem('glowmoss', 2);
      inventory.addItem('ancient-shard', 1);
      inventory.addItem('iron-scrap', 2);
      inventory.addItem('driftwood', 8);
      inventory.addItem('flint', 4);
      inventory.addItem('herb', 4);
      inventory.addItem('reed-fiber', 4);
      inventory.addItem('clay', 2);
      inventory.addItem('bone', 2);
      inventory.addItem('animal-hide', 2);
      inventory.selectHotbar(inventory.hotbar.indexOf('reinforced-spear'));
      quests.restore({ step: 9, counts: {}, done: false });
      hud._suppressNotify = false;
      addLog('Day 4 — Dusk over the Haven. The palisade stands; the Beacon waits.');
    }
    player.x = world.beacon.x - 40; player.y = world.beacon.y + 120;
    player.prevX = player.x; player.prevY = player.y;
    camera.snapTo(world.beacon.x, world.beacon.y);
    camera.zoom = 1.2;
    dayNight.syncPhase();
    setScene(SCENES.PLAY);
    showOnly(null);
  } else if (shot === 'fight') {
    // Shot 3 — night storm combat: wall + spike trap line, campfire far enough
    // (~280 px) that crawlers still approach. Weather is set by the capture
    // script while frozen, so no callout covers the fight.
    state.frozen = true;
    state.clockMinutes = 23 * 60 + 15; // night
    state.day = 5;
    if (first) {
      hud._suppressNotify = true;
      const b = world.beacon;
      stageVillage(b, building);
      const walls = building.structures.filter((s) => s.kind === 'wooden-wall');
      if (walls.length) walls[0].hp = 22;
      building.placeWall(b.x + 180, b.y + 150);
      building.place('spike-trap', b.x + 230, b.y + 150);
      inventory.addItem('reinforced-spear', 1);
      inventory.addItem('flint-spear', 1);
      inventory.addItem('bandage', 2);
      inventory.addItem('torch', 1);
      inventory.addItem('cooked-fish', 1);
      inventory.addItem('glowmoss', 1);
      inventory.addItem('ancient-shard', 1);
      inventory.addItem('iron-scrap', 2);
      inventory.selectHotbar(inventory.hotbar.indexOf('reinforced-spear'));
      quests.restore({ step: 9, counts: {}, done: false });
      hud._suppressNotify = false;
      addLog('Day 5 — The storm breaks over the Haven. Hold the palisade.');
      const foes = ['hollowfang', 'mire-crawler', 'hollowfang', 'mire-crawler'];
      for (let k = 0; k < foes.length; k++) {
        enemyManager.spawnAt(b.x + 300 + (k % 2) * 50, b.y + 110 + Math.floor(k / 2) * 80, { type: foes[k] });
      }
      state.stats.health = 70;
      state.stats.hunger = 90;
      state.stats.temperature = 90;
    }
    player.x = world.beacon.x + 150; player.y = world.beacon.y + 150;
    player.prevX = player.x; player.prevY = player.y;
    camera.snapTo(player.x, player.y);
    camera.zoom = 1.25;
    dayNight.syncPhase();
    setScene(SCENES.PLAY);
    showOnly(null);
  } else {
    camera.snapTo(world.beacon.x, world.beacon.y);
    dayNight.syncPhase();
    setScene(SCENES.MENU);
    showOnly(menuMain);
  }
  btnContinue.disabled = shot ? true : !hasSave();
}
