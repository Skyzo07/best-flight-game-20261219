// Tiny WebAudio engine hum + chimes. Starts only after a user gesture;
// M toggles mute. No audio files, everything is synthesised.

export class FlightAudio {
  constructor() { this.ctx = null; this.muted = false; }
  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.16;
    this.master.connect(this.ctx.destination);
    this.osc = this.ctx.createOscillator();
    this.osc.type = 'sawtooth';
    this.filter = this.ctx.createBiquadFilter();
    this.filter.type = 'lowpass'; this.filter.frequency.value = 420;
    this.engineGain = this.ctx.createGain(); this.engineGain.gain.value = 0.05;
    this.osc.connect(this.filter).connect(this.engineGain).connect(this.master);
    this.osc.start();
  }
  update(throttle, speed) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.osc.frequency.setTargetAtTime(58 + throttle * 95 + speed * 0.25, t, 0.1);
    this.filter.frequency.setTargetAtTime(320 + throttle * 900, t, 0.1);
    this.master.gain.setTargetAtTime(this.muted ? 0 : 0.16, t, 0.05);
  }
  chime(good = true) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    [good ? 880 : 220, good ? 1318 : 164].forEach((f, i) => {
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t + i * 0.12);
      g.gain.exponentialRampToValueAtTime(0.22, t + i * 0.12 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.12 + 0.42);
      o.connect(g).connect(this.master); o.start(t + i * 0.12); o.stop(t + i * 0.12 + 0.45);
    });
  }
}
