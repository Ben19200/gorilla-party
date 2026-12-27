import * as THREE from 'three';
import { Stage, toon, C, rnd, srand, bananaGeometry, litMat } from './build.js';
import { Panel } from './ui.js';
const V = THREE.Vector3, TAU = Math.PI * 2;
const pick = a => a[Math.floor(Math.random() * a.length)];
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const DAY = { top: 0x2aa3c9, bottom: 0xfff0c4, fog: 0xf6e6bc };

function ringSpawns(s, r, y = 0) {
  for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + Math.PI / 4; s.spawns.push(new V(Math.cos(a) * r, y, Math.sin(a) * r)); s.yaws.push(Math.atan2(Math.cos(a), Math.sin(a))); }
}
function perch(s, x, y, z) { // where knocked-out players watch from
  s.cyl(x, y - 0.25, z, 1.6, 0.5, C.plank, { sides: 10 }); s.cyl(x, y - 5, z, 0.3, 9.4, C.bark, { sides: 7, solid: false });
  s.perch = new V(x, y, z); s.perchYaw = Math.atan2(x, z);
}
function sitOut(G, a) {
  a.out = true; const p = G.stage.perch.clone(); p.x += Math.cos(a.id * 1.7) * 0.9; p.z += Math.sin(a.id * 1.7) * 0.9;
  G.tp(a, p, G.stage.perchYaw);
}

/* ---------------------------------------------------------------- */
const frenzy = {
  key: 'frenzy', par: 15, unit: 'points', name: 'Banana Frenzy', how: 'Grab bananas. Red ones are worth 3.',
  build() {
    srand(11); const s = new Stage({ ...DAY, killY: -0.7 });
    s.cyl(0, -1, 0, 13, 2, C.grass, { sides: 28, botScale: 0.9 }); s.sea(-0.9, C.sea, 13); s.turf(13); s.flora(2.5, 11.5, 420, 90); s.isles(); s.volcano(-50, -62); s.balloons(4, 26); s.stall(-3.2, -5.6, .5); s.stall(6.2, 3.4, -1.1, C.teal); s.stall(-3.6, 8.8, 2.8, C.pink); s.crowd(14.4, .25, 1.45, 3, -.9); s.crowd(14.4, 3.5, 4.7, 3, -.9, C.teal); s.statue(0, -10.8, 9); s.bunting([-3.2, 3, -5.6], [0, 3.4, -10.8]); s.bunting([0, 3.4, -10.8], [6, 4.2, -7]); [[5, -4, 2.2], [-8.4, 1.5, 2.6], [1.2, 6.8, 1.9]].forEach(([x, z, k], i) => s.shroom(x, z, k, [C.coral, C.violet, C.pink][i])); for (let i = 0; i < 6; i++) s.torch(Math.cos(i * 1.05 + .5) * 11.6, Math.sin(i * 1.05 + .5) * 11.6);
    s.spots = [];
    for (let i = 0; i < 3; i++) {
      const a = i / 3 * TAU, x = Math.cos(a) * 7.5, z = Math.sin(a) * 7.5; s.tree(x, z, 5.2);
      for (let k = 0; k < 3; k++) {
        const b = a + 2 + k * 1.9, px = x + Math.cos(b) * 1.25, pz = z + Math.sin(b) * 1.25, y = 1 + k * 1.05;
        s.cyl(px, y, pz, 0.95, 0.22, C.plank, { sides: 9, grab: true }); s.spots.push(new V(px, y + 0.11, pz));
      }
    }
    const stack = [[0, 0, 1.6, 0], [1.5, 0.3, 1.1, 0.4], [0.1, 0.1, 1, 0.8, 1.6], [-6, 5, 1.3, 0.2], [-6.2, 3.7, 0.9, 0.7], [3, -8, 1.3, 0.5], [4.2, -7.4, 0.9, 1], [2, 9.5, 1.2, 0.3], [-9.5, -5, 1.3, 0.9]];
    for (const [x, z, w, ry, y = 0] of stack) { s.box(x, y + w / 2, z, w, w, w, C.barkLight, { rot: { y: ry }, grab: true }); s.box(x, y + w - 0.04, z, w * 1.05, 0.1, w * 1.05, C.plank, { rot: { y: ry }, solid: false }); s.spots.push(new V(x, y + w, z)); }
    for (let i = 0; i < 16; i++) { const a = rnd() * TAU, r = 3 + rnd() * 8.5; s.spots.push(new V(Math.cos(a) * r, 0, Math.sin(a) * r)); }
    ringSpawns(s, 4.5); s.lights([-8, 5, 2], [6, 5.5, -7]); s.lights([6, 5.5, -7], [7, 5, 3]);
    // items: 0 when gone, or [spot, value]
    s.st.items = Array(16).fill(0); s.finish(); const geo = [bananaGeometry(1.5), bananaGeometry(2.1, C.coral)], ms = s.st.items.map(() => s.mesh(geo[0], litMat)), ys = {}; s.spotY = i => ys[i] ??= (s.world.ground(s.spots[i].x, s.spots[i].z, s.spots[i].y + 0.4) ?? s.spots[i].y) + 0.45;
    s.updaters.push((dt, t) => ms.forEach((m, i) => { const b = s.st.items[i]; m.visible = !!b; if (!b) return; const p = s.spots[b[0]]; m.geometry = geo[b[1] > 1 ? 1 : 0]; m.position.set(p.x, s.spotY(b[0]) + Math.sin(t * 3 + i) * 0.06, p.z); m.rotation.y = t * 2 + i; }));
    return s;
  },
  async run(G, s) {
    const score = G.live = [0, 0, 0, 0], items = s.st.items.map((_, i) => ({ i, pos: new V(), live: false, wait: 0 }));
    const spawn = b => {
      const free = s.spots.map((_, i) => i).filter(k => !items.some(o => o !== b && o.live && o.at === k));
      b.at = pick(free); b.val = Math.random() < 0.18 ? 3 : 1; b.pos.set(s.spots[b.at].x, s.spotY(b.at), s.spots[b.at].z); b.live = true; s.st.items[b.i] = [b.at, b.val];
    };
    items.forEach(spawn);
    s.updaters.push(dt => {
      for (const b of items) {
        if (!b.live) { if ((b.wait -= dt) < 0) spawn(b); continue; }
        for (const a of G.gang) {
          const c = a.pos, near = Math.hypot(c.x - b.pos.x, c.y + 0.45 - b.pos.y, c.z - b.pos.z) < 0.62 || a.hands.some(h => h.distanceTo(b.pos) < 0.32);
          if (near && G.running) { score[a.id] += b.val; b.live = false; s.st.items[b.i] = 0; b.wait = 0.8 + Math.random() * 2; G.burst(b.pos, 6, [C.yellow, C.cream]); G.sndTo(a, 'banana'); G.buzzTo(a, 0.4, 40); break; }
        }
      }
    });
    await G.countdown(45); return score;
  },
};

