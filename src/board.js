import * as THREE from 'three';
import { Stage, toon, C, rnd, srand, bananaGeometry, litMat } from './build.js';
import { Panel } from './ui.js';
import { Computer } from './computer.js';
import { river, HALF } from './village.js';
import { MINIGAMES, playMinigame, buildGame } from './minigames.js';
const V = THREE.Vector3, TAU = Math.PI * 2, N = 24, GOLD_COST = 20;
// Blue, Red, Vine thief, ? lucky, Mushroom (roll again), ! chance time, King Croc
const KINDS = 'BBRMBVB?RBBKB!RB?BMRBVB?';
const LOOK = { B: 0x3a7bf0, R: 0xf0453a, V: 0x43b849, '?': 0xffa81f, M: 0x9a5be0, '!': 0xff6fc0, K: 0x7a1530 };
const pick = a => a[Math.floor(Math.random() * a.length)];

const look = (x, z) => Math.atan2(-x, -z);
// A glossy arcade cap with a dished top. The shine is worked out from the view, so it slides as you move your head
const CAP = new THREE.LatheGeometry([[0, -.085], [.3, -.072], [.6, -.038], [.8, -.008], [.88, 0], [.95, -.012], [.99, -.05], [1, -.1], [1, -.42]].map(([x, y]) => new THREE.Vector2(x, y)).reverse(), 28);
const gloss = color => new THREE.ShaderMaterial({ uniforms: { c: { value: new THREE.Color(color) } },
  vertexShader: 'varying vec3 n, w; void main() { vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; n = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * p; }',
  fragmentShader: `uniform vec3 c; varying vec3 n, w; void main() { vec3 N = normalize(n), V = normalize(cameraPosition - w), R = reflect(-V, N), L = normalize(vec3(.45, .8, .4));
    float d = .62 + .5 * smoothstep(-.1, .9, dot(N, L)), f = pow(1. - max(dot(N, V), 0.), 4.), a = atan(R.x, R.z);
    float lamp = smoothstep(.22, .5, R.y) * (1. - smoothstep(.62, .84, R.y)) * smoothstep(.1, .8, sin(a * 2. + .6)); float spot = smoothstep(.955, .985, dot(R, L));
    gl_FragColor = vec4(c * d + vec3(1.) * (lamp * .6 + spot * .6 + f * .3 * smoothstep(-.1, .4, R.y)), 1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }` });
const STONE = 0x4a4240;
function cap(s, x, z, r, h, color) { // charcoal base, dark groove, cap
  s.cyl(x, h / 2, z, r * 1.42, h, STONE, { sides: 16, botScale: 1.05, surface: 'stone' }); s.cyl(x, h + r * .05, z, r * 1.33, r * .1, 0x5a504d, { sides: 16, solid: false }); s.cyl(x, h + r * .105, z, r * 1.07, .012, 0x120e10, { sides: 20, solid: false });
  const m = s.mesh(CAP, gloss(color), x, 0, z), top = h + r * .42; m.scale.setScalar(r); let k = 0; s.updaters.push(dt => { k = Math.max(0, k - dt * 4); m.position.y = top - k * r * .28; }); return { m, top, push: () => { k = 1; }, paint: c => m.material.uniforms.c.value.set(c) };
}
export function button(s, x, z, color, label, id, o = {}) {
  const b = cap(s, x, z, .29, .38, color), p = new Panel(o.w || 0.95, 0.3, 512); p.draw([{ t: label, size: 96 }], { pad: 20 }); p.mesh.position.set(x, 1.12, z); p.mesh.rotation.y = o.yaw || 0; s.group.add(p.mesh);
  s.targets.push({ id, pos: new V(x, b.top, z), r: 0.32, assist: true, fx: b.push }); return { paint: b.paint, panel: p };
}
const CAPS = [0xffd60a, 0xf23a1c, 0x0a8f3c, 0xc21cf0, 0x35e01e, 0x1566d8, 0xff6f9c, 0xf4f4f6, 0xe01458, 0x6412d8];

