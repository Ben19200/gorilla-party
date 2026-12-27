import test from 'node:test';
import assert from 'node:assert/strict';
import { TRACKS, degree, pitch } from '../src/music.js';
test('every tune is well formed, playable and different', () => {
  const seen = new Set();
  for (const [k, t] of Object.entries(TRACKS)) {
    const S = t.steps || 8; assert.equal(t.tune.length, 8, k); assert.equal(t.chords.length, 8, k); assert.equal(t.scale.length, 7, k);
    for (const r of [...t.tune, t.bass, t.drums]) assert.equal(r.length, S, `${k} ${r}`);
    for (const c of t.tune.join('') + t.bass) { const d = degree(c); assert.ok(d >= 0 && d < 15, k + c); if (d) assert.ok(pitch(t, d) > 45 && pitch(t, d) < 100, k); }
    const tune = t.tune.join(''); assert.ok(!seen.has(tune), k); seen.add(tune);
  }
});