/* ---------------------------------------------------------------- */
const lava = {
  key: 'lava', par: 21, unit: 'metres', name: 'Lava Ladder', how: 'Climb to the top before the lava gets you.',
  build() {
    srand(23); const s = new Stage({ top: 0x3b1546, bottom: 0xff8a3c, fog: 0xc7503a, sun: 0xffc890, fogNear: 25, fogFar: 90, killY: -50 });
    s.cyl(0, -1, 0, 8, 2, C.rockDark, { sides: 20 }); s.turf(8, [0x5a4660, 0x7a5a68, 0x3f3148], 0xff7a2a, .5); s.volcano(-46, -50, 44); s.motes(90, 14, 26, 0xffa63a, 2.4, .07, -2); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + .2; s.torch(Math.cos(a) * 7.3, Math.sin(a) * 7.3, 1.5); s.cyl(Math.cos(a) * 12, 13, Math.sin(a) * 12, .8, 32, 0x7a5568, { sides: 8, solid: false }); for (let k = 0; k < 6; k++) { s.cyl(Math.cos(a) * 12, 1 + k * 4.6, Math.sin(a) * 12, 1.15, .5, 0xd89a4a, { sides: 8, solid: false }); s.box(Math.cos(a) * 11.2, 3.2 + k * 4.6, Math.sin(a) * 11.2, .1, 1.4, .5, k % 2 ? 0xffb02a : 0xff5a2a, { rot: { y: -a }, solid: false, glow: true }); } } for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .9; s.falls(Math.cos(a) * 17, 12, Math.sin(a) * 17, 5, 32, Math.PI / 2 - a, 0xff6a1a, 1); } const N = 26; s.steps = [];
    s.cyl(0, 11.5, 0, 1.5, 24, C.rock, { sides: 9, botScale: 1.15 });
    for (let i = 0; i < N; i++) {
      const a = Math.PI / 2 + 0.5 + i * 0.6, y = 0.7 + i * 0.86, x = Math.cos(a) * 4, z = Math.sin(a) * 4;
      s.box(x, y - 0.2, z, 2, 0.4, 2, i % 5 === 4 ? C.yellow : [C.plank, C.barkLight][i % 2], { rot: { y: -a }, grab: true });
      s.box(Math.cos(a) * 2.2, y - 0.3, Math.sin(a) * 2.2, 2, 0.18, 0.22, C.bark, { rot: { y: -a }, solid: false });
      s.steps.push(new V(x, y, z)); for (const k of [-1, 1]) s.box(x - Math.sin(a) * k * .97, y + .01, z + Math.cos(a) * k * .97, 2, .05, .08, i % 5 === 4 ? 0xffffff : 0xffc23a, { rot: { y: -a }, solid: false, glow: true });
    }
    s.topY = 0.7 + N * 0.86; s.cyl(0, s.topY - 0.25, 0, 3.1, 0.5, C.yellow, { sides: 16, grab: true });
    s.cyl(0, s.topY + 1.5, 0, 0.07, 3, C.cream, { sides: 6 }); s.box(0.65, s.topY + 2.6, 0, 1.2, 0.7, 0.05, C.coral, { solid: false });
    for (let i = 0; i < 11; i++) { const a = i / 11 * TAU, r = 20 + rnd() * 10, h = 16 + rnd() * 22; s.cyl(Math.cos(a) * r, h / 2 - 3, Math.sin(a) * r, 3 + rnd() * 2.5, h, C.rockDark, { sides: 7, topScale: 0.45, solid: false }); }
    for (let i = 0; i < 4; i++) { s.spawns.push(new V((i - 1.5) * 1.3, 0, 6)); s.yaws.push(0); }
    perch(s, 11, 25, 6);
    s.lava = s.mesh(new THREE.CircleGeometry(60, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff6a1a }), 0, -2.5, 0);
    const crust = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 7).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffc23a }), 60), m = new THREE.Matrix4();
    for (let i = 0; i < 60; i++) { const a = rnd() * TAU, r = 2 + rnd() * 26, k = 0.3 + rnd() * 1.3; m.makeScale(k, 1, k * 0.6).setPosition(Math.cos(a) * r, 0.03, Math.sin(a) * r); crust.setMatrixAt(i, m); }
    s.lava.add(crust); s.st.y = -2.5; s.updaters.push((dt, t) => { crust.rotation.y = t * 0.03; s.lava.position.y += (s.st.y - s.lava.position.y) * Math.min(1, dt * 8); });
    return s.finish();
  },
  async run(G, s) {
    const score = [0, 0, 0, 0]; let y = -2.5, t0 = 0, places = 0; G.live = [0, 0, 0, 0]; G.goal('Follow the steps up');
    const end = (a, won) => {
      if (won) { score[a.id] = 1000 - places++; a.cheer = 99; G.sndTo(a, 'fanfare'); G.duo(a, ['Made it!', 'Safe at the summit', 2.5], [`${a.name} made it!`, '', 1.2]); }
      else { score[a.id] = Math.max(0.1, a.pos.y); G.burst(a.pos, 24, [0xff6a1a, 0xffc23a]); G.snd('splash'); G.buzzTo(a, 1, 200); G.duo(a, ['Toasted!', `You climbed ${Math.max(0, a.pos.y).toFixed(0)} metres`, 2.5, '#ff7a4a'], [`${a.name} is toast`, '', 1.2]); sitOut(G, a); }
      a.finished = true;
    };
        s.updaters.push(dt => {
      if (!G.running) return; t0 += dt; if (t0 > 7) y += (0.24 + (t0 - 7) * 0.0042) * dt; s.st.y = y;
      for (const a of G.gang) { if (a.finished) continue; G.live[a.id] = Math.max(0, Math.round(a.pos.y)); if (a.pos.y > s.topY - 0.25 && Math.hypot(a.pos.x, a.pos.z) < 3.2) end(a, true); else if (a.pos.y < y - 0.05) end(a, false); }
    });
    await G.until(() => G.gang.every(a => a.finished), 110); return score;
  },
};