export function buildLobby(G) {
  srand(5); const s = new Stage({ top: 0x2f8fe0, bottom: 0xd8f4ff, fog: 0xc4ecd0, fogNear: 40, fogFar: 120, killY: -3 }), BR = -3.4, over = river(BR) - 3;
  s.valley([[0, -1, BR, -5], [BR, -5, BR, over], [BR, over, 1.5, over - .6], [BR, over, -7.2, -9.8], [4, -1.5, 9, -3.6], [-4, .5, -8, -.6], [1.5, over - .6, 8.2, -12.4]]); s.woods(); s.bridge(BR); s.hill(1.5, -14.3); s.raft(4.2);
  s.cyl(0, 0.015, 0, 4.5, 0.03, 0xe8b872, { sides: 26 }); s.cyl(0, 0.02, 0, 4.2, 0.04, C.sand, { sides: 26 });
  const free = (x, z) => Math.abs(z - river(x)) > HALF + .3 && Math.hypot(x - 1.5, z + 14.3) > 4.8; s.flora(4.9, 17, 420, 130, free);
  s.shellHut(-8.6, -2.2, 1.15); s.gadgetShop(-8, -12, .55); s.stiltHouse(8.4, -15.2, -.5); s.crookedHouse(10, -4.6, -1.05); s.balloons(3, 34);
  for (const [x, z, k] of [[-13.5, -4.5, 1.2], [-12.5, 2, 1.1], [-14.5, -10, 1.3], [-3.6, -15.8, 1.2], [5.4, -12.6, .9], [13.6, -8.6, 1.2], [14, -1, 1.25], [12.2, 5, 1.1], [-10.4, 7.6, 1.25], [-4.5, 11.5, 1.2], [11, 11, 1.3], [-12.6, -15, 1.1]]) if (free(x, z)) s.puff(x, z, k);
  [[-6.4, 4.8, 2.3], [9.4, .6, 1.9], [-5.6, -10.6, 1.4], [5.9, -11, 1.6], [1.8, 10.4, 2], [-11.2, -6, 1.3]].forEach(([x, z, k], i) => s.shroom(x, z, k, [C.coral, C.violet, C.teal, C.pink][i % 4])); for (const [x, z] of [[-2.1, -5.2], [2.1, -5.2], [-5.2, 3.4], [5.2, 3.6], [-0.6, 5.2], [1.6, 4.9]]) s.torch(x, z, 1.5);
  // the gate to the bridge
  for (const x of [-1.35, 1.35]) s.cyl(BR + x, 1.35, -5.55, 0.14, 2.7, C.bark, { sides: 8, grab: true }); s.cyl(BR, 2.72, -5.55, 0.13, 3.2, C.barkLight, { sides: 8, rot: { z: Math.PI / 2 }, grab: true });
  const sign = new Panel(2.7, .82, 1024); sign.draw([{ t: 'Gorilla Party', size: 170, color: '#ffc91f' }], { edge: '#ff5a4e' }); sign.mesh.position.set(BR, 2.2, -5.45); s.group.add(sign.mesh);
  if (!G.bare) { // the headset app takes the scenery alone and adds its own buttons
  const start = cap(s, 0, -3.6, .66, .5, 0xe8121c);
  const go = new Panel(1.9, 0.36, 512); go.draw([{ t: 'Slap to start', size: 66 }]); go.mesh.position.set(0, 1.5, -3.75); s.group.add(go.mesh);
  s.key = 'lobby'; s.throws = true; s.st = { rounds: 5 }; s.targets.push({ id: 'go', pos: new V(0, 0.8, -3.6), assist: true, test: p => Math.hypot(p.x, p.z + 3.6) < 0.92 && Math.abs(p.y - 0.77) < 0.2, fx: () => { start.push(); G.audio.drum(2); } });
  const rs = [3, 5, 8].map((n, i) => { const [x, z] = [[-3.9, 1.1], [-3.5, 2.2], [-2.7, 3.1]][i], b = button(s, x, z, C.teal, `${n} rounds`, 'r' + n, { yaw: look(x, z) }); b.n = n; return b; });
  let drawn = 0;
  s.updaters.push(() => { if (s.st.rounds === drawn) return; drawn = s.st.rounds; rs.forEach(b => { const on = b.n === s.st.rounds, c = on ? 0x12c8b0 : 0x15120f; b.paint(c); b.panel.draw([{ t: `${b.n} rounds`, size: 96, color: on ? '#ffc91f' : '#fff1cf' }], { pad: 20 }); }); });
  MINIGAMES.forEach((d, i) => { const a = -0.95 + i * 0.235, x = Math.cos(a) * 4.3, z = Math.sin(a) * 4.3; button(s, x, z, CAPS[i % CAPS.length], d.name, 'mg:' + d.key, { yaw: look(x, z), w: 0.98 }); });
  s.computer = new Computer(G, s, -3.9, -1.5, look(-3.9, -1.5));
  const how = new Panel(2.9, 2.0, 1024); how.mesh.position.set(1.2, 1.75, 4.9); how.mesh.rotation.y = Math.PI + 0.24; s.group.add(how.mesh);
  const tips = vr => how.draw([{ t: 'How to move', size: 100, color: '#ffc91f' }, ...(vr ? ['Your legs do nothing. Push off with your hands.', 'Pull the ground back to run. Shove down hard to jump.', 'Squeeze grip to hang from wood and leaves.', 'Hold trigger to grab a peel, let go to throw it.', 'A B X Y make faces. Poke Menu on your left wrist.'] : ['W A S D to run, mouse to look.', 'Space jumps. Hold it by a wall or tree to climb.', 'Click to slap. Q throws a peel. 1 to 4 make faces.', 'The computer on your left has online play and settings.']).map(t => ({ t, size: 62 }))]);
  s.updaters.push(() => tips(G.vr)); s.box(1.2, 0.4, 4.96, 0.2, 0.8, 0.2, C.bark, { solid: false });
  }
  // climbing corner
  s.tree(6.4, 7.4, 4.6); s.tree(-7.5, 7.5, 5); [[8.6, 6.6, .5], [9, 8.6, 1.05], [7.4, 10, 1.6], [5, 10.2, 2.2]].forEach(([x, z, y]) => s.cyl(x, y, z, .75, .3, C.plank, { sides: 9, grab: true }));
  s.ball(-9.8, 0, 3.6, 1.2, C.rock, { lump: .2, surface: 'stone', grab: true }); s.ball(-1.5, -.1, -10.6, .8, C.rockDark, { lump: .2, surface: 'stone', grab: true }); s.lights([BR + 1.35, 2.7, -5.5], [9.6, 3.6, -5.6], 18, .7); s.lights([BR - 1.35, 2.7, -5.5], [-9.1, 3.3, .2], 12, .6);
  s.spawns = [new V(0, 0.04, 0.6), new V(-1.7, 0.01, -4.4), new V(1.7, 0.01, -4.4), new V(1.9, 0.04, 1)]; s.yaws = [0, Math.PI - 0.3, Math.PI + 0.3, Math.PI + 0.8]; s.respawn = () => [s.spawns[G.me], s.yaws[G.me]]; return s.finish();
}

