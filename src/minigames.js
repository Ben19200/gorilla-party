import * as THREE from 'three';
import { Stage, toon, C, rnd, srand, bananaGeometry, litMat } from './build.js';
const V = THREE.Vector3, TAU = Math.PI * 2;
const pick = a => a[Math.floor(Math.random() * a.length)];
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const DAY = { top: 0x2aa3c9, bottom: 0xfff0c4, fog: 0xf6e6bc };

function ringSpawns(s, r, y = 0) {
  for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + Math.PI / 4; s.spawns.push(new V(Math.cos(a) * r, y, Math.sin(a) * r)); s.yaws.push(Math.atan2(Math.cos(a), Math.sin(a))); }
}
// One bound toward a point, landing on whatever is really there
function boundTo(G, a, x, z, topY, max) {
  const dx = x - a.pos.x, dz = z - a.pos.z, d = Math.hypot(dx, dz), k = d > max ? max / d : 1;
  const tx = a.pos.x + dx * k, tz = a.pos.z + dz * k;
  const y = G.stage.world.ground(tx, tz, k === 1 ? topY + 0.3 : a.pos.y + 1.4, 12);
  if (y === null || y < G.stage.killY + 0.3) return false;
  a.hopTo(new V(tx, y, tz)); return true;
}
function perch(s, x, y, z) { // where knocked-out players watch from
  s.cyl(x, y - 0.25, z, 1.6, 0.5, C.plank, { sides: 10 }); s.cyl(x, y - 5, z, 0.3, 9.4, C.bark, { sides: 7, solid: false });
  s.perch = new V(x, y, z); s.perchYaw = Math.atan2(x, z);
}
function sitOut(G, a) {
  a.out = true; a.hop = null; const p = G.stage.perch.clone(); p.x += Math.cos(a.id * 1.7) * 0.9; p.z += Math.sin(a.id * 1.7) * 0.9;
  if (a.human) G.tp(a, G.stage.perch, G.stage.perchYaw); else { a.stopThinking(); a.out = true; a.place(p, G.stage.perchYaw); }
}

/* ---------------------------------------------------------------- */
const frenzy = {
  key: 'frenzy', name: 'Banana Frenzy', how: 'Grab bananas. Red ones are worth 3.',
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
        for (const a of G.actors) {
          const c = a.pos, near = Math.hypot(c.x - b.pos.x, c.y + 0.45 - b.pos.y, c.z - b.pos.z) < 0.62 || a.hands.some(h => h.distanceTo(b.pos) < 0.32);
          if (near && G.running) { score[a.id] += b.val; b.live = false; s.st.items[b.i] = 0; b.wait = 0.8 + Math.random() * 2; G.burst(b.pos, 6, [C.yellow, C.cream]); G.sndTo(a, 'banana'); G.buzzTo(a, 0.4, 40); break; }
        }
      }
    });
    G.cpus(a => a.think = () => {
      let best = null, bs = 1e9;
      for (const b of items) if (b.live) { const d = a.pos.distanceTo(b.pos) - b.val * 1.4 + Math.random() * 2 + Math.max(0, b.pos.y - a.pos.y - 1.4) * 3; if (d < bs) { bs = d; best = b; } }
      if (best && !boundTo(G, a, best.pos.x, best.pos.z, best.pos.y, 2.3)) boundTo(G, a, 0, 3, 0.5, 2.3);
      a.cool = 0.32 + Math.random() * 0.45;
    });
    await G.countdown(45); return score;
  },
};