/* ---------------------------------------------------------------- */
const coconut = {
  key: 'coconut', many: true, name: 'Hot Coconut', how: 'Holding it? Tag someone. Last gorilla standing wins.',
  build(G, peels) {
    srand(37); const s = new Stage(peels ? { top: 0x35227a, bottom: 0xff8fc0, fog: 0xc080b8, sun: 0xffd0e8, stars: 1, cloud: 0xffb0d8, killY: -0.7 } : { top: 0x184a7a, bottom: 0xffa98a, fog: 0xe9a08c, sun: 0xffd2a8, killY: -0.7 });
    s.cyl(0, -1, 0, 10.5, 2, C.sand, { sides: 26, botScale: 0.9 }); s.sea(-0.9, 0x1b7f9c, 10.5); s.turf(10.5, [C.sand, 0xe8b872, 0xffe2a8], 0xd89a5a, 1); s.isles(6); s.crowd(12.2, .7, 2.6, 4, -.9); s.crowd(12.2, 3.5, 5.6, 4, -.9, C.violet); s.balloons(3, 30); for (let i = 0; i < 8; i++) s.torch(Math.cos(i * .785 + .2) * 9.7, Math.sin(i * .785 + .2) * 9.7, 1.6); for (let i = 0; i < 26; i++) { const a = rnd() * TAU, r = 2 + rnd() * 7; s._put(new THREE.ConeGeometry(.09, .05, 5).translate(Math.cos(a) * r, .03, Math.sin(a) * r), [C.coral, C.cream, C.pink][i % 3], {}); } s.bunting([-7.3, 5, 6], [7.8, 4.3, 5], 22, .9); s.bunting([-7.3, 5, 6], [7, 5.3, -7], 26, 1.2);
    for (let i = 0; i < 22; i++) { const a = i / 22 * TAU; s.box(Math.cos(a) * 10.2, 0.45, Math.sin(a) * 10.2, 0.35, 0.9 + (i % 3) * 0.2, 2.5, i % 2 ? C.bark : C.barkLight, { rot: { y: -a }, grab: true }); }
    for (const [x, z, r] of [[-4, 3, 1.1], [4.5, -2.5, 1.3], [3.5, 5.5, 0.9], [-5.5, -4, 1]]) { s.ball(x, 0.15, z, r, C.rock, { lump: 0.15, surface: 'stone', grab: true }); s.ball(x + r * 0.9, 0, z + 0.4, r * 0.55, C.rockDark, { lump: 0.2, surface: 'stone' }); }
    s.cyl(0, 0.35, 0, 1.6, 0.7, C.plank, { sides: 12, grab: true }); s.palm(0, 0, 4.6, 0.12); s.palm(-7.5, 6, 5, 0.2); s.palm(8, 5, 4.2, 0.2); s.palm(7, -7, 5.4, 0.22);
    ringSpawns(s, 6); perch(s, 12.5, 4.5, 0); s.lights([-7.3, 4.6, 6], [0, 4.2, 0]); s.lights([0, 4.2, 0], [7, 5, -7]); if (peels) { s.throws = true; return s.finish(); }
    s.st.hold = -1; s.st.fuse = 0; const nut = new THREE.Group(); s.group.add(nut);
    const shell = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 2), toon({ color: 0x6b3f22 })), spark = new THREE.Mesh(new THREE.IcosahedronGeometry(0.06, 0), new THREE.MeshBasicMaterial({ color: 0xffe25a })); spark.position.y = 0.24; nut.add(shell, spark); let beep = 0;
    s.updaters.push((dt, t) => {
      const h = G.actors[s.st.hold], fuse = s.st.fuse; nut.visible = !!h; if (!h) return;
      nut.position.set(h.pos.x, h.pos.y + (h.local ? 1.05 : 1.5), h.pos.z); if (h.local) { nut.position.x -= Math.sin(h.yaw) * 0.7; nut.position.z -= Math.cos(h.yaw) * 0.7; }
      nut.rotation.y = t * 3; const hot = Math.max(0, 1 - fuse / 13), pulse = Math.max(0, Math.sin(t * (6 + hot * 26)));
      shell.material.emissive.setRGB(pulse * (0.25 + hot * 0.75), pulse * 0.12, 0); spark.scale.setScalar(1 + Math.random()); nut.scale.setScalar(1 + pulse * hot * 0.25);
      if ((beep -= dt) < 0 && fuse < 6) { G.audio.tick(fuse < 2.5); beep = 0.18 + fuse * 0.09; }
    });
    return s.finish();
  },
  async run(G, s) {
    const score = [0, 0, 0, 0]; let alive = G.gang, holder = null, last = null, safe = 0, fuse = 0;
    const give = a => {
      last = holder; holder = a; safe = 0.9; G.say(a, pick(['HOT HOT HOT!', 'Get it OFF me!', 'AAAAAH!']), 'shock', 1.6);
      G.sndTo(a, 'bad'); G.buzzTo(a, 0.9, 150); if (a.human) G.show('You have it!', 'Tag somebody, quick', 1.4, '#ff7a4a', { to: a }); if (last?.human) { G.sndTo(last, 'bonk'); G.show('Passed!', `${a.name} has it now`, 1.2, undefined, { to: last }); }
    };
    s.updaters.push(dt => {
      s.st.hold = holder ? holder.id : -1; s.st.fuse = Math.round(fuse * 20) / 20; if (!holder) return; fuse -= dt; safe -= dt;
      if (safe < 0) for (const a of alive) if (a.human && a !== holder && (a.pos.distanceTo(holder.pos) < 0.85 || (holder.hands.some(h => Math.hypot(h.x - a.pos.x, h.y - a.pos.y - 0.5, h.z - a.pos.z) < 0.48)))) { give(a); break; }
    });
    G.goal('Stay away from the coconut'); let place = 1;
    while (alive.length > 1) {
      const next = pick(alive); fuse = 12 + Math.random() * 4; last = null; give(next); G.show(`${next.name} has the coconut`, 'Run!', 1.5, undefined, { not: next });
      await G.until(() => fuse <= 0 || !holder.human);
      const a = holder; holder = null; s.st.hold = -1; if (!a.human) { alive = alive.filter(o => o.human); continue; } score[a.id] = place++; alive = alive.filter(o => o !== a && o.human);
      G.burst(a.pos.clone().setY(a.pos.y + 0.8), 40, [0xffe25a, 0xff7a1a, 0x6b3f22]); G.snd('boom'); G.mood(a, 'shock', 3); G.buzzTo(a, 1, 350);
      G.duo(a, ['Kaboom!', 'You are out. Enjoy the view.', 1.8], [`${a.name} is out`, `${alive.length} left`, 1.8]); sitOut(G, a); await G.wait(1.8);
    }
    if (alive[0]) { score[alive[0].id] = place; alive[0].cheer = 4; } return score;
  },
};