function buildBoard(G) {
  srand(97); const s = new Stage({ top: 0x1a8fc0, bottom: 0xffeec0, fog: 0xffeabc, fogNear: 40, fogFar: 130, killY: -0.7 });
  s.cyl(0, -1, 0, 24, 2, C.grass, { sides: 36, botScale: 0.92 }); s.sea(-0.9, C.sea, 24); s.tiles = []; s.turf(24, undefined, C.sand, 2.4);
  for (let i = 0; i < N; i++) {
    const a = -i / N * TAU + Math.PI / 2, r = 15 + 2.4 * Math.sin(a * 3), h = 0.4 + 0.65 * (1 + Math.sin(a * 2 + 0.6)), x = Math.cos(a) * r, z = Math.sin(a) * r, col = LOOK[KINDS[i]];
    s.cyl(x, h / 2 - 0.1, z, 1.25, h, i % 2 ? C.rock : C.barkLight, { sides: 12, botScale: 1.18 }); s.cyl(x, h - 0.12, z, 1.42, 0.24, C.cream, { sides: 20, grab: true }); s.cyl(x, h + 0.005, z, 1.2, 0.03, col, { sides: 20, solid: false, glow: true, jitter: 0.02 }); s.cyl(x, h + 0.012, z, 0.85, 0.03, new THREE.Color(col).lerp(new THREE.Color(0xffffff), 0.25).getHex(), { sides: 20, solid: false, glow: true, jitter: 0 });
    const y = h + 0.03, w = 0xffffff, ic = (g, dx = 0, dz = 0) => { g.translate(x + dx, y, z + dz); s._put(g, w, { glow: true, jitter: 0 }); };
    const k = KINDS[i], bar = (l, b, rot = 0) => new THREE.BoxGeometry(l, 0.02, b).rotateY(rot);
    if (k === 'B') { ic(bar(0.75, 0.2)); ic(bar(0.2, 0.75)); } else if (k === 'R') ic(bar(0.75, 0.2)); else if (k === 'V') { ic(bar(0.7, 0.16, 0.8), 0, 0); ic(bar(0.35, 0.16, -0.2), 0.12, -0.26); ic(bar(0.35, 0.16, 1.8), 0.3, -0.06); } else if (k === 'M') { ic(new THREE.CircleGeometry(.36, 14, 0, Math.PI).rotateX(-Math.PI / 2), 0, -.02); ic(bar(.24, .3), 0, .17); } else if (k === '!') { ic(bar(.17, .5), 0, -.14); ic(bar(.17, .17), 0, .3); } else if (k === 'K') { for (let q = 0; q < 5; q++) { const g = new THREE.CircleGeometry(.13, 3).rotateZ(Math.PI / 2 * (q % 2 ? 1 : 3)).rotateX(-Math.PI / 2); ic(g, -.36 + q * .18, q % 2 ? .07 : -.07); } ic(bar(.95, .08), 0, -.26); ic(bar(.95, .08), 0, .26); } else { ic(new THREE.TorusGeometry(0.24, 0.07, 4, 14, 4.2).rotateZ(-1.2).rotateX(-Math.PI / 2), 0, -0.14); ic(bar(0.14, 0.2), 0, 0.2); ic(bar(0.15, 0.15), 0, 0.46); }
    s.tiles.push({ i, k, top: new V(x, h, z) });
  }
  for (let i = 0; i < N; i++) { // bulbs round every pad, and a stepping-stone path between them
    const a = s.tiles[i].top, b = s.tiles[(i + 1) % N].top, yaw = Math.atan2(-(b.x - a.x), -(b.z - a.z)); for (let k = 0; k < 10; k++) { const q = k / 10 * TAU; s.ball(a.x + Math.cos(q) * 1.43, a.y - .1, a.z + Math.sin(q) * 1.43, .075, [C.yellow, 0xffffff, LOOK[KINDS[i]]][k % 3], { glow: true, solid: false, detail: 0, jitter: 0 }); }
    for (let k = 1; k < 7; k++) { const t = k / 7; s.cyl(a.x + (b.x - a.x) * t + (rnd() - .5) * .3, .03, a.z + (b.z - a.z) * t, .34, .07, [0xe8c890, 0xd8b078, C.cream][k % 3], { sides: 7, solid: false }); }
    const ar = new THREE.Shape([[0, .5], [.34, 0], [.13, 0], [.13, -.4], [-.13, -.4], [-.13, 0], [-.34, 0]].map(p => new THREE.Vector2(...p))); s._put(new THREE.ShapeGeometry(ar).rotateX(-Math.PI / 2).scale(.62, 1, .62).rotateY(yaw).translate(a.x - Math.sin(yaw) * 1.02, a.y + .035, a.z - Math.cos(yaw) * 1.02), 0xffffff, { glow: true, jitter: 0 });
  }
  const clear = (x, z) => s.tiles.every(t => Math.hypot(t.top.x - x, t.top.z - z) > 1.7) && Math.hypot(x, z) > 4.6; s.flora(5, 22.5, 900, 220, clear);
  s.isles(9, 74); s.volcano(-52, -72, 46); s.wheel(-34, 14, 10, 1.2); s.ball(-34, -4, 14, 8, C.leaf, { squash: .55, lump: .2, solid: false }); s.balloons(5, 34); s.motes(70, 22, 8, 0xfff0a0, .4, .045);
  for (const [x, z, c] of [[7.5, 5.5, C.coral], [-7.5, 5.8, C.teal], [6.4, -7.2, C.pink], [-7, -6.6, C.yellow]]) s.stall(x, z, Math.atan2(x, z), c); s.statue(9.4, 0, 9); s.statue(-9.4, 0, 9);
  [[5.2, 9.6, 2.4], [-4.8, 10, 3], [9.8, -4.6, 2.1], [-10.2, 4.4, 2.6], [1.6, -10.4, 3.2], [19.6, 9, 2.6], [-19, -10.5, 3]].forEach(([x, z, k], i) => clear(x, z) && s.shroom(x, z, k, [C.coral, C.violet, C.pink, C.teal][i % 4])); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + .26; s.torch(Math.cos(a) * 19.4, Math.sin(a) * 19.4, 2); }
  s.crowd(25.2, .55, 1.1, 3, -.9); s.crowd(25.2, 2.5, 3.05, 3, -.9, C.teal); s.crowd(25.2, 4.5, 5.05, 3, -.9, C.violet); s.beams([[0, 0, C.yellow], [3, 2, C.pink], [-3, -2, C.teal]], 9.3);
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; s.ball(Math.cos(a) * 1.95, 3.4 + (i % 3) * 1.6, Math.sin(a) * 1.95, .34, [C.yellow, C.coral, C.pink, C.teal][i % 4], { glow: true, solid: false }); }
  s.house = s.box(0, 10.3, 2.4, 2.6, 2, .3, 0xb5713d, { solid: false }); { const sg = new Panel(4.6, 1.1, 1024).draw([{ t: 'Banana Island', size: 150, color: '#ffd12e' }]); sg.mesh.position.set(0, 10.4, 4.3); s.group.add(sg.mesh); const s2 = sg.mesh.clone(); s2.position.z = -4.3; s2.rotation.y = Math.PI; s.group.add(s2); }
  // the great party tree in the middle
  s.cyl(0, 6, 0, 2.3, 12, C.bark, { sides: 11, topScale: 0.7, botScale: 1.35, grab: true }); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; s.box(Math.cos(a) * 3, 0.35, Math.sin(a) * 3, 2.6, 0.7, 0.7, C.bark, { rot: { y: -a, z: -0.35 }, grab: true }); }
  s.ball(0, 14, 0, 6, C.leaf, { lump: 0.2, squash: 0.65, detail: 2, surface: 'leaf' }); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; s.ball(Math.cos(a) * 5, 12.2 + (i % 2), Math.sin(a) * 5, 3, [C.leafLight, C.leafDark, C.leaf][i % 3], { lump: 0.25, squash: 0.7, surface: 'leaf' }); }
  for (let i = 0; i < 13; i++) { const a = i * 0.62, y = 0.9 + i * 0.62; s.cyl(Math.cos(a) * 3.1, y, Math.sin(a) * 3.1, 0.8, 0.22, C.plank, { sides: 9, grab: true }); }
  s.cyl(0, 9.1, 0, 4.2, 0.3, C.plank, { sides: 16, grab: true }); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; s.cyl(Math.cos(a) * 4, 9.6, Math.sin(a) * 4, 0.07, 0.8, C.bark, { sides: 6, solid: false }); }
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, t = s.tiles[i * 4].top; s.lights([Math.cos(a) * 3.6, 10, Math.sin(a) * 3.6], [t.x * 1.3, 5.2, t.z * 1.3], 16, 1.4); s.palm(t.x * 1.3, t.z * 1.3, 5.2, 0.08); }
  for (let i = 0; i < 14; i++) { const a = rnd() * TAU, r = 6.5 + rnd() * 4; s.ball(Math.cos(a) * r, 0.1, Math.sin(a) * r, 0.5 + rnd() * 0.5, [C.leafDark, C.leaf, C.rock][i % 3], { lump: 0.25, squash: 0.8 }); } for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + 0.35; s.tree(Math.cos(a) * 21, Math.sin(a) * 21, 4 + rnd() * 1.6); }
  /* what everyone sees: the golden banana, the next-pad marker, the roll block and King Croc, all driven by s.st */
  s.key = 'board'; s.throws = true; s.finish(); const T = s.tiles; Object.assign(s.st, { gold: 0, mark: -1, blk: null, croc: -1, jaw: 0 });
  s.at = (a, i = a.tile) => { const b = a.id / 4 * TAU + 0.6; return T[i].top.clone().add(new V(Math.cos(b) * 0.62, 0, Math.sin(b) * 0.62)); }; s.dirOf = i => { const p = T[i].top, q = T[(i + 1) % N].top; return Math.atan2(-(q.x - p.x), -(q.z - p.z)); }; s.respawn = () => [s.at(G.player), s.dirOf(G.player.tile)];
  const gold = s.goldMesh = new THREE.Group(); s.group.add(gold); const gb = new THREE.Mesh(bananaGeometry(4.2, 0xffd12e), toon({ vertexColors: true, emissive: 0xffa800, emissiveIntensity: 0.45 })); gold.add(gb);
  const beamMat = c => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide }); const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.9, 16, 16, 1, true), beamMat(0xffd84a)); beam.position.y = 6.6; gold.add(beam);
  const mark = new THREE.Group(); s.group.add(mark); const ring = new THREE.Mesh(new THREE.TorusGeometry(1.32, 0.09, 8, 28).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff })); const mb = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.3, 3, 20, 1, true), beamMat(0xffffff)); mb.position.y = 1.5; mark.add(ring, mb);
  const face = new Panel(1, 1, 256), blk = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), new THREE.MeshBasicMaterial({ map: face.tex })), frame = new THREE.Mesh(new THREE.BoxGeometry(0.53, 0.53, 0.53), new THREE.MeshBasicMaterial({ color: 0x24102e, side: THREE.BackSide })); blk.add(frame); s.group.add(blk); let tick = 0, k = 0;
  s.targets.push({ id: 'blk', pos: blk.position, assist: true, test: p => blk.visible && s.st.blk?.spin && p.distanceTo(blk.position) < 0.43 });
  const croc = s.crocMesh = s.croc(0, -20, 0, 0); let up = 0, was = -1;
  s.updaters.push((dt, t) => {
    const st = s.st, g = T[st.gold].top; gold.position.set(g.x, g.y + 1.7, g.z); gb.rotation.y = t * 1.5; gb.position.y = Math.sin(t * 2) * 0.12;
    mark.visible = st.mark >= 0; if (mark.visible) mark.position.copy(T[st.mark].top); ring.position.y = 0.15 + Math.abs(Math.sin(t * 4)) * 0.25;
    const b = st.blk; blk.visible = !!b; if (b) { blk.position.set(b.x, b.y, b.z); if (b.spin && (tick -= dt) < 0) { tick = 0.07; k = (k + 1) % b.opts.length; } const label = String(b.spin ? b.opts[k % b.opts.length] : b.label); face.draw([{ t: label, size: label.length > 2 ? 62 : 190, color: '#ffffff' }], { pad: 34, solid: '#ff9a1f' }); blk.rotation.y = b.yaw + (b.spin ? Math.sin(t * 2) * 0.25 : 0); }
    if (st.croc !== was) { was = st.croc; up = 0; } croc.visible = st.croc >= 0; if (croc.visible) { up = Math.min(1, up + dt * 1.6); const p = T[st.croc].top, o = new V(p.x, 0, p.z).normalize(); croc.position.copy(p).addScaledVector(o, 3.6); croc.position.y = p.y - .1 - 5 * (1 - up) ** 2; croc.rotation.y = Math.atan2(o.x, o.z); croc.userData.jaw = 1; }
  });
  return s;
}