/* ---------------------------------------------------------------- */
const lava = {
  key: 'lava', name: 'Lava Ladder', how: 'Climb to the top before the lava gets you.',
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
    const score = [0, 0, 0, 0]; let y = -2.5, t0 = 0, done = 0, places = 0; G.live = [0, 0, 0, 0]; G.goal('Follow the steps up');
    const end = (a, won) => {
      done++; if (won) { score[a.id] = 1000 - places++; a.cheer = 99; G.sndTo(a, 'fanfare'); G.duo(a, ['Made it!', 'Safe at the summit', 2.5], [`${a.name} made it!`, '', 1.2]); }
      else { score[a.id] = Math.max(0.1, a.pos.y); G.burst(a.pos, 24, [0xff6a1a, 0xffc23a]); G.snd('splash'); G.buzzTo(a, 1, 200); G.duo(a, ['Toasted!', `You climbed ${Math.max(0, a.pos.y).toFixed(0)} metres`, 2.5, '#ff7a4a'], [`${a.name} is toast`, '', 1.2]); sitOut(G, a); }
      a.finished = true;
    };
    G.actors.forEach(a => { a.finished = false; a.step = -1; });
    s.updaters.push(dt => {
      if (!G.running) return; t0 += dt; if (t0 > 7) y += (0.24 + (t0 - 7) * 0.0042) * dt; s.st.y = y;
      for (const a of G.actors) { if (a.finished) continue; G.live[a.id] = Math.max(0, Math.round(a.pos.y)); if (a.pos.y > s.topY - 0.25 && Math.hypot(a.pos.x, a.pos.z) < 3.2) end(a, true); else if (a.pos.y < y - 0.05) end(a, false); }
    });
    G.cpus(a => {
      const pace = 0.55 + Math.random() * 0.5;
      a.step = s.steps.findLastIndex(p => p.y <= a.pos.y + 0.3);
      a.think = () => {
        if (a.finished) return;
        const slip = a.step > 3 && Math.random() < 0.08; a.step += slip ? -1 : 1;
        const last = a.step >= s.steps.length, ang = a.id * 1.6, to = last ? new V(Math.cos(ang) * 1.8, s.topY, Math.sin(ang) * 1.8) : s.steps[a.step].clone().add(new V(Math.cos(ang) * 0.45, 0, Math.sin(ang) * 0.45));
        a.hopTo(to); a.cool = pace * (0.7 + Math.random() * 0.8) * (y > a.pos.y - 2.5 ? 0.6 : 1);
      };
    });
    await G.until(() => done >= 4, 110); return score;
  },
};

/* ---------------------------------------------------------------- */
const coconut = {
  key: 'coconut', name: 'Hot Coconut', how: 'Holding it? Tag someone. Last gorilla standing wins.',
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
    const score = [0, 0, 0, 0]; let alive = [...G.actors], holder = null, last = null, safe = 0, fuse = 0;
    const give = a => {
      last = holder; holder = a; safe = 0.9; if (!a.human) G.say(a, pick(['HOT HOT HOT!', 'Get it OFF me!', 'AAAAAH!']), 'shock', 1.6);
      G.sndTo(a, 'bad'); G.buzzTo(a, 0.9, 150); if (a.human) G.show('You have it!', 'Tag somebody, quick', 1.4, '#ff7a4a', { to: a }); if (last?.human) { G.sndTo(last, 'bonk'); G.show('Passed!', `${a.name} has it now`, 1.2, undefined, { to: last }); }
    };
    s.updaters.push(dt => {
      s.st.hold = holder ? holder.id : -1; s.st.fuse = Math.round(fuse * 20) / 20; if (!holder) return; fuse -= dt; safe -= dt;
      if (safe < 0) for (const a of alive) if (a !== holder && (a.pos.distanceTo(holder.pos) < 0.85 || (holder.human && holder.hands.some(h => Math.hypot(h.x - a.pos.x, h.y - a.pos.y - 0.5, h.z - a.pos.z) < 0.48)))) { give(a); break; }
    });
    G.cpus(a => a.think = () => {
      if (a.out || !holder) { a.cool = 0.3; return; }
      const prey = alive.filter(o => o !== a).sort((p, q) => a.pos.distanceTo(p.pos) - a.pos.distanceTo(q.pos))[0]; if (!prey) return;
      const chase = holder === a; let best = null, bs = -1e9;
      for (let i = 0; i < 12; i++) {
        const ang = i / 12 * TAU + Math.random() * 0.4, L = chase ? Math.min(2.5, flat(a.pos, prey.pos)) : 2.2, x = a.pos.x + Math.cos(ang) * L, z = a.pos.z + Math.sin(ang) * L;
        if (Math.hypot(x, z) > 9.2) continue; const y = G.stage.world.ground(x, z, a.pos.y + 1.5, 6); if (y === null || y > a.pos.y + 1.3) continue;
        const p = { x, z }, sc = chase ? -flat(p, prey.pos) : Math.min(7, flat(p, holder.pos)) - Math.hypot(x, z) * 0.22 + Math.random();
        if (sc > bs) { bs = sc; best = new V(x, y, z); }
      }
      if (best && (chase || flat(a.pos, holder.pos) < 6.5)) a.hopTo(best); a.cool = chase ? 0.12 + Math.random() * 0.22 : 0.15 + Math.random() * 0.5;
    });
    G.goal('Stay away from the coconut'); let place = 1;
    while (alive.length > 1) {
      const next = pick(alive); fuse = alive.some(a => a.human) ? 12 + Math.random() * 4 : 5; last = null; give(next); G.show(`${next.name} has the coconut`, 'Run!', 1.5, undefined, { not: next });
      await G.until(() => fuse <= 0);
      const a = holder; holder = null; s.st.hold = -1; score[a.id] = place++; alive = alive.filter(o => o !== a);
      G.burst(a.pos.clone().setY(a.pos.y + 0.8), 40, [0xffe25a, 0xff7a1a, 0x6b3f22]); G.snd('boom'); G.mood(a, 'shock', 3); G.buzzTo(a, 1, 350);
      G.duo(a, ['Kaboom!', 'You are out. Enjoy the view.', 1.8], [`${a.name} is out`, `${alive.length} left`, 1.8]); sitOut(G, a); await G.wait(1.8);
    }
    score[alive[0].id] = place; alive[0].cheer = 4; return score;
  },
};