/* ---------------------------------------------------------------- */
const drums = {
  key: 'drums', par: 15, unit: 'points', name: 'Drum Bash', how: 'Slap the glowing drums. Pink ones score 3.',
  build(G) {
    srand(41); const s = new Stage({ top: 0x1a1040, bottom: 0x8d3f8f, fog: 0x5a2c6e, sun: 0xffc0e0, fogNear: 24, fogFar: 90, stars: 1, cloud: 0x7a4a9a, killY: -0.7 });
    s.cyl(0, -1, 0, 9, 2, 0x5b7f3a, { sides: 24, botScale: 0.9 }); s.sea(-0.9, 0x2b3f8c, 9); s.drums = []; s.turf(9, [0x4a7a3a, 0x3a5f3f, 0x6a8f3a], 0x7a4a9a, 1); s.flora(6, 8.6, 160, 50); s.isles(6, 60, [0x3a2f6a, 0x2a2250]); s.beams([[-7, -5.5, C.pink], [7, -5.5, C.teal], [-7, 5.5, C.yellow], [7, 5.5, C.violet], [0, -8.4, C.coral], [0, 8.4, C.blue]]); s.crowd(10.6, .3, 1.35, 4, -.9, C.violet); s.crowd(10.6, 1.8, 2.85, 4, -.9, C.pink); s.crowd(10.6, 3.45, 5.95, 4, -.9, C.teal); for (const [x, z] of [[-5.9, -5.9], [5.9, -5.9], [-5.9, 5.9], [5.9, 5.9]]) s.speaker(x, z, Math.atan2(-x, -z)); s.motes(50, 10, 7, 0xffe27a, .5, .04); { const n = 7, im = new THREE.InstancedMesh(new THREE.BoxGeometry(.72, .03, .72), new THREE.MeshBasicMaterial(), n * n), M = new THREE.Matrix4(), c = new THREE.Color(); im.position.y = .015; for (let i = 0; i < n * n; i++) { im.setMatrixAt(i, M.makeTranslation((i % n - 3) * .78, 0, (Math.floor(i / n) - 3) * .78)); im.setColorAt(i, c); } s.group.add(im); let k = -1; s.updaters.push((dt, t) => { const b = Math.floor(t * 2.5); if (b === k) return; k = b; for (let i = 0; i < n * n; i++) im.setColorAt(i, c.setHSL(((i % n + Math.floor(i / n) + b) * .13 + .75) % 1, .75, (i + b) % 2 ? .52 : .2)); im.instanceColor.needsUpdate = true; }); }
    for (let i = 0; i < 9; i++) {
      const a = i / 8 * TAU, r = i === 8 ? 0 : 4.8, h = 0.55 + (i % 3) * 0.22, x = Math.cos(a) * r, z = Math.sin(a) * r;
      s.cyl(x, h / 2, z, 0.72, h, C.coral, { sides: 16, topScale: 1, botScale: 0.78 });
      for (let k = 0; k < 8; k++) { const b = k / 8 * TAU; s.box(x + Math.cos(b) * 0.68, h * 0.5, z + Math.sin(b) * 0.68, 0.05, h * 0.9, 0.05, C.cream, { solid: false }); }
      const skin = s.mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.09, 20), new THREE.MeshBasicMaterial({ color: 0x9a8c74 }), x, h, z);
      s.drums.push({ i, top: new V(x, h + 0.045, z), skin, lit: 0, kick: 0 });
    }
    s.st.lit = Array(9).fill(0);
    for (const d of s.drums) s.targets.push({ id: 'd' + d.i, pos: d.top, assist: true, test: p => flat(p, d.top) < 0.82 && Math.abs(p.y - d.top.y) < 0.2, fx: () => { G.audio.drum(d.i); d.kick = 0.3; } });
    s.updaters.push((dt, t) => { for (const d of s.drums) { const lit = s.st.lit[d.i]; if (d.was && !lit) d.kick = 0.5; d.was = lit; d.kick -= dt; const m = d.skin.material.color; if (lit) m.set(lit > 1 ? C.pink : C.yellow).multiplyScalar(0.85 + 0.15 * Math.sin(t * 9)); else m.set(0x9a8c74); d.skin.scale.setScalar(d.kick > 0 ? 1 + d.kick * 0.25 : 1); } });
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.3; s.tree(Math.cos(a) * 7.9, Math.sin(a) * 7.9, 3.6 + rnd(), 0, { r: 0.3, crown: 0.75 }); }
    for (let i = 0; i < 6; i++) { const p = k => [Math.cos(k / 6 * TAU + 0.3) * 7.6, 3.6, Math.sin(k / 6 * TAU + 0.3) * 7.6]; s.lights(p(i), p(i + 1), 11, 0.6); }
    ringSpawns(s, 2.6); return s.finish();
  },
  async run(G, s) {
    const score = G.live = [0, 0, 0, 0];
    const light = d => { d.lit = s.st.lit[d.i] = Math.random() < 0.22 ? 3 : 1; d.age = 0; };
    const next = () => light(pick(s.drums.filter(d => !d.lit && d.kick <= 0)));
    const bash = (d, a) => {
      if (!d.lit || !G.running) return; score[a.id] += d.lit; G.burst(d.top, 14, d.lit > 1 ? [C.pink, C.cream] : [C.yellow, C.cream]); d.lit = s.st.lit[d.i] = 0; d.kick = 0.5; G.snd('drum', d.i);
      G.buzzTo(a, 0.8, 60); G.sndTo(a, 'banana'); next();
    };
    for (const d of s.drums) s.hits['d' + d.i] = a => bash(d, a);
    next(); next();
    s.updaters.push(dt => { for (const d of s.drums) { d.age += dt; if (d.lit) for (const a of G.gang) if (flat(a.pos, d.top) < 0.75 && Math.abs(a.pos.y - d.top.y) < 0.12) { bash(d, a); break; } } });
    await G.countdown(40); return score;
  },
};

/* ---------------------------------------------------------------- */
// Hexagons that shake, then fall. st.tiles holds 0 solid, 1 shaking, 2 gone
function tileField(s, heights, colors) {
  const R = 1.15, cells = []; s.tiles = []; s.fallOut = true;
  for (let q = -3; q <= 3; q++) for (let r = -3; r <= 3; r++) if (Math.abs(q + r) <= 3) cells.push([q, r]);
  const mesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(R * 0.96, R * 0.75, 0.35, 6), toon({}), cells.length * heights.length), dark = new THREE.InstancedMesh(new THREE.CylinderGeometry(R, R * 0.8, 0.42, 6), new THREE.MeshBasicMaterial({ color: 0x24102e, side: THREE.BackSide }), cells.length * heights.length);
  const c = new THREE.Color(), m = new THREE.Matrix4(), white = new THREE.Color(0xffffff), both = (i, x) => { mesh.setMatrixAt(i, x); dark.setMatrixAt(i, x); };
  heights.forEach((y, L) => { for (const [q, r] of cells) {
    const x = R * Math.sqrt(3) * (q + r / 2), z = R * 1.5 * r, i = s.tiles.length, col = s.cyl(x, y - 0.175, z, R * 0.92, 0.35, 0, { surface: 'leaf', grab: true, sides: 3 }); s.lit.pop(); s.ink.pop();
    c.set(colors(L)[((q - r) % 3 + 3) % 3]); s.tiles.push({ i, L, q, r, x, y, z, col, t: 0, seen: 0, ring: Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)), base: c.clone() }); both(i, m.makeTranslation(x, y - 0.175, z)); mesh.setColorAt(i, c);
  } });
  for (const q of [mesh, dark]) { q.frustumCulled = false; s.group.add(q); } dark.userData.ink = true; s.st.tiles = Array(s.tiles.length).fill(0);
  s.updaters.push(dt => {
    let moved = false; for (const t of s.tiles) {
      const now = s.st.tiles[t.i]; if (now !== t.seen) { t.seen = now; t.t = 0; if (now === 2) t.col.enabled = false; } if (!now || (now === 2 && t.t > 1.7)) continue; t.t += dt; moved = true;
      if (now === 1) { m.makeTranslation(t.x + Math.sin(t.t * 60) * 0.025, t.y - 0.175 - Math.min(t.t, 1) * 0.06, t.z); mesh.setColorAt(t.i, c.copy(t.base).lerp(white, 0.35 + 0.3 * Math.sin(t.t * 25))); }
      else if (t.t > 1.6) m.makeScale(0, 0, 0); else m.makeRotationX(t.t * 2).setPosition(t.x, t.y - 0.2 - 5 * t.t * t.t, t.z);
      both(t.i, m);
    }
    if (moved) mesh.instanceMatrix.needsUpdate = dark.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
  });
}
// Host side of the same tiles
function tileRules(s, hold) {
  const st = s.st.tiles, age = st.map(() => 0);
  s.updaters.push(dt => st.forEach((v, i) => { if (v === 1 && (age[i] += dt) > hold) st[i] = 2; }));
  return { crack: t => { if (t && !st[t.i]) st[t.i] = 1; }, solid: t => st[t.i] < 2, fresh: t => !st[t.i], under: p => s.tiles.find(t => st[t.i] < 2 && p.y > t.y - 0.3 && p.y < t.y + 0.9 && Math.hypot(p.x - t.x, p.z - t.z) < 1.08) };
}
function knockedOut(G, score, onOut) { // shared by the falling games
  let place = 1;
  return a => { if (a.finished) return; score[a.id] = place++; a.finished = true; G.snd('splash'); G.buzzTo(a, 1, 200); G.duo(a, ['Splash!', 'You are out', 2, '#ff7a4a'], [`${a.name} fell`, '', 1.2]); G.mood(a, 'shock', 3); sitOut(G, a); onOut?.(a); };
}

