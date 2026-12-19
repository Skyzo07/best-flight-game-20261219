// HUD and screens: compass tape, speed/altitude readouts, artificial horizon,
// minimap with course, score panel, start / pause / help / end overlays.

import { RINGS, RUNWAY, coastX } from './world.js';
import { headingDeg } from './physics.js';

function panel(ctx, x, y, w, h, r = 12) {
  ctx.fillStyle = 'rgba(8,22,34,0.72)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill();
  ctx.strokeStyle = 'rgba(140,220,255,0.55)'; ctx.lineWidth = 1.6; ctx.stroke();
}

function compass(ctx, state, W) {
  const w = Math.min(520, W * 0.44), x = W / 2 - w / 2, y = 14, h = 46;
  panel(ctx, x, y, w, h, 10);
  const hdg = headingDeg(state.plane);
  ctx.save(); ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.clip();
  ctx.textAlign = 'center';
  for (let d = -70; d <= 70; d += 5) {
    const deg = ((Math.round(hdg / 5) * 5 + d) % 360 + 360) % 360;
    const px = W / 2 + (deg - hdg + (deg - hdg > 180 ? -360 : deg - hdg < -180 ? 360 : 0)) * (w / 140);
    const major = deg % 30 === 0;
    ctx.strokeStyle = '#cfeeff'; ctx.lineWidth = major ? 2.4 : 1.2;
    ctx.beginPath(); ctx.moveTo(px, y + h - 4); ctx.lineTo(px, y + h - (major ? 16 : 9)); ctx.stroke();
    if (major) {
      const label = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[deg] ?? String(deg / 10).padStart(2, '0');
      ctx.fillStyle = label === 'N' ? '#ffd23e' : '#eaf7ff';
      ctx.font = '800 19px system-ui'; ctx.fillText(label, px, y + 24);
    }
  }
  ctx.restore();
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath(); ctx.moveTo(W / 2 - 9, y); ctx.lineTo(W / 2 + 9, y); ctx.lineTo(W / 2, y + 13); ctx.closePath(); ctx.fill();
  ctx.font = '800 17px system-ui'; ctx.textAlign = 'center';
  ctx.fillText(`HDG ${String(Math.round(hdg)).padStart(3, '0')}°`, W / 2, y + h + 22);
}

function tape(ctx, x, y, w, h, label, value, unit, frac, color) {
  panel(ctx, x, y, w, h, 12);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#8fd8ff'; ctx.font = '800 16px system-ui';
  ctx.fillText(label, x + w / 2, y + 24);
  ctx.fillStyle = '#ffffff'; ctx.font = '900 36px system-ui';
  ctx.fillText(value, x + w / 2, y + 64);
  ctx.fillStyle = '#bfe6ff'; ctx.font = '700 15px system-ui';
  ctx.fillText(unit, x + w / 2, y + 86);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath(); ctx.roundRect(x + 12, y + h - 18, w - 24, 8, 4); ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.roundRect(x + 12, y + h - 18, (w - 24) * Math.max(0, Math.min(1, frac)), 8, 4); ctx.fill();
}

function horizon(ctx, state, x, y, r) {
  const p = state.plane;
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.clip();
  ctx.translate(x, y); ctx.rotate(-p.roll);
  const off = p.pitch * r * 1.5;
  ctx.fillStyle = '#3f9be0'; ctx.fillRect(-r * 1.6, -r * 1.6 + off, r * 3.2, r * 1.6);
  ctx.fillStyle = '#8a6b46'; ctx.fillRect(-r * 1.6, off, r * 3.2, r * 1.6);
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(-r * 1.6, off); ctx.lineTo(r * 1.6, off); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = 'rgba(140,220,255,0.8)'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke();
  ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x - r * 0.55, y); ctx.lineTo(x - r * 0.16, y);
  ctx.moveTo(x + r * 0.16, y); ctx.lineTo(x + r * 0.55, y); ctx.stroke();
  ctx.fillStyle = '#ffd23e'; ctx.beginPath(); ctx.arc(x, y, 3.6, 0, 7); ctx.fill();
}

