// Flight model: throttle, drag, pitch/roll, stall, flaps, gear, ground roll,
// ring scoring and landing grades. Units are metres and metres/second.

import { RINGS, RUNWAY, terrainHeight } from './world.js';

export function createPlane() {
  return {
    x: 0, y: 430, z: -1750, heading: 0, pitch: 0.02, roll: 0,
    speed: 92, throttle: 0.72, vy: 0, gear: false, flaps: false,
    onGround: false, stalled: false, brake: false,
  };
}

export function headingDeg(p) {
  return ((p.heading * 180 / Math.PI) % 360 + 360) % 360;
}

export function stallSpeed(p) { return p.flaps ? 34 : 44; }

export function stepPlane(p, input, dt) {
  const targetRoll = Math.max(-1.15, Math.min(1.15, input.roll));
  p.roll += (targetRoll - p.roll) * Math.min(1, dt * 3.2);
  const targetPitch = Math.max(-0.55, Math.min(0.48, input.pitch));
  p.pitch += (targetPitch - p.pitch) * Math.min(1, dt * 2.4);
  p.throttle = Math.max(0, Math.min(1, p.throttle + input.throttle * dt * 0.55));

  p.stalled = !p.onGround && p.speed < stallSpeed(p);
  if (p.stalled) p.pitch -= dt * 0.55;                       // nose drops

  const drag = 0.0016 * p.speed * p.speed
    + (p.gear ? 3.2 : 0) + (p.flaps ? 2.4 : 0)
    + (p.onGround && p.brake ? 16 : 0) + (p.onGround ? 1.6 : 0);
  p.speed += (p.throttle * 34 - drag - Math.sin(p.pitch) * 24) * dt;
  p.speed = Math.max(0, Math.min(175, p.speed));

  if (!p.onGround) {
    const turn = Math.sin(p.roll) * 0.62 * Math.min(1, p.speed / 70);
    p.heading += turn * dt;
    const liftSink = p.stalled ? (stallSpeed(p) - p.speed) * 0.55 : 0;
    p.vy = Math.sin(p.pitch) * p.speed - liftSink;
    p.y += p.vy * dt;
    const flat = Math.cos(p.pitch) * p.speed;
    p.x += Math.sin(p.heading) * flat * dt;
    p.z += Math.cos(p.heading) * flat * dt;
  } else {
    p.vy = 0;
    p.x += Math.sin(p.heading) * p.speed * dt;
    p.z += Math.cos(p.heading) * p.speed * dt;
    p.y = terrainHeight(p.x, p.z) + 4;
    if (p.pitch > 0.1 && p.speed > 56) { p.onGround = false; p.y += 2; }
  }
  // Keep the island in reach: a gentle invisible fence turns you back.
  const d = Math.hypot(p.x - 400, p.z - 400);
  if (d > 5200) p.heading += dt * 0.5;
  return p;
}

export function groundContact(p) {
  const ground = terrainHeight(p.x, p.z);
  if (p.onGround || p.y > ground + 5) return null;
  const onRunway = Math.abs(p.x - RUNWAY.x) < RUNWAY.halfWidth + 14
    && Math.abs(p.z - RUNWAY.z) < RUNWAY.halfLength;
  const aligned = Math.abs(Math.sin(p.heading)) < 0.24;
  if (onRunway && p.gear && aligned && Math.abs(p.roll) < 0.38
      && p.vy > -9 && p.speed < 102) {
    return { kind: 'landed', grade: landingGrade(p) };
  }
  if (onRunway && !p.gear) return { kind: 'crashed', reason: 'Belly landing — gear was up (G)' };
  if (onRunway && p.vy <= -9) return { kind: 'crashed', reason: 'Came down too hard' };
  if (onRunway) return { kind: 'crashed', reason: 'Touched down off-line or too fast' };
  return { kind: 'crashed', reason: p.y < 30 ? 'Ditched in the sea' : 'Flew into the terrain' };
}

export function landingGrade(p) {
  const centre = 1 - Math.abs(p.x) / RUNWAY.halfWidth;
  const soft = Math.max(0, 1 - Math.abs(p.vy) / 8);
  const slow = Math.max(0, 1 - Math.max(0, p.speed - 52) / 55);
  const score = Math.round(400 + 600 * (centre * 0.35 + soft * 0.4 + slow * 0.25));
  const label = score > 900 ? 'Butter-smooth!' : score > 760 ? 'Lovely landing'
    : score > 600 ? 'Firm but fine' : 'You walked away from it';
  return { score, label };
}

export function ringHit(p, index) {
  const r = RINGS[index];
  if (!r) return false;
  return Math.hypot(p.x - r.x, p.y - r.y, p.z - r.z) < 98;
}
