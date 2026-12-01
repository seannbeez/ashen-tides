// minimap + fog of war
import { state } from '../core/game-state.js';
import { BIOME, TILE_SIZE, WORLD_TILES } from '../world/world-generator.js';
const MAP_COLORS = Object.freeze({
  [BIOME.DEEP_SEA]: '#0b3d5c',
  [BIOME.SHALLOW_SEA]: '#1b7f8e',
  [BIOME.SAND]: '#d9b380',
  [BIOME.FOREST]: '#1e6b3a',
  [BIOME.SWAMP]: '#4a6b2f',
  [BIOME.ROCK]: '#6b6f7a',
});
export class MapOverlay {
  constructor({ world, player, building }) {
    this.world = world;
    this.player = player;
    this.building = building;
    this.open = false;
    this.visited = new Set();
    this._markT = 0;
    this.el = document.getElementById('map-overlay');
    this.canvas = document.getElementById('map-canvas');
    const closeBtn = document.getElementById('btn-close-map');
    if (closeBtn) closeBtn.addEventListener('click', () => this.close());
  }
  reset() {
    this.visited.clear();
  }
  update(dt) {
    if (state.scene !== 'play' || state.frozen) return;
    this._markT -= dt;
    if (this._markT > 0) return;
    this._markT = 0.5;
    const px = Math.floor(this.player.x / TILE_SIZE);
    const py = Math.floor(this.player.y / TILE_SIZE);
    for (let dy = -5; dy <= 5; dy++) {
      for (let dx = -5; dx <= 5; dx++) {
        if (dx * dx + dy * dy > 30) continue;
        const tx = px + dx;
        const ty = py + dy;
        if (tx < 0 || ty < 0 || tx >= WORLD_TILES || ty >= WORLD_TILES) continue;
        this.visited.add(ty * WORLD_TILES + tx);
      }
    }
  }
  toggle() {
    if (this.open) this.close();
    else this.openPanel();
  }
  openPanel() {
    this.open = true;
    state.uiOpen = true;
    this.render();
    if (this.el) this.el.classList.remove('hidden');
  }
  close() {
    this.open = false;
    state.uiOpen = false;
    if (this.el) this.el.classList.add('hidden');
  }
  render() {
    if (!this.canvas) return;
    const S = 384;
    const g = this.canvas.getContext('2d');
    const scale = S / WORLD_TILES;
    g.fillStyle = '#060a14';
    g.fillRect(0, 0, S, S);
    for (let ty = 0; ty < WORLD_TILES; ty++) {
      for (let tx = 0; tx < WORLD_TILES; tx++) {
        if (!this.visited.has(ty * WORLD_TILES + tx)) continue;
        g.fillStyle = MAP_COLORS[this.world.biomeAt(tx, ty)] || '#0b3d5c';
        g.fillRect(tx * scale, ty * scale, scale + 0.5, scale + 0.5);
      }
    }
    const mark = (x, y, color, r) => {
      g.fillStyle = color;
      g.beginPath();
      g.arc((x / (WORLD_TILES * TILE_SIZE)) * S, (y / (WORLD_TILES * TILE_SIZE)) * S, r, 0, Math.PI * 2);
      g.fill();
    };
    const b = this.world.beacon;
    const bx = (b.x / (WORLD_TILES * TILE_SIZE)) * S;
    const by = (b.y / (WORLD_TILES * TILE_SIZE)) * S;
    g.fillStyle = '#ffc46e';
    g.beginPath();
    g.moveTo(bx, by - 7);
    g.lineTo(bx + 5, by);
    g.lineTo(bx, by + 7);
    g.lineTo(bx - 5, by);
    g.closePath();
    g.fill();
    if (this.building) {
      for (const s of this.building.structures) mark(s.x, s.y, '#ff7a3d', 3);
    }
    const px = (this.player.x / (WORLD_TILES * TILE_SIZE)) * S;
    const py = (this.player.y / (WORLD_TILES * TILE_SIZE)) * S;
    g.fillStyle = '#1a2234';
    g.beginPath();
    g.arc(px, py, 5, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(px, py, 3, 0, Math.PI * 2);
    g.fill();
  }
}