/* ---------------------------------------------------------------- */
const drums = {
  key: 'drums', name: 'Drum Bash', how: 'Slap the glowing drums. Pink ones score 3.',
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
    s.updaters.push(dt => { for (const d of s.drums) { d.age += dt; if (d.lit) for (const a of G.actors) if (a.human && flat(a.pos, d.top) < 0.75 && Math.abs(a.pos.y - d.top.y) < 0.12) { bash(d, a); break; } } });
    G.cpus(a => a.think = () => {
      const lit = s.drums.filter(d => d.lit && d.age > 0.45).sort((p, q) => flat(a.pos, p.top) - flat(a.pos, q.top)), d = Math.random() < 0.75 ? lit[0] : pick(lit); a.cool = 0.3 + Math.random() * 0.5; if (!d) return;
      const f = flat(a.pos, d.top), off = a.id * 2.1, to = d.top.clone().add(new V(Math.cos(off) * 0.3, 0, Math.sin(off) * 0.3));
      if (f > 3) { boundTo(G, a, to.x, to.z, to.y, 2.6); a.cool *= 0.6; } else a.hopTo(to, { then: () => bash(d, a) });
    });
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
  let place = 1; G.actors.forEach(a => { a.finished = false; });
  return a => { if (a.finished) return; score[a.id] = place++; a.finished = true; G.snd('splash'); G.buzzTo(a, 1, 200); G.duo(a, ['Splash!', 'You are out', 2, '#ff7a4a'], [`${a.name} fell`, '', 1.2]); G.mood(a, 'shock', 3); sitOut(G, a); onOut?.(a); };
}

