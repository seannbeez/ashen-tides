import { BIOME, TILE_SIZE, WORLD_TILES } from './world-generator.js';
const CH = 16, CP = CH * TILE_SIZE;
import { PAL } from '../data/tables.min.js';
const css = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const h1 = (i, s) => (((i * 2654435761) ^ (s * 40503)) >>> 0) % 1000 / 1000;
export class Terrain {
  constructor(world) {
    this.world = world;
    this.chunks = new Map();
    this.chunkCount = Math.ceil(WORLD_TILES / CH);
  }
  build() {
    this.chunks.clear();
    for (let cy = 0; cy < this.chunkCount; cy++)
      for (let cx = 0; cx < this.chunkCount; cx++)
        this.chunks.set(cx + ',' + cy, this._paintChunk(cx, cy));
  }
  _paintChunk(cx, cy) {
    const c = document.createElement('canvas');
    c.width = CP; c.height = CP;
    const g = c.getContext('2d');
    const { tiles, height, moisture } = this.world;
    const N = WORLD_TILES;
    for (let ty = 0; ty < CH; ty++) {
      for (let tx = 0; tx < CH; tx++) {
        const wx = cx * CH + tx, wy = cy * CH + ty;
        if (wx >= N || wy >= N) continue;
        const i = wy * N + wx;
        const own = PAL[tiles[i]][1];
        const nb = [i - 1, i + 1, i - N, i + N];
        const col = [0, 0, 0];
        for (let k = 0; k < 3; k++) {
          let v = own[k] * 0.52;
          for (const j of nb) {
            const bj = (j >= 0 && j < N * N) ? tiles[j] : tiles[i];
            v += PAL[bj][1][k] * 0.12;
          }
          col[k] = v;
        }
        let v = (height[i] - 0.5) * 26 + (moisture[i] - 0.5) * 12;
        for (const j of nb) {
          const bj = (j >= 0 && j < N * N) ? j : i;
          v = v * 0.7 + ((height[bj] - 0.5) * 26 + (moisture[bj] - 0.5) * 12) * 0.075;
        }
        v = Math.round(v);
        const px = tx * TILE_SIZE, py = ty * TILE_SIZE;
        g.fillStyle = css([col[0] + v, col[1] + v, col[2] + v]);
        g.fillRect(px - 1, py - 1, TILE_SIZE + 2, TILE_SIZE + 2);
        const s1 = h1(i, 1), s2 = h1(i, 2);
        g.fillStyle = `rgba(255,255,255,${0.05 + s1 * 0.05})`;
        g.beginPath();
        g.ellipse(px + 4 + s1 * 24, py + 6 + s2 * 20, 12, 6, s1 * 3, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = `rgba(0,0,0,${0.04 + s2 * 0.05})`;
        g.beginPath();
        g.ellipse(px + 8 + s2 * 18, py + 16 + s1 * 12, 13, 6, s2 * 3, 0, Math.PI * 2);
        g.fill();
        for (let e = 0; e < 4; e++) {
          const dx = e === 0 ? 1 : e === 1 ? -1 : 0, dy = e === 2 ? 1 : e === 3 ? -1 : 0;
          const nx = wx + dx, ny = wy + dy;
          if (nx < 0 || nx >= N || ny < 0 || ny >= N) continue;
          const nb2 = tiles[ny * N + nx];
          if (nb2 === tiles[i]) continue;
          const nc = PAL[nb2][1];
          const ex = dx !== 0 ? (dx > 0 ? TILE_SIZE : 0) : 0;
          const ey = dy !== 0 ? (dy > 0 ? TILE_SIZE : 0) : 0;
          for (let k = 0; k < 2; k++) {
            const along = (e < 2 ? py : px) + 6 + h1(i, 30 + e * 2 + k) * 20;
            g.fillStyle = css([(own[0] + nc[0]) / 2, (own[1] + nc[1]) / 2, (own[2] + nc[2]) / 2], 0.6);
            g.beginPath();
            g.arc(e < 2 ? px + ex : along, e < 2 ? along : py + ey, 5 + h1(i, 40 + e * 2 + k) * 5, 0, Math.PI * 2);
            g.fill();
          }
          g.fillStyle = css(nc, 0.5);
          for (let k = 0; k < 5; k++) {
            const along = (e < 2 ? py : px) + h1(i, 50 + e * 5 + k) * TILE_SIZE;
            g.beginPath();
            g.arc(e < 2 ? px + ex + (h1(i, 60 + e * 5 + k) - 0.5) * 8 : along,
              e < 2 ? along : py + ey + (h1(i, 60 + e * 5 + k) - 0.5) * 8, 1.8, 0, Math.PI * 2);
            g.fill();
          }
        }
        if (tiles[i] === BIOME.SHALLOW_SEA || tiles[i] === BIOME.DEEP_SEA) {
          const wy1 = py + 8 + s1 * 16;
          g.strokeStyle = 'rgba(255,255,255,0.10)';
          g.lineWidth = 1.5;
          g.beginPath();
          g.moveTo(px + 2, wy1);
          g.quadraticCurveTo(px + 16, wy1 - 3 + s2 * 4, px + TILE_SIZE - 2, wy1 + 2);
          g.stroke();
        }
        if (tiles[i] === BIOME.SAND) {
          g.strokeStyle = 'rgba(255,250,235,0.5)';
          g.lineWidth = 2;
          g.beginPath();
          g.moveTo(px + 2, py + TILE_SIZE - 4 - s1 * 6);
          g.quadraticCurveTo(px + 16, py + TILE_SIZE - 8 + s2 * 6, px + TILE_SIZE - 2, py + TILE_SIZE - 5);
          g.stroke();
        }
        if (tiles[i] === BIOME.DEEP_SEA) {
          const d = Math.max(0, 0.3 - height[i]) * 0.9;
          if (d > 0.02) {
            g.fillStyle = `rgba(4,18,36,${d.toFixed(2)})`;
            g.fillRect(px - 1, py - 1, TILE_SIZE + 2, TILE_SIZE + 2);
          }
        }
      }
    }
    for (let k = 0; k < 60; k++) {
      const hh = ((cx * 73856093) ^ (cy * 19349663) ^ (k * 83492791)) >>> 0;
      const bx = (hh % 1000) / 1000 * CP, by = ((hh >>> 9) % 1000) / 1000 * CP;
      const br = 30 + ((hh >>> 18) % 55);
      const light = (hh & 2) === 0;
      const blob = g.createRadialGradient(bx, by, 2, bx, by, br);
      blob.addColorStop(0, light ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)');
      blob.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = blob;
      g.beginPath();
      g.arc(bx, by, br, 0, Math.PI * 2);
      g.fill();
    }
    return c;
  }
  _waterFx(ctx, camera) {
    const t = performance.now() / 1000;
    const { tiles } = this.world;
    const N = WORLD_TILES;
    const tx0 = Math.max(0, Math.floor(camera.x / TILE_SIZE) - 1);
    const ty0 = Math.max(0, Math.floor(camera.y / TILE_SIZE) - 1);
    const tx1 = Math.min(N - 1, Math.ceil((camera.x + camera.viewW()) / TILE_SIZE) + 1);
    const ty1 = Math.min(N - 1, Math.ceil((camera.y + camera.viewH()) / TILE_SIZE) + 1);
    for (let ty = ty0; ty <= ty1; ty++) {
      for (let tx = tx0; tx <= tx1; tx++) {
        const i = ty * N + tx;
        const b = tiles[i];
        if (b !== BIOME.SAND && b !== BIOME.SHALLOW_SEA && b !== BIOME.DEEP_SEA) continue;
        const s = camera.worldToScreen(tx * TILE_SIZE, ty * TILE_SIZE);
        if (b === BIOME.SAND) {
          const sea = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([dx, dy]) => {
            const nx = tx + dx, ny = ty + dy;
            return nx >= 0 && nx < N && ny >= 0 && ny < N && tiles[ny * N + nx] === BIOME.SHALLOW_SEA;
          });
          if (sea) {
            const ph = Math.sin(t * 0.9 + h1(i, 5) * 6) * 3;
            const a = 0.35 + 0.25 * Math.sin(t * 1.3 + h1(i, 6) * 6);
            ctx.strokeStyle = `rgba(255,252,240,${a.toFixed(2)})`;
            ctx.lineWidth = 3;
            const dx = sea[0], dy = sea[1];
            const ax = dx === 0 ? 4 : dx > 0 ? 28 : 4, ay = dy === 0 ? 4 : dy > 0 ? 28 : 4;
            const bx = dx === 0 ? 28 : dx > 0 ? 28 : 4, by = dy === 0 ? 28 : dy > 0 ? 28 : 4;
            const cx = dx !== 0 ? (dx > 0 ? 32 : 0) : 16, cy = dy !== 0 ? (dy > 0 ? 32 : 0) : 16;
            ctx.beginPath();
            ctx.moveTo(s.x + ax + (dx === 0 ? ph : 0), s.y + ay + (dy === 0 ? -ph : 0));
            ctx.quadraticCurveTo(s.x + cx, s.y + cy, s.x + bx + (dx === 0 ? -ph : 0), s.y + by + (dy === 0 ? ph : 0));
            ctx.stroke();
          }
        } else {
          const tw = 0.25 + 0.35 * Math.abs(Math.sin(t * 1.6 + h1(i, 7) * 9));
          if (h1(i, 8) < 0.14) {
            ctx.fillStyle = `rgba(255,255,255,${tw.toFixed(2)})`;
            ctx.beginPath();
            ctx.arc(s.x + h1(i, 9) * 28 + 2, s.y + h1(i, 10) * 28 + 2, 1.6, 0, Math.PI * 2);
            ctx.fill();
          }
          if (b === BIOME.SHALLOW_SEA && h1(i, 11) < 0.30) {
            const fx = s.x + 16 + Math.sin(t * 0.5 + h1(i, 12) * 9) * 12;
            const fy = s.y + 16 + Math.cos(t * 0.4 + h1(i, 13) * 9) * 8;
            ctx.fillStyle = 'rgba(10,40,60,0.55)';
            ctx.beginPath();
            ctx.ellipse(fx, fy, 9, 4, Math.sin(t * 0.5 + h1(i, 12) * 9) * 0.4, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }
  }
  render(ctx, camera) {
    const x0 = Math.max(0, Math.floor(camera.x / CP));
    const y0 = Math.max(0, Math.floor(camera.y / CP));
    const x1 = Math.min(this.chunkCount - 1, Math.floor((camera.x + camera.viewW()) / CP));
    const y1 = Math.min(this.chunkCount - 1, Math.floor((camera.y + camera.viewH()) / CP));
    for (let cy = y0; cy <= y1; cy++)
      for (let cx = x0; cx <= x1; cx++) {
        const chunk = this.chunks.get(cx + ',' + cy);
        if (!chunk) continue;
        const s = camera.worldToScreen(cx * CP, cy * CP);
        ctx.drawImage(chunk, s.x, s.y);
      }
    this._waterFx(ctx, camera);
    this._drawTrees(ctx, camera);
    this._drawBeacon(ctx, camera);
  }
  _drawTrees(ctx, camera) {
    for (const t of this.world.trees) {
      if (!camera.visible(t.x - 30, t.y - 40, 60, 70)) continue;
      const s = camera.worldToScreen(t.x, t.y);
      const R = t.r * (t.kind === 'palm' ? 1.6 : t.kind === 'pine' ? 1.45 : 1) * (h1(Math.round(t.x), 7) > 0.86 ? 1.8 : 1);
      ctx.fillStyle = 'rgba(10,30,20,0.30)';
      ctx.beginPath();
      ctx.ellipse(s.x, s.y + 4, R * 0.9, R * 0.35, 0, 0, Math.PI * 2);
      ctx.fill();
      if (t.kind === 'reed') {
        ctx.strokeStyle = '#8fae4e';
        ctx.lineWidth = 2;
        for (let k = -1; k <= 1; k++) {
          ctx.beginPath();
          ctx.moveTo(s.x + k * 5, s.y + 4);
          ctx.quadraticCurveTo(s.x + k * 7, s.y - R, s.x + k * 9, s.y - R - 8);
          ctx.stroke();
        }
        continue;
      }
      ctx.strokeStyle = t.kind === 'palm' ? '#7a5a38' : '#5a3d28';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y + 4);
      ctx.lineTo(s.x, s.y - R * 0.6);
      ctx.stroke();
      const greens = t.kind === 'palm' ? ['#2f8f5b', '#57b878', '#7ed491'] : ['#1d5c33', '#2f7d46', '#4da85e'];
      for (let k = 0; k < 3; k++) {
        ctx.fillStyle = greens[k];
        ctx.beginPath();
        ctx.ellipse(s.x + (k - 1) * R * 0.35, s.y - R * (0.75 + k * 0.22), R * (0.75 - k * 0.14), R * (0.55 - k * 0.1), 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.beginPath();
      ctx.ellipse(s.x - R * 0.25, s.y - R * 0.95, R * 0.3, R * 0.18, -0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  _drawBeacon(ctx, camera) {
    const b = this.world.beacon;
    if (!camera.visible(b.x - 60, b.y - 90, 120, 120)) return;
    const s = camera.worldToScreen(b.x, b.y);
    ctx.fillStyle = 'rgba(10,30,20,0.35)';
    ctx.beginPath();
    ctx.ellipse(s.x, s.y + 6, 36, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    const stone = ctx.createLinearGradient(s.x - 20, s.y - 84, s.x + 20, s.y);
    stone.addColorStop(0, '#8d93a3');
    stone.addColorStop(1, '#565b68');
    ctx.fillStyle = stone;
    ctx.beginPath();
    ctx.roundRect(s.x - 20, s.y - 84, 40, 84, 4);
    ctx.fill();
    ctx.fillStyle = '#3c404c';
    ctx.fillRect(s.x - 26, s.y - 4, 52, 8);
    ctx.fillStyle = '#2c2f3a';
    ctx.beginPath();
    ctx.ellipse(s.x, s.y - 84, 18, 8, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}
