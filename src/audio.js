// Everything is synthesised: slaps, plops, fanfares and a marimba-and-bongo loop.
import { TRACKS, degree, pitch } from './music.js';
export class Audio {
  constructor() { this.ctx = null; this.muted = false; this.track = null; this.listener = { x: 0, y: 0, z: 0 }; }
  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    this.ctx = new AC(); this.out = this.ctx.createGain(); this.out.gain.value = 0.7;
    const comp = this.ctx.createDynamicsCompressor(); this.out.connect(comp); comp.connect(this.ctx.destination);
    this.music = this.ctx.createGain(); this.music.gain.value = 0.42; this.music.connect(this.out);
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
  // Change tune with the place. The new one starts from its first bar.
  play(key) { const t = TRACKS[key] || TRACKS.lobby; if (t === this.track) return; this.track = t; this.step = 0; if (this.ctx) { this.next = this.ctx.currentTime + .25; const g = this.music.gain; g.cancelScheduledValues(this.ctx.currentTime); g.setValueAtTime(.02, this.ctx.currentTime); g.linearRampToValueAtTime(.42, this.ctx.currentTime + .4); } }
  voice(lead, f, o) {
    if (lead === 'marimba') { this.tone(f, { ...o, dur: .24, vol: .3 }); this.tone(f * 4, { ...o, dur: .05, vol: .08 }); }
    else if (lead === 'whistle') { this.tone(f * 2, { ...o, dur: .3, vol: .17 }); this.tone(f * 2.01, { ...o, dur: .26, vol: .07, type: 'triangle' }); }
    else if (lead === 'brass') { this.tone(f, { ...o, dur: .34, vol: .11, type: 'sawtooth' }); this.tone(f * 1.004, { ...o, dur: .3, vol: .12, type: 'square' }); }
    else if (lead === 'pluck') { this.tone(f, { ...o, dur: .18, vol: .26, type: 'triangle' }); this.tone(f * 2, { ...o, dur: .07, vol: .08, type: 'sawtooth' }); }
    else if (lead === 'synth') { this.tone(f, { ...o, dur: .2, vol: .12, type: 'square' }); this.tone(f / 2, { ...o, dur: .24, vol: .1, type: 'sawtooth' }); }
    else { this.tone(f * 2, { ...o, dur: .5, vol: .16 }); this.tone(f * 5.4, { ...o, dur: .18, vol: .05 }); }
  }
  schedule() {
    const c = this.ctx, t = this.track; if (c.state !== 'running' || !t) return;
    if (this.next < c.currentTime) this.next = c.currentTime + 0.05;
    while (this.next < c.currentTime + 0.2) { this.beat(t, this.step++, { dest: this.music, time: this.next }); this.next += 30 / t.bpm * (this.step % 2 ? 1 + t.swing : 1 - t.swing); }
  }
  beat(t, n, o) { // one eighth note of everything
    const S = t.steps || 8, bar = Math.floor(n / S), b = n % S, pass = Math.floor(bar / 8) % 4, hz = m => 440 * 2 ** ((m - 69) / 12), root = t.chords[bar % 8], ch = [0, 2, 4].map(k => pitch(t, root + k));
    const d = degree(t.tune[bar % 8][b]); if (d && pass !== 3) this.voice(t.lead, hz(pitch(t, d) + (pass === 2 ? 12 : 0)), o); // every fourth time round the band plays alone
    const bs = degree(t.bass[b]); if (bs) this.tone(hz(pitch(t, root + bs - 1) - (t.key > 58 ? 24 : 12)), { ...o, dur: .24, vol: .42, type: 'triangle' });
    if (t.comp === 'arp') this.tone(hz(ch[[0, 1, 2, 1][b % 4]] + 12), { ...o, dur: .1, vol: .07, type: 'triangle' }); else if (t.comp === 'stab') { if (b % 4 === 2) for (const m of ch) this.tone(hz(m), { ...o, dur: .1, vol: .075, type: 'square' }); } else if (b === 0) for (const m of ch) this.tone(hz(m), { ...o, dur: S * 30 / t.bpm, vol: .07, type: 'sawtooth' });
    const h = t.drums[b]; if (h === 'k') this.tone(150, { ...o, to: 48, dur: .16, vol: .5 }); else if (h === 's') { this.hiss(1900, .1, .22, o); this.tone(210, { ...o, to: 130, dur: .08, vol: .18 }); } else if (h === 'h') this.hiss(6500, .04, .13, o); else if (h === 'b') this.tone(b % 2 ? 330 : 250, { ...o, to: 180, dur: .11, vol: .3 }); else if (h === 'o') this.tone(110, { ...o, to: 60, dur: .24, vol: .45 });
  }
}