/* ---------------------------------------------------------------- */
const crumble = {
  key: 'crumble', par: 30, unit: 'seconds', name: 'Crumble Canopy', how: 'Leaves drop once you touch them. Do not fall.',
  build() {
    srand(53); const s = new Stage({ top: 0x0d6f8f, bottom: 0xf4f0b0, fog: 0xcfe6b0, fogNear: 22, fogFar: 80, killY: -8 }); s.sea(-9, 0x2a9a8a); s.motes(80, 14, 10, 0xfff3a0, .5, .045, -4); s.balloons(4, 20); s.isles(8, 48); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 2.5; s.cyl(Math.cos(a) * 24, 2, Math.sin(a) * 24, 5, 24, 0x7a8a6a, { sides: 8, solid: false, jitter: .15 }); s.ball(Math.cos(a) * 24, 14, Math.sin(a) * 24, 5.5, C.leafLight, { lump: .3, squash: .4, solid: false }); s.falls(Math.cos(a) * 18.8, 2, Math.sin(a) * 18.8, 3.6, 23, Math.PI / 2 - a + Math.PI); } for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + .5, r = 10.5, h = 2 + rnd() * 2.5, c = [C.pink, C.yellow, C.violet, C.coral][i % 4], x = Math.cos(a) * r, z = Math.sin(a) * r; s.cyl(x, h / 2 - 5, z, .13, h + 10, 0x4d9a35, { sides: 6, solid: false }); for (let k = 0; k < 8; k++) { const b = k / 8 * TAU; s._put(new THREE.SphereGeometry(.75, 8, 6).scale(1, .22, .5).rotateZ(.35).translate(.85, 0, 0).rotateY(b).translate(x, h, z), c, {}); } s.ball(x, h + .1, z, .45, C.yellow, { squash: .6, solid: false }); }
    tileField(s, [0, -4], L => (L ? [C.yellow, 0xffa53a, C.coral] : [C.leafLight, C.leaf, 0x9ccf45]));
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + 0.2, r = 13 + rnd() * 5; s.cyl(Math.cos(a) * r, 0, Math.sin(a) * r, 0.9, 20, C.bark, { sides: 8, solid: false }); s.ball(Math.cos(a) * r, 8 + rnd() * 3, Math.sin(a) * r, 4.5, i % 2 ? C.leaf : C.leafDark, { lump: 0.25, squash: 0.7, solid: false }); }
    ringSpawns(s, 3.9); perch(s, 0, 3, 9.5); return s.finish();
  },
  async run(G, s) {
    const score = [0, 0, 0, 0], solo = G.gang.length < 2, { crack, under } = tileRules(s, 0.95), out = knockedOut(G, score, a => { if (solo) score[a.id] = Math.round(clock); }); let clock = 0, rot = 0; G.goal('Keep moving');
    s.updaters.push(dt => {
      if (!G.running) return; clock += dt;
      if (clock > 22 && (rot -= dt) < 0) { rot = Math.max(0.12, 1 - clock * 0.014); crack(pick(s.tiles)); }
      for (const a of G.gang) if (!a.finished) { if (a.pos.y < s.killY) { out(a); continue; } crack(under(a.pos)); for (const h of a.hands) { const t = under(h); if (t && h.y < t.y + 0.14) crack(t); } }
    });
    await G.until(() => G.gang.filter(a => !a.finished).length <= (solo ? 0 : 1), 90);
    G.gang.forEach(a => { if (!a.finished) { score[a.id] = solo ? Math.round(clock) : 9; a.cheer = 4; } }); return score;
  },
};

/* ---------------------------------------------------------------- */
const sumo = {
  key: 'sumo', many: true, name: 'Stump Sumo', how: 'Slap gorillas off the edge. The floor shrinks.',
  build() {
    srand(67); const s = new Stage({ top: 0xb8243a, bottom: 0xffd86a, fog: 0xf0a860, sun: 0xffe8c0, cloud: 0xfff0c8, killY: -7, fogNear: 24, fogFar: 95 }); s.sea(-8, 0xc8502a); s.isles(7, 52, [0xb8763a, 0x7a3a3a]); s.volcano(-44, -56, 42);
    tileField(s, [0], () => [0xffe0a0, 0xf0b060, 0xd88848]); s.cyl(0, -4.5, 0, 2.6, 8.4, C.bark, { sides: 10, topScale: 1.1 });
    for (const [r, y] of [[10.4, -1.4]]) { s.crowd(r, .2, 1.4, 4, y); s.crowd(r, 1.75, 2.95, 4, y, C.yellow); s.crowd(r, 3.3, 4.5, 4, y, C.teal); s.crowd(r, 4.9, 6.1, 4, y, C.violet); }
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; s.cyl(Math.cos(a) * 8.4, -2, Math.sin(a) * 8.4, .35, 8, C.coral, { sides: 8, solid: false }); s.torch(Math.cos(a) * 8.4, Math.sin(a) * 8.4, .6, 2); s.lights([Math.cos(a) * 8.4, 2.4, Math.sin(a) * 8.4], [Math.cos(a + TAU / 8) * 8.4, 2.4, Math.sin(a + TAU / 8) * 8.4], 9, .5); }
    s.balloons(3, 24); s.beams([[-8, -8, C.yellow], [8, 8, C.coral]], -2); s.shoves = true; ringSpawns(s, 3.6); perch(s, 0, 3.4, 9.6); return s.finish();
  },
  async run(G, s) {
    const score = [0, 0, 0, 0], { crack } = tileRules(s, 2.2), out = knockedOut(G, score); let clock = 0, ring = 3; G.goal('Knock them off');
    s.updaters.push(dt => {
      if (!G.running) return; clock += dt; if (ring > 0 && clock > [0, 52, 34, 16][ring]) { s.tiles.filter(t => t.ring === ring).forEach(crack); ring--; G.snd('boom'); G.show('The edge is falling!', '', 1.2, '#ff7a4a'); }
      for (const a of G.gang) if (!a.finished && a.pos.y < s.killY) out(a);
    });
    await G.until(() => G.gang.filter(a => !a.finished).length <= 1, 75); G.gang.forEach(a => { if (!a.finished) { score[a.id] = 9; a.cheer = 4; } }); return score;
  },
};

/* ---------------------------------------------------------------- */
const peel = {
  key: 'peel', many: true, name: 'Peel Panic', how: 'Throw banana peels. Every splat scores 1.\nHeadset: hold trigger, swing, let go. Screen: Q or Throw.',
  build(G) { return coconut.build(G, true); },
  async run(G, s) {
    const score = G.live = [0, 0, 0, 0]; G.goal('Splat everyone');
    s.onSplat = (by, hit) => { if (!G.running || by === hit) return; score[by.id]++; G.sndTo(by, 'banana'); G.buzzTo(by, .6, 60); };
    await G.countdown(45); return score;
  },
};

