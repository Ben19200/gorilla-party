// Everything is synthesised: slaps, plops, fanfares and a marimba-and-bongo loop.
export class Audio {
  constructor() { this.ctx = null; this.muted = false; this.mode = 'board'; this.listener = { x: 0, y: 0, z: 0 }; }
  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    this.ctx = new AC(); this.out = this.ctx.createGain(); this.out.gain.value = 0.7;
    const comp = this.ctx.createDynamicsCompressor(); this.out.connect(comp); comp.connect(this.ctx.destination);
    this.music = this.ctx.createGain(); this.music.gain.value = 0.3; this.music.connect(this.out);
    const n = this.ctx.sampleRate * 0.4; this.noise = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
    const d = this.noise.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    this.next = this.ctx.currentTime + 0.1; this.step = 0; this.timer = setInterval(() => this.schedule(), 60);
  }
  toggle() { this.muted = !this.muted; if (this.out) this.out.gain.value = this.muted ? 0 : 0.7; return this.muted; }
  tone(f, { at = 0, dur = 0.2, vol = 0.2, type = 'sine', to = f, dest, time } = {}) {
    if (!this.ctx) return; const t = time ?? this.ctx.currentTime + at, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || this.out); o.start(t); o.stop(t + dur + 0.02);
  }
  hiss(freq, dur, vol, { at = 0, dest, time } = {}) {
    if (!this.ctx) return; const t = time ?? this.ctx.currentTime + at, s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    s.buffer = this.noise; s.loop = dur > 0.4; f.type = 'bandpass'; f.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(dest || this.out); s.start(t); s.stop(t + dur);
  }
  thud(p, vol = 0.3) { const l = this.listener, d = Math.hypot(p.x - l.x, p.y - l.y, p.z - l.z), v = vol / (1 + d * 0.4); if (v > 0.02) this.tone(130, { to: 55, dur: 0.12, vol: v }); }
  slap(speed, surface) {
    const v = Math.min(0.5, 0.08 + speed * 0.06), base = { leaf: 500, stone: 240, wood: 190 }[surface] || 160;
    this.tone(base + Math.random() * 30, { to: 60, dur: 0.1, vol: v }); this.hiss(surface === 'leaf' ? 3200 : 1100, 0.06, v * 0.7);
  }
  banana() { this.tone(660, { dur: 0.09, vol: 0.18, type: 'triangle' }); this.tone(990, { at: 0.07, dur: 0.16, vol: 0.18, type: 'triangle' }); }
  bad() { this.tone(300, { to: 110, dur: 0.4, vol: 0.2, type: 'sawtooth' }); }
  tick(hi) { this.tone(hi ? 1040 : 520, { dur: 0.12, vol: 0.22, type: 'square' }); }
  bonk() { this.tone(420, { to: 880, dur: 0.12, vol: 0.25, type: 'square' }); }
  splash() { this.hiss(700, 0.5, 0.4); }
  boom() { this.tone(110, { to: 28, dur: 0.7, vol: 0.6 }); this.hiss(300, 0.6, 0.6); }
  drum(i = 0) { this.tone(150 + i * 18, { to: 70, dur: 0.28, vol: 0.5 }); this.hiss(900, 0.05, 0.25); }
  fanfare() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => { this.tone(f, { at: i * 0.11, dur: i === 5 ? 0.6 : 0.14, vol: 0.18, type: 'triangle' }); this.tone(f / 2, { at: i * 0.11, dur: 0.2, vol: 0.1, type: 'square' }); }); }
  babble(id, dur) { const base = [190, 88, 250, 125][id]; for (let t = 0; t < dur;) { const d = .05 + Math.random() * .07, f = base * (.8 + Math.random() * .75); this.tone(f, { at: t, to: f * (.7 + Math.random() * .8), dur: d + .05, vol: .16, type: 'sawtooth' }); this.tone(f * 4.1, { at: t, to: f * 2.6, dur: d, vol: .05, type: 'triangle' }); t += d + .03; } }
  schedule() {
    const c = this.ctx; if (c.state !== 'running') return;
    if (this.next < c.currentTime) this.next = c.currentTime + 0.05;
    const fast = this.mode === 'game', sp = 60 / (fast ? 148 : 112) / 2;
    const chords = fast ? [[57, 60, 64, 69], [53, 57, 60, 65], [55, 59, 62, 67], [52, 56, 59, 64]] : [[60, 64, 67, 72], [57, 60, 64, 69], [65, 69, 72, 77], [55, 59, 62, 67]];
    const tune = [0, -1, 2, 3, -1, 2, 1, -1, 3, -1, 2, 1, 0, -1, 1, 2];
    while (this.next < c.currentTime + 0.2) {
      const s = this.step, b = s % 16, ch = chords[(s >> 4) % 4], hz = m => 440 * 2 ** ((m - 69) / 12), o = { dest: this.music, time: this.next };
      const k = tune[(b + (s >> 6) * 3) % 16]; if (k >= 0) { this.tone(hz(ch[k] + 12), { ...o, dur: 0.22, vol: 0.28 }); this.tone(hz(ch[k] + 36), { ...o, dur: 0.05, vol: 0.08 }); }
      if (b % 4 === 0 || b === 6 || b === 14) this.tone(hz(ch[b % 8 ? 2 : 0] - 24), { ...o, dur: 0.24, vol: 0.5, type: 'triangle' });
      if ([0, 3, 6, 10, 12].includes(b)) this.tone(b === 6 ? 260 : 170, { ...o, to: b === 6 ? 180 : 90, dur: 0.13, vol: 0.42 });
      if (b % 2) this.hiss(6500, 0.035, b % 4 === 3 ? 0.16 : 0.08, o);
      this.next += sp * (b % 2 ? 0.92 : 1.08); this.step++;
    }
  }
}