// Rebuild any stage from its name, which is all the host sends
export const buildStage = (G, key, arg) => (key === 'lobby' ? buildLobby(G) : key === 'board' ? buildBoard(G) : key === 'finale' ? buildFinale(G, arg) : buildGame(G, key));

export async function playParty(G, rounds) {
  G.actors.forEach(a => a.reset()); const only = () => G.gang.length < 2;
  const s = buildBoard(G); s.keep = true; const T = s.tiles, { at, dirOf } = s, st = s.st;
  const moveGold = () => { const lead = Math.max(...G.gang.map(a => a.tile)); let n; do n = (lead + 7 + Math.floor(Math.random() * 10)) % N; while (n === st.gold); st.gold = n; }; moveGold();
  const toBoard = async () => { await G.fadeOut(); G.live = null; G.setStage(s); G.actors.forEach(a => { a.ready(); a.cheer = 0; a.team(null); G.tp(a, at(a), dirOf(a.tile)); }); G.fadeIn(); };
  await toBoard(); G.show('Banana Island', `Golden bananas cost ${GOLD_COST}. Most golden bananas wins.`, 4.5); await G.wait(4.6);

  let mult = 1; const tell = (a, title, sub) => G.duo(a, [title, sub, 2.4], [`${a.name}: ${title}`, sub, 1.7]);
  const pay = (a, n) => { const d = Math.max(-a.bananas, n); a.bananas += d; G.burst(a.pos.clone().setY(a.pos.y + 1), 10, d >= 0 ? [C.yellow] : [0xf0453a]); if (d >= 0) G.snd('banana'); else G.snd('bad'); return Math.abs(d); };
  const checkGold = async a => { if (a.tile !== st.gold) return;
    if (a.bananas >= GOLD_COST) { a.bananas -= GOLD_COST; a.golds++; G.snd('fanfare'); G.buzzTo(a, 1, 300); a.cheer = 2.5; G.burst(s.goldMesh.position, 60, [C.yellow, C.cream, C.coral]); G.duo(a, ['Golden banana!', 'It moves somewhere new', 2.6], [`${a.name} got a golden banana!`, 'It moves somewhere new', 2.6]); await G.wait(2.6); moveGold(); }
    else { tell(a, 'Not enough', `${GOLD_COST - a.bananas} more bananas for the golden one`); await G.wait(1.5); } };
  const land = async a => { const k = T[a.tile].k, others = G.gang.filter(o => o !== a);
    a.pad = 'BM!'.includes(k) ? 'B' : k === 'R' || k === 'K' ? 'R' : Math.random() < 0.5 ? 'B' : 'R'; if (k === '?') a.lucky++; if (k === 'M') { G.snd('fanfare'); tell(a, 'Zoom shroom!', 'Roll again'); G.say(a, pick(['Another go? Yes please!', 'I feel ZOOMY!']), 'happy'); await G.wait(1.5); return true; }
    if (k === '!') { await chance(a); return; } if (k === 'K') { await king(a); return; }
    react(a, k); if (k === 'B') tell(a, `+${pay(a, 3 * mult)} bananas`, 'Blue pad'); else if (k === 'R') tell(a, `-${pay(a, -3 * mult)} bananas`, 'Red pad');
    else if (k === 'V' && !others.length) tell(a, `+${pay(a, 5)} bananas`, 'Shaken out of the vines');
    else if (k === 'V') { const v = pick(others.filter(o => o.bananas > 0)) || others[0], n = Math.min(v.bananas, 4 + Math.floor(Math.random() * 4)); v.bananas -= n; a.bananas += n; G.snd('bonk'); tell(a, 'Vine heist!', `Swiped ${n} from ${v.name}`); }
    else { const r = others.length ? Math.random() : Math.random() * .5 + (Math.random() < .5 ? 0 : .3); if (r < 0.35 || !others.length && r < .6) tell(a, `Jackpot +${pay(a, 8)}`, 'Lucky pad'); else if (r < 0.6) { let n = 0; for (const o of others) { const g = Math.min(2, o.bananas); o.bananas -= g; n += g; } tell(a, `Birthday! +${pay(a, n)}`, 'Everyone chips in 2'); } else if (r < 0.8) { moveGold(); G.snd('bonk'); tell(a, 'The golden banana moved!', 'Lucky pad'); } else { const n = Math.floor(a.bananas / 3); if (n) { a.bananas -= n; others.sort((p, q) => p.bananas - q.bananas)[0].bananas += n; G.snd('bad'); tell(a, `Generous! -${n}`, 'Last place gets a gift'); } else tell(a, `Jackpot +${pay(a, 8)}`, 'Lucky pad'); } }
    await G.wait(a.human ? 2.2 : 1.5); };

  const react = (a, k) => G.say(a, pick(k === 'B' ? ['Bananas! In my pocket! I have no pocket!', 'Cha-ching!', 'Ooh ooh, snacks.'] : k === 'R' ? ['My beautiful bananas!', 'WHO put that there?!', 'Nooo, not the ripe ones!'] : k === 'V' ? ['Yoink! Mine now.', 'Finders keepers!'] : ['What does this one do?', 'Feeling lucky!']), k === 'B' ? 'happy' : k === 'R' ? pick(['sad', 'angry']) : k === 'V' ? 'smug' : 'shock');
  // Three blocks decide who gives, what, and who gets
  const chance = async a => {
    G.snd('fanfare'); G.duo(a, ['Chance time!', 'Slap three blocks', 2.2, '#ff8fd0'], ['Chance time!', `${a.name} decides everyone's fate`, 2.2, '#ff8fd0']); G.say(a, 'This is going to ruin somebody!', 'shock'); await G.wait(2.2); 
    if (only()) { const k = await smack(a, ['+10 bananas', '+20 bananas', '-5 bananas', 'Golden banana moves', 'Nothing']); if (k === 3) moveGold(); else pay(a, [10, 20, -5, 0, 0][k]); G.show(['+10 bananas!', '+20 bananas!', '-5 bananas', 'The golden banana moved!', 'Nothing at all'][k], 'Chance time', 2.4, '#ff8fd0'); await G.wait(2.4); return; }
    const gang = G.gang, who = gang.map(o => o.name), gifts = ['10 bananas', '20 bananas', 'All bananas', 'Golden banana', 'Swap bananas'];
    const from = gang[await smack(a, who)]; G.show(from.name, 'gives...', 1.1); G.say(from, 'Why me?!', 'shock', 1.2); await G.wait(1); const gift = await smack(a, gifts); G.show(gifts[gift], `from ${from.name}, to...`, 1.1); await G.wait(1); const rest = gang.filter(o => o !== from), to = rest[await smack(a, rest.map(o => o.name))];
    const had = from.golds > 0; if (gift === 3) { if (from.golds) { from.golds--; to.golds++; } } else if (gift === 4) [from.bananas, to.bananas] = [to.bananas, from.bananas]; else { const n = Math.min(from.bananas, [10, 20, 999][gift]); from.bananas -= n; to.bananas += n; }
    G.snd('boom'); G.burst(to.pos.clone().setY(to.pos.y + 1), 50, [C.yellow, C.pink, C.cream]); G.show(gift === 4 ? `${from.name} and ${to.name} swap!` : `${from.name} pays ${to.name}!`, gift === 3 && !had ? gifts[gift] + ' (but there was none)' : gifts[gift], 3, '#ff8fd0'); G.say(from, 'I will remember this.', 'angry', 2.8); await G.wait(3); };
  const king = async a => {
    st.croc = a.tile; G.snd('bad'); G.snd('boom'); G.buzzTo(a, 1, 300); G.show('King Croc!', `He wants a word with ${a.name}`, 2, '#7dff6a'); G.say(a, 'I can explain!', 'shock', 2.2); await G.wait(2);
    const r = Math.random(); if (r < .5) { const n = pay(a, -Math.min(a.bananas, 10)); G.show(n ? `The king eats ${n} bananas` : 'You have nothing? Here, 5.', a.name, 2.6, '#7dff6a'); if (!n) pay(a, 5); } else if (r < .8 && !only()) { const sum = G.gang.reduce((q, o) => q + o.bananas, 0), e = Math.floor(sum / G.gang.length); G.gang.forEach(o => { o.bananas = e; }); G.show('Banana revolution!', `Everybody now has ${e}`, 2.8, '#7dff6a'); } else { const o = pick(G.gang); pay(o, 10); G.show('The king is in a good mood', `10 bananas for ${o.name}`, 2.6, '#7dff6a'); }
    G.snd('boom'); await G.wait(2.8); G.snd('splash'); G.burst(s.crocMesh.position, 30, [0x8fdcd0, 0xffffff]); st.croc = -1; };
  // Put a spinning block in front of somebody and wait for the slap
  const smack = async (a, opts) => {
    const front = () => ({ x: a.pos.x - Math.sin(a.yaw) * 0.8, y: a.pos.y + 0.8, z: a.pos.z - Math.cos(a.yaw) * 0.8, yaw: a.yaw }), b = st.blk = { ...front(), opts, spin: 1, label: '' };
    { let hit = false; s.hits.blk = o => { if (o === a) hit = true; }; await G.until(() => { if (Math.hypot(a.pos.x - b.x, a.pos.y - b.y, a.pos.z - b.z) > 3) Object.assign(b, front()); return hit || !a.human; }, 25); s.hits.blk = null; }
    const n = Math.floor(Math.random() * opts.length); b.spin = 0; b.label = opts[n]; G.snd('bonk'); G.buzzTo(a, 0.8, 80); G.burst(new V(b.x, b.y, b.z), 12, [C.yellow, C.coral]); await G.wait(0.7); st.blk = null; return n; };

  const roll = async a => 1 + await smack(a, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);

  const takeTurn = async (a, again) => {
    if (!a.human) return; if ((Math.hypot(a.pos.x - T[a.tile].top.x, a.pos.z - T[a.tile].top.z) > 2 || Math.abs(a.pos.y - T[a.tile].top.y) > 1.5)) { await G.fadeOut(a); G.tp(a, at(a), dirOf(a.tile)); G.fadeIn(a); }
    G.duo(a, ['Your turn', 'Slap the block', 1.6], [`${a.name}'s turn`, '', 0.9]); G.goal(`${a.name} is rolling`, a, 'Slap the block');
    let n = await roll(a); if (n < 4) G.say(G.other(a), `Only ${n}? Haha!`, 'smug', 1.8); G.duo(a, [String(n), 'Get to the shining pads', 1.4], [`${a.name} rolled ${n}`, '', 1]);
    while (n > 0) {
      const next = (a.tile + 1) % N, top = T[next].top; G.goal(`${a.name} has ${n} to go`, a, `${n} ${n > 1 ? 'pads' : 'pad'} to go`);
      {
        st.mark = next;
        const on = p => Math.hypot(p.x - top.x, p.z - top.z) < 1.35;
        const ok = await G.until(() => !a.human || (on(a.pos) && a.pos.y > top.y - 0.25 && a.pos.y < top.y + 1.1) || a.hands.some(h => on(h) && Math.abs(h.y - top.y) < 0.22), G.net.on ? 20 : 30);
        if (!a.human) { st.mark = -1; G.goal(''); return; } if (!ok) { await G.fadeOut(a); a.tile = next; G.tp(a, at(a), dirOf(next)); G.fadeIn(a); G.show('A little help', 'Moved you to the next pad', 1.5, undefined, { to: a }); }
        G.snd('tick', n === 1); G.buzzTo(a, 0.5, 40);
      }
      a.tile = next; n--; st.mark = -1; await checkGold(a);
    }
    G.goal(''); if (await land(a) && !again) await takeTurn(a, true);
  };

  // Highest roll goes first
  const first = []; if (only()) first.push([1, G.player]); else { G.show('Who goes first?', 'Slap the block. High roll leads.', 2.4); await G.wait(2.2); for (const a of G.gang) { G.goal(`${a.name} is rolling`, a, 'Slap the block'); const n = await roll(a); first.push([n + Math.random() * .5, a]); G.show(`${a.name}: ${n}`, '', .9); } }
  const order = first.sort((p, q) => q[0] - p[0]).map(p => p[1]); G.goal(''); if (order.length > 1) { const list = order.map((a, i) => `${i + 1}. ${a.name}`).join('   '); G.duo(order[0], ['You go first', list, 2.6], [`${order[0].name} goes first`, list, 2.6]); } if (order.length > 1) { G.say(G.other(order[0]), 'Beginner luck!', 'angry'); await G.wait(2.6); }
  const late = rounds >= 5 ? rounds - 1 : rounds; let bag = [];
  for (let r = 1; r <= rounds; r++) {
    mult = r >= late ? 2 : 1; G.snd('fanfare'); G.show(r === rounds ? 'Final round!' : `Round ${r} of ${rounds}`, mult > 1 ? 'Blue and red pads count double' : '', 2.2); await G.wait(2.3);
    { const lead = [...G.gang].sort((p, q) => q.golds - p.golds || q.bananas - p.bananas)[0]; if (r > 1) G.say(G.other(lead), `Everyone get ${lead.name}!`, 'angry'); }
    for (let i = 0; i < order.length || G.gang.some(a => !order.includes(a)); i++) { if (i >= order.length) order.push(G.gang.find(a => !order.includes(a))); await takeTurn(order[i]); } // late arrivals go last
    // pad colours pick the teams
    let gang = G.gang, blue = gang.filter(a => a.pad === 'B'), red = gang.filter(a => a.pad !== 'B'), teams = null; if (gang.length > 2 && blue.length && red.length) teams = blue.length <= red.length ? [blue, red] : [red, blue];
    G.show(teams ? `${teams[0].length} vs ${teams[1].length} minigame!` : gang.length > 1 ? 'Free for all!' : 'Minigame time!', teams ? teams.map(t => t.map(a => a.name).join(' + ')).join('\nagainst\n') : gang.length > 1 ? 'Every gorilla for themselves' : 'Beat the target for a full prize', 3); G.snd('fanfare'); await G.wait(3);
    const fits = d => !d.many || G.gang.length > 1; if (!bag.some(fits)) bag = [...MINIGAMES].sort(() => Math.random() - 0.5);
    { const def = bag.splice(bag.findLastIndex(fits), 1)[0]; for (let i = 0; i < 14; i++) { G.show(MINIGAMES[i % MINIGAMES.length].name, 'Picking a minigame', 1, ['#ffd12e', '#ff8fd0', '#6affe0'][i % 3]); G.snd('tick'); await G.wait(.07 + i * .014); } G.show(def.name, 'Here we go!', 1.6); G.snd('fanfare'); await G.wait(1.3); await playMinigame(G, def, false, teams); } if (r < rounds) await toBoard();
  }
  await finale(G); s.dispose();
}