/* ---------------------------------------------------------------- */
const crumble = {
  key: 'crumble', name: 'Crumble Canopy', how: 'Leaves drop once you touch them. Do not fall.',
  build() {
    srand(53); const s = new Stage({ top: 0x0d6f8f, bottom: 0xf4f0b0, fog: 0xcfe6b0, fogNear: 22, fogFar: 80, killY: -8 }); s.sea(-9, 0x2a9a8a); s.motes(80, 14, 10, 0xfff3a0, .5, .045, -4); s.balloons(4, 20); s.isles(8, 48); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 2.5; s.cyl(Math.cos(a) * 24, 2, Math.sin(a) * 24, 5, 24, 0x7a8a6a, { sides: 8, solid: false, jitter: .15 }); s.ball(Math.cos(a) * 24, 14, Math.sin(a) * 24, 5.5, C.leafLight, { lump: .3, squash: .4, solid: false }); s.falls(Math.cos(a) * 18.8, 2, Math.sin(a) * 18.8, 3.6, 23, Math.PI / 2 - a + Math.PI); } for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + .5, r = 10.5, h = 2 + rnd() * 2.5, c = [C.pink, C.yellow, C.violet, C.coral][i % 4], x = Math.cos(a) * r, z = Math.sin(a) * r; s.cyl(x, h / 2 - 5, z, .13, h + 10, 0x4d9a35, { sides: 6, solid: false }); for (let k = 0; k < 8; k++) { const b = k / 8 * TAU; s._put(new THREE.SphereGeometry(.75, 8, 6).scale(1, .22, .5).rotateZ(.35).translate(.85, 0, 0).rotateY(b).translate(x, h, z), c, {}); } s.ball(x, h + .1, z, .45, C.yellow, { squash: .6, solid: false }); }
    tileField(s, [0, -4], L => (L ? [C.yellow, 0xffa53a, C.coral] : [C.leafLight, C.leaf, 0x9ccf45]));
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + 0.2, r = 13 + rnd() * 5; s.cyl(Math.cos(a) * r, 0, Math.sin(a) * r, 0.9, 20, C.bark, { sides: 8, solid: false }); s.ball(Math.cos(a) * r, 8 + rnd() * 3, Math.sin(a) * r, 4.5, i % 2 ? C.leaf : C.leafDark, { lump: 0.25, squash: 0.7, solid: false }); }
    ringSpawns(s, 3.9); perch(s, 0, 3, 9.5); return s.finish();
  },
  async run(G, s) {
    const score = [0, 0, 0, 0], { crack, solid, fresh, under } = tileRules(s, 0.95), out = knockedOut(G, score); let clock = 0, rot = 0; G.goal('Keep moving');
    s.updaters.push(dt => {
      if (!G.running) return; clock += dt;
      if (clock > 22 && (rot -= dt) < 0) { rot = Math.max(0.12, 1 - clock * 0.014); crack(pick(s.tiles)); }
      for (const a of G.actors) if (a.human && !a.finished) { if (a.pos.y < s.killY) { out(a); continue; } crack(under(a.pos)); for (const h of a.hands) { const t = under(h); if (t && h.y < t.y + 0.14) crack(t); } }
    });
    G.cpus(a => a.think = () => {
      if (a.finished) return; const here = under(a.pos);
      if (!here) { // nothing below: drop to the next layer, or out
        const lo = s.tiles.filter(t => t.L && solid(t) && a.pos.y > t.y + 1).sort((p, q) => flat(a.pos, p) - flat(a.pos, q))[0];
        if (lo && flat(a.pos, lo) < 1.8) a.hopTo(new V(lo.x, lo.y, lo.z), { dur: 0.8, height: 0.1 }); else a.hopTo(new V(a.pos.x, -9, a.pos.z), { dur: 1.1, height: 0, then: () => out(a) }); return;
      }
      crack(here);
      const near = s.tiles.filter(t => t.L === here.L && fresh(t) && t !== here && flat(t, here) < 2.2 && !G.actors.some(o => o !== a && !o.finished && flat(o.pos, t) < 0.8 && Math.abs(o.pos.y - t.y) < 1));
      const free = t => s.tiles.filter(n => n.L === t.L && fresh(n) && n !== t && flat(n, t) < 2.2).length;
      if (near.length) { const t = Math.random() < 0.6 ? near.sort((p, q) => free(q) - free(p))[0] : pick(near); a.hopTo(new V(t.x, t.y, t.z)); }
      a.cool = 0.25 + Math.random() * (0.45 + 0.1 * G.ease);
    });
    await G.until(() => G.actors.filter(a => !a.finished).length <= 1, 90);
    G.actors.forEach(a => { if (!a.finished) { score[a.id] = 9; a.cheer = 4; } }); return score;
  },
};

