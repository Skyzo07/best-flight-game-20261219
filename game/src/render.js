// Software 3D renderer on Canvas 2D: projected terrain mesh, city blocks,
// pine forest, runway with markings and lights, glowing course rings,
// clouds, and the Aurora Skimmer herself in chase or cockpit view.

import { BUILDINGS, CLOUDS, RINGS, ROAD_POINTS, RUNWAY, TREES, terrainColor, terrainHeight } from './world.js';

function makeCamera(state) {
  const p = state.plane;
  const pitch = state.view === 'cockpit' ? p.pitch : p.pitch * 0.62 - 0.07;
  const f = [Math.sin(p.heading) * Math.cos(pitch), Math.sin(pitch), Math.cos(p.heading) * Math.cos(pitch)];
  const r = [Math.cos(p.heading), 0, -Math.sin(p.heading)];
  const u = [f[1] * r[2] - f[2] * r[1], f[2] * r[0] - f[0] * r[2], f[0] * r[1] - f[1] * r[0]];
  const back = state.view === 'cockpit' ? -4 : 48;
  const lift = state.view === 'cockpit' ? 3 : 15;
  return {
    pos: [p.x - f[0] * back, p.y - f[1] * back + lift, p.z - f[2] * back],
    f, r, u, roll: state.view === 'cockpit' ? p.roll : p.roll * 0.55,
  };
}

function projector(cam, W, H) {
  const focal = H * 1.12, cx = W / 2, cy = H * 0.52;
  const cosR = Math.cos(-cam.roll), sinR = Math.sin(-cam.roll);
  return (x, y, z) => {
    const dx = x - cam.pos[0], dy = y - cam.pos[1], dz = z - cam.pos[2];
    let px = dx * cam.r[0] + dy * cam.r[1] + dz * cam.r[2];
    let py = dx * cam.u[0] + dy * cam.u[1] + dz * cam.u[2];
    const pz = dx * cam.f[0] + dy * cam.f[1] + dz * cam.f[2];
    if (pz < 4) return null;
    const rx = px * cosR - py * sinR, ry = px * sinR + py * cosR;
    return { x: cx + rx / pz * focal, y: cy - ry / pz * focal, z: pz, s: focal / pz };
  };
}

function fog(rgb, dist) {
  const t = Math.min(0.85, Math.max(0, (dist - 750) / 3300));
  const sky = [168, 205, 238];
  return `rgb(${rgb.map((v, i) => Math.round(v + (sky[i] - v) * t)).join(',')})`;
}

function poly(ctx, pts, fill) {
  if (pts.some(q => !q)) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
}

function drawSky(ctx, W, H, time) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#2f7fd0'); g.addColorStop(0.42, '#79b7e8');
  g.addColorStop(0.62, '#cfe8f7'); g.addColorStop(1, '#eaf6fd');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const sx = W * 0.82, sy = H * 0.13;
  const sun = ctx.createRadialGradient(sx, sy, 4, sx, sy, 150);
  sun.addColorStop(0, 'rgba(255,252,220,1)'); sun.addColorStop(0.18, 'rgba(255,238,170,0.95)');
  sun.addColorStop(1, 'rgba(255,238,170,0)');
  ctx.fillStyle = sun; ctx.beginPath(); ctx.arc(sx, sy, 150, 0, 7); ctx.fill();
  ctx.fillStyle = '#fffbe8'; ctx.beginPath(); ctx.arc(sx, sy, 30, 0, 7); ctx.fill();
  void time;
}

function drawTerrain(ctx, project, plane) {
  const step = 185, range = 3050;
  const cx = Math.round(plane.x / step) * step, cz = Math.round(plane.z / step) * step;
  const quads = [];
  for (let gx = cx - range; gx < cx + range; gx += step) {
    for (let gz = cz - range; gz < cz + range; gz += step) {
      const pts = [[gx, gz], [gx + step, gz], [gx + step, gz + step], [gx, gz + step]]
        .map(([x, z]) => project(x, terrainHeight(x, z), z));
      if (pts.some(q => !q || q.z < 30)) continue;
      const spanX = Math.max(...pts.map(q => q.x)) - Math.min(...pts.map(q => q.x));
      const spanY = Math.max(...pts.map(q => q.y)) - Math.min(...pts.map(q => q.y));
      if (spanX > 2400 || spanY > 1600) continue;
      const mx = gx + step / 2, mz = gz + step / 2;
      const mh = terrainHeight(mx, mz);
      const shade = 0.92 + Math.min(0.16, Math.abs(terrainHeight(gx + step, gz) - terrainHeight(gx, gz + step)) / 260);
      quads.push({ pts, z: pts.reduce((a, q) => a + q.z, 0) / 4, color: terrainColor(mx, mz, mh), shade });
    }
  }
  quads.sort((a, b) => b.z - a.z);
  for (const q of quads) {
    const c = q.color.map(v => Math.min(255, v * q.shade));
    poly(ctx, q.pts, fog(c, q.z));
    ctx.strokeStyle = fog(c, q.z); ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(q.pts[0].x, q.pts[0].y);
    q.pts.slice(1).forEach(pt => ctx.lineTo(pt.x, pt.y));
    ctx.closePath(); ctx.stroke();
  }
}

