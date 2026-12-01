// structure drawing, moved out of systems/building.js (dossier budget).
// Injected into Building via setRenderer() — an IN file must never import
// this module (the dossier DFS walk would pull it in early).
import { TILE_SIZE } from '../world/world-generator.js';
import { CAMPFIRE_FUEL_MAX } from './building.js';
import { state } from '../core/game-state.js';
import { radialGlow } from '../core/sprite-cache.js';
// Pre-rendered campfire glows (Tahap 6A Item 3): flicker via globalAlpha, never rebuilt.
const CAMPFIRE_GLOW_SPRITE = radialGlow('campfire-glow', 130, [[0, 'rgba(255,180,80,0.42)'], [0.6, 'rgba(255,140,50,0.14)'], [1, 'rgba(255,140,50,0)']]);
const CAMPFIRE_FLAME_SPRITE = radialGlow('campfire-flame', 110, [[0, 'rgba(255,180,80,0.50)'], [0.6, 'rgba(255,140,50,0.18)'], [1, 'rgba(255,140,50,0)']]);
const WINDOW_GLOW = radialGlow('window-glow', 26, [[0, 'rgba(255,190,90,0.55)'], [1, 'rgba(255,190,90,0)']]);

function damageTint(ctx, s, p, w, h, t) {
  if (s.flash !== undefined && t - s.flash < 0.3) {
    ctx.fillStyle = `rgba(231,76,60,${0.45 * (1 - (t - s.flash) / 0.3)})`;
    ctx.fillRect(p.x - w / 2, p.y - h, w, h);
  }
  if (s.hp !== undefined && s.hp < s.maxHp * 0.6) {
    ctx.strokeStyle = 'rgba(20,12,8,0.8)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(p.x - w / 4, p.y - h + 4);
    ctx.lineTo(p.x - w / 8, p.y - h / 2);
    ctx.lineTo(p.x - w / 4, p.y - 2);
    ctx.moveTo(p.x + w / 5, p.y - h + 6);
    ctx.lineTo(p.x + w / 10, p.y - h / 2);
    ctx.lineTo(p.x + w / 4, p.y - 4);
    ctx.stroke();
  }
}

