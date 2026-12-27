// StageBuilder: every shape becomes both something you see and something you can push off.
// Static shapes merge into two meshes (lit + glowing) so a headset draws them in two calls.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { World, Collider } from './physics.js';

const V = THREE.Vector3;
let seed = 7;
export const srand = s => { seed = s; };
export const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

export const C = {
  grass: 0x6fae3d, grassDark: 0x3f7f37, sand: 0xf0cf8e, rock: 0x8a7a86, rockDark: 0x5d5064,
  bark: 0x7a4a30, barkLight: 0xa86f42, leaf: 0x2f8f4e, leafLight: 0x67b846, leafDark: 0x1f6a4a,
  plank: 0xc98b4d, vine: 0x8fc93a, cream: 0xfff1cf, sea: 0x1c93a4,
  yellow: 0xffc91f, coral: 0xff5a4e, pink: 0xff7fb0, blue: 0x3a7bf0, teal: 0x18b8a6, ink: 0x2a1836, violet: 0x8d57d6,
};

export function paint(geo, color, jitter = 0.06) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  g.computeVertexNormals();
  const n = g.attributes.position.count, a = new Float32Array(n * 3), c = new THREE.Color(color), t = new THREE.Color();
  for (let i = 0; i < n; i += 3) {
    t.copy(c).multiplyScalar(1 + (rnd() - 0.5) * 2 * jitter);
    for (let k = 0; k < 3; k++) t.toArray(a, (i + k) * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
// Cel shading: light falls in flat steps, and solid things get an ink outline
const steps = new THREE.DataTexture(new Uint8Array([96, 96, 176, 176, 255, 255]), 6, 1, THREE.RedFormat); steps.minFilter = steps.magFilter = THREE.NearestFilter; steps.needsUpdate = true;
export const toon = o => { const { flatShading, ...rest } = o; return new THREE.MeshToonMaterial({ gradientMap: steps, ...rest }); };
export const litMat = toon({ vertexColors: true }), stageMat = toon({ vertexColors: true });
// A dark shell pushed out along the normals, drawn inside-out; thicker with distance so the line stays even
const ink = (k, lo, hi) => { const m = new THREE.MeshBasicMaterial({ color: 0x24102e, side: THREE.BackSide }); m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `vec3 wp = (modelMatrix * vec4(position, 1.)).xyz; vec3 transformed = position + normalize(normal) * clamp(distance(cameraPosition, wp) * ${k}, ${lo}, ${hi}) / length(modelMatrix[0].xyz);`); }; m.customProgramCacheKey = () => 'ink' + k; return m; };
export const inkStage = ink('.0032', '.006', '.09'), inkBody = ink('.0026', '.0035', '.02');
// Corner normals averaged by position, so a box's shell stays closed at its edges
function shell(g) {
  const p = g.attributes.position, sum = new Map(), key = i => `${Math.round(p.getX(i) * 500)},${Math.round(p.getY(i) * 500)},${Math.round(p.getZ(i) * 500)}`, keys = []; const a = new V(), b = new V(), c = new V();
  for (let i = 0; i < p.count; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1).sub(a); c.fromBufferAttribute(p, i + 2).sub(a); b.cross(c).normalize(); for (let k = 0; k < 3; k++) { const q = keys[i + k] = key(i + k), v = sum.get(q); if (!v) sum.set(q, [b.clone()]); else if (!v.some(n => n.dot(b) > .98)) v.push(b.clone()); } }
  const n = new Float32Array(p.count * 3), t = new V(); keys.forEach((k, i) => { t.set(0, 0, 0); sum.get(k).forEach(v => t.add(v)); (t.lengthSq() > 1e-6 ? t.normalize() : t.set(0, 1, 0)).toArray(n, i * 3); });
  const o = new THREE.BufferGeometry(); o.setAttribute('position', p.clone()); o.setAttribute('normal', new THREE.BufferAttribute(n, 3)); return o;
}
export const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true });

