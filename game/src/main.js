// Aurora Skimmer — main loop, input (keyboard + mouse), game state,
// ring mission, landing/crash flow, and ?shot=1..4 screenshot scenes.

import { RINGS } from './world.js';
import { createPlane, groundContact, ringHit, stepPlane } from './physics.js';
import { renderScene } from './render.js';
import { drawHud, drawOverlay } from './hud.js';
import { FlightAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const audio = new FlightAudio();
let W = 1280, H = 800;

function resize() {
  const dpr = Math.min(1.6, window.devicePixelRatio || 1);
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize); resize();

const state = {
  plane: createPlane(), mode: 'menu', view: 'chase', help: false,
  ringIndex: 0, score: 0, best: Number(localStorage.getItem('aurora-best') || 0),
  timeLeft: 180, message: '', messageUntil: 0, endReason: '', shot: 0,
  particles: [],
};

function say(text, ms = 2600) {
  state.message = text; state.messageUntil = performance.now() + ms;
  status.textContent = text;
}

function reset(onRunway = false) {
  state.plane = createPlane();
  if (onRunway) Object.assign(state.plane, {
    x: 0, y: 13, z: -620, speed: 0, throttle: 0, gear: true, onGround: true, pitch: 0,
  });
  state.ringIndex = 0; state.score = 0; state.timeLeft = 180;
  state.mode = 'flying'; state.help = false; state.endReason = '';
  say(onRunway ? 'Full throttle (W), rotate at 110 kt — good luck!' : 'Ring 1 is ahead — thread the amber ring!');
}

const keys = new Set();
let mouseX = 0, mouseY = 0, mouseActive = false;

window.addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  if (e.repeat) return;
  keys.add(k);
  audio.start();
  if (k === 'enter' && state.mode !== 'flying') reset(false);
  else if (k === 'r' && state.mode !== 'menu') reset(false);
  else if (k === 't') reset(true);
  else if (k === 'c') { state.view = state.view === 'chase' ? 'cockpit' : 'chase'; say(state.view === 'cockpit' ? 'Cockpit view' : 'Chase view', 1200); }
  else if (k === 'g' && state.mode === 'flying') { state.plane.gear = !state.plane.gear; say(state.plane.gear ? 'Gear down — three greens' : 'Gear up', 1400); }
  else if (k === 'f' && state.mode === 'flying') { state.plane.flaps = !state.plane.flaps; say(state.plane.flaps ? 'Flaps out' : 'Flaps up', 1400); }
  else if (k === 'm') { audio.muted = !audio.muted; say(audio.muted ? 'Sound off' : 'Sound on', 1200); }
  else if (k === 'h') state.help = !state.help;
  else if (k === 'p' || k === 'escape') {
    if (state.help) state.help = false;
    else if (state.mode === 'flying') state.mode = 'paused';
    else if (state.mode === 'paused') state.mode = 'flying';
  }
});
window.addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
canvas.addEventListener('mousemove', e => {
  mouseX = (e.clientX / W - 0.5) * 2;
  mouseY = (e.clientY / H - 0.5) * 2;
  mouseActive = true;
});
canvas.addEventListener('wheel', e => {
  state.plane.throttle = Math.max(0, Math.min(1, state.plane.throttle - Math.sign(e.deltaY) * 0.06));
}, { passive: true });
canvas.addEventListener('pointerdown', () => {
  audio.start();
  if (state.mode === 'menu') reset(false);
  else if (['crashed', 'landed', 'complete'].includes(state.mode)) reset(false);
  else if (state.mode === 'paused') state.mode = 'flying';
});

function readInput() {
  let roll = 0, pitch = 0.02, throttle = 0;
  if (keys.has('arrowleft') || keys.has('a')) roll -= 0.95;
  if (keys.has('arrowright') || keys.has('d')) roll += 0.95;
  if (keys.has('arrowup')) pitch += 0.34;
  if (keys.has('arrowdown')) pitch -= 0.34;
  if (keys.has('w') || keys.has('shift')) throttle += 1;
  if (keys.has('s') || keys.has('control')) throttle -= 1;
  if (mouseActive && roll === 0 && state.mode === 'flying') {
    roll = Math.max(-1.05, Math.min(1.05, mouseX * 1.15));
    pitch = Math.max(-0.42, Math.min(0.4, -mouseY * 0.42 + 0.02));
  }
  state.plane.brake = keys.has(' ');
  return { roll, pitch, throttle };
}

