import { state, emit, on, addLog, DIFF } from '../core/game-state.js';
import { BIOME, TILE_SIZE } from '../world/world-generator.js';
import { phaseFor } from '../world/day-night.js';
import { Hollowfang } from './hollowfang.js';
import { MireCrawler } from './mire-crawler.js';
import { Wisp } from './wisp.js';
const SPAWN_CHECK_EVERY = 2.5; // seconds between spawn rolls
const SPAWN_MIN_DIST = 380; // px from the player (off the near screen)
const SPAWN_MAX_DIST = 680;
const LOSE_DIST = 520; // chase gives up beyond this
export function nightTarget(day) {
  return Math.min(6, 2 + Math.floor((day - 1) / 2));
}
export class EnemyManager {
  constructor({ world, player, building, inventory, camera, weather = null, corruption = null }) {
    this.world = world;
    this.player = player;
    this.building = building;
    this.inventory = inventory;
    this.camera = camera;
    this.weather = weather;
    this.corruption = corruption;
    this.enemies = [];
    this._spawnT = 0;
    this._noise = null;
    this._dawnLogged = false;
    this._finalLogged = false;
    this.damagePlayer = null;
    on('noise', ({ x, y, radius }) => {
      this._noise = { x, y, radius };
    });
  }
  reset() {
    this.enemies.length = 0;
    this._spawnT = 0;
    this._noise = null;
    this._dawnLogged = false;
    this._finalLogged = false;
  }
  list() {
    return this.enemies.map((e) => ({
      id: e.id, type: e.type || 'hollowfang',
      x: Math.round(e.x), y: Math.round(e.y),
      hp: Math.round(e.hp), maxHp: e.maxHp, state: e.state,
    }));
  }
  dangerCount() {
    let n = 0;
    for (const e of this.enemies) {
      if (e.dead || e.despawning) continue;
      if (e.state !== 'chase' && e.state !== 'attack' && e.state !== 'detect' && e.state !== 'ambush') continue;
      if (Math.hypot(e.x - this.player.x, e.y - this.player.y) < LOSE_DIST) n++;
    }
    return n;
  }
  nearestLight(x, y) {
    let best = null;
    let bestD = Infinity;
    if (this.building) {
      for (const s of this.building.structures) {
        if (s.kind !== 'campfire' || s.fuel <= 0) continue;
        const d = Math.hypot(s.x - x, s.y - y);
        if (d < 200 && d < bestD) { bestD = d; best = { x: s.x, y: s.y, r: 200 }; }
      }
    }
    if (this.inventory && this.inventory.selectedItemId() === 'torch') {
      const d = Math.hypot(this.player.x - x, this.player.y - y);
      if (d < 150 && d < bestD) { bestD = d; best = { x: this.player.x, y: this.player.y, r: 150 }; }
    }
    return best;
  }
  lights() {
    const out = [];
    if (this.building) {
      for (const s of this.building.structures) {
        if (s.kind === 'campfire' && s.fuel > 0) out.push({ x: s.x, y: s.y, r: 200, kind: 'campfire', fuel: s.fuel, ref: s });
      }
    }
    if (this.inventory && this.inventory.selectedItemId() === 'torch') {
      out.push({ x: this.player.x, y: this.player.y, r: 150, kind: 'torch' });
    }
    return out;
  }
  chillNear(x, y) {
    for (const e of this.enemies) {
      if (e.type !== 'wisp' || e.dead || e.despawning) continue;
      if (Math.hypot(e.x - x, e.y - y) < 90) return true;
    }
    return false;
  }
  spawnAt(x, y, opts = {}) {
    const type = opts.type || 'hollowfang';
    let e;
    if (type === 'mire-crawler') e = new MireCrawler(this.world, x, y, state.day);
    else if (type === 'wisp') e = new Wisp(this.world, x, y);
    else e = new Hollowfang(this.world, x, y, state.day);
    if (opts.hp !== undefined) { e.hp = Math.min(e.maxHp, opts.hp); }
    if (opts.state) e.state = opts.state;
    if (opts.tx !== undefined) { e.tx = opts.tx; e.ty = opts.ty; }
    this.enemies.push(e);
    return e;
  }
  _spawnPoint(biomes) {
    const p = this.player;
    for (let attempt = 0; attempt < 40; attempt++) {
      const a = Math.random() * Math.PI * 2;
      const r = SPAWN_MIN_DIST + Math.random() * (SPAWN_MAX_DIST - SPAWN_MIN_DIST);
      const x = p.x + Math.cos(a) * r;
      const y = p.y + Math.sin(a) * r;
      const tx = Math.floor(x / TILE_SIZE);
      const ty = Math.floor(y / TILE_SIZE);
      const b = this.world.biomeAt(tx, ty);
      if (!biomes.includes(b)) continue;
      if (!this.world.walkable(tx, ty)) continue;
      if (this.building && this.building.isNearFire(x, y)) continue;
      if (this.building && this.building.isNearTower(x, y)) continue; // watchtower: no spawns within 220 px
      return { x, y };
    }
    return null;
  }
  update(dt) {
    if (state.scene !== 'play' || state.frozen || state.uiOpen) return;
    const phase = phaseFor(state.clockMinutes).id;
    const isNight = phase === 'dusk' || phase === 'night' || phase === 'midnight';
    const spawnMul = this.weather ? this.weather.spawnFactor() : 1;
    const corruptBoost = this.corruption ? this.corruption.boostAt(this.player.x, this.player.y) : 1;
    if (!isNight) {
      if (this.enemies.length > 0 && !this._dawnLogged) {
        this._dawnLogged = true;
        for (const e of this.enemies) e.beginDespawn();
        addLog('The Hollowfang melts away at dawn.');
      }
    } else {
      this._dawnLogged = false;
      const finalNight = state.day >= 7 && state.flags.beaconLit;
      if (finalNight && !this._finalLogged) {
        this._finalLogged = true;
        addLog('The last night — every Hollowfang in Veyra comes for the Beacon light.');
      }
      this._spawnT += dt;
      const checkEvery = finalNight ? 1.6 : SPAWN_CHECK_EVERY;
      if (this._spawnT >= checkEvery) {
        this._spawnT = 0;
        const alive = this.enemies.filter((e) => !e.dead);
        const fangs = alive.filter((e) => e.type === 'hollowfang' || !e.type).length;
        const crawlers = alive.filter((e) => e.type === 'mire-crawler').length;
        const wisps = alive.filter((e) => e.type === 'wisp').length;
        const diffMul = (DIFF[state.difficulty] || DIFF.survivor).spawn;
        const fangTarget = Math.round((finalNight ? 8 : nightTarget(state.day)) * spawnMul * diffMul);
        const crawlerTarget = Math.max(1, Math.round(Math.min(3, 1 + Math.floor((state.day - 1) / 3)) * diffMul));
        const wispTarget = Math.round((this.building && this.building.structures.some((s) => s.kind === 'campfire' && s.fuel > 0) ? 2 : 1) * diffMul);
        const boost = corruptBoost > 1 ? 2 : 1;
        if (fangs < fangTarget * boost) {
          const pt = this._spawnPoint([BIOME.FOREST, BIOME.SWAMP]);
          if (pt) {
            this.spawnAt(pt.x, pt.y);
            if (alive.length === 0) addLog('Something stirs in the treeline…');
          }
        } else if (crawlers < crawlerTarget) {
          const pt = this._spawnPoint([BIOME.SWAMP]);
          if (pt) this.spawnAt(pt.x, pt.y, { type: 'mire-crawler' });
        } else if (wisps < wispTarget) {
          const pt = this._spawnPoint([BIOME.SWAMP, BIOME.FOREST]);
          if (pt) this.spawnAt(pt.x, pt.y, { type: 'wisp' });
        }
      }
    }
    const ctx = {
      player: this.player,
      lightAt: (x, y) => this.nearestLight(x, y),
      lights: () => this.lights(),
      noise: this._noise,
      detectRange: 260 * (this.weather ? this.weather.detectFactor() : 1),
      damagePlayer: (dmg, x, y, source) => {
        if (this.damagePlayer) this.damagePlayer(dmg, x, y, source || 'Hollowfang');
      },
      damageStructure: (dmg, x, y) => {
        if (this.building) return this.building.damageNearest(x, y, dmg);
        return null;
      },
      drainFire: (light, rate, dt2) => {
        if (this.building && light.ref) {
          light.ref.fuel = Math.max(0, light.ref.fuel - rate * dt2);
          light.fuel = light.ref.fuel;
        }
      },
    };
    this._noise = null; // noise is a one-frame shout
    for (const e of this.enemies) {
      if (e.dead) continue;
      e.update(dt, ctx);
      if (e.dead && e.state === 'dying') this._onKill(e);
    }
    this.enemies = this.enemies.filter((e) => !e.dead);
    state.flags.threatNear = this.dangerCount() > 0;
  }
  _onKill(e) {
    const type = e.type || 'hollowfang';
    if (type === 'mire-crawler') {
      const hides = 2;
      const added = this.inventory ? this.inventory.addItem('animal-hide', hides) : 0;
      const scrap = this.inventory && Math.random() < 0.5 ? this.inventory.addItem('iron-scrap', 1) : 0;
      addLog('Mire Crawler slain — +' + added + ' Animal Hide' + (scrap > 0 ? ', +1 Iron Scrap.' : '.'));
    } else if (type === 'wisp') {
      const added = this.inventory ? this.inventory.addItem('glowmoss', 1) : 0;
      addLog('Wisp banished — +' + added + ' Glowmoss.');
    } else {
      const hides = 1 + (Math.random() < 0.5 ? 1 : 0);
      const added = this.inventory ? this.inventory.addItem('animal-hide', hides) : 0;
      if (added > 0) addLog('Hollowfang slain — +' + added + ' Animal Hide.');
      else addLog('Hollowfang slain.');
    }
    emit('enemy:kill', { type, id: e.id });
  }
  _near6(camera) {
    const p = this.player, out = [];
    for (const e of this.enemies) {
      const s = camera.worldToScreen(e.x, e.y);
      if (s.x > -120 && s.x < camera.viewWidth + 120 && s.y > -120 && s.y < camera.viewHeight + 120) {
        e._d = (e.x - p.x) ** 2 + (e.y - p.y) ** 2;
        out.push(e);
      }
    }
    out.sort((a, b) => a._d - b._d);
    return out.slice(0, 6);
  }
  render(ctx, camera, alpha) {
    for (const e of this._near6(camera)) e.render(ctx, camera, alpha);
  }
  renderGlow(ctx, camera, alpha) {
    for (const e of this._near6(camera)) e.renderGlow(ctx, camera, alpha);
  }
  serialize() {
    return this.enemies
      .filter((e) => !e.dead && e.state !== 'dying')
      .map((e) => ({ type: e.type || 'hollowfang', x: Math.round(e.x), y: Math.round(e.y), hp: Math.round(e.hp) }));
  }
  restore(data) {
    if (!Array.isArray(data)) return false;
    this.enemies.length = 0;
    for (const s of data) {
      if (typeof s.x !== 'number' || typeof s.y !== 'number') continue;
      this.spawnAt(s.x, s.y, { hp: s.hp, type: s.type || 'hollowfang' });
    }
    return true;
  }
}