export function bananaGeometry(scale = 1, color = C.yellow) {
  const seg = 8, rad = 6, pos = [], idx = [];
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, a = -1.15 + 2.3 * t, r = 0.012 + 0.062 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.94 + 0.05)), 0.6);
    for (let j = 0; j < rad; j++) {
      const b = j / rad * Math.PI * 2, R = 0.2 + Math.cos(b) * r;
      pos.push(Math.sin(a) * R, 0.13 - Math.cos(a) * R, Math.sin(b) * r);
    }
  }
  for (let i = 0; i < seg; i++) for (let j = 0; j < rad; j++) {
    const a = i * rad + j, b = i * rad + (j + 1) % rad, c = a + rad, d = b + rad;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  g.computeVertexNormals();
  const p = paint(g, color, 0.03), ca = p.attributes.color, pa = p.attributes.position, brown = new THREE.Color(0x5b3a1c);
  for (let i = 0; i < pa.count; i++) if (Math.abs(pa.getX(i)) > 0.165) brown.toArray(ca.array, i * 3);
  p.scale(scale, scale, scale);
  return p;
}

export class Stage {
  constructor({ top, bottom, fog, fogNear = 30, fogFar = 110, sun = 0xfff0d0, stars = 0, cloud = 0xffffff, killY = -0.6 }) {
    this.group = new THREE.Group();
    this.world = new World();
    this.look = { top, bottom, fog, fogNear, fogFar, sun, stars, cloud };
    this.killY = killY;
    this.lit = []; this.glow = []; this.ink = [];
    this.st = {}; this.hits = {}; // st is what the host tells everyone; hits are what players can slap
    this.targets = []; this.updaters = [];
    this.spawns = []; this.yaws = [];
  }
  _put(geo, color, o) { const g = paint(geo, color, (o.jitter ?? 0.06) * .6); (o.glow ? this.glow : this.lit).push(g); if (!o.glow && o.ink !== false) { g.computeBoundingSphere(); if (g.boundingSphere.radius > .3) this.ink.push(shell(g)); } }
  _collide(type, pos, dims, rot, o) { return o.solid === false ? null : this.world.add(new Collider(type, pos, dims, rot, o)); }
  _xf(geo, pos, rot) {
    const e = new THREE.Euler(rot?.x || 0, rot?.y || 0, rot?.z || 0, 'YXZ');
    return geo.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(e).setPosition(pos));
  }
  box(x, y, z, sx, sy, sz, color, o = {}) {
    const p = new V(x, y, z);
    this._put(this._xf(new THREE.BoxGeometry(sx, sy, sz), p, o.rot), color, o);
    return this._collide('box', p, new V(sx, sy, sz), o.rot, o);
  }
  // topScale tapers only the picture; the solid is the straight cylinder
  cyl(x, y, z, r, h, color, o = {}) {
    const p = new V(x, y, z);
    this._put(this._xf(new THREE.CylinderGeometry(r * (o.topScale ?? 1), r * (o.botScale ?? 1), h, o.sides || 12), p, o.rot), color, o);
    return this._collide('cyl', p, { r, h }, o.rot, o);
  }
  ball(x, y, z, r, color, o = {}) {
    const p = new V(x, y, z), g = new THREE.IcosahedronGeometry(r, o.detail ?? 1);
    if (o.squash) g.scale(1, o.squash, 1);
    if (o.lump) {
      const a = g.attributes.position, off = {};
      for (let i = 0; i < a.count; i++) {
        const k = [a.getX(i), a.getY(i), a.getZ(i)].map(v => v.toFixed(2)).join();
        const s = off[k] ??= 1 + (rnd() - 0.5) * o.lump;
        a.setXYZ(i, a.getX(i) * s, a.getY(i) * s, a.getZ(i) * s);
      }
    }
    this._put(this._xf(g, p), color, o);
    return this._collide('sphere', p, { r: r * (o.squash ? Math.min(1, o.squash + 0.1) : 1) }, null, o);
  }
  tree(x, z, h, y0 = 0, o = {}) {
    const r = o.r || 0.42;
    this.cyl(x, y0 + h / 2, z, r, h, C.bark, { topScale: 0.75, botScale: 1.35, sides: 8, grab: true });
    const n = o.blobs || 4;
    this.ball(x, y0 + h + 0.7, z, 1.9 * (o.crown || 1), C.leaf, { lump: 0.22, squash: 0.75, surface: 'leaf', grab: true });
    for (let i = 0; i < n; i++) {
      const a = i / n * 6.28 + rnd(), d = 1.35 * (o.crown || 1);
      this.ball(x + Math.cos(a) * d, y0 + h + (rnd() - 0.2) * 0.7, z + Math.sin(a) * d, (0.9 + rnd() * 0.5) * (o.crown || 1),
        [C.leafLight, C.leaf, C.leafDark][i % 3], { lump: 0.25, squash: 0.8, surface: 'leaf', grab: true });
    }
  }
  palm(x, z, h, lean = 0.15) {
    const a = rnd() * 6.28, steps = 6;
    let px = x, pz = z;
    for (let i = 0; i < steps; i++) {
      this.cyl(px, (i + 0.5) * h / steps, pz, 0.2, h / steps + 0.05, i % 2 ? C.barkLight : C.bark, { topScale: 1.15, botScale: 0.85, sides: 7, grab: true });
      px += Math.cos(a) * lean; pz += Math.sin(a) * lean;
    }
    for (let i = 0; i < 9; i++) {
      const g = new THREE.BufferGeometry(), v = [], id = [], n = 5, L = 2.3 + rnd() * 0.5;
      for (let k = 0; k <= n; k++) {
        const t = k / n, w = 0.42 * Math.sin(Math.PI * Math.min(1, t + 0.12)), d = t * L, yy = 0.55 * Math.sin(t * 2.2) - t * t * 1.25;
        v.push(d, yy - 0.14, -w, d, yy, 0, d, yy - 0.14, w);
        if (k < n) { const b = k * 3; id.push(b, b + 1, b + 3, b + 1, b + 4, b + 3, b + 1, b + 2, b + 4, b + 2, b + 5, b + 4, b + 3, b + 1, b, b + 3, b + 4, b + 1, b + 4, b + 2, b + 1, b + 4, b + 5, b + 2); }
      }
      g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(id);
      this._put(this._xf(g, new V(px, h, pz), { y: i / 9 * 6.28 + rnd() * 0.3 }), i % 2 ? C.leafLight : C.leaf, { jitter: 0.12, ink: false });
    }
    for (let i = 0; i < 3; i++) this.ball(px + Math.cos(i * 2.1) * 0.22, h - 0.2, pz + Math.sin(i * 2.1) * 0.22, 0.16, 0x6b3f22, { solid: false, detail: 0 });
  }
  // A drooping string of coloured party lights between two points
  lights(a, b, n = 12, sag = 0.8) {
    const cols = [C.yellow, C.coral, C.teal, C.pink, C.cream], A = new V(...a), B = new V(...b), p = new V(), prev = new V();
    for (let i = 0; i <= n; i++) {
      const t = i / n; p.lerpVectors(A, B, t); p.y -= sag * 4 * t * (1 - t);
      if (i) {
        const mid = prev.clone().lerp(p, 0.5), d = p.clone().sub(prev), L = d.length();
        const g = new THREE.CylinderGeometry(0.012, 0.012, L, 3).applyMatrix4(new THREE.Matrix4().compose(mid, new THREE.Quaternion().setFromUnitVectors(new V(0, 1, 0), d.normalize()), new V(1, 1, 1)));
        this._put(g, C.ink, {});
        if (i < n) this.ball(p.x, p.y - 0.1, p.z, 0.09, cols[i % 5], { solid: false, glow: true, detail: 1, jitter: 0 });
      }
      prev.copy(p);
    }
  }
  mesh(geo, mat, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); this.group.add(m); return m; }
  finish() {
    for (const [list, mat, sh] of [[this.lit, stageMat, true], [this.glow, glowMat, false]]) if (list.length) {
      const m = new THREE.Mesh(mergeGeometries(list), mat);
      m.castShadow = m.receiveShadow = sh; m.matrixAutoUpdate = false; this.group.add(m);
      list.forEach(g => g.dispose()); list.length = 0;
    }
    if (this.ink.length) { const m = new THREE.Mesh(mergeGeometries(this.ink), inkStage); m.matrixAutoUpdate = false; m.userData.ink = true; this.group.add(m); this.ink.forEach(g => g.dispose()); this.ink.length = 0; }
    return this;
  }
  dispose() {
    this.group.traverse(o => { if (o.geometry && !o.userData.shared) o.geometry.dispose(); if (o.material?.map && !o.userData.shared) o.material.map.dispose(); });
  }
}