function drawRunway(ctx, project, time) {
  const hw = RUNWAY.halfWidth, hl = RUNWAY.halfLength, y = 9.5;
  const corners = [[-hw, -hl], [hw, -hl], [hw, hl], [-hw, hl]].map(([x, z]) => project(x, y, z));
  if (corners.some(q => !q)) return;
  poly(ctx, corners, '#3c4148');
  const strip = (x0, z0, x1, z1, color) => poly(ctx,
    [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => project(x, y + 0.4, z)), color);
  strip(-hw + 3, -hl, -hw + 6, hl, '#f4f6f8'); strip(hw - 6, -hl, hw - 3, hl, '#f4f6f8');
  for (let z = -hl + 90; z < hl - 60; z += 110) strip(-2.2, z, 2.2, z + 58, '#ffffff');
  for (const end of [-1, 1]) {
    for (let i = -3; i <= 3; i++) {
      if (i === 0) continue;
      strip(i * 11 - 3, end * (hl - 78), i * 11 + 3, end * (hl - 18), '#ffffff');
    }
  }
  // Edge lights + approach lights, blinking gently.
  for (let z = -hl; z <= hl; z += 120) {
    for (const x of [-hw - 7, hw + 7]) {
      const q = project(x, y + 2, z); if (!q) continue;
      ctx.fillStyle = Math.sin(time * 3 + z) > 0 ? '#ffe98a' : '#ffb84d';
      ctx.beginPath(); ctx.arc(q.x, q.y, Math.max(1.6, q.s * 1.1), 0, 7); ctx.fill();
    }
  }
  for (let i = 1; i <= 5; i++) {
    const q = project(0, y + 2, -hl - i * 85); if (!q) continue;
    ctx.fillStyle = '#bfe9ff'; ctx.beginPath();
    ctx.arc(q.x, q.y, Math.max(1.8, q.s * 1.4), 0, 7); ctx.fill();
  }
  // Apron + hangars beside the strip.
  poly(ctx, [[70, -260], [300, -260], [300, 160], [70, 160]].map(([x, z]) => project(x, 9.2, z)), '#9aa0a6');
  for (const hz of [-180, -40, 100]) {
    const base = [[110, hz], [250, hz], [250, hz + 90], [110, hz + 90]];
    const top = base.map(([x, z]) => project(x, 42, z));
    const bot = base.map(([x, z]) => project(x, 9, z));
    poly(ctx, [bot[0], bot[1], top[1], top[0]], '#7d8a96');
    poly(ctx, [bot[1], bot[2], top[2], top[1]], '#66727e');
    poly(ctx, top, '#c94f42');
  }
  // Control tower.
  const tb = project(330, 9, -320), tt = project(330, 95, -320);
  if (tb && tt) {
    ctx.strokeStyle = '#e8edf2'; ctx.lineWidth = Math.max(3, tt.s * 9);
    ctx.beginPath(); ctx.moveTo(tb.x, tb.y); ctx.lineTo(tt.x, tt.y); ctx.stroke();
    ctx.fillStyle = '#22404f';
    ctx.fillRect(tt.x - tt.s * 17, tt.y - tt.s * 15, tt.s * 34, tt.s * 17);
    ctx.fillStyle = '#9fe8ff';
    ctx.fillRect(tt.x - tt.s * 15, tt.y - tt.s * 13, tt.s * 30, tt.s * 8);
  }
}

