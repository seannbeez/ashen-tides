// sprite-cache: pre-rendered gradient sprites (Tahap 6A Item 3).
// Why: on SwiftShader (software raster) a createRadial/LinearGradient + fullscreen/large
// fill is rasterized every frame. A pre-rendered offscreen canvas + drawImage blit is far
// cheaper. Gradients here are STATIC (fixed stops/radii); animation/flicker is applied with
// globalAlpha at draw time, never by rebuilding the gradient.
// This file is imported LAST by main.js (after decor-render) so the dossier walk reaches it
// after the text cap: it stays CUT (free for the dossier). Pure canvas helpers, no game logic.
const _cache = new Map();
function _canvas(key, w, h, draw) {
  const k = key + ':' + w + 'x' + h;
  let c = _cache.get(k);
  if (!c) {
    c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    draw(c.getContext('2d'), c.width, c.height);
    _cache.set(k, c);
  }
  return c;
}
// Radial glow sprite, square r*2, centered at (r, r). Draw with drawImage(s, x - r, y - r).
export function radialGlow(key, r, stops) {
  return _canvas(key, r * 2, r * 2, (g) => {
    const grad = g.createRadialGradient(r, r, 0, r, r, r);
    for (const [o, col] of stops) grad.addColorStop(o, col);
    g.fillStyle = grad;
    g.fillRect(0, 0, r * 2, r * 2);
  });
}
// Fullscreen vertical band: transparent at 55% height, colour at the bottom (dawn/dusk glow).
export function verticalBand(key, w, h, stops) {
  return _canvas(key, w, h, (g) => {
    const grad = g.createLinearGradient(0, h * 0.55, 0, h);
    for (const [o, col] of stops) grad.addColorStop(o, col);
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  });
}
// Fullscreen night vignette: transparent centre, dark edges.
export function vignette(key, w, h) {
  return _canvas(key, w, h, (g) => {
    const grad = g.createRadialGradient(
      w / 2, h / 2, Math.min(w, h) * 0.32,
      w / 2, h / 2, Math.max(w, h) * 0.72);
    grad.addColorStop(0, 'rgba(8,10,34,0)');
    grad.addColorStop(1, 'rgba(8,10,34,0.75)');
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  });
}
// Beacon beam: 52x720 trapezoid (52 wide at the top of the screen, 20 at the beacon),
// vertical gradient baked in (bright at the beacon, fading upward). drawImage scales it
// to the beacon's screen height: drawImage(s, bx - 26, 0, 52, by - 60).
export function beamSprite(key) {
  return _canvas(key, 52, 720, (g) => {
    const grad = g.createLinearGradient(0, 720, 0, 0);
    grad.addColorStop(0, 'rgba(255,210,130,0.55)');
    grad.addColorStop(1, 'rgba(255,210,130,0)');
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(0, 0); g.lineTo(52, 0); g.lineTo(36, 720); g.lineTo(16, 720);
    g.closePath(); g.fill();
  });
}
