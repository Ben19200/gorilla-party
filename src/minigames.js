import * as THREE from 'three';
import { Stage, C, rnd, srand, bananaGeometry, litMat } from './build.js';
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
  if (a.human) G.teleport(G.stage.perch, G.stage.perchYaw); else { a.stopThinking(); a.out = true; a.place(p, G.stage.perchYaw); }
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
    return s.finish();
  },
  async run(G, s) {
    const score = G.live = [0, 0, 0, 0], geo = [bananaGeometry(1.5), bananaGeometry(2.1, C.coral)], items = [];
    const spawn = b => {
      const free = s.spots.filter(p => !items.some(o => o !== b && o.live && o.at === p));
      b.at = pick(free); b.val = Math.random() < 0.18 ? 3 : 1; b.mesh.geometry = geo[b.val > 1 ? 1 : 0];
      b.pos.set(b.at.x, G.stage.world.ground(b.at.x, b.at.z, b.at.y + 0.4) ?? b.at.y, b.at.z); b.pos.y += 0.45; b.live = true; b.mesh.visible = true;
    };
    for (let i = 0; i < 16; i++) { const b = { pos: new V(), mesh: s.mesh(geo[0], litMat), wait: 0, i }; items.push(b); spawn(b); }
    s.updaters.push((dt, t) => {
      for (const b of items) {
        if (!b.live) { if ((b.wait -= dt) < 0) spawn(b); continue; }
        b.mesh.position.copy(b.pos); b.mesh.position.y += Math.sin(t * 3 + b.i) * 0.06; b.mesh.rotation.y = t * 2 + b.i;
        for (const a of G.actors) {
          const c = a.pos, near = Math.hypot(c.x - b.pos.x, c.y + 0.45 - b.pos.y, c.z - b.pos.z) < 0.62 || a.hands.some(h => h.distanceTo(b.pos) < 0.32);
          if (near && G.running) { score[a.id] += b.val; b.live = false; b.mesh.visible = false; b.wait = 0.8 + Math.random() * 2; G.fx.burst(b.pos, 6, [C.yellow, C.cream]); if (a.human) { G.audio.banana(); G.buzz(0.4, 40); } break; }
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
    s.lava.add(crust); s.updaters.push((dt, t) => { crust.rotation.y = t * 0.03; });
    return s.finish();
  },
  async run(G, s) {
    const score = [0, 0, 0, 0]; let y = -2.5, t0 = 0, done = 0, places = 0; G.live = [0, 0, 0, 0]; G.goal('Follow the steps up');
    const end = (a, won) => {
      done++; if (won) { score[a.id] = 1000 - places++; a.cheer = 99; G.audio.fanfare(); if (a.human) G.ui.say('Made it!', 'Safe at the summit', 2.5); }
      else { score[a.id] = Math.max(0.1, a.pos.y); G.fx.burst(a.pos, 24, [0xff6a1a, 0xffc23a]); G.audio.splash(); if (a.human) { G.buzz(1, 200); G.ui.say('Toasted!', `You climbed ${Math.max(0, a.pos.y).toFixed(0)} metres`, 2.5, '#ff7a4a'); } sitOut(G, a); }
      a.finished = true;
    };
    G.actors.forEach(a => { a.finished = false; a.step = -1; });
    s.updaters.push(dt => {
      if (!G.running) return; t0 += dt; if (t0 > 7) y += (0.24 + (t0 - 7) * 0.0042) * dt; s.lava.position.y = y;
      for (const a of G.actors) { if (a.finished) continue; G.live[a.id] = Math.max(0, Math.round(a.pos.y)); if (a.pos.y > s.topY - 0.25 && Math.hypot(a.pos.x, a.pos.z) < 3.2) end(a, true); else if (a.pos.y < y - 0.05) end(a, false); }
    });
    G.cpus(a => {
      const pace = 0.55 + Math.random() * 0.5;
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
  build() {
    srand(37); const s = new Stage({ top: 0x184a7a, bottom: 0xffa98a, fog: 0xe9a08c, sun: 0xffd2a8, killY: -0.7 });
    s.cyl(0, -1, 0, 10.5, 2, C.sand, { sides: 26, botScale: 0.9 }); s.sea(-0.9, 0x1b7f9c, 10.5); s.turf(10.5, [C.sand, 0xe8b872, 0xffe2a8], 0xd89a5a, 1); s.isles(6); s.crowd(12.2, .7, 2.6, 4, -.9); s.crowd(12.2, 3.5, 5.6, 4, -.9, C.violet); s.balloons(3, 30); for (let i = 0; i < 8; i++) s.torch(Math.cos(i * .785 + .2) * 9.7, Math.sin(i * .785 + .2) * 9.7, 1.6); for (let i = 0; i < 26; i++) { const a = rnd() * TAU, r = 2 + rnd() * 7; s._put(new THREE.ConeGeometry(.09, .05, 5).translate(Math.cos(a) * r, .03, Math.sin(a) * r), [C.coral, C.cream, C.pink][i % 3], {}); } s.bunting([-7.3, 5, 6], [7.8, 4.3, 5], 22, .9); s.bunting([-7.3, 5, 6], [7, 5.3, -7], 26, 1.2);
    for (let i = 0; i < 22; i++) { const a = i / 22 * TAU; s.box(Math.cos(a) * 10.2, 0.45, Math.sin(a) * 10.2, 0.35, 0.9 + (i % 3) * 0.2, 2.5, i % 2 ? C.bark : C.barkLight, { rot: { y: -a }, grab: true }); }
    for (const [x, z, r] of [[-4, 3, 1.1], [4.5, -2.5, 1.3], [3.5, 5.5, 0.9], [-5.5, -4, 1]]) { s.ball(x, 0.15, z, r, C.rock, { lump: 0.15, surface: 'stone', grab: true }); s.ball(x + r * 0.9, 0, z + 0.4, r * 0.55, C.rockDark, { lump: 0.2, surface: 'stone' }); }
    s.cyl(0, 0.35, 0, 1.6, 0.7, C.plank, { sides: 12, grab: true }); s.palm(0, 0, 4.6, 0.12); s.palm(-7.5, 6, 5, 0.2); s.palm(8, 5, 4.2, 0.2); s.palm(7, -7, 5.4, 0.22);
    ringSpawns(s, 6); perch(s, 12.5, 4.5, 0); s.lights([-7.3, 4.6, 6], [0, 4.2, 0]); s.lights([0, 4.2, 0], [7, 5, -7]); return s.finish();
  },
  async run(G, s) {
    const score = [0, 0, 0, 0]; let alive = [...G.actors], holder = null, last = null, safe = 0, fuse = 0;
    const nut = new THREE.Group(); s.group.add(nut);
    const shell = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 2), new THREE.MeshLambertMaterial({ color: 0x6b3f22 })); nut.add(shell);
    const spark = new THREE.Mesh(new THREE.IcosahedronGeometry(0.06, 0), new THREE.MeshBasicMaterial({ color: 0xffe25a })); spark.position.y = 0.24; nut.add(spark);
    const give = a => {
      last = holder; holder = a; safe = 0.9; if (!a.human) G.say(a, pick(['HOT HOT HOT!', 'Get it OFF me!', 'AAAAAH!']), 'shock', 1.6);
      if (a.human) { G.audio.bad(); G.buzz(0.9, 150); G.ui.say('You have it!', 'Tag somebody, quick', 1.4, '#ff7a4a'); } else if (last?.human) { G.audio.bonk(); G.ui.say('Passed!', `${a.name} has it now`, 1.2); }
    };
    let beep = 0;
    s.updaters.push((dt, t) => {
      nut.visible = !!holder; if (!holder) return;
      const c = holder.pos; nut.position.set(c.x, c.y + (holder.human ? 1.05 : 1.5), c.z);
      if (holder.human) { nut.position.x -= Math.sin(G.loco.yaw) * 0.7; nut.position.z -= Math.cos(G.loco.yaw) * 0.7; }
      nut.rotation.y = t * 3; const hot = Math.max(0, 1 - fuse / 13), pulse = Math.max(0, Math.sin(t * (6 + hot * 26)));
      shell.material.emissive.setRGB(pulse * (0.25 + hot * 0.75), pulse * 0.12, 0); spark.scale.setScalar(1 + Math.random()); nut.scale.setScalar(1 + pulse * hot * 0.25);
      if ((beep -= dt) < 0 && fuse < 6) { G.audio.tick(fuse < 2.5); beep = 0.18 + fuse * 0.09; }
      fuse -= dt; safe -= dt;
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
      const next = pick(alive); fuse = alive.some(a => a.human) ? 12 + Math.random() * 4 : 5; last = null; give(next); if (!next.human) G.ui.say(`${next.name} has the coconut`, 'Run!', 1.5);
      await G.until(() => fuse <= 0);
      const a = holder; holder = null; score[a.id] = place++; alive = alive.filter(o => o !== a);
      G.fx.burst(a.pos.clone().setY(a.pos.y + 0.8), 40, [0xffe25a, 0xff7a1a, 0x6b3f22]); G.audio.boom(); a.face.set('shock', 3); if (a.human) G.buzz(1, 350);
      G.ui.say(a.human ? 'Kaboom!' : `${a.name} is out`, a.human ? 'You are out. Enjoy the view.' : `${alive.length} left`, 1.8); sitOut(G, a); await G.wait(1.8);
    }
    score[alive[0].id] = place; alive[0].cheer = 4; return score;
  },
};

/* ---------------------------------------------------------------- */
const drums = {
  key: 'drums', name: 'Drum Bash', how: 'Slap the glowing drums. Pink ones score 3.',
  build() {
    srand(41); const s = new Stage({ top: 0x1a1040, bottom: 0x8d3f8f, fog: 0x5a2c6e, sun: 0xffc0e0, fogNear: 24, fogFar: 90, stars: 1, cloud: 0x7a4a9a, killY: -0.7 });
    s.cyl(0, -1, 0, 9, 2, 0x5b7f3a, { sides: 24, botScale: 0.9 }); s.sea(-0.9, 0x2b3f8c, 9); s.drums = []; s.turf(9, [0x4a7a3a, 0x3a5f3f, 0x6a8f3a], 0x7a4a9a, 1); s.flora(6, 8.6, 160, 50); s.isles(6, 60, [0x3a2f6a, 0x2a2250]); s.beams([[-7, -5.5, C.pink], [7, -5.5, C.teal], [-7, 5.5, C.yellow], [7, 5.5, C.violet], [0, -8.4, C.coral], [0, 8.4, C.blue]]); s.crowd(10.6, .3, 1.35, 4, -.9, C.violet); s.crowd(10.6, 1.8, 2.85, 4, -.9, C.pink); s.crowd(10.6, 3.45, 5.95, 4, -.9, C.teal); for (const [x, z] of [[-5.9, -5.9], [5.9, -5.9], [-5.9, 5.9], [5.9, 5.9]]) s.speaker(x, z, Math.atan2(-x, -z)); s.motes(50, 10, 7, 0xffe27a, .5, .04); { const n = 7, im = new THREE.InstancedMesh(new THREE.BoxGeometry(.72, .03, .72), new THREE.MeshBasicMaterial(), n * n), M = new THREE.Matrix4(), c = new THREE.Color(); im.position.y = .015; for (let i = 0; i < n * n; i++) { im.setMatrixAt(i, M.makeTranslation((i % n - 3) * .78, 0, (Math.floor(i / n) - 3) * .78)); im.setColorAt(i, c); } s.group.add(im); let k = -1; s.updaters.push((dt, t) => { const b = Math.floor(t * 2.5); if (b === k) return; k = b; for (let i = 0; i < n * n; i++) im.setColorAt(i, c.setHSL(((i % n + Math.floor(i / n) + b) * .13 + .75) % 1, .75, (i + b) % 2 ? .52 : .2)); im.instanceColor.needsUpdate = true; }); }
    for (let i = 0; i < 9; i++) {
      const a = i / 8 * TAU, r = i === 8 ? 0 : 4.8, h = 0.55 + (i % 3) * 0.22, x = Math.cos(a) * r, z = Math.sin(a) * r;
      s.cyl(x, h / 2, z, 0.72, h, C.coral, { sides: 16, topScale: 1, botScale: 0.78 });
      for (let k = 0; k < 8; k++) { const b = k / 8 * TAU; s.box(x + Math.cos(b) * 0.68, h * 0.5, z + Math.sin(b) * 0.68, 0.05, h * 0.9, 0.05, C.cream, { solid: false }); }
      const skin = s.mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.09, 20), new THREE.MeshBasicMaterial({ color: 0x9a8c74 }), x, h, z);
      s.drums.push({ i, top: new V(x, h + 0.045, z), skin, lit: 0, kick: 0 });
    }
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.3; s.tree(Math.cos(a) * 7.9, Math.sin(a) * 7.9, 3.6 + rnd(), 0, { r: 0.3, crown: 0.75 }); }
    for (let i = 0; i < 6; i++) { const p = k => [Math.cos(k / 6 * TAU + 0.3) * 7.6, 3.6, Math.sin(k / 6 * TAU + 0.3) * 7.6]; s.lights(p(i), p(i + 1), 11, 0.6); }
    ringSpawns(s, 2.6); return s.finish();
  },
  async run(G, s) {
    const score = G.live = [0, 0, 0, 0];
    const light = d => { d.lit = Math.random() < 0.22 ? 3 : 1; d.age = 0; };
    const next = () => light(pick(s.drums.filter(d => !d.lit && d.kick <= 0)));
    const bash = (d, a) => {
      if (!d.lit || !G.running) return; score[a.id] += d.lit; G.fx.burst(d.top, 14, d.lit > 1 ? [C.pink, C.cream] : [C.yellow, C.cream]); d.lit = 0; d.kick = 0.5; G.audio.drum(d.i);
      if (a.human) { G.buzz(0.8, 60); G.audio.banana(); } next();
    };
    for (const d of s.drums) s.targets.push({ pos: d.top, assist: true, test: p => flat(p, d.top) < 0.82 && Math.abs(p.y - d.top.y) < 0.2, hit: () => { G.audio.drum(d.i); d.kick = Math.max(d.kick, 0.15); bash(d, G.player); } });
    next(); next();
    s.updaters.push((dt, t) => { for (const d of s.drums) { d.kick -= dt; d.age += dt; const m = d.skin.material.color; if (d.lit) m.set(d.lit > 1 ? C.pink : C.yellow).multiplyScalar(0.85 + 0.15 * Math.sin(t * 9)); else m.set(0x9a8c74); d.skin.scale.setScalar(d.kick > 0 ? 1 + d.kick * 0.25 : 1);
      if (d.lit && G.running && flat(G.player.pos, d.top) < 0.75 && Math.abs(G.player.pos.y - d.top.y) < 0.12) bash(d, G.player); } });
    G.cpus(a => a.think = () => {
      const lit = s.drums.filter(d => d.lit && d.age > 0.45).sort((p, q) => flat(a.pos, p.top) - flat(a.pos, q.top)), d = Math.random() < 0.75 ? lit[0] : pick(lit); a.cool = 0.3 + Math.random() * 0.5; if (!d) return;
      const f = flat(a.pos, d.top), off = a.id * 2.1, to = d.top.clone().add(new V(Math.cos(off) * 0.3, 0, Math.sin(off) * 0.3));
      if (f > 3) { boundTo(G, a, to.x, to.z, to.y, 2.6); a.cool *= 0.6; } else a.hopTo(to, { then: () => bash(d, a) });
    });
    await G.countdown(40); return score;
  },
};

/* ---------------------------------------------------------------- */
const crumble = {
  key: 'crumble', name: 'Crumble Canopy', how: 'Leaves drop once you touch them. Do not fall.',
  build() {
    srand(53); const s = new Stage({ top: 0x0d6f8f, bottom: 0xf4f0b0, fog: 0xcfe6b0, fogNear: 22, fogFar: 80, killY: -8 }); s.sea(-9, 0x2a9a8a); s.motes(80, 14, 10, 0xfff3a0, .5, .045, -4); s.balloons(4, 20); s.isles(8, 48); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 2.5; s.cyl(Math.cos(a) * 24, 2, Math.sin(a) * 24, 5, 24, 0x7a8a6a, { sides: 8, solid: false, jitter: .15 }); s.ball(Math.cos(a) * 24, 14, Math.sin(a) * 24, 5.5, C.leafLight, { lump: .3, squash: .4, solid: false }); s.falls(Math.cos(a) * 18.8, 2, Math.sin(a) * 18.8, 3.6, 23, Math.PI / 2 - a + Math.PI); } for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + .5, r = 10.5, h = 2 + rnd() * 2.5, c = [C.pink, C.yellow, C.violet, C.coral][i % 4], x = Math.cos(a) * r, z = Math.sin(a) * r; s.cyl(x, h / 2 - 5, z, .13, h + 10, 0x4d9a35, { sides: 6, solid: false }); for (let k = 0; k < 8; k++) { const b = k / 8 * TAU; s._put(new THREE.SphereGeometry(.75, 8, 6).scale(1, .22, .5).rotateZ(.35).translate(.85, 0, 0).rotateY(b).translate(x, h, z), c, {}); } s.ball(x, h + .1, z, .45, C.yellow, { squash: .6, solid: false }); }
    const R = 1.15, cells = []; s.tiles = [];
    for (let q = -3; q <= 3; q++) for (let r = -3; r <= 3; r++) if (Math.abs(q + r) <= 3) cells.push([q, r]);
    const geo = new THREE.CylinderGeometry(R * 0.96, R * 0.75, 0.35, 6), mesh = s.im = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ flatShading: true }), cells.length * 2);
    mesh.frustumCulled = false; const c = new THREE.Color(), m = new THREE.Matrix4();
    for (const [L, y] of [[0, 0], [1, -4]]) for (const [q, r] of cells) {
      const x = R * Math.sqrt(3) * (q + r / 2), z = R * 1.5 * r, i = s.tiles.length;
      const col = s.cyl(x, y - 0.175, z, R * 0.92, 0.35, 0, { surface: 'leaf', grab: true, sides: 3 }); s.lit.pop();
      c.set((L ? [C.yellow, 0xffa53a, C.coral] : [C.leafLight, C.leaf, 0x9ccf45])[((q - r) % 3 + 3) % 3]); s.tiles.push({ i, L, q, r, x, y, z, col, t: 0, state: 0, base: c.clone() }); mesh.setMatrixAt(i, m.makeTranslation(x, y - 0.175, z)); mesh.setColorAt(i, c);
    }
    s.group.add(mesh);
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + 0.2, r = 13 + rnd() * 5; s.cyl(Math.cos(a) * r, 0, Math.sin(a) * r, 0.9, 20, C.bark, { sides: 8, solid: false }); s.ball(Math.cos(a) * r, 8 + rnd() * 3, Math.sin(a) * r, 4.5, i % 2 ? C.leaf : C.leafDark, { lump: 0.25, squash: 0.7, solid: false }); }
    ringSpawns(s, 3.9); perch(s, 0, 3, 9.5); return s.finish();
  },
  async run(G, s) {
    const score = [0, 0, 0, 0], m = new THREE.Matrix4(), c = new THREE.Color(), white = new THREE.Color(0xffffff); let place = 1, clock = 0, rot = 0;
    const under = p => s.tiles.find(t => t.state < 2 && p.y > t.y - 0.3 && p.y < t.y + 0.9 && Math.hypot(p.x - t.x, p.z - t.z) < 1.08);
    const crack = t => { if (t && !t.state) { t.state = 1; t.t = 0; } };
    const out = a => { score[a.id] = place++; a.finished = true; G.audio.splash(); if (a.human) { G.buzz(1, 200); G.ui.say('Splash!', 'You are out', 2, '#ff7a4a'); } else { G.ui.say(`${a.name} fell`, '', 1.2); a.face.set('shock', 3); } sitOut(G, a); };
    G.actors.forEach(a => { a.finished = false; }); G.goal('Keep moving');
    s.onFall = () => { if (!G.player.finished) out(G.player); return true; };
    s.updaters.push(dt => {
      if (!G.running) return; clock += dt;
      if (clock > 22 && (rot -= dt) < 0) { rot = Math.max(0.12, 1 - clock * 0.014); crack(pick(s.tiles)); }
      if (!G.player.finished && G.loco.world === s.world) { crack(under(G.player.pos)); G.loco.hands.forEach(h => h.touching && crack(under(h.last))); }
      for (const t of s.tiles) {
        if (!t.state || t.state > 2) continue; t.t += dt;
        if (t.state === 1) { m.makeTranslation(t.x + Math.sin(t.t * 60) * 0.025, t.y - 0.175 - t.t * 0.06, t.z); s.im.setColorAt(t.i, c.copy(t.base).lerp(white, 0.35 + 0.3 * Math.sin(t.t * 25))); if (t.t > 0.95) { t.state = 2; t.t = 0; t.col.enabled = false; } }
        else { m.makeRotationX(t.t * 2).setPosition(t.x, t.y - 0.2 - 5 * t.t * t.t, t.z); if (t.t > 1.6) { t.state = 3; m.makeScale(0, 0, 0); } }
        s.im.setMatrixAt(t.i, m);
      }
      s.im.instanceMatrix.needsUpdate = s.im.instanceColor.needsUpdate = true;
    });
    G.cpus(a => a.think = () => {
      if (a.finished) return; const here = under(a.pos);
      if (!here) { // nothing below: drop to the next layer, or out
        const lo = s.tiles.filter(t => t.L && t.state < 2 && a.pos.y > t.y + 1).sort((p, q) => flat(a.pos, p) - flat(a.pos, q))[0];
        if (lo && flat(a.pos, lo) < 1.8) a.hopTo(new V(lo.x, lo.y, lo.z), { dur: 0.8, height: 0.1 }); else a.hopTo(new V(a.pos.x, -9, a.pos.z), { dur: 1.1, height: 0, then: () => out(a) }); return;
      }
      crack(here);
      const near = s.tiles.filter(t => t.L === here.L && t.state === 0 && t !== here && flat(t, here) < 2.2 && !G.actors.some(o => o !== a && !o.finished && flat(o.pos, t) < 0.8 && Math.abs(o.pos.y - t.y) < 1));
      const free = t => s.tiles.filter(n => n.L === t.L && !n.state && n !== t && flat(n, t) < 2.2).length;
      if (near.length) { const t = Math.random() < 0.6 ? near.sort((p, q) => free(q) - free(p))[0] : pick(near); a.hopTo(new V(t.x, t.y, t.z)); }
      a.cool = 0.25 + Math.random() * (0.45 + 0.1 * G.ease);
    });
    await G.until(() => G.actors.filter(a => !a.finished).length <= 1, 90);
    G.actors.forEach(a => { if (!a.finished) { score[a.id] = 9; a.cheer = 4; } }); return score;
  },
};