/* ---------------------------------------------------------------- */
// Out of a game that counts how long you lasted: everyone caught at the same moment ties
const caught = (G, score, a, n, title, verb) => { if (a.finished) return; score[a.id] = n; a.finished = true; G.snd('splash'); G.buzzTo(a, 1, 200); G.duo(a, [title, 'You are out', 2, '#ff7a4a'], [`${a.name} ${verb}`, '', 1.2]); G.mood(a, 'shock', 3); sitOut(G, a); };
const PETALS = [['Red', 0xf0453a], ['Blue', 0x2f78f0], ['Yellow', 0xffcf24], ['Green', 0x3fae3c], ['Pink', 0xff8fd0], ['White', 0xffffff], ['Purple', 0x7a3fd8]];
const color = {
  key: 'color', par: 8, unit: 'rounds', pen: .9, name: 'Petal Panic', how: 'Get to the colour that is called. The rest sink.',
  build(G) {
    srand(71); const s = new Stage({ top: 0x5a8ff0, bottom: 0xffd8ec, fog: 0xf4c8e4, cloud: 0xfff0fa, fogNear: 28, fogFar: 95, killY: -2.4 }); s.sea(-1.7, 0x3f9fd8); s.isles(9, 58); s.balloons(6, 28); s.motes(70, 13, 8, 0xffe0f4, .5, .05);
    for (const [r, y, a, c] of [[11, -1.6, .2, undefined], [11, -1.6, 1.8, C.pink], [11, -1.6, 3.4, C.teal], [11, -1.6, 5, C.yellow]]) s.crowd(r, a, a + 1.05, 3, y, c); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + .1, r = 7.6 + (i % 2); s.cyl(Math.cos(a) * r, -1.62, Math.sin(a) * r, .8 + rnd() * .5, .08, C.leaf, { sides: 12, solid: false }); if (i % 2) s.ball(Math.cos(a) * r, -1.4, Math.sin(a) * r, .32, C.pink, { squash: .7, solid: false }); }
    s.pads = PETALS.map(([name, c], i) => { const a = i / 6 * TAU, r = i === 6 ? 0 : 3.2, x = Math.cos(a) * r, z = Math.sin(a) * r, g = new THREE.Group(), col = s.cyl(x, -.2, z, 1.25, .4, c, { sides: 20, grab: true, surface: 'leaf' }); s.lit.pop(); s.ink.pop(); g.position.set(x, 0, z); s.group.add(g);
      const add = (geo, m, y) => { const q = new THREE.Mesh(geo, m); q.position.y = y; g.add(q); return q; }, geo = new THREE.CylinderGeometry(1.27, 1.05, .4, 20), rim = new THREE.CylinderGeometry(1.33, 1.1, .47, 20); add(geo, toon({ color: c }), -.2); add(rim, new THREE.MeshBasicMaterial({ color: 0x24102e, side: THREE.BackSide }), -.2); add(new THREE.CylinderGeometry(.16, .3, 1.7, 8), toon({ color: 0x4d9a35 }), -1.2); for (let k = 0; k < 7; k++) { const b = k / 7 * TAU, p = add(new THREE.SphereGeometry(.42, 8, 6).scale(1, .22, .7), toon({ color: c }), -.33); p.position.x = Math.cos(b) * 1.22; p.position.z = Math.sin(b) * 1.22; p.rotation.y = -b; }
      const tag = new Panel(1.3, .42, 256).draw([{ t: name, size: 74 }], { bg: null, pad: 10 }); tag.mesh.rotation.x = -Math.PI / 2; tag.mesh.rotation.z = r ? -a - Math.PI / 2 + Math.PI : 0; tag.mesh.position.y = .012; g.add(tag.mesh); return { x, z, g, col, y: 0 }; });
    s.st.call = -1; s.st.sink = 0; const orb = s.mesh(new THREE.IcosahedronGeometry(.55, 2), new THREE.MeshBasicMaterial({ color: 0xffffff }), 0, 3.5, 0);
    s.updaters.push((dt, t) => { const { call, sink } = s.st; orb.visible = call >= 0; if (call >= 0) { orb.material.color.set(PETALS[call][1]); orb.position.y = 3.5 + Math.sin(t * 5) * .12; orb.scale.setScalar(1 + Math.abs(Math.sin(t * 7)) * .15); }
      s.pads.forEach((p, i) => { const down = sink && i !== call; p.y += ((down ? -2.6 : 0) - p.y) * Math.min(1, dt * (down ? 4 : 6)); p.g.position.y = p.y + Math.sin(t * 1.5 + i) * .015; p.g.rotation.z = call >= 0 && !sink && i !== call ? Math.sin(t * 30 + i) * .012 : 0; p.col.enabled = !down && p.y > -.12; }); });
    for (const i of [0, 2, 3, 5]) { const p = s.pads[i]; s.spawns.push(new V(p.x, 0, p.z)); s.yaws.push(Math.atan2(p.x, p.z)); } perch(s, 0, 3.4, 9.4); s.shoves = s.fallOut = true; return s.finish();
  },
  async run(G, s) {
    const score = [0, 0, 0, 0], live = G.live = [0, 0, 0, 0], solo = G.gang.length < 2, left = () => G.gang.filter(a => !a.finished); let n = 0; G.goal('Wait for the colour');
    s.updaters.push(() => { if (G.running) for (const a of G.gang) if (!a.finished && a.pos.y < s.killY + .4) caught(G, score, a, n, 'Splash!', 'fell'); }); const on = () => left().length > (solo ? 0 : 1);
    while (on() && n < 15) {
      const time = Math.max(1.5, 4.4 - n * .24); let c; do c = Math.floor(Math.random() * 7); while (c === s.st.call0); s.st.call0 = c; s.st.call = c; const [name, hex] = PETALS[c]; G.show(name + '!', '', time, '#' + hex.toString(16).padStart(6, '0')); G.goal(name); G.snd('tick', true); await G.wait(time);
      s.st.sink = 1; G.snd('boom'); await G.wait(1.9); if (on()) { n++; for (const a of left()) live[a.id] = n; } s.st.sink = 0; s.st.call = -1; G.goal('Wait for the colour'); await G.until(() => !on(), .9);
    }
    left().forEach(a => { score[a.id] = n + (solo ? 0 : 1); a.cheer = 4; }); return score;
  },
};

