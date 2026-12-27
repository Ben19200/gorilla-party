import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { litMat, bananaGeometry } from './build.js';
const V = THREE.Vector3, UP = new V(0, 1, 0);

export const CAST = [
  { name: 'You', color: 0xf2432f, fur: 0x4a3024, tip: 0x7a523a, skin: 0x5d4a45, eye: 0xb5651d },
  { name: 'Bongo', color: 0x2f78f0, fur: 0x25262d, tip: 0x4a4c58, back: 0xa9afb8, skin: 0x3d383c, eye: 0xa8581a },   // silverback
  { name: 'Mabel', color: 0xf06bb0, fur: 0x9c4217, tip: 0xd9752c, skin: 0x7d5a4c, eye: 0x7a3f14 },                    // russet, like an orangutan
  { name: 'Tank', color: 0x3fae3c, fur: 0x2b1d18, tip: 0x5b4030, skin: 0xc4926c, eye: 0x8a4a18 },                      // pale-faced, like a chimp
];

/* The bodies are sculpted, not assembled: ellipsoids melt together into one skin, which is
   then coloured by region (fur, silver back, bare face) and covered in tufts of hair. */
const ell = (p, e) => { const x = p.x - e[0], y = p.y - e[1], z = p.z - e[2], a = Math.hypot(x / e[3], y / e[4], z / e[5]), b = Math.hypot(x / e[3] ** 2, y / e[4] ** 2, z / e[5] ** 2); return b < 1e-6 ? -Math.min(e[3], e[4], e[5]) : a * (a - 1) / b; };
const melt = (list, k) => p => { let d = 9; for (const e of list) { const b = ell(p, e), h = Math.max(k - Math.abs(d - b), 0) / k; d = Math.min(d, b) - h * h * k * 0.25; } return d; };
const pair = e => [e, [-e[0], ...e.slice(1)]];
function sculpt(sdf, centre, detail, colorAt, rough = 0) {
  const g = new THREE.IcosahedronGeometry(1, detail), a = g.attributes.position, n = g.attributes.normal, col = new Float32Array(a.count * 3), c = new THREE.Color(), d = new V(), p = new V(), N = new V(), q = new V();
  for (let i = 0; i < a.count; i++) {
    d.fromBufferAttribute(a, i).normalize(); let lo = 0, hi = 0.7;
    for (let k = 0; k < 17; k++) { const m = (lo + hi) / 2; sdf(p.copy(centre).addScaledVector(d, m)) < 0 ? lo = m : hi = m; }
    const e = 0.004, s = sdf(p); N.set(sdf(q.copy(p).setX(p.x + e)) - s, sdf(q.copy(p).setY(p.y + e)) - s, sdf(q.copy(p).setZ(p.z + e)) - s).normalize();
    a.setXYZ(i, p.x, p.y, p.z); const bare = colorAt(p, N, c);
    if (rough && !bare) { const f = Math.sin(p.x * 210 + Math.sin(p.y * 60) * 2) * Math.sin(p.y * 95 + p.z * 170); N.x += f * rough; N.z += f * rough * 0.7; N.normalize(); c.multiplyScalar(0.92 + f * 0.13); }
    n.setXYZ(i, N.x, N.y, N.z); c.toArray(col, i * 3);
  }
  g.deleteAttribute('uv'); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
}
// hair: slim three-sided spikes that lie down along the body
function tufts(sample, count, len, wide, colorAt, lift = .24) {
  const pos = [], nor = [], col = [], c = new THREE.Color(), s = new V(), t = new V(), tip = new V(), A = new V();
  for (let i = 0; i < count; i++) {
    const r = sample(); if (!r) continue; const { p, n, flow } = r; if (colorAt(p, n, c)) continue;
    t.copy(flow).addScaledVector(n, -flow.dot(n)).normalize(); s.crossVectors(t, n); const L = len * (0.6 + Math.random() * 0.8), w = wide * (0.7 + Math.random() * 0.6); c.multiplyScalar(0.8 + Math.random() * 0.55);
    tip.copy(p).addScaledVector(t, L).addScaledVector(n, L * lift); const b = [-1, 1].map(k => p.clone().addScaledVector(s, k * w).addScaledVector(n, -0.004)), top = p.clone().addScaledVector(n, w * 0.8).addScaledVector(t, L * 0.2);
    for (const [x, y] of [[b[0], top], [top, b[1]]]) for (const v of [x, y, tip]) { pos.push(v.x, v.y, v.z); A.copy(n).addScaledVector(s, v === b[0] ? -0.5 : v === b[1] ? 0.5 : 0).normalize(); nor.push(A.x, A.y, A.z); const k = v === tip ? 1.35 : 0.9; col.push(c.r * k, c.g * k, c.b * k); }
  }
  // draw each side of a blade so hair never vanishes edge-on
  const N = pos.length; for (let i = 0; i < N; i += 9) for (const k of [0, 6, 3]) { pos.push(...pos.slice(i + k, i + k + 3)); nor.push(...nor.slice(i + k, i + k + 3)); col.push(...col.slice(i + k, i + k + 3)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
}
const skinOf = g => { const a = g.attributes.position, n = g.attributes.normal; return flow => () => { const i = Math.floor(Math.random() * a.count), p = new V().fromBufferAttribute(a, i); return { p, n: new V().fromBufferAttribute(n, i), flow: flow(p) }; }; };
function smooth(geo, color) { // solid colour, soft normals
  const g = geo.index ? geo.toNonIndexed() : geo; g.deleteAttribute('uv'); const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
const blob = (x, y, z, sx, sy, sz, color, d = 3) => smooth(new THREE.SphereGeometry(1, 8 + d * 2, 6 + d).scale(sx, sy, sz).translate(x, y, z), color);

const TORSO = melt([[0, .27, .17, .2, .2, .19], [0, .34, .04, .215, .21, .19], [0, .5, -.02, .24, .19, .17], [0, .56, .1, .21, .15, .14], [0, .67, -.07, .12, .13, .12], ...pair([.21, .56, 0, .115, .11, .12]), ...pair([.17, .16, .04, .1, .13, .15])], .1);
const HEAD = melt([[0, .79, -.1, .118, .115, .13], [0, .665, -.19, .088, .055, .085], [0, .698, -.245, .078, .05, .068], ...pair([.045, .803, -.213, .055, .021, .034]), ...pair([.068, .735, -.165, .055, .07, .065])], .045);

function cap(color) { // soft flat cap with a stiff peak and a banana badge
  const g = [], dark = new THREE.Color(color).multiplyScalar(.72).getHex();
  const crown = new THREE.SphereGeometry(1, 26, 14, 0, Math.PI * 2, 0, Math.PI * .62), a = crown.attributes.position;
  for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), puff = 1 + .05 * Math.cos(Math.atan2(z, x) * 8) * Math.max(0, .8 - y); a.setXYZ(i, x * .15 * puff, y * .1 + (z < 0 ? -z * .028 : 0), z * .172 * puff - .008); }
  crown.computeVertexNormals(); g.push(smooth(crown, color)); g.push(smooth(new THREE.CylinderGeometry(.137, .131, .062, 26, 1, true).scale(1, 1, 1.12).translate(0, -.036, 0), dark));
  const peak = new THREE.SphereGeometry(1, 22, 10, Math.PI, Math.PI, 0, Math.PI), b = peak.attributes.position; // front half only
  for (let i = 0; i < b.count; i++) { const x = b.getX(i), y = b.getY(i), z = -Math.abs(b.getZ(i)); b.setXYZ(i, x * .132, y * .011 - .058 - x * x * .03 + z * .022, z * .125 - .1); }
  peak.computeVertexNormals(); const p2 = smooth(peak, dark); g.push(p2); { const c = p2.clone(), P = c.attributes.position, Nn = c.attributes.normal; for (let i = 0; i < P.count; i += 3) { const s = [0, 2, 1].map(k => [P.getX(i + k), P.getY(i + k), P.getZ(i + k)]); s.forEach((v, k) => { P.setXYZ(i + k, ...v); Nn.setXYZ(i + k, 0, 1, 0); }); } g.push(c); }
  g.push(smooth(new THREE.CylinderGeometry(.046, .046, .012, 20).rotateX(Math.PI / 2 - .32).translate(0, .034, -.184), 0xffffff));
  const ban = bananaGeometry(.24, 0xffb800); ban.rotateX(-.32).translate(0, .028, -.206); g.push(ban); return mergeGeometries(g).rotateX(-.06);
}
const q0 = new THREE.Color();
const PIVOT = [0, .69, -.1], EYE_AT = [.041, .768, -.2385], BROW_AT = [.043, .8, -.246], flatten = g => mergeGeometries(g.map(x => (x.index ? x.toNonIndexed() : x)));
function buildBody(cast) {
  const fur = new THREE.Color(cast.fur), tip = new THREE.Color(cast.tip), skin = new THREE.Color(cast.skin), back = new THREE.Color(cast.back ?? cast.tip);
  const torsoCol = (p, n, c) => { const e = (p.x / .125) ** 2 + ((p.y - .5) / .085) ** 2, chest = n.z < 0 && e < 1; c.copy(fur).lerp(tip, .25 + .25 * Math.sin(p.y * 23 + p.x * 9)); if (cast.back && n.z > -.1 && p.y > .3 && p.y < .64) c.lerp(back, .8 * Math.min(1, (n.z + .1) * 2)); if (chest) { c.lerp(q0.copy(skin).multiplyScalar(.85), Math.min(1, (1 - e) * 2.2)); return e < .6; } return false; };
  const headCol = (p, n, c) => { const x = p.x / .104, y = (p.y - .728) / .105, bare = p.z < -.17 && x * x + y * y < 1; if (bare) { c.copy(skin); if (p.y < .7) c.multiplyScalar(1.13); if (p.y > .775) c.multiplyScalar(.82); } else c.copy(fur).lerp(tip, .3); return bare; };
  const torso = sculpt(TORSO, new V(0, .38, .06), 14, torsoCol, .28), head = sculpt(HEAD, new V(0, .74, -.15), 15, headCol, .2);
  const down = p => new V(p.x * 1.2, -1, .35), swept = p => new V(p.x * 2, -.6, .9), dk = m => new THREE.Color(cast.skin).multiplyScalar(m).getHex(), black = 0x0d0809;
  const body = [torso, tufts(skinOf(torso)(down), 1200, .062, .0085, torsoCol)], skull = [head, tufts(skinOf(head)(swept), 520, .036, .006, headCol)];
  for (const s of [-1, 1]) {
    body.push(blob(s * .17, .045, -.07, .055, .04, .105, dk(.85))); for (let i = 0; i < 4; i++) body.push(blob(s * (.135 + i * .024), .025, -.17 + i * .008, .0135, .017, .026, dk(.95), 1)); body.push(blob(s * .105, .028, -.105, .017, .018, .034, dk(.95), 1));
    skull.push(blob(s * .0185, .7245, -.3025, .0175, .0125, .011, dk(.8)), blob(s * .0165, .7205, -.3105, .0085, .006, .005, black), blob(s * .041, .768, -.2365, .021, .0155, .012, dk(.45)));
    skull.push(blob(s * .125, .765, -.1, .018, .036, .027, dk(.95)), blob(s * .134, .765, -.107, .01, .023, .016, dk(.6)));
  }
  skull.push(blob(0, .729, -.302, .016, .012, .012, dk(.85)));
  const shift = (g, c) => flatten(g).translate(-c[0], -c[1], -c[2]), side = f => [-1, 1].map(f), at = (c, s) => [c[0] * s, c[1], c[2]];
  const eyes = side(s => shift([blob(s * .041, .768, -.2385, .0145, .0135, .0125, 0xf4ebdc), blob(s * .0405, .768, -.2468, .0085, .009, .006, cast.eye), blob(s * .0402, .768, -.2518, .0045, .005, .0025, black), blob(s * .0435, .7725, -.2532, .0022, .0022, .001, 0xffffff, 0)], at(EYE_AT, s)));
  const brows = side(s => shift([blob(s * .043, .7835, -.2405, .0235, .007, .0145, dk(.78)), blob(s * .046, .795, -.2425, .029, .0095, .013, new THREE.Color(cast.tip).multiplyScalar(.75).getHex())], at(BROW_AT, s)));
  const smile = smooth(new THREE.TorusGeometry(.062, .0035, 5, 18, 2.1).rotateZ(-Math.PI / 2 - 1.05).scale(1, .42, 1).rotateX(-.1).translate(0, .705 - PIVOT[1], -.3045 - PIVOT[2]), dk(.3));
  // An open mouth, drawn one unit wide and high so it can stretch to absurd sizes
  const teeth = []; for (let i = 0; i < 6; i++) for (const u of [1, -1]) { const x = (i - 2.5) * .24, big = i === 0 || i === 5; teeth.push(blob(x, u * (.8 - x * x * .42), -.24, .125, big ? .3 : .19, .2, 0xfffaea, 1)); }
  const mouth = flatten([blob(0, 0, .1, .97, .97, .3, 0x4a0f18), blob(0, -.45, -.1, .56, .4, .25, 0xf0697a), smooth(new THREE.TorusGeometry(1, .15, 8, 28), dk(1.15)), ...teeth]);
  return { body: flatten(body), skull: shift(skull, PIVOT), eyes, brows, smile, mouth, chin: blob(0, 0, 0, .075, .04, .062, dk(1.13)), hat: cap(cast.color) };
}

// How far each feature goes. Restraint is for other species.
const MOODS = { //  eye  browY  tilt  mouthW mouthH  hat  stretch  nod
  calm:  [1, 0, 0, .02, 0, 0, 1, 0], happy: [1.35, .02, -.18, .085, .06, .025, 1.06, .12], shock: [2.5, .06, -.12, .058, .115, .16, 1.28, .1],
  angry: [1.15, -.012, .62, .1, .055, 0, .9, -.22], sad: [1.6, .016, -.65, .05, .032, -.012, .86, -.3], smug: [.8, .008, .3, .075, .022, 0, 1.03, .2], strain: [.6, -.01, .45, .08, .03, 0, .95, -.05],
};
class Face {
  constructor(cast, parent) {
    const g = buildBody(cast); this.cast = cast; this.torso = g.body; const mk = (geo, to) => { const m = new THREE.Mesh(geo, litMat); m.userData.shared = true; to.add(m); return m; };
    this.body = mk(g.body, parent); this.head = new THREE.Group(); this.head.position.set(...PIVOT); parent.add(this.head); mk(g.skull, this.head); const rel = (m, c, s) => { m.position.set(c[0] * s - PIVOT[0], c[1] - PIVOT[1], c[2] - PIVOT[2]); m.userData.at = m.position.clone(); return m; };
    this.eyes = g.eyes.map((e, i) => rel(mk(e, this.head), EYE_AT, i ? 1 : -1)); this.brows = g.brows.map((e, i) => rel(mk(e, this.head), BROW_AT, i ? 1 : -1)); this.smile = mk(g.smile, this.head);
    this.mouth = mk(g.mouth, this.head); this.chin = mk(g.chin, this.head); this.hat = mk(g.hat, this.head); this.p = [...MOODS.calm]; this.v = this.p.map(() => 0); this.mood = 'calm'; this.left = 0; this.talk = 0; this.blink = 2;
  }
  set(mood, dur = 1.5, talk = 0) { this.mood = mood; this.left = dur; this.talk = talk; }
  update(dt, t) {
    this.left -= dt; this.talk -= dt; const M = MOODS[this.left > 0 ? this.mood : 'calm'], p = this.p, talking = this.talk > 0; // each value is a loose spring, so faces overshoot and wobble
    const flap = talking ? .3 + 1.1 * Math.abs(Math.sin(t * 15) * Math.sin(t * 6.3 + 1)) : 1;
    for (let i = 0; i < 8; i++) { let to = M[i]; if (talking) { if (i === 4) to = Math.max(.05, to) * flap; if (i === 3) to = Math.max(.06, to) * (1.25 - flap * .3); if (i === 6) to += (flap - .8) * .14; if (i === 1) to += flap * .012; } this.v[i] += ((to - p[i]) * 260 - this.v[i] * 15) * dt; p[i] += this.v[i] * dt; }
    if ((this.blink -= dt) < -.12) this.blink = 1 + Math.random() * 3.5; const shut = this.blink < 0 && p[0] < 1.4 ? .12 : 1, e = Math.max(.2, p[0]);
    this.eyes.forEach((m, i) => { m.scale.set(e, e * shut, .7 + e * .5); m.position.copy(m.userData.at); m.position.x += (i ? 1 : -1) * Math.max(0, e - 1) * .009; m.position.y += Math.max(0, e - 1) * .007; });
    this.brows.forEach((m, i) => { m.position.copy(m.userData.at); m.position.y += p[1] + Math.max(0, e - 1) * .015; m.position.z -= Math.max(0, e - 1) * .008; m.rotation.z = (i ? 1 : -1) * p[2]; });
    const h = Math.max(0, p[4]), w = Math.max(.01, p[3]), open = h > .012; this.mouth.visible = this.chin.visible = open; this.smile.visible = !open; this.mouth.scale.set(w, h, .06); this.mouth.position.set(0, .702 - PIVOT[1] - h * .9, -.298 - PIVOT[2]); this.chin.scale.set(w * 13, 1, 1); this.chin.position.set(0, .69 - PIVOT[1] - h * 1.85, -.25 - PIVOT[2]);
    const s = Math.max(.6, p[6]); this.head.scale.set(1 / Math.sqrt(s), s, 1 / Math.sqrt(s)); this.head.rotation.set(p[7] + (talking ? Math.sin(t * 9) * .09 : 0), Math.sin(t * .7) * .12, talking ? Math.sin(t * 5.2) * .16 : 0); this.hat.position.set(0, .892 - PIVOT[1] + Math.max(-.01, p[5]), -.115 - PIVOT[2]); this.hat.rotation.set(0, p[5] * 4, p[5] * 1.5);
  }
}

// Limb segments point down -Z, one unit long, and are stretched into place.
function limb(cast, rad, hair) {
  const c = new THREE.Color(cast.fur), t = new THREE.Color(cast.tip), pts = []; for (let i = 0; i <= 12; i++) pts.push(new THREE.Vector2(rad(i / 12), i / 12 - .5)); const g = smooth(new THREE.LatheGeometry(pts, 14).rotateX(-Math.PI / 2), cast.fur);
  const colr = (p, n, o) => { o.copy(c).lerp(t, .3 + .25 * Math.sin(p.z * 14 + p.x * 30)); return false; }, h = tufts(() => { const u = Math.random() * .86, a = Math.random() * 6.283, r = rad(u), n = new V(Math.cos(a), Math.sin(a), 0); return { p: n.clone().multiplyScalar(r).setZ(.5 - u), n, flow: new V(0, 0, -1) }; }, hair, .17, .008, colr, .07); return mergeGeometries([g, h]);
}
const upperRad = t => .062 + .034 * Math.sin(Math.PI * Math.min(1, t * 1.05 + .08)) , foreRad = t => .066 + .022 * Math.sin(Math.PI * Math.min(1, t * 1.3 + .1)) - .026 * t;
function handGeometry(cast, side) { // half-curled, ready to push off its knuckles
  const k = m => new THREE.Color(cast.skin).multiplyScalar(m).getHex(), g = [blob(0, .004, .012, .05, .027, .058, k(.9)), blob(0, .016, .035, .046, .024, .05, cast.fur)];
  for (let i = 0; i < 4; i++) { const x = (i - 1.5) * .0245, L = [.9, 1.05, 1, .82][i]; g.push(blob(x, .008, -.05 * L, .0128, .0135, .027, k(1), 1), blob(x, -.007, -.084 * L, .0118, .012, .024, k(1.08), 1), blob(x, .017, -.036, .0125, .009, .011, k(.75), 1), blob(x, .001, -.103 * L, .0075, .004, .009, k(.45), 0)); }
  g.push(blob(-side * .052, -.008, -.008, .0145, .0145, .032, k(1), 1), blob(-side * .06, -.014, -.036, .0125, .012, .02, k(1.08), 1)); return mergeGeometries(g);
}

const m4 = new THREE.Matrix4(), v1 = new V(), v2 = new V(), v3 = new V(), v4 = new V();
class Arm { // two bones and an elbow
  constructor(cast, side, parent) {
    this.side = side; const mk = g => { const m = new THREE.Mesh(g, litMat); m.userData.shared = true; m.frustumCulled = false; parent.add(m); return m; };
    this.upper = mk(limb(cast, upperRad, 260)); this.fore = mk(limb(cast, foreRad, 380)); this.hand = mk(handGeometry(cast, side)); this.parts = [this.upper, this.fore, this.hand];
  }
  bone(m, a, b) { m.position.lerpVectors(a, b, .5); m.scale.z = Math.max(.05, a.distanceTo(b)); m.quaternion.setFromRotationMatrix(m4.lookAt(a, b, UP)); }
  set(shoulder, hand, quat, yaw) {
    this.hand.position.copy(hand); if (quat) this.hand.quaternion.copy(quat);
    const d = shoulder.distanceTo(hand), L = Math.max(.33, d * .505), up = Math.sqrt(Math.max(0, L * L - d * d / 4)); v2.subVectors(hand, shoulder).normalize();
    v3.set(this.side * .8, -.35, .75).applyAxisAngle(UP, yaw); v3.addScaledVector(v2, -v3.dot(v2)).normalize(); v4.lerpVectors(shoulder, hand, .5).addScaledVector(v3, Math.min(up, .24)); this.bone(this.upper, shoulder, v4); this.bone(this.fore, v4, hand);
  }
}

const shadowGeo = new THREE.CircleGeometry(0.36, 18).rotateX(-Math.PI / 2);
const shadowMat = new THREE.MeshBasicMaterial({ color: 0x10202a, transparent: true, opacity: 0.32, depthWrite: false });

export class Actor {
  constructor(id, scene) {
    this.id = id; this.cast = CAST[id]; this.name = this.cast.name; this.human = id === 0;
    this.pos = new V(); this.yaw = 0; this.hands = [new V(), new V()];
    this.root = new THREE.Group(); scene.add(this.root);
    this.arms = [-1, 1].map(s => new Arm(this.cast, s, scene));
    this.face = new Face(this.cast, this.root); if (this.human) this.root.visible = false;
    this.shadow = new THREE.Mesh(shadowGeo, shadowMat.clone()); scene.add(this.shadow);
    this.phase = Math.random() * 9; this.cheer = 0; this.ball = null;
    this.reset(); this.stopThinking();
  }
  reset() { this.bananas = 10; this.peak = 10; this.lucky = 0; this.pad = 'B'; this.golds = 0; this.wins = 0; this.tile = 0; }
  team(color) { this.shadow.material.color.set(color ?? 0x10202a); this.shadow.material.opacity = color == null ? .32 : .75; this.ring = color == null ? 1 : 1.5; }
  stopThinking() { this.think = null; this.hop = null; this.after = null; this.cool = 0; this.out = false; }
  place(p, yaw = this.yaw) { this.pos.copy(p); this.yaw = yaw; this.hop = null; this.after = null; }
  get busy() { return !!this.hop; }
  turnTo(p) { this.yaw = Math.atan2(-(p.x - this.pos.x), -(p.z - this.pos.z)); }
  // CPU gorillas travel in arcs, like a good arm-swing bound
  hopTo(to, { dur, height, then } = {}) {
    const d = this.pos.distanceTo(to), up = Math.max(0, to.y - this.pos.y);
    this.hop = { from: this.pos.clone(), to: to.clone(), t: 0, dur: dur || 0.28 + d * 0.07, h: height ?? 0.35 + up * 0.45 + d * 0.06 };
    this.after = then || null;
    if (d > 0.1) this.turnTo(to);
  }
  update(dt, t, G) {
    this.peak = Math.max(this.peak, this.bananas); if (this.hop && this.face.left <= 0) this.face.set('strain', .15); else if (this.cheer > 0 && this.face.left <= 0) this.face.set('happy', .4, .4); this.face.update(dt, t); if (this.human) return;
    if (this.hop) {
      const h = this.hop; h.t += dt / h.dur;
      const k = Math.min(1, h.t);
      this.pos.lerpVectors(h.from, h.to, k); this.pos.y += 4 * h.h * k * (1 - k);
      if (k >= 1) { this.hop = null; G.audio.thud(this.pos, 0.25); const f = this.after; this.after = null; f && f(); }
    } else if (this.think) { this.cool -= dt / G.ease; if (this.cool <= 0) this.think(this, dt); }
    this.pose(dt, t);
    this.shadowAt(G);
  }
  pose(dt, t) {
    const r = this.root; r.position.copy(this.pos);
    let dy = this.yaw - r.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); r.rotation.y += dy * Math.min(1, dt * 12);
    this.cheer = Math.max(0, this.cheer - dt);
    const cheer = this.cheer > 0, k = this.hop ? Math.min(1, this.hop.t) : 0, bob = Math.sin(t * 2.4 + this.phase);
    if (cheer) r.position.y += Math.abs(Math.sin(t * 9 + this.phase)) * 0.22;
    r.rotation.x = this.hop ? (0.5 - k) * 0.7 : 0; r.rotation.z = cheer ? Math.sin(t * 9) * 0.12 : 0;
    r.scale.y = 1 + (this.hop ? Math.sin(k * Math.PI) * 0.1 : bob * 0.015);
    r.updateMatrixWorld();
    this.arms.forEach((a, i) => {
      const s = i ? 1 : -1, hand = this.hands[i];
      if (cheer) hand.set(s * 0.42, 1.2 + Math.sin(t * 9 + i * 1.5) * 0.12, -0.05);
      else if (this.hop) hand.set(s * 0.36, 0.1 + Math.sin(k * Math.PI) * 0.6, 0.3 - k * 0.85);
      else hand.set(s * 0.4, 0.075 + Math.max(0, Math.sin(t * 1.3 + this.phase + i * 3)) * 0.02, -0.2);
      r.localToWorld(hand); r.localToWorld(v1.set(s * 0.235, 0.56, 0));
      a.set(v1, hand, r.quaternion, r.rotation.y);
    });
  }
  shadowAt(G) {
    const y = G.stage.world.ground(this.pos.x, this.pos.z, this.pos.y + 0.3, 14);
    this.shadow.visible = y !== null && this.visible !== false;
    if (y !== null) { this.shadow.position.set(this.pos.x, y + 0.025, this.pos.z); this.shadow.scale.setScalar((this.ring || 1) / (1 + Math.max(0, this.pos.y - y) * 0.35)); }
  }
  show(on) { for (const a of this.arms) for (const p of a.parts) p.visible = on; if (!on) this.shadow.visible = false; }
  // The human's arms run from just under the eyes to wherever their hands are stuck
  poseHuman(head, yaw, hands, quats, G) {
    this.arms.forEach((a, i) => {
      const s = i ? 1 : -1; this.hands[i].copy(hands[i]);
      v1.set(s * 0.2, -0.2, 0.08).applyAxisAngle(UP, yaw).add(head);
      a.set(v1, hands[i], quats[i], yaw);
    });
    this.shadowAt(G);
  }
}
