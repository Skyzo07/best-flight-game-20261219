// Aurora Skimmer world: a hand-built coastal island — sea, beach, patchwork
// fields, a lit city, pine forest, snow-capped peaks, one runway, eight rings.
// Everything is deterministic: the same island on every load, no assets.

export const RUNWAY = { x: 0, z: 0, halfWidth: 46, halfLength: 720, headingDeg: 360 };

export const RINGS = [
  { x: 0,    y: 430, z: 1050,  nx: 0,    nz: 1 },
  { x: 620,  y: 540, z: 2050,  nx: -0.5, nz: 0.86 },
  { x: 1450, y: 500, z: 2750,  nx: -0.86, nz: 0.5 },
  { x: 2250, y: 680, z: 1750,  nx: -1,   nz: 0 },
  { x: 1950, y: 560, z: 350,   nx: -0.7, nz: -0.7 },
  { x: 1050, y: 470, z: -650,  nx: 0,    nz: -1 },
  { x: 150,  y: 400, z: -1450, nx: 0.5,  nz: -0.86 },
  { x: -650, y: 460, z: -650,  nx: 0.86, nz: -0.5 },
];

const PEAKS = [
  [2050, 2450, 330, 950], [350, 3450, 390, 1150], [2850, -350, 280, 850],
  [1100, 4550, 450, 1250], [-250, 2750, 200, 750], [3150, 1550, 310, 900],
  [-1150, 3850, 260, 800], [2600, 3650, 360, 1000],
];

export function hash2(x, z) {
  let n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

export function coastX(z) {
  return -760 + 300 * Math.sin(z * 0.00065) + 130 * Math.sin(z * 0.0021 + 1.7);
}

function smoothstep(a, b, v) {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

export function terrainHeight(x, z) {
  const coast = coastX(z);
  if (x < coast - 60) return -6;
  let h = 14
    + 26 * Math.sin(x * 0.0016 + 2.0) * Math.cos(z * 0.0013)
    + 16 * Math.sin(x * 0.004 + z * 0.003)
    + 55 * smoothstep(coast, coast + 900, x);
  for (const [px, pz, ph, pr] of PEAKS) {
    const d2 = (x - px) * (x - px) + (z - pz) * (z - pz);
    h += ph * Math.exp(-d2 / (pr * pr));
  }
  // Beach shelf rising out of the sea.
  h = -6 + (h + 6) * smoothstep(coast - 60, coast + 260, x);
  // Flatten the city plateau.
  const cityD = Math.hypot(x - 1400, z - 250);
  h = h * smoothstep(650, 1150, cityD) + 26 * (1 - smoothstep(650, 1150, cityD));
  // Flatten the airfield strip.
  const rx = Math.abs(x - RUNWAY.x), rz = Math.abs(z - RUNWAY.z);
  const strip = smoothstep(150, 520, Math.max(rx, rz - RUNWAY.halfLength + 150));
  h = h * strip + 8 * (1 - strip);
  return h;
}

const FIELD_COLORS = [
  [126, 184, 74], [164, 205, 82], [214, 196, 92], [96, 166, 70],
  [188, 172, 84], [110, 190, 96], [150, 198, 110], [206, 214, 110],
];

export function terrainColor(x, z, h) {
  const coast = coastX(z);
  if (h < 1) {
    const sparkle = hash2(Math.floor(x / 90), Math.floor(z / 90));
    return sparkle > 0.86 ? [64, 168, 214] : [28, 122, 190];
  }
  if (x < coast + 150) return [238, 214, 150];               // sand
  if (h > 330) return [245, 248, 252];                        // snow
  if (h > 215) return [128, 122, 118];                        // rock
  if (h > 135) return [104, 116, 92];                         // high pasture
  const cityD = Math.hypot(x - 1400, z - 250);
  if (cityD < 720) {
    const block = hash2(Math.floor(x / 140), Math.floor(z / 140));
    return block > 0.82 ? [96, 168, 92] : [168, 170, 164];    // city ground / park
  }
  if (z < -650 || (x > 250 && z < 500)) {                     // patchwork fields
    const i = Math.floor(hash2(Math.floor(x / 420), Math.floor(z / 420)) * FIELD_COLORS.length);
    return FIELD_COLORS[i];
  }
  const n = hash2(Math.floor(x / 160), Math.floor(z / 160));
  if (n > 0.62) return [46, 112, 58];                         // pine forest
  return n > 0.3 ? [84, 168, 76] : [104, 184, 84];            // meadow
}

export const BUILDINGS = [];
for (let gx = 920; gx <= 1920; gx += 145) {
  for (let gz = -520; gz <= 1080; gz += 145) {
    const r = hash2(gx, gz);
    if (r < 0.18) continue;
    const downtown = Math.max(0, 1 - Math.hypot(gx - 1400, gz - 250) / 780);
    BUILDINGS.push({
      x: gx + (r - 0.5) * 40, z: gz + (hash2(gz, gx) - 0.5) * 40,
      w: 52 + r * 44, d: 52 + hash2(gx * 3, gz) * 44,
      h: 34 + downtown * downtown * 210 + r * 60,
      tone: hash2(gx * 7, gz * 3),
    });
  }
}

export const TREES = [];
for (let i = 0; i < 900; i++) {
  const x = -500 + hash2(i, 11) * 3800, z = -2400 + hash2(i, 23) * 5600;
  const h = terrainHeight(x, z);
  if (h < 12 || h > 210) continue;
  if (Math.abs(x) < 190 && Math.abs(z) < 950) continue;
  if (Math.hypot(x - 1400, z - 250) < 760) continue;
  TREES.push({ x, z, h, s: 0.75 + hash2(i, 37) * 0.8 });
}

export const CLOUDS = [];
for (let i = 0; i < 46; i++) {
  CLOUDS.push({
    x: -2600 + hash2(i, 51) * 6800, y: 720 + hash2(i, 67) * 420,
    z: -3200 + hash2(i, 83) * 7600, s: 130 + hash2(i, 97) * 230,
  });
}

export const ROAD_POINTS = [];
for (let z = -2600; z <= 3600; z += 260) ROAD_POINTS.push([coastX(z) + 330, z]);