/* ---------------------------------------------------------------- */
const sumo = {
  key: 'sumo', name: 'Stump Sumo', how: 'Slap gorillas off the edge. The floor shrinks.',
  build() {
    srand(67); const s = new Stage({ top: 0xb8243a, bottom: 0xffd86a, fog: 0xf0a860, sun: 0xffe8c0, cloud: 0xfff0c8, killY: -7, fogNear: 24, fogFar: 95 }); s.sea(-8, 0xc8502a); s.isles(7, 52, [0xb8763a, 0x7a3a3a]); s.volcano(-44, -56, 42);
    tileField(s, [0], () => [0xffe0a0, 0xf0b060, 0xd88848]); s.cyl(0, -4.5, 0, 2.6, 8.4, C.bark, { sides: 10, topScale: 1.1 });
    for (const [r, y] of [[10.4, -1.4]]) { s.crowd(r, .2, 1.4, 4, y); s.crowd(r, 1.75, 2.95, 4, y, C.yellow); s.crowd(r, 3.3, 4.5, 4, y, C.teal); s.crowd(r, 4.9, 6.1, 4, y, C.violet); }
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; s.cyl(Math.cos(a) * 8.4, -2, Math.sin(a) * 8.4, .35, 8, C.coral, { sides: 8, solid: false }); s.torch(Math.cos(a) * 8.4, Math.sin(a) * 8.4, .6, 2); s.lights([Math.cos(a) * 8.4, 2.4, Math.sin(a) * 8.4], [Math.cos(a + TAU / 8) * 8.4, 2.4, Math.sin(a + TAU / 8) * 8.4], 9, .5); }
    s.balloons(3, 24); s.beams([[-8, -8, C.yellow], [8, 8, C.coral]], -2); s.shoves = true; ringSpawns(s, 3.6); perch(s, 0, 3.4, 9.6); return s.finish();
  },
  async run(G, s) {
    const score = [0, 0, 0, 0], { crack, fresh, solid, under } = tileRules(s, 2.2), out = knockedOut(G, score); let clock = 0, ring = 3; G.goal('Knock them off');
    s.updaters.push(dt => {
      if (!G.running) return; clock += dt; if (ring > 0 && clock > [0, 52, 34, 16][ring]) { s.tiles.filter(t => t.ring === ring).forEach(crack); ring--; G.snd('boom'); G.show('The edge is falling!', '', 1.2, '#ff7a4a'); }
      for (const a of G.actors) if (!a.finished && a.pos.y < s.killY + (a.human ? 0 : .5)) out(a);
    });
    G.cpus(a => a.think = () => {
      if (a.finished) return; if (!under(a.pos)) { a.hopTo(new V(a.pos.x, -9, a.pos.z), { dur: 1.1, height: 0, then: () => out(a) }); return; }
      const foe = G.actors.filter(o => o !== a && !o.finished).sort((p, q) => a.pos.distanceTo(p.pos) - a.pos.distanceTo(q.pos))[0], safe = s.tiles.filter(fresh), edge = under(a.pos) && !fresh(under(a.pos)); a.cool = 0.25 + Math.random() * 0.6; if (!foe) return;
      if (!edge && flat(a.pos, foe.pos) < 1.5) { a.turnTo(foe.pos); a.cheer = 0.25; G.shove(foe, new V(foe.pos.x - a.pos.x, 0, foe.pos.z - a.pos.z).normalize(), 3.6, a); a.cool = 0.7 + Math.random() * 0.7; return; }
      const aim = edge || Math.random() < .3 ? { x: 0, z: 0 } : foe.pos, t = safe.filter(q => flat(q, a.pos) < 2.6).sort((p, q) => flat(p, aim) - flat(q, aim))[0]; if (t) a.hopTo(new V(t.x + (Math.random() - .5) * .5, t.y, t.z + (Math.random() - .5) * .5));
    });
    await G.until(() => G.actors.filter(a => !a.finished).length <= 1, 75); G.actors.forEach(a => { if (!a.finished) { score[a.id] = 9; a.cheer = 4; } }); return score;
  },
};

/* ---------------------------------------------------------------- */
const peel = {
  key: 'peel', name: 'Peel Panic', how: 'Throw banana peels. Every splat scores 1.\nHeadset: hold trigger, swing, let go. Screen: Q or Throw.',
  build(G) { return coconut.build(G, true); },
  async run(G, s) {
    const score = G.live = [0, 0, 0, 0]; G.goal('Splat everyone');
    s.onSplat = (by, hit) => { if (!G.running || by === hit) return; score[by.id]++; G.sndTo(by, 'banana'); G.buzzTo(by, .6, 60); };
    G.cpus(a => a.think = () => {
      a.cool = 0.35 + Math.random() * 0.5; const foe = pick(G.actors.filter(o => o !== a)), d = flat(a.pos, foe.pos);
      if (Math.random() < 0.5 && d < 8) { a.turnTo(foe.pos); a.cheer = 0.2; const T = 0.25 + d * 0.085, miss = 0.25 + G.ease * 0.22, e = () => (Math.random() - .5) * miss * 2, o = a.pos.clone().setY(a.pos.y + 0.95); G.lob(a, o, new V((foe.pos.x + e() - o.x) / T, (foe.pos.y + 0.5 - o.y) / T + 4.9 * T, (foe.pos.z + e() - o.z) / T)); a.cool += 0.5; return; }
      const g = Math.random() * TAU; boundTo(G, a, a.pos.x * .8 + Math.cos(g) * 2.4, a.pos.z * .8 + Math.sin(g) * 2.4, a.pos.y + .5, 2.4);
    });
    await G.countdown(45); return score;
  },
};