function minimap(ctx, state, W, H) {
  const w = 196, h = 196, x = 16, y = H - h - 16;
  panel(ctx, x, y, w, h, 14);
  const mapX = wx => x + 14 + (wx + 1500) / 4600 * (w - 28);
  const mapY = wz => y + h - 14 - (wz + 2100) / 6200 * (h - 28);
  ctx.save(); ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.clip();
  ctx.fillStyle = '#1d7ab8'; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#69b45e'; ctx.beginPath();
  for (let wz = -2100; wz <= 4100; wz += 300) {
    const px = mapX(coastX(wz)), py = mapY(wz);
    wz === -2100 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
  }
  ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + h); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c9ccd2'; ctx.fillRect(mapX(800), mapY(1100), mapX(2000) - mapX(800), mapY(-600) - mapY(1100));
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(mapX(-RUNWAY.halfWidth) - 2, mapY(RUNWAY.halfLength), 5, mapY(-RUNWAY.halfLength) - mapY(RUNWAY.halfLength));
  RINGS.forEach((r, i) => {
    ctx.strokeStyle = i < state.ringIndex ? '#57c978' : i === state.ringIndex ? '#ffb020' : '#4fc3ff';
    ctx.lineWidth = i === state.ringIndex ? 3.4 : 2.2;
    ctx.beginPath(); ctx.arc(mapX(r.x), mapY(r.z), 7, 0, 7); ctx.stroke();
  });
  const p = state.plane;
  ctx.save(); ctx.translate(mapX(p.x), mapY(p.z)); ctx.rotate(p.heading);
  ctx.fillStyle = '#ffd23e'; ctx.strokeStyle = '#10161c'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(7, 8); ctx.lineTo(0, 4); ctx.lineTo(-7, 8);
  ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
  ctx.restore();
  ctx.fillStyle = '#dff3ff'; ctx.font = '800 14px system-ui'; ctx.textAlign = 'left';
  ctx.fillText('COASTAL COURSE', x + 12, y + 22);
  void W;
}