function drawRoad(ctx, project) {
  ctx.lineCap = 'round';
  for (let i = 0; i < ROAD_POINTS.length - 1; i++) {
    const [x0, z0] = ROAD_POINTS[i], [x1, z1] = ROAD_POINTS[i + 1];
    const a = project(x0, terrainHeight(x0, z0) + 1.5, z0);
    const b = project(x1, terrainHeight(x1, z1) + 1.5, z1);
    if (!a || !b || a.z < 60 || b.z < 60 || a.z > 3400 || b.z > 3400) continue;
    if (terrainHeight(x0, z0) > 130 || terrainHeight(x1, z1) > 130) continue;
    ctx.strokeStyle = '#5a5e63'; ctx.lineWidth = Math.max(1.5, a.s * 13);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.strokeStyle = '#f7e9a0'; ctx.lineWidth = Math.max(0.7, a.s * 1.4);
    ctx.setLineDash([8, 10]); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawCity(ctx, project, plane) {
  const sorted = BUILDINGS
    .map(b => ({ b, d: Math.hypot(b.x - plane.x, b.z - plane.z) }))
    .filter(o => o.d < 4200).sort((a, b) => b.d - a.d);
  for (const { b, d } of sorted) {
    const gy = 26, hw = b.w / 2, hd = b.d / 2;
    const base = [[b.x - hw, b.z - hd], [b.x + hw, b.z - hd], [b.x + hw, b.z + hd], [b.x - hw, b.z + hd]];
    const bot = base.map(([x, z]) => project(x, gy, z));
    const top = base.map(([x, z]) => project(x, gy + b.h, z));
    if (bot.some(q => !q) || top.some(q => !q)) continue;
    const tones = [[196, 200, 208], [222, 206, 184], [172, 196, 218], [230, 222, 210], [186, 176, 196]];
    const c = tones[Math.floor(b.tone * tones.length) % tones.length];
    poly(ctx, [bot[0], bot[1], top[1], top[0]], fog(c.map(v => v * 0.78), d));
    poly(ctx, [bot[1], bot[2], top[2], top[1]], fog(c.map(v => v * 0.9), d));
    poly(ctx, [bot[3], bot[0], top[0], top[3]], fog(c.map(v => v * 0.66), d));
    poly(ctx, top, fog(c.map(v => Math.min(255, v * 1.08)), d));
    if (d < 2100 && b.h > 70) {                              // lit windows
      ctx.fillStyle = 'rgba(255,236,160,0.9)';
      const rows = Math.min(9, Math.floor(b.h / 24));
      for (let rI = 1; rI <= rows; rI++) {
        for (let cI = 0; cI < 4; cI++) {
          if ((rI * 7 + cI * 3 + Math.floor(b.tone * 40)) % 3 === 0) continue;
          const t = rI / (rows + 1), s = 0.14 + cI * 0.24;
          const x = bot[0].x + (bot[1].x - bot[0].x) * s + (top[0].x - bot[0].x) * t;
          const y = bot[0].y + (bot[1].y - bot[0].y) * s + (top[0].y - bot[0].y) * t;
          const w = Math.max(1.4, top[0].s * 4.5);
          ctx.fillRect(x, y, w, w * 1.25);
        }
      }
    }
  }
}

function drawTrees(ctx, project, plane) {
  const near = TREES.map(t => ({ t, d: Math.hypot(t.x - plane.x, t.z - plane.z) }))
    .filter(o => o.d < 2600).sort((a, b) => b.d - a.d);
  for (const { t } of near) {
    const base = project(t.x, t.h, t.z), tip = project(t.x, t.h + 30 * t.s, t.z);
    if (!base || !tip) continue;
    const w = Math.max(1.2, base.s * 11 * t.s);
    ctx.fillStyle = '#5a4030'; ctx.fillRect(base.x - w * 0.08, tip.y + (base.y - tip.y) * 0.72, w * 0.16, (base.y - tip.y) * 0.28);
    ctx.fillStyle = '#1f6b3a';
    ctx.beginPath(); ctx.moveTo(tip.x, tip.y);
    ctx.lineTo(base.x - w / 2, base.y); ctx.lineTo(base.x + w / 2, base.y);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2c8a4c';
    ctx.beginPath(); ctx.moveTo(tip.x, tip.y + (base.y - tip.y) * 0.3);
    ctx.lineTo(base.x - w * 0.34, base.y - (base.y - tip.y) * 0.18);
    ctx.lineTo(base.x + w * 0.34, base.y - (base.y - tip.y) * 0.18);
    ctx.closePath(); ctx.fill();
  }
}

function drawRings(ctx, project, state, time) {
  const order = RINGS.map((r, i) => ({ r, i, d: Math.hypot(r.x - state.plane.x, r.z - state.plane.z) }))
    .sort((a, b) => b.d - a.d);
  for (const { r, i } of order) {
    const active = i === state.ringIndex, done = i < state.ringIndex;
    const ux = r.nz, uz = -r.nx;                              // ring-plane axes
    const pts = [];
    for (let a = 0; a <= 28; a++) {
      const t = a / 28 * Math.PI * 2, rad = 82;
      pts.push(project(r.x + ux * Math.cos(t) * rad, r.y + Math.sin(t) * rad, r.z + uz * Math.cos(t) * rad));
    }
    if (pts.some(q => !q)) continue;
    const width = Math.max(2.5, pts[0].s * 7);
    ctx.lineJoin = 'round';
    ctx.strokeStyle = done ? 'rgba(120,220,150,0.35)' : active ? 'rgba(255,170,30,0.4)' : 'rgba(90,200,255,0.35)';
    ctx.lineWidth = width * 2.6;
    ctx.beginPath(); pts.forEach((q, k) => k ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)); ctx.stroke();
    ctx.strokeStyle = done ? '#57c978' : active ? (Math.sin(time * 5) > 0 ? '#ffb020' : '#ffd23e') : '#4fc3ff';
    ctx.lineWidth = width;
    ctx.beginPath(); pts.forEach((q, k) => k ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)); ctx.stroke();
    const c = project(r.x, r.y, r.z);
    if (c && active) {
      ctx.fillStyle = '#fff3c4'; ctx.font = `800 ${Math.max(15, c.s * 30)}px system-ui`;
      ctx.textAlign = 'center'; ctx.fillText(String(i + 1), c.x, c.y + c.s * 11);
    }
  }
}