function finish(mode, reason, bonus = 0) {
  state.mode = mode; state.endReason = reason; state.score += bonus;
  state.best = Math.max(state.best, state.score);
  localStorage.setItem('aurora-best', String(state.best));
  audio.chime(mode !== 'crashed');
  status.textContent = `${reason} Score ${state.score}. Press R to fly again.`;
}

function update(dt) {
  if (state.mode === 'menu') {
    // Gentle autopilot so the title screen is alive.
    const p = state.plane;
    p.heading += Math.sin(performance.now() / 9000) * dt * 0.05;
    stepPlane(p, { roll: Math.sin(performance.now() / 5200) * 0.32, pitch: 0.03, throttle: 0 }, dt);
    p.y = Math.max(330, Math.min(560, p.y));
    return;
  }
  if (state.mode !== 'flying' || state.help) return;
  stepPlane(state.plane, readInput(), dt);
  state.timeLeft -= dt;
  if (state.timeLeft <= 0) { finish('crashed', 'Out of time — the course closed at dusk.'); return; }
  if (state.ringIndex < RINGS.length && ringHit(state.plane, state.ringIndex)) {
    state.ringIndex++;
    const gained = 250 + Math.round(state.timeLeft);
    state.score += gained;
    audio.chime(true);
    say(state.ringIndex < RINGS.length
      ? `Ring ${state.ringIndex} clear! +${gained} — next ring on the arrow`
      : `All rings clear! +${gained} — now land on Runway 36 (G gear, F flaps)`, 3400);
  }
  const contact = groundContact(state.plane);
  if (contact?.kind === 'landed') {
    state.plane.onGround = true;
    const allRings = state.ringIndex >= RINGS.length;
    finish(allRings ? 'complete' : 'landed',
      `${contact.grade.label} Landing grade ${contact.grade.score}.`,
      contact.grade.score + (allRings ? Math.round(state.timeLeft) * 5 : 0));
  } else if (contact?.kind === 'crashed') {
    finish('crashed', contact.reason + '.');
  }
  audio.update(state.plane.throttle, state.plane.speed);
}

// Screenshot scenes: real gameplay states, frozen for a clean render.
// Normal play never needs these parameters.
function setupShot(n) {
  state.shot = n; state.mode = 'flying'; state.score = 1250; state.timeLeft = 132;
  const p = state.plane;
  if (n === 1) {          // chase: coast left, city right, runway + ring ahead
    Object.assign(p, { x: -130, y: 425, z: -320, heading: 0.05, pitch: 0.03, roll: -0.16, speed: 96, throttle: 0.74 });
    state.ringIndex = 0; state.view = 'chase';
  } else if (n === 2) {   // cockpit: instruments lit, runway ahead on approach
    Object.assign(p, { x: 24, y: 205, z: -1580, heading: -0.015, pitch: -0.045, roll: 0.03, speed: 64, throttle: 0.42, gear: true, flaps: true, vy: -3.4 });
    state.ringIndex = 8; state.view = 'cockpit'; state.score = 3400;
  } else if (n === 3) {   // banking over the city toward the next ring
    Object.assign(p, { x: 680, y: 565, z: 260, heading: 1.28, pitch: 0.04, roll: 0.68, speed: 104, throttle: 0.8 });
    state.ringIndex = 4; state.view = 'chase'; state.score = 2100;
  } else if (n === 4) {   // short final, chase view, runway filling the frame
    Object.assign(p, { x: -38, y: 128, z: -1240, heading: 0.03, pitch: -0.05, roll: -0.07, speed: 61, throttle: 0.36, gear: true, flaps: true, vy: -3.1 });
    state.ringIndex = 8; state.view = 'chase'; state.score = 3950; state.timeLeft = 74;
  }
  say(n === 2 || n === 4 ? 'Runway 36 ahead — gear down, flaps out' : 'Thread the amber ring!', 999999);
}

const shotParam = new URLSearchParams(location.search).get('shot');
if (shotParam) setupShot(Math.max(1, Math.min(4, Number(shotParam) || 1)));

let last = performance.now(), fpsFrames = 0, fpsTime = 0;
window.__aurora = { state, fps: 0 };
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  fpsFrames++; fpsTime += dt;
  if (fpsTime >= 1) { window.__aurora.fps = fpsFrames / fpsTime; fpsFrames = 0; fpsTime = 0; }
  if (!state.shot) update(dt);
  renderScene(ctx, state, W, H, now / 1000);
  drawHud(ctx, state, W, H);
  if (state.mode !== 'flying' || state.help) drawOverlay(ctx, state, W, H);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