export const MINIGAMES = [frenzy, lava, coconut, drums, crumble];
export const PRIZES = [10, 6, 3, 1];

export async function playMinigame(G, def, practice, teams = null) {
  const s = def.build();
  await G.fadeOut(); G.live = null; G.goal(''); G.setStage(s); G.audio.mode = 'game'; s.respawn = () => [s.spawns[0], s.yaws[0]];
  G.actors.forEach((a, i) => { a.stopThinking(); a.cheer = 0; if (a.human) G.teleport(s.spawns[i], s.yaws[i]); else a.place(s.spawns[i], s.yaws[i]); });
  const side = a => (teams ? (teams[0].includes(a) ? 0 : 1) : a.id); G.actors.forEach(a => a.team(teams ? [0xff3b3b, 0x2f8bff][side(a)] : null));
  { const o = G.actors[1 + Math.floor(Math.random() * 3)]; G.say(o, pick(['You are going DOWN!', 'I have trained for this in the shower.', 'Easiest bananas of my life.', 'My palms are SO sweaty.']), pick(['angry', 'smug', 'shock']), 3.5); }
  G.fadeIn(); G.pen = { p: s.spawns[0], r: def.key === 'crumble' ? 0.9 : 1.3 }; G.ui.say(def.name, def.how + (teams ? '\nRed ring against blue ring. Best team average wins.' : ''), 5);
  await G.wait(5);
  for (const n of [3, 2, 1]) { G.ui.say(String(n), '', 1); G.audio.tick(); await G.wait(0.8); }
  G.ui.say('Go!', '', 0.7); G.audio.tick(true); G.pen = null; G.running = true;
  let score = await def.run(G, s);
  G.running = false; G.timer(null); G.goal(''); G.actors.forEach(a => { a.think = null; }); G.audio.fanfare();
  if (teams) { // survival points become places so one runaway score cannot decide it
    const pts = ['frenzy', 'drums'].includes(def.key) ? score : score.map(v => score.filter(x => x < v).length), avg = teams.map(t => t.reduce((q, a) => q + pts[a.id], 0) / t.length); score = G.actors.map(a => avg[side(a)]); }
  const prize = a => (teams ? (rank[a.id] === 1 ? (teams[side(a)].length === 1 ? 15 : 10) : 0) : PRIZES[rank[a.id] - 1]);
  const rank = G.actors.map(a => 1 + score.filter(x => x > score[a.id]).length), order = [...G.actors].sort((a, b) => rank[a.id] - rank[b.id]);
  { const w = order.find(a => !a.human && rank[a.id] === 1), l = [...order].reverse().find(a => !a.human); G.actors.forEach(a => a.face.set(rank[a.id] === 1 ? 'happy' : pick(['sad', 'angry']), 5)); G.say(w || l, w ? pick(['WOOOOO! Did you SEE that?!', 'Too easy.', 'Bow before me!']) : pick(['The sun was in my eyes!', 'I let you have that one.', 'CHEATER!']), w ? 'happy' : pick(['angry', 'sad']), 4); }
  G.ui.say(rank[0] === 1 ? 'You win!' : `${order[0].name} wins!`, order.map(a => `${rank[a.id]}. ${a.name}${practice ? '' : ` +${prize(a)}`}`).join('   '), 5);
  order.filter(a => rank[a.id] === 1).forEach(a => { a.cheer = 5; if (!practice) a.wins++; });
  if (!practice) G.actors.forEach(a => { a.bananas += prize(a); });
  await G.wait(5); G.live = null; G.audio.mode = 'board'; return rank;
}
