// The lobby: a green valley with a river, an arched bridge, a hill and some odd little houses.
import * as THREE from 'three';
import { Stage, C, rnd, bananaGeometry, toon } from './build.js';
import { Collider } from './physics.js';
import { Panel } from './ui.js';
import { val } from './decor.js';
const V = THREE.Vector3, { sin, cos } = Math, TAU = Math.PI * 2, P = Stage.prototype;
export const WALL = 18, HALF = 1.7, BED = -0.55; // how far you can roam, half the river's width, the river bed
export const river = x => -8.2 - 0.35 * x + 2 * sin(x * 0.22 + 0.4); // z of midstream
const seg = (x, z, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - ax - dx * t, z - az - dz * t); };

// Land in thin slices either side of the river: smooth to look at, boxes to stand on
P.valley = function (paths) {
  const R = 40, step = 0.8, pos = [], nor = [], col = [], g = [0x6cc03a, 0x8fd84a, 0x4ea33a].map(c => new THREE.Color(c)), dirt = new THREE.Color(0xe3bd7a), mud = new THREE.Color(0x9a6a3e), deep = new THREE.Color(0x5e4630), o = new THREE.Color(), n = new V();
  const shade = (x, z, k) => { if (k) return o.copy(k); o.copy(g[0]).lerp(g[1], val(x * .5, z * .5)).lerp(g[2], val(x * .22 + 4, z * .22) * .7); const d = Math.min(...paths.map(p => seg(x, z, ...p))) + val(x * 2, z * 2) * .35; return o.lerp(dirt, 1 - THREE.MathUtils.smoothstep(d, .75, 1)); };
  const tri = (a, b, c, k) => { n.subVectors(b, a).cross(new V().subVectors(c, a)).normalize(); const f = n.y < 0; if (f) n.negate(); for (const p of f ? [a, c, b] : [a, b, c]) { pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); shade(p.x, p.z, k?.[p.y < -.2 ? 1 : 0]); col.push(o.r, o.g, o.b); } }, quad = (a, b, c, d, k) => { tri(a, b, c, k); tri(b, d, c, k); };
  for (let x = -R; x < R; x += step) for (const s of [1, -1]) {
    const e = x + step, z0 = river(x) + s * HALF, z1 = river(e) + s * HALF; let a0 = z0, a1 = z1;
    quad(new V(x, 0, z0), new V(e, 0, z1), new V(x, BED, z0 - s * .4), new V(e, BED, z1 - s * .4), [mud, deep]);
    for (let j = 1; j <= 30; j++) { const d = j < 22 ? j * .8 : 17.6 + (j - 22) * 4, b0 = z0 + s * d, b1 = z1 + s * d; quad(new V(x, 0, a0), new V(e, 0, a1), new V(x, 0, b0), new V(e, 0, b1)); a0 = b0; a1 = b1; }
  }
  const m = new THREE.BufferGeometry(); for (const [k, l] of [['position', pos], ['normal', nor], ['color', col]]) m.setAttribute(k, new THREE.Float32BufferAttribute(l, 3)); this.lit.push(m);
  const add = (type, p, d, o) => this.world.add(new Collider(type, p, d, null, o || {}));
  for (let x = -WALL - .5; x < WALL + .5; x += .75) { const c = x + .375, reach = Math.sqrt(Math.max(4, (WALL + 1.5) ** 2 - c * c)), z = river(c); for (const s of [1, -1]) { const from = z + s * HALF, to = s * reach, len = Math.abs(to - from); if ((to - from) * s > .1) add('box', new V(c, -1, (from + to) / 2), new V(.76, 2, len)); } }
  add('cyl', new V(0, BED - 1, 0), { r: WALL + 2, h: 2 }); for (let i = 0; i < 28; i++) { const a = i / 28 * TAU; this.world.add(new Collider('box', new V(cos(a) * (WALL + .5), 7, sin(a) * (WALL + .5)), new V(1, 16, 4.6), { y: -a }, {})); } // a wall behind the hedge
  // water
  const w = [], uv = []; for (let x = -R; x < R; x += step) { const e = x + step, a = [x, river(x) - HALF], b = [e, river(e) - HALF], c = [x, river(x) + HALF], d = [e, river(e) + HALF]; for (const [p, v] of [[a, 0], [c, 1], [b, 0], [b, 0], [c, 1], [d, 1]]) { w.push(p[0], 0, p[1]); uv.push(p[0], v); } }
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(w, 3)); wg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); const u = { t: { value: 0 } };
  this.mesh(wg, new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide, vertexShader: 'varying vec2 q; void main(){ q=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `uniform float t; varying vec2 q; void main(){ float x=q.x-t*.7, e=min(q.y,1.-q.y), w=sin(x*2.+sin(q.y*9.+t)*1.2)+sin(x*3.7-q.y*14.+t*1.3);
    vec3 c=mix(vec3(.10,.38,.80),vec3(.20,.58,.95),step(.3,w)); c=mix(c,vec3(.80,.95,1.),step(1.72,w)); c=mix(c,vec3(.88,.98,1.),step(e,.035+.018*sin(x*5.+t*2.))); gl_FragColor=vec4(c,1.); 
    #include <colorspace_fragment>
    }` }), 0, -.2, 0); this.updaters.push((dt, t) => { u.t.value = t; });
};
// Fat round trees, light on top and dark beneath
P.puff = function (x, z, s = 1, solid = true, y = 0) {
  const h = 1.5 * s, o = { solid, surface: 'leaf', grab: true, lump: .14 }; this.cyl(x, y + h / 2, z, .24 * s, h, 0xb07a48, { sides: 8, botScale: 1.5, topScale: .9, grab: true, solid });
  this.ball(x, y + h + .55 * s, z, 1.35 * s, 0x2f8f3a, { ...o, squash: .8 }); this.ball(x + .15 * s, y + h + 1.15 * s, z + .1 * s, 1.02 * s, 0x57b83c, { ...o, squash: .85 }); this.ball(x - .1 * s, y + h + 1.75 * s, z, .62 * s, 0x93dc4e, { ...o, squash: .85 });
};
P.bridge = function (x) {
  const z0 = river(x), n = 13, L = HALF + .75, arch = k => .1 + .72 * cos(k * Math.PI / 2); // k runs -1 to 1
  for (let i = 0; i < n; i++) { const k = (i + .5) / n * 2 - 1; this.box(x, arch(k) - .06, z0 + k * L, 1.9, .12, 2 * L / n - .02, i % 2 ? C.plank : 0xb8803f, { rot: { x: .72 * sin(k * Math.PI / 2) * 1.57 / L }, grab: true }); }
  for (const s of [-1, 1]) { let last = null; for (let i = 0; i <= 6; i++) { const k = i / 3 - 1, p = new V(x + s * .93, arch(k) + .5, z0 + k * L); this.cyl(p.x, p.y - .27, p.z, .06, .64, C.bark, { sides: 6, grab: true }); this.ball(p.x, p.y + .08, p.z, .1, C.yellow, { solid: false }); if (last) { const m = p.clone().lerp(last, .5), d = p.distanceTo(last); this.box(m.x, m.y, m.z, .08, .09, d + .04, C.barkLight, { rot: { x: Math.atan2(last.y - p.y, p.z - last.z) }, grab: true }); } last = p; } }
};
P.hill = function (x, z) {
  for (const [r, y, h] of [[4.3, 0, 1.05], [3.25, 1.05, .95], [2.25, 2, 1]]) { this.cyl(x, y + h / 2, z, r, h, 0x9a7248, { sides: 13, topScale: .9, botScale: 1.05, surface: 'stone', grab: true, jitter: .25 }); this.cyl(x, y + h + .01, z, r * .95, .14, 0x62b83a, { sides: 13, surface: 'leaf', solid: false }); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + r; this.ball(x + cos(a) * r * .95, y + h - .1, z + sin(a) * r * .95, .34 + rnd() * .2, 0x7ccc44, { squash: .6, solid: false, lump: .2 }); } }
  this.statue(x, z, 13, 3.05);
};
// Placed parts for a building turned to face yaw
P.site = function (x, z, yaw) { const at = (u, v) => [x + u * cos(yaw) + v * sin(yaw), z - u * sin(yaw) + v * cos(yaw)], T = { box: (u, y, v, a, b, c, col, o = {}) => { const [px, pz] = at(u, v); this.box(px, y, pz, a, b, c, col, { ...o, rot: { y: yaw, ...o.rot } }); }, cyl: (u, y, v, r, h, col, o = {}) => { const [px, pz] = at(u, v); this.cyl(px, y, pz, r, h, col, { ...o, rot: o.rot && { y: yaw, ...o.rot } }); }, ball: (u, y, v, r, col, o) => { const [px, pz] = at(u, v); this.ball(px, y, pz, r, col, o); }, at,
  sign: (t, u, y, v, w, h, size = 130) => { const p = new Panel(w, h, 512); p.draw([{ t, size, color: '#ffc91f' }], { pad: 34 }); const [px, pz] = at(u, v); p.mesh.position.set(px, y, pz); p.mesh.rotation.y = yaw; this.group.add(p.mesh); },
  door: (v, w = .8, h = 1.1, y = 0) => { T.box(0, y + h / 2, v, w + .24, h, .1, C.cream, { solid: false }); T.cyl(0, y + h, v, w / 2 + .12, .1, C.cream, { solid: false, rot: { x: Math.PI / 2 }, sides: 16 }); T.box(0, y + h / 2, v + .04, w, h, .1, 0x3a1c18, { solid: false }); T.cyl(0, y + h, v + .04, w / 2, .1, 0x3a1c18, { solid: false, rot: { x: Math.PI / 2 }, sides: 16 }); },
  window: (u, y, v, r = .24) => { T.cyl(u, y, v, r + .08, .1, C.cream, { solid: false, rot: { x: Math.PI / 2 }, sides: 14 }); T.cyl(u, y, v + .04, r, .1, 0xffd860, { solid: false, glow: true, rot: { x: Math.PI / 2 }, sides: 14 }); } }; return T; };
P.shellHut = function (x, z, yaw) { // a coconut half with a door, and a fruit basket on a pole
  const T = this.site(x, z, yaw); T.ball(0, .35, 0, 1.95, 0x8a4a26, { squash: .92, detail: 2, lump: .05, grab: true }); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; for (const [e, r] of [[.5, .34], [.95, .28]]) T.ball(cos(a + e) * 1.86 * cos(e), .35 + 1.72 * sin(e), sin(a + e) * 1.86 * cos(e), r, i % 2 ? 0xb8763c : 0xa3622f, { solid: false, squash: .7 }); }
  T.box(0, .62, 1.72, 1.35, 1.35, .7, 0x9c5a2e, { solid: false }); T.door(2.05); T.window(-1.15, 1.05, 1.5); T.sign('Nut Hut', 0, 1.86, 2.13, 1.35, .42); T.cyl(-2.5, 1.7, .6, .09, 3.4, C.bark, { sides: 7, grab: true }); T.cyl(-2.5, 3.35, .6, .5, .45, C.coral, { sides: 10, topScale: 1.25, botScale: .6 }); for (let i = 0; i < 5; i++) T.ball(-2.5 + cos(i * 1.3) * .26, 3.68, .6 + sin(i * 1.3) * .26, .2, [C.coral, C.yellow, C.leafLight][i % 3], { solid: false });
};
P.gadgetShop = function (x, z, yaw) { // a barrel with a flower of a sign and two trumpets
  const T = this.site(x, z, yaw); T.cyl(0, .2, 0, 1.9, .4, C.rock, { sides: 14, surface: 'stone', grab: true }); T.cyl(0, 1.35, 0, 1.45, 1.9, 0x3f7bf0, { sides: 14, topScale: .85, grab: true }); for (const y of [.7, 2]) T.cyl(0, y, 0, 1.5, .2, C.yellow, { sides: 14, solid: false }); T.ball(0, 2.5, 0, 1.35, 0xeaf2ff, { squash: .75, detail: 2, grab: true });
  for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; T.ball(cos(a) * .95, 3.55 + sin(a) * .95, .55, .34, i % 2 ? C.yellow : 0xff9a1f, { solid: false }); } T.cyl(0, 3.55, .55, .85, .3, 0x8a4a26, { sides: 18, rot: { x: Math.PI / 2 } }); T.ball(0, 3.55, .72, .3, C.coral, { solid: false }); T.sign('Gadgets', 0, 2.42, 1.42, 2.1, .56);
  for (const s of [-1, 1]) { T.cyl(s * 1.6, 1.6, .9, .1, 1.1, C.yellow, { sides: 8, solid: false, rot: { z: s * -.9 } }); T.cyl(s * 2.05, 1.95, .9, .36, .4, C.cream, { sides: 12, topScale: 1.2, botScale: .4, solid: false, rot: { z: s * -.9 } }); } T.door(1.42, .75, 1, .35); T.window(-.95, 1.6, 1.05, .2); T.window(.95, 1.6, 1.05, .2);
};
P.stiltHouse = function (x, z, yaw) { // on legs, with a shaggy blue roof and a ladder to climb
  const T = this.site(x, z, yaw); for (const u of [-1.2, 1.2]) for (const v of [-1, 1]) T.cyl(u, 1, v, .14, 2, C.bark, { sides: 7, grab: true }); T.box(0, 2.05, .2, 3.1, .18, 3, C.plank, { grab: true }); T.box(0, 2.95, -.3, 2.2, 1.7, 1.7, C.barkLight, { grab: true }); for (let i = 0; i < 6; i++) T.box(-.95 + i * .38, 2.95, .56, .06, 1.7, .05, C.bark, { solid: false });
  T.door(.58, .7, .9, 2.14); T.window(.8, 3.1, .58, .18); T.window(-.8, 3.1, .58, .18); T.ball(0, 4.1, -.3, 1.7, 0x2450c8, { squash: .55, lump: .1, grab: true }); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; T.ball(cos(a) * 1.5, 3.85, -.3 + sin(a) * 1.35, .48, i % 2 ? 0x3a78f0 : 0x1f3fae, { solid: false, squash: .8 }); } T.ball(0, 4.95, -.3, .6, 0x5a96ff, { squash: .8, grab: true });
  for (const u of [-.35, .35]) T.cyl(u, 1.1, 1.85, .05, 2.3, C.bark, { sides: 5, grab: true }); for (let i = 0; i < 7; i++) T.box(0, .25 + i * .32, 1.85, .75, .07, .1, C.barkLight, { grab: true });
};
P.crookedHouse = function (x, z, yaw) { // red and wonky, leaning a little more on every floor
  const T = this.site(x, z, yaw); T.cyl(0, .15, 0, 1.75, .3, C.rock, { sides: 12, surface: 'stone', grab: true }); T.cyl(0, 1.2, 0, 1.4, 1.9, 0xa03048, { sides: 10, topScale: .95, botScale: 1.08, grab: true }); T.cyl(.05, 2.25, 0, 1.75, .35, 0x6a1c3c, { sides: 10, topScale: .75, grab: true }); T.cyl(.2, 3.1, 0, 1.12, 1.4, 0xb83a50, { sides: 10, grab: true }); T.cyl(.3, 3.95, 0, 1.5, .4, 0x6a1c3c, { sides: 10, topScale: .7, grab: true }); T.cyl(.42, 4.8, 0, .95, 1.5, 0x8a2444, { sides: 10, topScale: .3 }); T.cyl(.62, 5.75, 0, .3, .8, 0x6a1c3c, { sides: 8, topScale: .1, solid: false }); T.ball(.7, 6.2, 0, .2, C.yellow, { glow: true, solid: false });
  T.door(1.42); T.window(.2, 3.15, 1.12, .3); T.window(-.85, 1.4, 1.12); T.window(.85, 1.4, 1.12); T.cyl(-1.2, 3, -.4, .2, 1.4, C.rock, { sides: 7, solid: false }); T.cyl(-1.2, 3.75, -.4, .27, .18, C.rockDark, { sides: 7, solid: false }); T.sign('Games', 0, 2.12, 1.68, 1.5, .46);
};
P.raft = function (x) {
  const z = river(x), y = -.16; for (let i = 0; i < 6; i++) this.cyl(x + (i - 2.5) * .34, y, z, .17, 2, i % 2 ? C.barkLight : C.plank, { sides: 8, rot: { x: Math.PI / 2 }, grab: true }); for (const s of [-.7, .7]) this.box(x, y + .18, z + s, 2.1, .08, .14, C.bark, { solid: false }); this.cyl(x, 1.1, z, .07, 2.5, C.bark, { sides: 6, grab: true });
  const g = new THREE.PlaneGeometry(1.3, 1.1, 6, 4), base = g.attributes.position.array.slice(), sail = this.mesh(g, toon({ color: C.cream, side: THREE.DoubleSide }), x + .02, 1.55, z + .1), b = new THREE.Mesh(bananaGeometry(2.4), toon({ vertexColors: true })); b.position.set(0, .08, .2); sail.add(b); this.updaters.push((dt, t) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, .16 * cos(base[i * 3] * 2.2) + .04 * sin(t * 3 + base[i * 3] * 4)); p.needsUpdate = true; });
};
// Hedge, woods and hills all round, with a gap where the river runs out
P.woods = function () {
  const dry = (x, z, m) => Math.abs(z - river(x)) > HALF + m; for (let i = 0; i < 62; i++) { const a = i / 62 * TAU, x = cos(a) * (WALL + .3), z = sin(a) * (WALL + .3); if (dry(x, z, .3)) this.ball(x, .35, z, 1 + rnd() * .3, i % 2 ? 0x3f9f3c : 0x58b440, { squash: .8, lump: .2, solid: false }); }
  for (let i = 0; i < 46; i++) { const a = i * 2.39996, r = WALL + 1.8 + (i / 46) * 13, x = cos(a) * r, z = sin(a) * r; if (dry(x, z, 1.6)) this.puff(x, z, 1.25 + rnd() * .6, false); }
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU + rnd() * .2, r = 48 + rnd() * 14; this.ball(cos(a) * r, -3, sin(a) * r, 13 + rnd() * 8, [0x5fb53a, 0x7cc848, 0x4a9c3c][i % 3], { squash: .55, lump: .08, detail: 2, solid: false }); }
};