function drawClouds(ctx, project, plane) {
  const sorted = CLOUDS.map(c => ({ c, d: Math.hypot(c.x - plane.x, c.z - plane.z) }))
    .sort((a, b) => b.d - a.d);
  for (const { c } of sorted) {
    const q = project(c.x, c.y, c.z); if (!q || q.z < 140) continue;
    const w = c.s * q.s; if (w < 8 || w > 560) continue;
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    for (const [ox, oy, rr] of [[-0.42, 0.06, 0.34], [0, -0.1, 0.46], [0.44, 0.05, 0.36], [0.1, 0.14, 0.4]]) {
      ctx.beginPath(); ctx.ellipse(q.x + ox * w, q.y + oy * w * 0.4, rr * w, rr * w * 0.42, 0, 0, 7); ctx.fill();
    }
    ctx.fillStyle = 'rgba(205,225,242,0.55)';
    ctx.beginPath(); ctx.ellipse(q.x, q.y + w * 0.13, w * 0.52, w * 0.13, 0, 0, 7); ctx.fill();
  }
}

export function drawAircraft(ctx, state, W, H, time) {
  const p = state.plane;
  const cx = W / 2, cy = H * 0.635 - p.pitch * H * 0.1;
  const S = Math.min(W, H) / 760;
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(p.roll * 0.82); ctx.scale(S, S);
  // Wingtip contrails.
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(side * 318, 26);
    ctx.quadraticCurveTo(side * 330, 96, side * 300, 168); ctx.stroke();
  }
  // Main wings, swept, with red tips and lit nav lights.
  for (const side of [-1, 1]) {
    const wing = [[side * 24, -22], [side * 326, 40], [side * 334, 66], [side * 42, 40]];
    poly(ctx, wing.map(([x, y]) => ({ x, y })), side < 0 ? '#dfe7ee' : '#f4f8fb');
    poly(ctx, [[side * 272, 27], [side * 322, 34], [side * 330, 58], [side * 278, 50]]
      .map(([x, y]) => ({ x, y })), '#e23b3b');
    ctx.fillStyle = side < 0 ? '#ff4444' : '#37e07a';
    ctx.beginPath(); ctx.arc(side * 326, 46, 7, 0, 7); ctx.fill();
    // Engine nacelle + glow.
    ctx.fillStyle = '#39434e';
    ctx.beginPath(); ctx.ellipse(side * 128, 34, 30, 21, 0, 0, 7); ctx.fill();
    const glow = ctx.createRadialGradient(side * 128, 44, 2, side * 128, 44, 30);
    glow.addColorStop(0, 'rgba(160,225,255,0.95)'); glow.addColorStop(1, 'rgba(80,160,255,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(side * 128, 44, 30, 0, 7); ctx.fill();
  }
  // Tailplane + fin.
  poly(ctx, [[-118, 96], [-24, 78], [24, 78], [118, 96], [112, 112], [-112, 112]]
    .map(([x, y]) => ({ x, y })), '#e8eff5');
  poly(ctx, [[-9, 88], [0, 6], [13, 88], [4, 104], [-5, 104]].map(([x, y]) => ({ x, y })), '#e23b3b');
  ctx.fillStyle = '#ffffff'; ctx.font = '800 17px system-ui'; ctx.textAlign = 'center';
  ctx.fillText('AS', 1, 66);
  // Fuselage.
  const body = ctx.createLinearGradient(-46, 0, 46, 0);
  body.addColorStop(0, '#b9c7d4'); body.addColorStop(0.45, '#ffffff'); body.addColorStop(1, '#aebfcc');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -96);
  ctx.quadraticCurveTo(30, -70, 38, -18);
  ctx.quadraticCurveTo(44, 34, 34, 92);
  ctx.lineTo(-34, 92);
  ctx.quadraticCurveTo(-44, 34, -38, -18);
  ctx.quadraticCurveTo(-30, -70, 0, -96);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e23b3b'; ctx.fillRect(-40, 44, 80, 12);
  // Canopy.
  const glass = ctx.createLinearGradient(0, -84, 0, -18);
  glass.addColorStop(0, '#bfeaff'); glass.addColorStop(0.5, '#2d7fb8'); glass.addColorStop(1, '#173d5c');
  ctx.fillStyle = glass;
  ctx.beginPath(); ctx.ellipse(0, -54, 19, 30, 0, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath(); ctx.ellipse(-7, -68, 6, 13, -0.4, 0, 7); ctx.fill();
  // Vertical fin, nearest the chase camera, with tail code.
  poly(ctx, [[-7, 94], [0, -2], [15, 94], [4, 104], [-4, 104]].map(([x, y]) => ({ x, y })), '#e23b3b');
  ctx.fillStyle = '#ffffff'; ctx.font = '800 16px system-ui'; ctx.textAlign = 'center';
  ctx.fillText('AS', 2, 74);
  // Exhaust glow at the tailpipe.
  const jet = ctx.createRadialGradient(0, 98, 2, 0, 98, 34);
  jet.addColorStop(0, 'rgba(170,230,255,0.95)'); jet.addColorStop(1, 'rgba(80,160,255,0)');
  ctx.fillStyle = jet; ctx.beginPath(); ctx.arc(0, 98, 34, 0, 7); ctx.fill();
  // Gear legs when down.
  if (p.gear) {
    ctx.strokeStyle = '#2c343c'; ctx.lineWidth = 8;
    for (const side of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(side * 52, 52); ctx.lineTo(side * 66, 104); ctx.stroke();
      ctx.fillStyle = '#151a1f'; ctx.beginPath(); ctx.arc(side * 68, 110, 14, 0, 7); ctx.fill();
    }
    ctx.beginPath(); ctx.moveTo(0, 58); ctx.lineTo(0, 92); ctx.stroke();
    ctx.fillStyle = '#151a1f'; ctx.beginPath(); ctx.arc(0, 98, 10, 0, 7); ctx.fill();
  }
  // Strobe.
  if (Math.sin(time * 6) > 0.86) {
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath(); ctx.arc(0, 112, 9, 0, 7); ctx.fill();
  }
  ctx.restore();
}