function buildFinale(G, ids) {
  srand(3); const s = new Stage({ top: 0x2b1a5a, bottom: 0xff9a6a, fog: 0xd97a7a, sun: 0xffd0a0, stars: 1, cloud: 0xffa0a0, killY: -0.7 }); s.cyl(0, -1, 0, 10, 2, C.grass, { sides: 24, botScale: 0.9 }); s.sea(-0.9, 0x3a5fa8, 10); s.turf(10); s.flora(4.4, 9.4, 260, 90); s.isles(7, 60, [0x5a4a8a, 0x3a3060]); s.crowd(11.6, .2, 2.95, 4, -.9); s.crowd(11.6, 3.35, 6.1, 4, -.9, C.yellow); s.beams([[-5, -5, C.pink], [5, -5, C.yellow], [-5, 5, C.teal], [5, 5, C.violet]]); s.statue(0, 0, 13); s.balloons(4, 24); s.bunting([-7.5, 4.6, -4], [7.5, 4.6, 4], 26, .6); s.bunting([7.5, 4.6, -4], [-7.5, 4.6, 4], 26, .6);
  const order = ids.map(i => G.actors[i]), hts = [1.6, 1.15, 0.75, 0.4];
  order.forEach((a, i) => { const ang = [-Math.PI / 2, -Math.PI / 2 - 0.75, -Math.PI / 2 + 0.75, Math.PI / 2][i], x = Math.cos(ang) * 3.2, z = Math.sin(ang) * 3.2; s.cyl(x, hts[i] / 2, z, 1, hts[i], [C.yellow, 0xd9dfe6, 0xd08a4e, C.rock][i], { sides: 18 }); s.spawns[a.id] = new V(x, hts[i], z); s.yaws[a.id] = Math.atan2(x, z); });
  for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; s.palm(Math.cos(a) * 8, Math.sin(a) * 8, 4.6 + rnd()); } s.lights([-7, 4.6, -4], [7, 4.6, -4]); s.lights([-7, 4.6, 4], [7, 4.6, 4]); s.respawn = () => [s.spawns[G.me] || s.spawns.find(Boolean), s.yaws[G.me] || 0]; s.key = 'finale'; s.arg = ids; s.throws = true; return s.finish();
}