export function renderStructure(ctx, s, p, t, player) {
  switch (s.kind) {
    case 'campfire': {
      const lit = s.fuel > 0;
      if (lit) {
        ctx.drawImage(CAMPFIRE_FLAME_SPRITE, p.x - 110, p.y - 8 - 110);
      }
      ctx.fillStyle = '#6b6f7a';
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.ellipse(p.x + Math.cos(a) * 14, p.y + Math.sin(a) * 9, 5, 4, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = '#5a3d28';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.x - 10, p.y + 2);
      ctx.lineTo(p.x + 10, p.y - 4);
      ctx.moveTo(p.x + 10, p.y + 2);
      ctx.lineTo(p.x - 10, p.y - 4);
      ctx.stroke();
      if (lit) {
        const f = Math.sin(t * 9) * 1.5;
        const flames = [
          { w: 12, h: 22, c: '#ff7a3d' },
          { w: 8, h: 16, c: '#ffb13d' },
          { w: 4.5, h: 10, c: '#ffe9a8' },
        ];
        for (const fl of flames) {
          ctx.fillStyle = fl.c;
          ctx.beginPath();
          ctx.moveTo(p.x - fl.w / 2, p.y - 2);
          ctx.quadraticCurveTo(p.x - fl.w / 2, p.y - fl.h, p.x + f, p.y - fl.h - 6);
          ctx.quadraticCurveTo(p.x + fl.w / 2, p.y - fl.h, p.x + fl.w / 2, p.y - 2);
          ctx.closePath();
          ctx.fill();
        }
        // Rising embers: sparks climb and fade above a lit fire.
        for (let k = 0; k < 5; k++) {
          const ph = (t * 0.7 + k * 0.2) % 1;
          const ex = p.x + Math.sin(k * 2.4 + t * 2) * 6;
          const ey = p.y - 12 - ph * 34;
          ctx.fillStyle = `rgba(255,${170 + Math.round(40 * (1 - ph))},60,${(0.9 * (1 - ph)).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(ex, ey, 2.2 * (1 - ph * 0.5), 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        ctx.fillStyle = 'rgba(60,64,76,0.8)';
        ctx.beginPath();
        ctx.ellipse(p.x, p.y - 2, 8, 3, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      const dp = Math.hypot(player.x - s.x, player.y - s.y);
      if (dp < 220) {
        ctx.fillStyle = 'rgba(10,20,34,0.7)';
        ctx.fillRect(p.x - 20, p.y - 40, 40, 6);
        ctx.fillStyle = s.fuel > 25 ? '#ffb13d' : '#e74c3c';
        ctx.fillRect(p.x - 19, p.y - 39, 38 * (s.fuel / CAMPFIRE_FUEL_MAX), 4);
      }
      break;
    }
    case 'fishing-trap': {
      ctx.fillStyle = 'rgba(8,24,16,0.35)';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 8, 20, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#a8845a';
      ctx.lineWidth = 2.5;
      for (let k = -2; k <= 2; k++) {
        ctx.beginPath();
        ctx.moveTo(p.x + k * 7, p.y + 8);
        ctx.lineTo(p.x + k * 4, p.y - 12);
        ctx.stroke();
      }
      ctx.strokeStyle = '#6e4f30';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y - 2, 14, 6, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 4, 16, 6, 0, 0, Math.PI * 2);
      ctx.stroke();
      if (s.yieldIn !== undefined && s.yieldIn < 20) {
        ctx.fillStyle = '#d8e4ea';
        ctx.beginPath();
        ctx.ellipse(p.x, p.y + 2, 5, 2.5, 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'wooden-wall': {
      ctx.fillStyle = 'rgba(8,24,16,0.35)';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 10, 26, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      for (let k = -2; k <= 2; k++) {
        const lx = p.x + k * 11;
        const top = -30 - ((k + 2) % 2) * 3;
        const g = ctx.createLinearGradient(lx - 5, p.y + 10, lx + 5, p.y + 10);
        g.addColorStop(0, '#8a6a42');
        g.addColorStop(0.5, '#b99a68');
        g.addColorStop(1, '#6e4f30');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(lx - 5, p.y + 10);
        ctx.lineTo(lx - 5, p.y + top + 6);
        ctx.lineTo(lx, p.y + top);
        ctx.lineTo(lx + 5, p.y + top + 6);
        ctx.lineTo(lx + 5, p.y + 10);
        ctx.closePath();
        ctx.fill();
      }
      ctx.strokeStyle = '#5a3d28';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(p.x - 26, p.y - 6);
      ctx.lineTo(p.x + 26, p.y - 6);
      ctx.stroke();
      damageTint(ctx, s, p, 52, 44, t);
      break;
    }
    case 'lean-to': {
      ctx.fillStyle = 'rgba(8,24,16,0.35)';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 10, 30, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#241a10';
      ctx.beginPath();
      ctx.moveTo(p.x - 24, p.y + 10);
      ctx.lineTo(p.x, p.y - 22);
      ctx.lineTo(p.x + 24, p.y + 10);
      ctx.closePath();
      ctx.fill();
      const roof = ctx.createLinearGradient(p.x - 26, p.y - 24, p.x + 26, p.y + 10);
      roof.addColorStop(0, '#c9a86a');
      roof.addColorStop(0.5, '#7fb84e');
      roof.addColorStop(1, '#4a7a34');
      ctx.fillStyle = roof;
      ctx.beginPath();
      ctx.moveTo(p.x - 28, p.y + 10);
      ctx.lineTo(p.x, p.y - 26);
      ctx.lineTo(p.x + 28, p.y + 10);
      ctx.lineTo(p.x + 20, p.y + 10);
      ctx.lineTo(p.x, p.y - 16);
      ctx.lineTo(p.x - 20, p.y + 10);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#5a3d28';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(p.x - 24, p.y + 10);
      ctx.lineTo(p.x, p.y - 24);
      ctx.moveTo(p.x + 24, p.y + 10);
      ctx.lineTo(p.x, p.y - 24);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,180,80,0.5)';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 6, 8, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      damageTint(ctx, s, p, 56, 40, t);
      break;
    }
    case 'watchtower': {
      ctx.fillStyle = 'rgba(8,24,16,0.35)';
      ctx.beginPath(); ctx.ellipse(p.x, p.y + 10, 22, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#6e4f30'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(p.x - 10, p.y + 10); ctx.lineTo(p.x - 6, p.y - 26);
      ctx.moveTo(p.x + 10, p.y + 10); ctx.lineTo(p.x + 6, p.y - 26); ctx.stroke();
      ctx.fillStyle = '#8a6a42'; ctx.fillRect(p.x - 14, p.y - 32, 28, 6);
      ctx.fillStyle = '#ffb13d';
      ctx.beginPath(); ctx.arc(p.x, p.y - 36, 3.5 + Math.sin(t * 7) * 0.8, 0, Math.PI * 2); ctx.fill();
      damageTint(ctx, s, p, 28, 46, t);
      break;
    }
    case 'herb-garden': {
      ctx.fillStyle = '#5a3d28'; ctx.fillRect(p.x - 16, p.y - 2, 32, 8);
      ctx.fillStyle = '#3a2418'; ctx.fillRect(p.x - 16, p.y - 2, 32, 2);
      ctx.strokeStyle = '#2f7d46'; ctx.lineWidth = 2;
      for (let k = -1; k <= 1; k++) {
        ctx.beginPath(); ctx.moveTo(p.x + k * 9, p.y - 2);
        ctx.quadraticCurveTo(p.x + k * 10, p.y - 12, p.x + k * 14, p.y - 14); ctx.stroke();
      }
      ctx.fillStyle = '#e74c3c';
      ctx.beginPath(); ctx.arc(p.x - 4, p.y - 10, 2, 0, Math.PI * 2); ctx.arc(p.x + 6, p.y - 12, 2, 0, Math.PI * 2); ctx.fill();
      damageTint(ctx, s, p, 32, 16, t);
      break;
    }
    case 'spike-trap': {
      ctx.fillStyle = 'rgba(8,24,16,0.35)';
      ctx.beginPath(); ctx.ellipse(p.x, p.y + 6, 18, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#c9a86a';
      for (let k = -2; k <= 2; k++) {
        ctx.beginPath();
        ctx.moveTo(p.x + k * 7 - 3, p.y + 6);
        ctx.lineTo(p.x + k * 7, p.y - 14 - Math.abs(k));
        ctx.lineTo(p.x + k * 7 + 3, p.y + 6);
        ctx.closePath(); ctx.fill();
      }
      damageTint(ctx, s, p, 34, 20, t);
      break;
    }
    case 'defensive-gate': {
      ctx.fillStyle = 'rgba(8,24,16,0.35)';
      ctx.beginPath(); ctx.ellipse(p.x, p.y + 10, 26, 7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#7a5a38'; ctx.fillRect(p.x - 20, p.y - 30, 40, 40);
      ctx.strokeStyle = '#4a4a52'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(p.x - 20, p.y - 30); ctx.lineTo(p.x + 20, p.y + 10);
      ctx.moveTo(p.x + 20, p.y - 30); ctx.lineTo(p.x - 20, p.y + 10); ctx.stroke();
      ctx.fillStyle = '#c98a5a'; ctx.fillRect(p.x - 3, p.y - 4, 6, 6);
      damageTint(ctx, s, p, 40, 44, t);
      break;
    }
    case 'storage-crate': {
      ctx.fillStyle = 'rgba(8,24,16,0.35)';
      ctx.beginPath(); ctx.ellipse(p.x, p.y + 10, 18, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#8a6a42'; ctx.fillRect(p.x - 14, p.y - 12, 28, 22);
      ctx.strokeStyle = '#5a3d28'; ctx.lineWidth = 2;
      ctx.strokeRect(p.x - 14, p.y - 12, 28, 22);
      ctx.beginPath(); ctx.moveTo(p.x - 14, p.y - 12); ctx.lineTo(p.x + 14, p.y + 10);
      ctx.moveTo(p.x + 14, p.y - 12); ctx.lineTo(p.x - 14, p.y + 10); ctx.stroke();
      damageTint(ctx, s, p, 28, 26, t);
      break;
    }
    case 'rain-collector': {
      ctx.fillStyle = '#6e4f30';
      ctx.fillRect(p.x - 12, p.y - 14, 3, 22); ctx.fillRect(p.x + 9, p.y - 14, 3, 22);
      ctx.fillStyle = '#8a6a42'; ctx.fillRect(p.x - 14, p.y - 16, 28, 4);
      ctx.fillStyle = '#7fb8d8'; ctx.fillRect(p.x - 12, p.y - 12, 24, 16);
      ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(p.x - 12, p.y - 12, 24, 3);
      damageTint(ctx, s, p, 28, 22, t);
      break;
    }
    case 'drying-rack': {
      ctx.strokeStyle = '#6e4f30'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(p.x - 14, p.y + 8); ctx.lineTo(p.x - 14, p.y - 16);
      ctx.moveTo(p.x + 14, p.y + 8); ctx.lineTo(p.x + 14, p.y - 16);
      ctx.moveTo(p.x - 16, p.y - 12); ctx.lineTo(p.x + 16, p.y - 12); ctx.stroke();
      ctx.fillStyle = '#c9a86a';
      for (let k = -1; k <= 1; k++) {
        ctx.beginPath(); ctx.ellipse(p.x + k * 10, p.y - 4, 3, 6, 0.3 * k, 0, Math.PI * 2); ctx.fill();
      }
      damageTint(ctx, s, p, 32, 26, t);
      break;
    }
    case 'wooden-bridge': {
      ctx.fillStyle = '#7fb8d8';
      ctx.beginPath(); ctx.ellipse(p.x, p.y + 6, 26, 7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#8a6a42';
      for (let k = -2; k <= 2; k++) ctx.fillRect(p.x - 24, p.y - 10 + k * 5, 48, 4);
      ctx.strokeStyle = '#5a3d28'; ctx.lineWidth = 2;
      ctx.strokeRect(p.x - 24, p.y - 10, 48, 20);
      damageTint(ctx, s, p, 48, 24, t);
      break;
    }
    default: {
      ctx.fillStyle = 'rgba(8,24,16,0.35)';
      ctx.beginPath(); ctx.ellipse(p.x, p.y + 8, 18, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#b99a68'; ctx.fillRect(p.x - 12, p.y - 16, 24, 24);
      break;
    }
  }
}

export function renderGlow(ctx, structures, camera, t, beacon) {
  for (const s of structures) {
    if (s.kind !== 'campfire' || s.fuel <= 0) continue;
    if (!camera.visible(s.x - 130, s.y - 130, 260, 260)) continue;
    const p = camera.worldToScreen(s.x, s.y);
    const fl = 0.85 + 0.15 * Math.sin(t * 7);
    ctx.save();
    ctx.globalAlpha = Math.min(1, fl);
    ctx.drawImage(CAMPFIRE_GLOW_SPRITE, p.x - 130, p.y - 8 - 130);
    ctx.restore();
  }
  const night = state.clockMinutes >= 1200 || state.clockMinutes < 300;
  if (night) {
    for (const s of structures) {
      if (s.kind !== 'lean-to' && s.kind !== 'watchtower') continue;
      if (!camera.visible(s.x - 40, s.y - 40, 80, 80)) continue;
      const p = camera.worldToScreen(s.x, s.y);
      ctx.save();
      ctx.globalAlpha = 0.7 + 0.25 * Math.sin(t * 3 + s.x);
      ctx.drawImage(WINDOW_GLOW, p.x - 26, p.y - (s.kind === 'watchtower' ? 62 : 32));
      ctx.restore();
    }
  }
  // Ancient Beacon beam: only once the Beacon is lit — its light climbs to the
  // night sky and the rescue ship answers. Drawn here (after the day/night
  // grade) so the beam stays bright in the dark.
  if (state.flags.beaconLit && beacon) {
    const bp = camera.worldToScreen(beacon.x, beacon.y);
    if (camera.visible(beacon.x - 80, beacon.y - 320, 160, 340)) {
      const g = ctx.createLinearGradient(0, bp.y - 260, 0, bp.y - 84);
      g.addColorStop(0, 'rgba(255,220,130,0)');
      g.addColorStop(1, 'rgba(255,220,130,0.85)');
      ctx.fillStyle = g;
      ctx.fillRect(bp.x - 11, bp.y - 260, 22, 176);
      ctx.drawImage(CAMPFIRE_GLOW_SPRITE, bp.x - 130, bp.y - 84 - 130);
    }
  }
}

export function renderFootpaths(ctx, structures, camera, time) {
  // Two curved main paths from the campfire + two short branches — no web.
  // Offsets are px from the campfire: A ends at the gate, B at the lean-tos,
  // branches reach the herb garden and the drying rack.
  const fire = structures.find((s) => s.kind === 'campfire');
  if (!fire) return;
  const toScreen = (dx, dy) => { const p = camera.worldToScreen(fire.x + dx, fire.y + dy); return [p.x, p.y]; };
  const paths = [
    [[0, 0], [79, 52], [179, 112], [269, 162], [343, 204]],
    [[0, 0], [-81, 32], [-153, -17], [-153, 85]],
  ];
  const branches = [
    [[-81, 32], [-150, 90], [-204, 136]],
    [[179, 112], [90, 130], [17, 136]],
  ];
  const draw = (pts, width, dotR) => {
    const sp = pts.map(([dx, dy]) => toScreen(dx, dy));
    const samples = [];
    for (let i = 0; i < sp.length - 1; i++) {
      const [ax, ay] = sp[i]; const [bx, by] = sp[i + 1];
      const mx = (ax + bx) / 2, my = (ay + by) / 2 - 14;
      for (let k = 0; k < 12; k++) {
        const t = k / 12;
        const x = (1 - t) * (1 - t) * ax + 2 * (1 - t) * t * mx + t * t * bx;
        const y = (1 - t) * (1 - t) * ay + 2 * (1 - t) * t * my + t * t * by;
        samples.push([x, y]);
      }
    }
    ctx.strokeStyle = 'rgba(255,196,110,0.10)';
    ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath();
    samples.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,196,110,0.5)';
    let acc = 0;
    for (let i = 1; i < samples.length; i++) {
      acc += Math.hypot(samples[i][0] - samples[i - 1][0], samples[i][1] - samples[i - 1][1]);
      if (acc >= 24) {
        acc = 0;
        ctx.globalAlpha = 0.35 + 0.25 * Math.sin(time * 2 + i);
        ctx.beginPath(); ctx.arc(samples[i][0], samples[i][1], dotR, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  };
  for (const p of paths) draw(p, 11, 3.2);
  for (const p of branches) draw(p, 7, 2.6);
}

export function renderGhost(ctx, placing, player, world, camera) {
  const gx = player.x + player.facing * 44;
  const gy = player.y;
  const p = camera.worldToScreen(gx, gy);
  const tx = Math.floor(gx / TILE_SIZE);
  const ty = Math.floor(gy / TILE_SIZE);
  const ok = world.walkable(tx, ty);
  ctx.strokeStyle = ok ? 'rgba(120,255,150,0.9)' : 'rgba(255,90,70,0.9)';
  ctx.lineWidth = 2;
  if (placing === 'wooden-wall') {
    ctx.beginPath();
    ctx.moveTo(p.x - 22, p.y - 14);
    ctx.lineTo(p.x + 22, p.y - 14);
    ctx.moveTo(p.x - 22, p.y + 8);
    ctx.lineTo(p.x + 22, p.y + 8);
    ctx.stroke();
  } else if (placing === 'lean-to') {
    ctx.beginPath();
    ctx.moveTo(p.x - 24, p.y + 8);
    ctx.lineTo(p.x, p.y - 20);
    ctx.lineTo(p.x + 24, p.y + 8);
    ctx.closePath();
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 20, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,180,80,0.45)';
  ctx.beginPath();
  ctx.arc(p.x, p.y - 6, 9, 0, Math.PI * 2);
  ctx.fill();
}