/* ---------------------------------------------------------------- */
// The burning vine turns about an axle along x. st.ang is 0 when it sweeps the floor.
const rope = {
  key: 'rope', par: 12, unit: 'jumps', pen: .75, name: 'Fire Vine', how: 'Jump the burning vine together. It speeds up.',
  build() {
    srand(83); const s = new Stage({ top: 0x120a3a, bottom: 0xc8407a, fog: 0x6a2a6a, sun: 0xffc0a0, stars: 1, cloud: 0x8a3a8a, fogNear: 24, fogFar: 90, killY: -.9 }); s.sea(-1.1, 0x3a2f8c, 10); s.isles(7, 56, [0x4a2f6a, 0x2a1a4a]); s.volcano(-34, -58, 40); s.motes(80, 11, 8, 0xffa63a, 1.2, .05);
    s.cyl(0, -.6, 0, 10, 1.2, 0x6b4a8a, { sides: 24, botScale: .85 }); s.turf(10, [0x5a4a8a, 0x7a5a9a, 0x4a3a7a], 0xff8a4a, .6); s.flora(6.5, 9.6, 130, 40); s.box(0, .01, 0, 8.4, .04, 2.2, 0xd89a4a, { solid: false }); for (let i = 0; i < 12; i++) s.box(-3.85 + i * .7, .035, 0, .62, .03, 2, i % 2 ? 0xe8b060 : 0xc8843a, { solid: false });
    for (const k of [-1, 1]) { s.cyl(k * 5, 1.2, 0, .3, 2.4, C.bark, { sides: 9 }); s.ball(k * 5, 2.5, 0, .42, C.coral, { solid: false }); s.torch(k * 5.9, 1.6, 1.8); s.torch(k * 5.9, -1.6, 1.8); s.statue(k * 7.8, -3.4, 6); } s.crowd(11.4, 3.6, 5.85, 4, -.9, C.violet); s.crowd(11.4, .5, 1.35, 3, -.9, C.coral); s.crowd(11.4, 1.8, 2.7, 3, -.9, C.yellow); s.beams([[-8, -6, C.coral], [8, -6, C.pink]]);
    const N = 34, core = new THREE.InstancedMesh(new THREE.SphereGeometry(.09, 7, 5), new THREE.MeshBasicMaterial({ color: 0x5a2a12 }), N), fire = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.15, 0), new THREE.MeshBasicMaterial({ color: 0xffa62a, transparent: true, opacity: .85 }), N), M = new THREE.Matrix4(), c = new THREE.Color(); for (const m of [core, fire]) { m.frustumCulled = false; s.group.add(m); }
    const glow = s.mesh(new THREE.PlaneGeometry(8.2, .5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff5a1a, transparent: true, opacity: 0, depthWrite: false }), 0, .07, 0);
    s.st.ang = Math.PI; s.st.spd = 0; let ang = Math.PI; s.updaters.push((dt, t) => {
      ang += s.st.spd * dt; let e = (s.st.ang - ang) % TAU; if (e > Math.PI) e -= TAU; if (e < -Math.PI) e += TAU; const was = Math.cos(ang); ang += e * Math.min(1, dt * 6);
      for (let i = 0; i < N; i++) { const u = i / (N - 1) * 2 - 1, r = 2.1 * (1 - Math.abs(u) ** 5), k = .7 + Math.random() * .7; const y = 2.2 - Math.cos(ang) * r, z = Math.sin(ang) * r; core.setMatrixAt(i, M.makeTranslation(u * 4.9, y, z)); fire.setMatrixAt(i, M.makeScale(k, k * 1.4, k).setPosition(u * 4.9, y + .04, z)); fire.setColorAt(i, c.setHSL(.04 + Math.random() * .09, 1, .55)); } core.instanceMatrix.needsUpdate = fire.instanceMatrix.needsUpdate = fire.instanceColor.needsUpdate = true;
      glow.material.opacity = Math.max(0, was) ** 3 * .75 * (s.st.spd ? 1 : 0); });
    for (let i = 0; i < 4; i++) { s.spawns.push(new V([-.9, .9, -2.7, 2.7][i], 0.05, 0)); s.yaws.push(0); } perch(s, 0, 2.6, 7.4); return s.finish();
  },
  async run(G, s) {
    const score = [0, 0, 0, 0], live = G.live = [0, 0, 0, 0], solo = G.gang.length < 2, left = () => G.gang.filter(a => !a.finished), up = [0, 0, 0, 0]; let n = 0, ang = Math.PI * .5 - TAU, judge = -1; G.goal('Jump as it reaches your feet'); G.gang.forEach(a => G.setPen(a, s.spawns[a.id], .75));
    s.st.spd = 2.3; s.updaters.push(dt => { if (!G.running) return; for (const a of G.gang) if (a.pos.y > .17) up[a.id] = G.time;
      const was = ang; ang += s.st.spd * dt; s.st.ang = ((ang % TAU) + TAU) % TAU; if (Math.floor(was / TAU) !== Math.floor(ang / TAU)) { judge = .14; G.snd('drum', 0); }
      if (judge > 0 && (judge -= dt) <= 0) { const hit = left().filter(a => G.time - up[a.id] > .3), all = left(); for (const a of hit) { G.burst(a.pos.clone().setY(a.pos.y + .4), 20, [0xff6a1a, 0xffc23a]); G.setPen(a, null); caught(G, score, a, n, 'Singed!', 'got singed'); } if (hit.length < all.length) { n++; for (const a of left()) live[a.id] = n; if (n % 5 === 0) G.show(`${n} jumps!`, 'Faster!', 1); } s.st.spd = Math.min(5.8, 2.3 + n * .11); } });
    await G.until(() => left().length <= (solo ? 0 : 1) || n >= 40, 140); s.st.spd = 0; G.gang.forEach(a => G.setPen(a, null)); left().forEach(a => { score[a.id] = n + (solo ? 0 : 1); a.cheer = 4; }); return score;
  },
};

/* ---------------------------------------------------------------- */
const tug = {
  key: 'tug', many: true, pen: .4, name: 'Vine Tug', how: 'Pull the other side into the pit!\nHeadset: grip the vine and pull it to you, hand over hand. Screen: click fast.',
  sides(G, s, teams) { // where everyone stands, front of the line first
    teams ||= [G.gang.filter((_, i) => i % 2 === 0), G.gang.filter((_, i) => i % 2)]; teams.forEach((t, k) => t.forEach((a, i) => { s.spawns[a.id] = new V((k ? 1 : -1) * (2.9 + i * 1.15), 0, .5); s.yaws[a.id] = k ? Math.PI / 2 : -Math.PI / 2; })); return teams;
  },
  build(G) {
    srand(97); const s = new Stage({ top: 0x1f86b8, bottom: 0xe8f6b8, fog: 0xb8dc9a, fogNear: 26, fogFar: 90, killY: -3 }); s.sea(-3.6, 0x2a9a8a); s.isles(7, 54); s.motes(60, 12, 8, 0xfff3a0, .4, .045); s.balloons(3, 24);
    for (const k of [-1, 1]) { s.box(k * 5.1, -2, 0, 7.4, 4, 5, C.barkLight); s.box(k * 5.1, -.06, 0, 7.5, .16, 5.1, k > 0 ? 0x6ab0ff : 0xff8a7a, { solid: false }); s.box(k * 1.5, .012, 0, .16, .04, 5, 0xffffff, { solid: false }); for (let i = 0; i < 4; i++) s.box(k * (2.9 + i * 1.15), .02, 0, .1, .03, 3.4, C.cream, { solid: false }); for (const z of [-2.2, 2.2]) s.torch(k * 1.9, z, 1.4); s.tree(k * 10.5, -4.5, 5); s.tree(k * 10, 5, 5.6); s.falls(k * 15, 1, -11, 5, 20, k * -.5); }
    s.crowd(10.5, 3.75, 5.67, 4, -.9, C.teal); s.crowd(12.5, .75, 1.3, 3, -.9, C.yellow); s.crowd(12.5, 1.85, 2.4, 3, -.9, C.pink); s.bunting([-8, 4.4, -4], [8, 4.4, -4], 26, .8);
    const vine = new THREE.Group(); s.group.add(vine); const put = (g, c, x = 0) => { const m = new THREE.Mesh(g, toon({ color: c })); m.position.x = x; vine.add(m); return m; }; put(new THREE.CylinderGeometry(.055, .055, 17, 8).rotateZ(Math.PI / 2), 0x4d8a2f); const edge = new THREE.Mesh(new THREE.CylinderGeometry(.075, .075, 17, 8).rotateZ(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x24102e, side: THREE.BackSide })); vine.add(edge); for (let i = -13; i < 14; i++) if (i) { const l = put(new THREE.SphereGeometry(.12, 6, 4).scale(1.3, .3, .7), i % 2 ? 0x74c04a : 0x3f8a30, i * .6); l.position.y = i % 2 ? .07 : -.07; l.rotation.z = i; } put(new THREE.BoxGeometry(.1, .7, .5).translate(0, -.12, 0), C.coral); vine.position.y = .36;
    s.st.x = 0; let seen = 0; const at = new V(), pull = { id: 'pull', pos: at, assist: true, test: () => false, fx: () => {} }, grab = [null, null], gone = [0, 0]; s.targets.push(pull);
    s.updaters.push((dt, t) => { seen += (s.st.x - seen) * Math.min(1, dt * 9); vine.position.x = seen; vine.position.y = .36 + (G.running ? Math.sin(t * 21) * .012 : 0); const p = G.player, dir = p.pos.x < 0 ? -1 : 1; at.set(p.pos.x - dir * .8, .48, p.pos.z * .3);
      if (!G.vr || !G.running || p.out) return; for (const i of [0, 1]) { const h = p.hands[i], hold = p.curls[i][1] > .55 && Math.hypot(h.y - .36, h.z) < .34; if (!hold) { grab[i] = null; continue; } if (grab[i] === null) { grab[i] = h.x; gone[i] = 0; G.buzz(.3, 25, i); } const d = (h.x - grab[i]) * dir; grab[i] = h.x; gone[i] = Math.max(0, gone[i] + d); if (gone[i] > .2) { gone[i] -= .2; G.buzz(.6, 30, i); G.touch(pull, i); } } });
    for (let i = 0; i < 4; i++) { s.spawns.push(new V((i % 2 ? 1 : -1) * (2.9 + (i >> 1) * 1.15), 0, .5)); s.yaws.push(i % 2 ? Math.PI / 2 : -Math.PI / 2); } perch(s, 0, 3.2, 8); return s.finish();
  },
  async run(G, s, teams) {
    const score = [0, 0, 0, 0], last = [0, 0, 0, 0], here = k => teams[k].filter(a => a.human && !a.finished); let sent = 0; G.goal('PULL!');
    const pens = () => teams.forEach((t, k) => here(k).forEach(a => { G.setPen(a, s.spawns[a.id].clone().setX(s.spawns[a.id].x + s.st.x), .4); })); pens();
    s.hits.pull = a => { const k = teams.findIndex(t => t.includes(a)); if (k < 0 || !G.running || G.time - last[a.id] < .1) return; last[a.id] = G.time; s.st.x += (k ? 1 : -1) * .13 / Math.max(1, here(k).length); G.sndTo(a, 'tick'); if (Math.random() < .08) G.mood(a, 'strain', 1, .5); };
    s.updaters.push(dt => { if (G.running && (sent -= dt) < 0) { sent = .12; pens(); } }); let clock = 45; const f = dt => { clock -= dt; G.timer(clock); }; s.updaters.push(f);
    await G.until(() => Math.abs(s.st.x) >= 1.9 || clock <= 0 || !here(0).length || !here(1).length); s.updaters.splice(s.updaters.indexOf(f), 1);
    const win = !here(0).length ? 1 : !here(1).length ? 0 : Math.abs(s.st.x) < .05 ? -1 : s.st.x > 0 ? 1 : 0; if (win >= 0) { for (const a of teams[win]) { score[a.id] = 1; a.cheer = 4; } G.show('Heave!', '', 1.2); G.snd('boom'); if (Math.abs(s.st.x) >= 1.9) { s.st.x = Math.sign(s.st.x) * 2.6; pens(); await G.wait(1.2); } } G.gang.forEach(a => G.setPen(a, null)); return score;
  },
};

