// decor + shipwreck drawing, moved out of world/vegetation.js (dossier budget).
// Injected into Vegetation via setDecorRenderer() — an IN file must never
// import this module (the dossier DFS walk would pull it in early).
import { radialGlow } from '../core/sprite-cache.js';
import { state } from '../core/game-state.js';
// Pre-rendered glowshroom halo (Tahap 6A Item 3): pulse via globalAlpha, never rebuilt.
const GLOWSHROOM_HALO = radialGlow('glowshroom', 18, [[0, 'rgba(94,220,232,0.5)'], [1, 'rgba(94,220,232,0)']]);
export function drawDecor(ctx, d, s, t) {
ctx.save();
ctx.translate(s.x, s.y);
ctx.rotate(d.r);
ctx.scale(d.s, d.s);
if (d.kind === 'rock') {
  ctx.fillStyle = '#8d93a3';
  ctx.beginPath();
  ctx.moveTo(-8, 4);
  ctx.lineTo(-3, -7);
  ctx.lineTo(6, -4);
  ctx.lineTo(8, 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#c8ccd8';
  ctx.beginPath();
  ctx.moveTo(-3, -7);
  ctx.lineTo(6, -4);
  ctx.lineTo(2, 0);
  ctx.closePath();
  ctx.fill();
} else if (d.kind === 'bone') {
  ctx.strokeStyle = '#e8e0cc';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-8, 3);
  ctx.lineTo(8, -3);
  ctx.stroke();
  ctx.fillStyle = '#e8e0cc';
  ctx.beginPath();
  ctx.arc(-8, 3, 3, 0, Math.PI * 2);
  ctx.arc(8, -3, 3, 0, Math.PI * 2);
  ctx.fill();
} else if (d.kind === 'ruin') {
  ctx.fillStyle = '#7a7568';
  ctx.fillRect(-7, -8, 5, 12);
  ctx.fillRect(1, -11, 5, 15);
  ctx.fillStyle = '#9a9484';
  ctx.fillRect(-7, -8, 5, 3);
  ctx.fillRect(1, -11, 5, 3);
} else if (d.kind === 'plank') {
  ctx.fillStyle = '#8a6a42';
  ctx.fillRect(-10, -2, 20, 4);
  ctx.fillStyle = '#b99a68';
  ctx.fillRect(-10, -2, 20, 1.5);
} else if (d.kind === 'shroom') {
  ctx.fillStyle = '#e8e0cc';
  ctx.fillRect(-1, -2, 2, 6);
  ctx.fillStyle = '#c96a5a';
  ctx.beginPath();
  ctx.arc(0, -2, 5, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
} else if (d.kind === 'bush') {
  ctx.fillStyle = 'rgba(10,30,20,0.35)';
  ctx.beginPath(); ctx.ellipse(0, 5, 12, 4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2f7d46';
  ctx.beginPath();
  ctx.arc(-7, 0, 8, 0, Math.PI * 2);
  ctx.arc(5, -3, 9, 0, Math.PI * 2);
  ctx.arc(8, 4, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4da85e';
  ctx.beginPath();
  ctx.arc(0, -4, 5, 0, Math.PI * 2);
  ctx.fill();
} else if (d.kind === 'flower') {
  ctx.strokeStyle = '#2f7d46';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, 4);
  ctx.lineTo(0, -4);
  ctx.stroke();
  ctx.fillStyle = '#e86a9a';
  for (let k = 0; k < 5; k++) {
    const a = k / 5 * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 4, -6 + Math.sin(a) * 4, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath();
  ctx.arc(0, -6, 2, 0, Math.PI * 2);
  ctx.fill();
} else if (d.kind === 'grass' || d.kind === 'fern') {
  ctx.strokeStyle = d.kind === 'fern' ? '#3f9e58' : '#7fb84e';
  ctx.lineWidth = 1.5;
  for (let k = -1; k <= 1; k++) {
    ctx.beginPath();
    ctx.moveTo(k * 4, 5);
    ctx.quadraticCurveTo(k * 5, -4, k * 8, -8 - Math.abs(k) * 2);
    ctx.stroke();
  }
} else if (d.kind === 'log') {
  ctx.fillStyle = '#6e4a2a';
  ctx.beginPath();
  ctx.roundRect(-12, -3, 24, 6, 3);
  ctx.fill();
  ctx.fillStyle = '#8a6a42';
  ctx.beginPath();
  ctx.arc(11, 0, 3, 0, Math.PI * 2);
  ctx.fill();
} else if (d.kind === 'coral') {
  ctx.strokeStyle = '#e87a8a';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, 5);
  ctx.lineTo(-2, -6);
  ctx.moveTo(0, 5);
  ctx.lineTo(4, -8);
  ctx.moveTo(-2, -6);
  ctx.lineTo(-7, -10);
  ctx.moveTo(4, -8);
  ctx.lineTo(9, -12);
  ctx.stroke();
} else if (d.kind === 'starfish') {
  ctx.fillStyle = '#e8a04c';
  ctx.beginPath();
  for (let k = 0; k < 5; k++) {
    const a = k / 5 * Math.PI * 2 - Math.PI / 2;
    ctx.lineTo(Math.cos(a) * 7, Math.sin(a) * 7);
    ctx.lineTo(Math.cos(a + 0.63) * 3, Math.sin(a + 0.63) * 3);
  }
  ctx.closePath();
  ctx.fill();
} else if (d.kind === 'pool') {
  ctx.fillStyle = 'rgba(38,140,170,0.85)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 13, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(120,210,230,0.7)';
  ctx.beginPath();
  ctx.ellipse(-3, -1, 7, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2c9b8';
  ctx.beginPath();
  ctx.arc(6, 2, 2.5, 0, Math.PI * 2);
  ctx.fill();
} else if (d.kind === 'glowshroom') {
  // Night-glow mushroom: bright cyan halo reads through the night grade.
  const pulse = 0.5 + 0.3 * Math.sin(t * 2 + d.r * 6);
  ctx.save();
  ctx.globalAlpha = pulse;
  ctx.drawImage(GLOWSHROOM_HALO, -18, -4 - 18);
  ctx.restore();
  ctx.fillStyle = '#d8f6ff';
  ctx.fillRect(-1, -3, 2, 7);
  ctx.fillStyle = '#7fd8c9';
  ctx.beginPath();
  ctx.arc(0, -3, 5, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#eafffb';
  ctx.beginPath();
  ctx.arc(-2, -5, 1.2, 0, Math.PI * 2);
  ctx.arc(2, -4, 1, 0, Math.PI * 2);
  ctx.fill();
} else if (d.kind === 'pebble') {
  ctx.fillStyle = '#9aa0ae';
  ctx.beginPath();
  ctx.arc(-3, 2, 3, 0, Math.PI * 2);
  ctx.arc(3, 0, 2.4, 0, Math.PI * 2);
  ctx.arc(0, -2, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c8ccd8';
  ctx.beginPath();
  ctx.arc(-4, 1, 1.2, 0, Math.PI * 2);
  ctx.arc(2, -1, 1, 0, Math.PI * 2);
  ctx.fill();
} else if (d.kind === 'anemone') {
  ctx.strokeStyle = '#e87ab8';
  ctx.lineWidth = 2;
  for (let k = 0; k < 6; k++) {
    const a = k / 6 * Math.PI * 2 + d.r;
    ctx.beginPath();
    ctx.moveTo(0, 2);
    ctx.quadraticCurveTo(Math.cos(a) * 4, -4, Math.cos(a) * 7, -8);
    ctx.stroke();
  }
  ctx.fillStyle = '#8a4a9a';
  ctx.beginPath();
  ctx.arc(0, 2, 3.5, 0, Math.PI * 2);
  ctx.fill();
} else if (d.kind === 'patch-moss' || d.kind === 'patch-soil' || d.kind === 'patch-darksand' || d.kind === 'patch-swamp') {
  const pc = { 'patch-moss': '46,110,60', 'patch-soil': '96,66,40', 'patch-darksand': '128,106,72', 'patch-swamp': '52,92,42' }[d.kind];
  ctx.fillStyle = `rgba(${pc},0.45)`;
  ctx.beginPath(); ctx.ellipse(0, 0, 40, 28, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = `rgba(${pc},0.60)`;
  ctx.beginPath(); ctx.ellipse(-4, -2, 26, 17, 0, 0, Math.PI * 2); ctx.fill();
} else if (d.kind === 'giant-tree') {
  ctx.fillStyle = 'rgba(10,30,20,0.30)';
  ctx.beginPath(); ctx.ellipse(0, 4, 26, 8, 0, 0, Math.PI * 2); ctx.fill();
  const tg = ctx.createLinearGradient(-4, -34, 4, 4);
  tg.addColorStop(0, '#7a4a2c'); tg.addColorStop(1, '#4a2c16');
  ctx.fillStyle = tg;
  ctx.beginPath(); ctx.moveTo(-7, 4); ctx.lineTo(-3, -34); ctx.lineTo(3, -34); ctx.lineTo(7, 4); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#4a2c16'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(-2, -20); ctx.lineTo(-14, -30); ctx.moveTo(2, -24); ctx.lineTo(13, -34); ctx.stroke();
  ctx.fillStyle = '#1d5c33';
  ctx.beginPath(); ctx.ellipse(0, -38, 26, 18, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2f7d46';
  ctx.beginPath(); ctx.ellipse(-12, -30, 18, 13, 0, 0, Math.PI * 2); ctx.ellipse(12, -32, 18, 13, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#4da85e';
  ctx.beginPath(); ctx.ellipse(0, -48, 14, 10, 0, 0, Math.PI * 2); ctx.fill();
} else if (d.kind === 'giant-ruin') {
  ctx.fillStyle = 'rgba(10,30,20,0.30)';
  ctx.beginPath(); ctx.ellipse(0, 4, 24, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#7a7568';
  ctx.fillRect(-24, -30, 9, 34); ctx.fillRect(-5, -38, 9, 42); ctx.fillRect(14, -26, 9, 30);
  ctx.fillStyle = '#9a9484';
  ctx.fillRect(-24, -30, 9, 4); ctx.fillRect(-5, -38, 9, 4); ctx.fillRect(14, -26, 9, 4);
  ctx.fillStyle = '#6e6a5e';
  ctx.fillRect(-26, -40, 52, 5);
} else if (d.kind === 'giant-pool') {
  ctx.fillStyle = 'rgba(38,140,170,0.85)';
  ctx.beginPath(); ctx.ellipse(0, 0, 30, 16, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(120,210,230,0.7)';
  ctx.beginPath(); ctx.ellipse(-6, -2, 18, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3f7d4a';
  ctx.beginPath(); ctx.ellipse(-14, 2, 5, 8, 0.2, 0, Math.PI * 2); ctx.ellipse(16, -2, 4, 7, -0.2, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#5da85e'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(-14, 2); ctx.lineTo(-16, -8); ctx.moveTo(16, -2); ctx.lineTo(18, -10); ctx.stroke();
} else if (d.kind === 'giant-rock') {
  // Tiered coastal crag, not a pyramid: three offset slabs, cracks, moss,
  // beach grass at the base, foam where the tide kisses it.
  ctx.fillStyle = 'rgba(10,30,20,0.30)';
  ctx.beginPath(); ctx.ellipse(0, 4, 26, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#4a4f5c';
  ctx.beginPath(); ctx.moveTo(-28, 4); ctx.lineTo(-22, -12); ctx.lineTo(-14, -16); ctx.lineTo(20, -14); ctx.lineTo(28, 4); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#565b68';
  ctx.beginPath(); ctx.moveTo(-18, -14); ctx.lineTo(-12, -28); ctx.lineTo(10, -30); ctx.lineTo(18, -14); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#6a7080';
  ctx.beginPath(); ctx.moveTo(-10, -28); ctx.lineTo(-4, -38); ctx.lineTo(10, -36); ctx.lineTo(12, -28); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8d93a3';
  ctx.beginPath(); ctx.moveTo(-4, -38); ctx.lineTo(10, -36); ctx.lineTo(6, -28); ctx.lineTo(-2, -30); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(20,24,34,0.6)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(-8, -14); ctx.lineTo(-4, -24); ctx.lineTo(-8, -28); ctx.moveTo(8, -14); ctx.lineTo(12, -22); ctx.stroke();
  ctx.fillStyle = '#5da85e';
  ctx.beginPath(); ctx.ellipse(-14, -16, 5, 2.5, -0.3, 0, Math.PI * 2); ctx.ellipse(6, -30, 4, 2, 0.2, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#7fb84e'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(-24, 4); ctx.lineTo(-26, -4); ctx.moveTo(-18, 4); ctx.lineTo(-18, -5); ctx.moveTo(22, 4); ctx.lineTo(24, -4); ctx.stroke();
  ctx.strokeStyle = 'rgba(220,240,245,0.55)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(-28, 2); ctx.quadraticCurveTo(0, 7, 28, 2); ctx.stroke();
} else if (d.kind === 'crab') {
  const sc = Math.sin(t * 2 + d.r * 7) * 4;
  ctx.translate(sc, 0);
  ctx.fillStyle = '#e87a4c';
  ctx.beginPath(); ctx.ellipse(0, 0, 7, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#c96a3a'; ctx.lineWidth = 1.5;
  for (let k = -1; k <= 1; k++) { ctx.beginPath(); ctx.moveTo(k * 4, 3); ctx.lineTo(k * 6, 8); ctx.stroke(); }
  ctx.fillStyle = '#f2a06a';
  ctx.beginPath(); ctx.arc(-8, -2, 2.5, 0, Math.PI * 2); ctx.arc(8, -2, 2.5, 0, Math.PI * 2); ctx.fill();
} else if (d.kind === 'bird') {
  const bx = Math.sin(t * 0.9 + d.r * 7) * 34;
  const by = Math.sin(t * 1.4 + d.r * 5) * 6;
  const flap = Math.sin(t * 6 + d.r * 9) * 3;
  ctx.translate(bx, by);
  ctx.strokeStyle = 'rgba(40,50,60,0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-9, -flap); ctx.lineTo(0, 0); ctx.lineTo(9, -flap); ctx.stroke();
} else {
  ctx.fillStyle = '#f2c9b8';
  ctx.beginPath();
  ctx.arc(0, 0, 5, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
}
ctx.restore();
}
export function drawWreck(ctx, wreck, camera) {
const w = camera.worldToScreen(wreck.x, wreck.y);
if (camera.visible(wreck.x - 140, wreck.y - 90, 280, 180)) {
  ctx.fillStyle = 'rgba(8,24,16,0.35)';
  ctx.beginPath();
  ctx.ellipse(w.x, w.y + 16, 96, 18, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(w.x, w.y);
  ctx.rotate(-0.15);
  ctx.scale(1.6, 1.6);
  ctx.fillStyle = '#5a3d28';
  ctx.beginPath();
  ctx.moveTo(-58, 0);
  ctx.quadraticCurveTo(0, 22, 58, -4);
  ctx.lineTo(52, -16);
  ctx.quadraticCurveTo(0, 6, -52, -12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#7a5a38';
  ctx.fillRect(-40, -12, 80, 5);
  ctx.strokeStyle = '#3a2418';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-6, -10);
  ctx.lineTo(-2, -52);
  ctx.stroke();
  ctx.fillStyle = 'rgba(232,224,204,0.85)';
  ctx.beginPath();
  ctx.moveTo(0, -50);
  ctx.lineTo(30, -30);
  ctx.lineTo(2, -28);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
// Rescue ship: anchors in the open water off the Haven's east shore (the
// Beacon's shore), not beside the beached wreck — so it reads in the win
// frame, under the Beacon's beam, instead of 1,100 px out of frame.
// NOTE: drawWreck receives vegetation.wreck (3088,1648), NOT tide.seaWreck
// (3216,2928) — the offset below is measured from vegetation.wreck.
if (state.flags.beaconLit) {
  const sx = wreck.x + 88, sy = wreck.y + 414;
  if (camera.visible(sx - 80, sy - 70, 160, 140)) {
    const p = camera.worldToScreen(sx, sy);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.fillStyle = 'rgba(255,200,100,0.35)';
    ctx.beginPath(); ctx.arc(0, -14, 26, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3a2a1a';
    ctx.beginPath(); ctx.moveTo(-46, 0); ctx.lineTo(46, 0); ctx.lineTo(32, 16); ctx.lineTo(-32, 16); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd98a'; ctx.fillRect(-44, 1, 88, 3);
    ctx.fillStyle = '#5a3d28'; ctx.fillRect(-2, -56, 4, 56);
    ctx.fillStyle = '#f6e8c8';
    ctx.beginPath(); ctx.moveTo(2, -54); ctx.lineTo(2, -12); ctx.lineTo(36, -12); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffb36b';
    ctx.beginPath(); ctx.arc(0, -10, 5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}
}