export function drawHud(ctx, state, W, H) {
  const p = state.plane;
  compass(ctx, state, W);
  tape(ctx, 16, 76, 132, 122, 'SPEED', String(Math.round(p.speed * 1.94)), 'knots',
    p.speed / 175, p.stalled ? '#ff5544' : '#37e0a0');
  tape(ctx, W - 148, 76, 132, 122, 'ALTITUDE', String(Math.round(p.y * 3.28)), 'feet',
    p.y / 1400, '#4fc3ff');
  horizon(ctx, state, W - 82, 262, 52);
  // Score / mission panel.
  panel(ctx, W - 252, 14, 236, 52, 10);
  ctx.textAlign = 'center'; ctx.fillStyle = '#ffffff'; ctx.font = '900 25px system-ui';
  const mins = Math.max(0, Math.floor(state.timeLeft / 60));
  const secs = String(Math.max(0, Math.floor(state.timeLeft % 60))).padStart(2, '0');
  ctx.fillText(`★ ${state.score}   ⏱ ${mins}:${secs}`, W - 134, 48);
  panel(ctx, 16, 14, 236, 52, 10);
  ctx.fillStyle = '#ffd23e'; ctx.font = '900 21px system-ui';
  const ringLabel = state.ringIndex < RINGS.length
    ? `RING ${state.ringIndex + 1} / ${RINGS.length}` : 'LAND: RUNWAY 36';
  ctx.fillText(ringLabel, 134, 48);
  // Throttle + configuration, bottom right.
  const tx = W - 216, ty = H - 118;
  panel(ctx, tx, ty, 200, 102, 12);
  ctx.textAlign = 'left'; ctx.fillStyle = '#8fd8ff'; ctx.font = '800 15px system-ui';
  ctx.fillText(`THROTTLE ${Math.round(p.throttle * 100)}%`, tx + 14, ty + 26);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath(); ctx.roundRect(tx + 14, ty + 34, 172, 12, 6); ctx.fill();
  ctx.fillStyle = '#ffb020';
  ctx.beginPath(); ctx.roundRect(tx + 14, ty + 34, 172 * p.throttle, 12, 6); ctx.fill();
  ctx.font = '800 16px system-ui';
  ctx.fillStyle = p.gear ? '#37e07a' : '#71808e'; ctx.fillText(p.gear ? '● GEAR DOWN' : '○ GEAR UP', tx + 14, ty + 70);
  ctx.fillStyle = p.flaps ? '#ffd23e' : '#71808e'; ctx.fillText(p.flaps ? '● FLAPS' : '○ FLAPS', tx + 118, ty + 70);
  ctx.fillStyle = '#bfe6ff'; ctx.font = '700 14px system-ui';
  ctx.fillText(`V/S ${p.vy >= 0 ? '+' : ''}${Math.round(p.vy * 197)} ft/min`, tx + 14, ty + 92);
  minimap(ctx, state, W, H);
  // Centre reticle + next-ring arrow.
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.arc(W / 2, H * 0.47, 17, 0, 7); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(W / 2 - 30, H * 0.47); ctx.lineTo(W / 2 - 20, H * 0.47);
  ctx.moveTo(W / 2 + 20, H * 0.47); ctx.lineTo(W / 2 + 30, H * 0.47); ctx.stroke();
  if (state.ringIndex < RINGS.length && state.mode === 'flying') {
    const r = RINGS[state.ringIndex];
    const bearing = Math.atan2(r.x - p.x, r.z - p.z);
    let diff = bearing - p.heading;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const dist = Math.round(Math.hypot(r.x - p.x, r.z - p.z));
    ctx.save(); ctx.translate(W / 2, H * 0.47 - 52); ctx.rotate(diff);
    ctx.fillStyle = '#ffb020';
    ctx.beginPath(); ctx.moveTo(0, -15); ctx.lineTo(10, 8); ctx.lineTo(0, 2); ctx.lineTo(-10, 8);
    ctx.closePath(); ctx.fill(); ctx.restore();
    ctx.fillStyle = '#fff3c4'; ctx.font = '800 16px system-ui'; ctx.textAlign = 'center';
    ctx.fillText(`${dist} m`, W / 2, H * 0.47 - 76);
  }
  if (p.stalled && state.mode === 'flying') {
    ctx.fillStyle = Math.floor(performance.now() / 280) % 2 ? '#ff3322' : '#7a0d05';
    ctx.beginPath(); ctx.roundRect(W / 2 - 110, H * 0.2, 220, 48, 10); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.font = '900 30px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('⚠ STALL', W / 2, H * 0.2 + 35);
  }
  if (state.message && performance.now() < state.messageUntil) {
    ctx.fillStyle = 'rgba(8,22,34,0.78)';
    const msgY = state.view === 'cockpit' ? H * 0.655 : H * 0.845;
    ctx.beginPath(); ctx.roundRect(W / 2 - 270, msgY, 540, 48, 12); ctx.fill();
    ctx.fillStyle = '#ffe9a8'; ctx.font = '800 22px system-ui'; ctx.textAlign = 'center';
    ctx.fillText(state.message, W / 2, msgY + 32);
  }
}

function bigPanel(ctx, W, H, w, h) {
  ctx.fillStyle = 'rgba(6,18,30,0.55)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - w / 2, H / 2 - h / 2, w, h, 20);
  return { x: W / 2 - w / 2, y: H / 2 - h / 2, w, h };
}

