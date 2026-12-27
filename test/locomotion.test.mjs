import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 as V } from 'three';
import { World, Collider } from '../src/physics.js';
import { Locomotion, EYE } from '../src/locomotion.js';

const dt = 1 / 72;
function setup() {
  const w = new World();
  w.add(new Collider('box', new V(0, -1, 0), new V(60, 2, 60)));
  const l = new Locomotion(w);
  l.headLocal.set(0, 1.6, 0);           // a standing person
  l.teleport(new V(0, 1.2, 0), 0);
  return { w, l };
}
const pose = (lx, ly, lz, rx = -lx, ry = ly, rz = lz, grip = false) => ({
  head: new V(0, 1.6, 0),
  hands: [{ pos: new V(lx, 1.6 + ly, lz), valid: true, grip }, { pos: new V(rx, 1.6 + ry, rz), valid: true, grip }],
});
const run = (l, sec, f) => { const N = Math.round(sec / dt); for (let i = 0; i < N; i++) l.updateArms(dt, f(i / N)); };

test('standing player settles at gorilla height, not human height', () => {
  const { l } = setup();
  run(l, 2, () => pose(-.4, -.2, -.3));
  assert.ok(Math.abs(l.head.y - EYE) < 0.03, `eye ${l.head.y}`);
});
test('hanging arms hold the body up off the ground', () => {
  const { l } = setup();
  run(l, 2, () => pose(-.3, -.85, -.1));
  assert.ok(l.head.y > 0.85 && l.head.y < 1.0, `eye ${l.head.y}`);
});
test('pulling both hands back along the ground moves you forward', () => {
  const { l } = setup();
  run(l, 1, () => pose(-.3, -.8, -.5));
  run(l, .25, t => pose(-.3, -.8, -.5 + t));
  assert.ok(l.head.z < -0.8, `z ${l.head.z}`);
  run(l, .3, () => pose(-.3, -.1, .4));
  assert.ok(l.head.z < -1.6, `keeps momentum, z ${l.head.z}`);
});
test('pushing down fast jumps; slowly does not', () => {
  const peak = s => { const { l } = setup(); run(l, 1, () => pose(-.3, -.4, -.2)); let m = 0;
    run(l, s, t => pose(-.3, -.4 - .6 * t, -.2)); run(l, 1, () => { m = Math.max(m, l.head.y); return pose(-.3, -.2, -.2); }); return m; };
  assert.ok(peak(.12) > 1.7, `fast ${peak(.12)}`);
  assert.ok(peak(1.5) < 1.2, `slow ${peak(1.5)}`);
});
test('launch speed is capped', () => {
  const { l } = setup(); run(l, 1, () => pose(-.3, -.4, -.2)); run(l, .03, t => pose(-.3, -.4 - .8 * t, -.2));
  run(l, .1, () => pose(-.3, 0, -.2)); assert.ok(l.vel.length() <= 7.01);
});
test('grip holds a branch and pulls the body up', () => {
  const { w, l } = setup();
  w.add(new Collider('box', new V(0, 1.3, -.5), new V(2, .2, .2), null, { grab: true }));
  run(l, 1, () => pose(-.3, 0, -.3));
  run(l, .5, t => pose(-.3, .55 * t, -.33));
  const y0 = l.head.y;
  run(l, .8, t => pose(-.3, .55 - .6 * t, -.33, .3, .55 - .6 * t, -.33, true));
  assert.ok(l.head.y > y0 + .45, `${y0} -> ${l.head.y}`);
  run(l, 1, () => pose(-.3, -.05, -.33, .3, -.05, -.33, true));
  assert.ok(l.head.y > y0 + .4, 'still hanging');
});
test('cannot be flung or walked through a wall, and stays finite', () => {
  const { w, l } = setup();
  w.add(new Collider('box', new V(0, 5, -3), new V(40, 12, .4)));
  for (let k = 0; k < 14; k++) { run(l, .12, t => pose(-.3, -.8, -.5 + t)); run(l, .2, t => pose(-.3, -.3, .5 - t)); }
  assert.ok(l.head.z > -2.8 && Number.isFinite(l.head.z), `z ${l.head.z}`);
  l.headLocal.set(0, 0, 0); l.teleport(new V(0, 1, 0), 0);
  for (let i = 0; i < 300; i++) l.updateKeys(dt, { x: 0, y: 1, jump: false });
  assert.ok(l.head.z > -2.8);
});
test('snap turn keeps the head in place', () => {
  const { l } = setup(); l.headLocal.set(.8, 1.6, .5); l.syncHead(); const a = l.head.clone(); l.turn(.7); assert.ok(l.syncHead().distanceTo(a) < 1e-6);
});
test('screen mode: jump clears a metre, hold jump climbs', () => {
  const { w, l } = setup(); let m = 0;
  for (let i = 0; i < 100; i++) l.updateKeys(dt, { x: 0, y: 0, jump: false });
  for (let i = 0; i < 60; i++) { l.updateKeys(dt, { x: 0, y: 0, jump: i < 2 }); m = Math.max(m, l.head.y); }
  assert.ok(m - EYE > 1.2, `${m}`);
  w.add(new Collider('box', new V(0, 2, -2), new V(4, 4, 1)));
  for (let i = 0; i < 260; i++) { l.updateKeys(dt, { x: 0, y: 1, jump: i > 2 }); m = Math.max(m, l.head.y); }
  assert.ok(m > 4, `climbed to ${m}`);
});