export const MINIGAMES = [frenzy, lava, coconut, drums, crumble, sumo, peel, color, rope, tug];
export const PRIZES = [10, 6, 3, 1];
export const buildGame = (G, key) => { const s = MINIGAMES.find(d => d.key === key).build(G); s.key = key; s.respawn = () => [G.pen?.p || s.spawns[G.me], s.yaws[G.me]]; return s; };

export async function playMinigame(G, def, practice, teams = null) {
  const s = buildGame(G, def.key); if (def.sides) teams = def.sides(G, s, teams);
  await G.fadeOut(); G.live = null; G.goal(''); G.setStage(s);
  const alone = G.gang.length < 2; G.actors.forEach((a, i) => { a.ready(); a.cheer = 0; G.tp(a, s.spawns[i], s.yaws[i]); });
  const side = a => (teams ? (teams[0].includes(a) ? 0 : 1) : a.id); G.actors.forEach(a => a.team(teams ? [0xff3b3b, 0x2f8bff][side(a)] : null));
  if (!alone) G.say(pick(G.gang), pick(['You are going DOWN!', 'I have trained for this in the shower.', 'Easiest bananas of my life.', 'My palms are SO sweaty.']), pick(['angry', 'smug', 'shock']), 3.5);
  G.fadeIn(); G.actors.forEach((a, i) => G.setPen(a, s.spawns[i], def.pen || (['crumble', 'sumo'].includes(def.key) ? 0.9 : 1.3))); G.show(def.name, def.how + (teams ? '\nRed ring against blue ring.' : alone ? `\nTarget: ${def.par} ${def.unit}` : ''), 5);
  await G.wait(def.key === 'peel' ? 6 : 5);
  for (const n of [3, 2, 1]) { G.show(String(n), '', 1); G.snd('tick'); await G.wait(0.8); }
  G.show('Go!', '', 0.7); G.snd('tick', true); G.actors.forEach(a => G.setPen(a, null)); G.running = true;
  let score = await def.run(G, s, teams);
  G.running = false; G.timer(null); G.goal(''); G.snd('fanfare');
  if (alone && G.gang.length < 2) { // on your own you play against a target
    const a = G.player, n = def.key === 'lava' && score[a.id] >= 900 ? Math.round(s.topY) : Math.round(score[a.id]), won = n >= def.par, prize = won ? 10 : n >= def.par * .6 ? 6 : 3; G.show(won ? 'You win!' : 'Nice try!', `${n} ${def.unit}, target ${def.par}${practice ? '' : `\n+${prize} bananas`}`, 5); G.mood(a, won ? 'happy' : 'sad', 5); if (won) a.cheer = 5; if (!practice) { a.bananas += prize; if (won) a.wins++; } await G.wait(5); G.live = null; return; }
  if (teams) { // survival points become places so one runaway score cannot decide it
    const pts = ['frenzy', 'drums', 'peel', 'tug'].includes(def.key) ? score : score.map(v => score.filter(x => x < v).length), avg = teams.map(t => t.reduce((q, a) => q + (pts[a.id] || 0), 0) / t.length); score = G.actors.map(a => (teams.flat().includes(a) ? avg[side(a)] : 0)); }
  const gang = G.gang, rank = G.actors.map(a => 1 + gang.filter(o => score[o.id] > score[a.id]).length), order = [...gang].sort((a, b) => rank[a.id] - rank[b.id]), won = order.filter(a => rank[a.id] === 1);
  const prize = a => (teams ? (rank[a.id] === 1 ? (teams[side(a)].length < teams[1 - side(a)].length ? 15 : 10) : 0) : (gang.length === 2 ? [10, 3] : PRIZES)[rank[a.id] - 1]);
  gang.forEach(a => G.mood(a, rank[a.id] === 1 ? 'happy' : pick(['sad', 'angry']), 5)); G.say(won[0], pick(['WOOOOO! Did you SEE that?!', 'Too easy.', 'Bow before me!']), 'happy', 4);
  const table = order.map(a => `${rank[a.id]}. ${a.name}${practice ? '' : ` +${prize(a)}`}`).join('   '), people = won.filter(a => a.human);
  G.show(`${won.length < gang.length ? won.map(a => a.name).join(' + ') : 'Everybody'} ${won.length > 1 && won.length < gang.length ? 'win' : 'wins'}!`, table, 5, undefined, { not: people }); people.forEach(a => G.show('You win!', table, 5, undefined, { to: a }));
  won.forEach(a => { a.cheer = 5; if (!practice) a.wins++; }); if (!practice) gang.forEach(a => { a.bananas += prize(a); });
  await G.wait(5); G.live = null;
}