export function drawCockpit(ctx, state, W, H) {
  const p = state.plane;
  // Nose.
  const nose = ctx.createLinearGradient(0, H * 0.62, 0, H);
  nose.addColorStop(0, '#f2f6fa'); nose.addColorStop(1, '#9fb2c2');
  ctx.fillStyle = nose;
  ctx.beginPath(); ctx.moveTo(W * 0.44, H); ctx.quadraticCurveTo(W * 0.5, H * 0.6, W * 0.56, H);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e23b3b'; ctx.fillRect(W * 0.493, H * 0.72, W * 0.014, H * 0.28);
  // Dashboard.
  ctx.fillStyle = '#141c24';
  ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(0, H * 0.8);
  ctx.quadraticCurveTo(W / 2, H * 0.68, W, H * 0.8); ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#ffb84d'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0, H * 0.8); ctx.quadraticCurveTo(W / 2, H * 0.68, W, H * 0.8); ctx.stroke();
  // Canopy frame.
  ctx.strokeStyle = 'rgba(16,24,32,0.92)'; ctx.lineWidth = Math.max(10, W * 0.012);
  ctx.beginPath(); ctx.moveTo(W * 0.02, H * 0.82); ctx.quadraticCurveTo(W * 0.06, H * 0.08, W * 0.34, -10); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(W * 0.98, H * 0.82); ctx.quadraticCurveTo(W * 0.94, H * 0.08, W * 0.66, -10); ctx.stroke();
  ctx.lineWidth = Math.max(6, W * 0.006);
  ctx.beginPath(); ctx.moveTo(W / 2, -6); ctx.lineTo(W / 2, H * 0.16); ctx.stroke();
  // Lit gauges.
  const gauges = [
    ['SPD', p.speed / 175, `${Math.round(p.speed * 1.94)}`],
    ['ALT', Math.min(1, p.y / 1200), `${Math.round(p.y * 3.28)}`],
    ['HDG', (((p.heading * 180 / Math.PI) % 360 + 360) % 360) / 360,
      `${String(Math.round(((p.heading * 180 / Math.PI) % 360 + 360) % 360)).padStart(3, '0')}°`],
    ['THR', p.throttle, `${Math.round(p.throttle * 100)}%`],
    ['V/S', Math.max(0, Math.min(1, 0.5 + p.vy / 60)), `${Math.round(p.vy * 197)}`],
  ];
  gauges.forEach(([label, frac, value], i) => {
    const gx = W * (0.235 + i * 0.132), gy = H * 0.9, gr = Math.min(W, H) * 0.06;
    ctx.fillStyle = '#0a2e22'; ctx.beginPath(); ctx.arc(gx, gy, gr, 0, 7); ctx.fill();
    ctx.strokeStyle = '#37e0a0'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(gx, gy, gr, 0, 7); ctx.stroke();
    for (let t = 0; t <= 10; t++) {
      const a = Math.PI * 0.75 + t / 10 * Math.PI * 1.5;
      ctx.strokeStyle = '#bff5dc'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(gx + Math.cos(a) * gr * 0.8, gy + Math.sin(a) * gr * 0.8);
      ctx.lineTo(gx + Math.cos(a) * gr * 0.94, gy + Math.sin(a) * gr * 0.94); ctx.stroke();
    }
    const na = Math.PI * 0.75 + Math.max(0, Math.min(1, frac)) * Math.PI * 1.5;
    ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(gx, gy);
    ctx.lineTo(gx + Math.cos(na) * gr * 0.78, gy + Math.sin(na) * gr * 0.78); ctx.stroke();
    ctx.fillStyle = '#eafff3'; ctx.textAlign = 'center';
    ctx.font = `800 ${Math.max(13, gr * 0.34)}px system-ui`; ctx.fillText(value, gx, gy + gr * 0.52);
    ctx.fillStyle = '#8fe8c0'; ctx.font = `700 ${Math.max(11, gr * 0.3)}px system-ui`;
    ctx.fillText(label, gx, gy - gr * 0.42);
  });
  // Warning lamps.
  const lamps = [['GEAR', p.gear, '#37e07a'], ['FLAP', p.flaps, '#ffd23e'], ['STALL', p.stalled, '#ff4444']];
  lamps.forEach(([label, on, color], i) => {
    const lx = W * 0.085, ly = H * (0.845 + i * 0.052);
    ctx.fillStyle = on ? color : '#2a343e';
    ctx.beginPath(); ctx.roundRect(lx, ly, W * 0.062, H * 0.04, 7); ctx.fill();
    ctx.fillStyle = on ? '#10161c' : '#71808e'; ctx.textAlign = 'center';
    ctx.font = `800 ${Math.max(12, H * 0.021)}px system-ui`;
    ctx.fillText(label, lx + W * 0.031, ly + H * 0.028);
  });
}

export function renderScene(ctx, state, W, H, time) {
  const cam = makeCamera(state);
  const project = projector(cam, W, H);
  drawSky(ctx, W, H, time);
  drawTerrain(ctx, project, state.plane);
  drawRoad(ctx, project);
  drawRunway(ctx, project, time);
  drawCity(ctx, project, state.plane);
  drawTrees(ctx, project, state.plane);
  drawRings(ctx, project, state, time);
  drawClouds(ctx, project, state.plane);
  if (state.view === 'cockpit') drawCockpit(ctx, state, W, H);
  else drawAircraft(ctx, state, W, H, time);
  return project;
}