export function drawOverlay(ctx, state, W, H) {
  ctx.textAlign = 'center';
  if (state.mode === 'menu') {
    const b = bigPanel(ctx, W, H, Math.min(720, W * 0.86), 430);
    ctx.fillStyle = '#ffd23e'; ctx.font = '900 58px system-ui';
    ctx.fillText('AURORA SKIMMER', W / 2, b.y + 82);
    ctx.fillStyle = '#bfe6ff'; ctx.font = '700 23px system-ui';
    ctx.fillText('Coastal Ring Flight — 8 glowing rings, one runway, three minutes', W / 2, b.y + 122);
    ctx.fillStyle = '#ffffff'; ctx.font = '600 20px system-ui';
    const lines = [
      'Mouse or ← → ↑ ↓  steer        W / S  throttle',
      'C  cockpit / chase view        G  gear        F  flaps',
      'Space  brake        P  pause        H  help        M  sound',
      'Thread every amber ring, then land gently on Runway 36.',
    ];
    lines.forEach((s, i) => ctx.fillText(s, W / 2, b.y + 176 + i * 36));
    ctx.fillStyle = '#e23b3b';
    ctx.beginPath(); ctx.roundRect(W / 2 - 150, b.y + 330, 300, 62, 16); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.font = '900 29px system-ui';
    ctx.fillText('▶  TAKE OFF', W / 2, b.y + 371);
    ctx.fillStyle = '#9fc6de'; ctx.font = '600 16px system-ui';
    ctx.fillText('Press Enter or click — T starts on the runway instead', W / 2, b.y + 416);
  } else if (state.mode === 'paused' || state.help) {
    const b = bigPanel(ctx, W, H, Math.min(660, W * 0.84), 470);
    ctx.fillStyle = '#ffd23e'; ctx.font = '900 44px system-ui';
    ctx.fillText(state.help ? 'HOW TO FLY' : 'PAUSED', W / 2, b.y + 66);
    ctx.fillStyle = '#ffffff'; ctx.font = '600 20px system-ui'; ctx.textAlign = 'left';
    const lines = [
      'Mouse / arrow keys — pitch and bank (bank to turn)',
      'W / S or mouse wheel — throttle up / down',
      'C — cockpit ⇄ chase view        G — landing gear',
      'F — flaps (slower, safer approach)   Space — brake',
      'R — restart flight        T — restart on the runway',
      'P / Esc — pause        H — this help        M — mute',
      '',
      'Amber ring is next; the arrow points to it. Below',
      'about 85 kt you stall — lower the nose or add power.',
      'Land on Runway 36: gear down, flaps out, gentle sink.',
    ];
    lines.forEach((s, i) => ctx.fillText(s, b.x + 52, b.y + 118 + i * 34));
    ctx.textAlign = 'center'; ctx.fillStyle = '#9fc6de'; ctx.font = '700 17px system-ui';
    ctx.fillText('Press P, H or Esc to return to the sky', W / 2, b.y + b.h - 24);
  } else if (state.mode === 'crashed' || state.mode === 'landed' || state.mode === 'complete') {
    const b = bigPanel(ctx, W, H, Math.min(680, W * 0.86), 380);
    const title = state.mode === 'crashed' ? '💥 CRASHED'
      : state.mode === 'complete' ? '🏆 COURSE COMPLETE!' : '🛬 LANDED!';
    ctx.fillStyle = state.mode === 'crashed' ? '#ff6a55' : '#ffd23e';
    ctx.font = '900 50px system-ui'; ctx.fillText(title, W / 2, b.y + 80);
    ctx.fillStyle = '#ffffff'; ctx.font = '700 24px system-ui';
    ctx.fillText(state.endReason || '', W / 2, b.y + 130);
    ctx.font = '900 40px system-ui'; ctx.fillStyle = '#7ee2a8';
    ctx.fillText(`SCORE  ${state.score}`, W / 2, b.y + 198);
    ctx.fillStyle = '#bfe6ff'; ctx.font = '700 21px system-ui';
    ctx.fillText(`Rings ${Math.min(state.ringIndex, RINGS.length)} / ${RINGS.length}      Best ${state.best}`, W / 2, b.y + 242);
    ctx.fillStyle = '#e23b3b';
    ctx.beginPath(); ctx.roundRect(W / 2 - 150, b.y + 272, 300, 60, 16); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.font = '900 27px system-ui';
    ctx.fillText('↻  FLY AGAIN  (R)', W / 2, b.y + 311);
  }
}