export const MINIGAMES = [frenzy, lava, coconut, drums, crumble, sumo, peel];
export const PRIZES = [10, 6, 3, 1];
export const buildGame = (G, key) => { const s = MINIGAMES.find(d => d.key === key).build(G); s.key = key; s.respawn = () => [s.spawns[G.me], s.yaws[G.me]]; return s; };

export async function playMinigame(G, def, practice, teams = null) {
  const s = buildGame(G, def.key);
  await G.fadeOut(); G.live = null; G.goal(''); G.cpuInit = null; G.setStage(s); G.mode('game');
  G.actors.forEach((a, i) => { a.stopThinking(); a.cheer = 0; a.finished = false; G.tp(a, s.spawns[i], s.yaws[i]); });
  const side = a => (teams ? (teams[0].includes(a) ? 0 : 1) : a.id); G.actors.forEach(a => a.team(teams ? [0xff3b3b, 0x2f8bff][side(a)] : null));
  G.say(G.cpu(), pick(['You are going DOWN!', 'I have trained for this in the shower.', 'Easiest bananas of my life.', 'My palms are SO sweaty.']), pick(['angry', 'smug', 'shock']), 3.5);
  G.fadeIn(); G.actors.forEach((a, i) => G.setPen(a, s.spawns[i], ['crumble', 'sumo'].includes(def.key) ? 0.9 : 1.3)); G.show(def.name, def.how + (teams ? '\nRed ring against blue ring. Best team average wins.' : ''), 5);
  await G.wait(def.key === 'peel' ? 6 : 5);
  for (const n of [3, 2, 1]) { G.show(String(n), '', 1); G.snd('tick'); await G.wait(0.8); }
  G.show('Go!', '', 0.7); G.snd('tick', true); G.actors.forEach(a => G.setPen(a, null)); G.running = true;
  let score = await def.run(G, s);
  G.running = false; G.cpuInit = null; G.timer(null); G.goal(''); G.actors.forEach(a => { a.think = null; }); G.snd('fanfare');
  if (teams) { // survival points become places so one runaway score cannot decide it
    const pts = ['frenzy', 'drums', 'peel'].includes(def.key) ? score : score.map(v => score.filter(x => x < v).length), avg = teams.map(t => t.reduce((q, a) => q + pts[a.id], 0) / t.length); score = G.actors.map(a => avg[side(a)]); }
  const rank = G.actors.map(a => 1 + score.filter(x => x > score[a.id]).length), order = [...G.actors].sort((a, b) => rank[a.id] - rank[b.id]), won = order.filter(a => rank[a.id] === 1);
  const prize = a => (teams ? (rank[a.id] === 1 ? (teams[side(a)].length === 1 ? 15 : 10) : 0) : PRIZES[rank[a.id] - 1]);
  { const w = won.find(a => !a.human), l = [...order].reverse().find(a => !a.human); G.actors.forEach(a => G.mood(a, rank[a.id] === 1 ? 'happy' : pick(['sad', 'angry']), 5)); if (w || l) G.say(w || l, w ? pick(['WOOOOO! Did you SEE that?!', 'Too easy.', 'Bow before me!']) : pick(['The sun was in my eyes!', 'I let you have that one.', 'CHEATER!']), w ? 'happy' : pick(['angry', 'sad']), 4); }
  const table = order.map(a => `${rank[a.id]}. ${a.name}${practice ? '' : ` +${prize(a)}`}`).join('   '), people = won.filter(a => a.human);
  G.show(`${won.length < 4 ? won.map(a => a.name).join(' + ') : 'Everybody'} ${won.length > 1 && won.length < 4 ? 'win' : 'wins'}!`, table, 5, undefined, { not: people }); people.forEach(a => G.show('You win!', table, 5, undefined, { to: a }));
  won.forEach(a => { a.cheer = 5; if (!practice) a.wins++; }); if (!practice) G.actors.forEach(a => { a.bananas += prize(a); });
  await G.wait(5); G.live = null; G.mode('board'); return rank;
}