async function finale(G) {
  const solo = G.gang.length < 2, before = G.actors.map(a => a.golds), bonus = solo ? [] : [['Minigame champion', 'wins'], ['Banana hoarder', 'peak'], ['Lucky explorer', 'lucky']].map(([t, k]) => { const m = Math.max(...G.gang.map(a => a[k])); return [t, m > 0 ? G.gang.filter(a => a[k] === m) : []]; }).filter(b => b[1].length); bonus.forEach(b => b[1].forEach(a => a.golds++));
  const order = G.gang.sort((a, b) => b.golds - a.golds || b.bananas - a.bananas), s = buildFinale(G, order.map(a => a.id));
  await G.fadeOut(); G.setStage(s); G.actors.forEach(a => { a.golds = before[a.id]; a.ready(); a.team(null); }); order.forEach(a => G.tp(a, s.spawns[a.id], s.yaws[a.id])); G.fadeIn(); await G.wait(1);
  for (const [title, champs] of bonus) { G.show(title, '...', 1.4); for (let i = 0; i < 8; i++) { G.snd('tick'); await G.wait(.15); } G.show(title, `${champs.map(a => a.name).join(' and ')}: +1 golden banana`, 3); champs.forEach(a => { a.golds++; a.cheer = 3; G.mood(a, 'shock', 2.5, 1.5); }); G.snd('fanfare'); await G.wait(3.1); }
  G.snd('boom'); { const list = order.map((a, i) => `${i + 1}. ${a.name} ${a.golds} golden, ${a.bananas} bananas`).join('\n'); G.duo(order[0], [solo ? 'You finished the party!' : 'You win the party!', solo ? `${order[0].golds} golden, ${order[0].bananas} bananas. Can you beat it?` : list, 11], [`${order[0].name} wins the party!`, list, 11]); } order[0].cheer = 12; order.slice(1).forEach(a => G.mood(a, 'sad', 12)); G.say(order[0], 'I would like to thank my bananas!', 'happy', 6); let n = 0; s.updaters.push(dt => { if ((n -= dt) < 0) { n = 0.35; G.burst(new V((Math.random() - 0.5) * 6, 4.5, (Math.random() - 0.5) * 6), 16, [C.yellow, C.coral, C.teal, C.pink, C.cream]); } }); G.snd('fanfare'); await G.wait(12); G.actors.forEach(a => { a.cheer = 0; });
}
