// seeded island generation
export const TILE_SIZE = 32;
export const WORLD_TILES = 128;
export const WORLD_SIZE = TILE_SIZE * WORLD_TILES; // 4096 px
export const BIOME = Object.freeze({
  DEEP_SEA: 0,
  SHALLOW_SEA: 1,
  SAND: 2,
  FOREST: 3,
  SWAMP: 4,
  ROCK: 5,
});
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hash2(x, y, seed) {
  let h = (seed ^ Math.imul(x, 374761393) ^ Math.imul(y, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function smooth(t) { return t * t * (3 - 2 * t); }
export function valueNoise(x, y, seed) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const a = hash2(xi, yi, seed);
  const b = hash2(xi + 1, yi, seed);
  const c = hash2(xi, yi + 1, seed);
  const d = hash2(xi + 1, yi + 1, seed);
  const u = smooth(xf);
  const v = smooth(yf);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x, y, seed) {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < 4; i++) {
    sum += amp * valueNoise(x * freq, y * freq, seed + i * 101);
    amp *= 0.5;
    freq *= 2.03;
  }
  return sum; // roughly 0..1
}
export function generateWorld(seed) {
  const rng = mulberry32(seed);
  const N = WORLD_TILES;
  const tiles = new Uint8Array(N * N);
  const height = new Float32Array(N * N);
  const moisture = new Float32Array(N * N);
  const cx = N / 2;
  const cy = N / 2;
  for (let ty = 0; ty < N; ty++) {
    for (let tx = 0; tx < N; tx++) {
      const i = ty * N + tx;
      const dx = (tx - cx) / (N / 2);
      const dy = (ty - cy) / (N / 2);
      const dist = Math.sqrt(dx * dx + dy * dy);
      const falloff = Math.max(0, 1 - dist * dist * 1.15);
      const h = fbm(tx / 26, ty / 26, seed) * 0.75 + fbm(tx / 9, ty / 9, seed + 7) * 0.25;
      const elev = h * falloff + (falloff - 0.55) * 0.35;
      const moist = fbm(tx / 18 + 40, ty / 18 + 40, seed + 13);
      height[i] = elev;
      moisture[i] = moist;
      let biome;
      if (elev < 0.18) biome = BIOME.DEEP_SEA;
      else if (elev < 0.30) biome = BIOME.SHALLOW_SEA;
      else if (elev < 0.36) biome = BIOME.SAND;
      else if (moist > 0.62 && elev < 0.62) biome = BIOME.SWAMP;
      else if (elev > 0.78) biome = BIOME.ROCK;
      else biome = BIOME.FOREST;
      tiles[i] = biome;
    }
  }
  const trees = [];
  for (let n = 0; n < 900; n++) {
    const tx = Math.floor(rng() * N);
    const ty = Math.floor(rng() * N);
    const b = tiles[ty * N + tx];
    if (b === BIOME.FOREST || b === BIOME.SWAMP) {
      const kind = b === BIOME.SWAMP ? 'reed' : (rng() < 0.25 ? 'palm' : 'pine');
      trees.push({ x: (tx + 0.2 + rng() * 0.6) * TILE_SIZE, y: (ty + 0.2 + rng() * 0.6) * TILE_SIZE, r: 10 + rng() * 9, kind });
    }
  }
  let spawn = { x: WORLD_SIZE / 2, y: WORLD_SIZE / 2 + 420 };
  outer: for (let ty = N - 1; ty > N / 2; ty--) {
    for (let tx = 0; tx < N; tx++) {
      if (tiles[ty * N + tx] === BIOME.SAND) { spawn = { x: (tx + 0.5) * TILE_SIZE, y: (ty + 0.5) * TILE_SIZE }; break outer; }
    }
  }
  let beacon = { x: WORLD_SIZE / 2, y: WORLD_SIZE / 2 };
  let best = -1;
  for (let ty = 0; ty < N; ty++) {
    for (let tx = 0; tx < N; tx++) {
      const i = ty * N + tx;
      if (tiles[i] >= BIOME.SAND && height[i] > best) { best = height[i]; beacon = { x: (tx + 0.5) * TILE_SIZE, y: (ty + 0.5) * TILE_SIZE }; }
    }
  }
  function biomeAt(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= N || ty >= N) return BIOME.DEEP_SEA;
    return tiles[ty * N + tx];
  }
  function walkable(tx, ty) {
    const b = biomeAt(tx, ty);
    return b !== BIOME.DEEP_SEA;
  }
  return { seed, tiles, height, moisture, trees, spawn, beacon, biomeAt, walkable };
}
