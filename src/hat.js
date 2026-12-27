// The cap: a puffy cloth crown that slouches back, a thick curved brim, piping, and a raised G on a round badge.
// Front is -Z. Everything here is made once and shared; each player only gets their own two materials.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { inkBody } from './build.js';
const V = THREE.Vector3, TAU = Math.PI * 2, { smoothstep, clamp, lerp } = THREE.MathUtils;

/* ---------- shape ---------- */
// Crown outline from the hem to the top: how wide, how high
const side = new THREE.CatmullRomCurve3([[.8, -.4], [.88, -.35], [.985, -.17], [1.03, .08], [.99, .36], [.86, .64], [.62, .86], [.32, .975], [0, 1]].map(([r, h]) => new V(r, h, 0))), PROFILE = side.getPoints(240);
function crown(a, t, out = new V()) { // a: angle from the front, t: 0 hem to 1 top
  const f = clamp(t, 0, 1) * 240, i = Math.min(239, Math.floor(f)), r = lerp(PROFILE[i].x, PROFILE[i + 1].x, f - i), h = lerp(PROFILE[i].y, PROFILE[i + 1].y, f - i), c = Math.cos(a), s = Math.sin(a), up = smoothstep(h, -.3, .7), belly = Math.max(0, 1 - ((h - .15) / .75) ** 2), back = Math.max(0, -c);
  const pucker = 1 + Math.cos(a * 26) * .008 * (1 - smoothstep(t, .03, .2)), slack = 1 + belly * (.012 * Math.sin(a * 3 + .7) + .01 * Math.sin(a * 5 - 1.1 + h * 3)); // gathers at the hem, soft folds above
  let x = s * r * .17 * pucker * slack, z = -c * r * .17 * pucker * slack, y = h * .108; z += belly * back * back * .034; y += up * (-z * .3 + .012) - belly * back * back * .02;
  return out.set(x, y, z);
}
const e1 = new V(), e2 = new V(), e3 = new V();
function crownNormal(a, t, out) { const d = .004; crown(a, t, e1); crown(a + d, t, e2).sub(e1); crown(a, t + d, e3).sub(e1); return out.crossVectors(e2, e3).normalize().multiplyScalar(out.dot(e1) < 0 ? -1 : 1); }
// A sheet of points with smooth normals; uv is a box in the cloth picture
function sheet(nu, nv, at, uv, shade, { loop = false, flip = false } = {}) {
  const p = [], t = [], c = [], idx = [], v = new V(), W = nu + 1;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { at(i / nu, j / nv, v); p.push(v.x, v.y, v.z); t.push(lerp(uv[0], uv[2], i / nu), lerp(uv[1], uv[3], j / nv)); const k = shade(i / nu, j / nv); c.push(k, k, k); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * W + i, b = a + 1, d = a + W, e = d + 1; flip ? idx.push(a, d, b, b, d, e) : idx.push(a, b, d, b, e, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(idx); g.computeVertexNormals(); const n = g.attributes.normal;
  if (loop) for (let j = 0; j <= nv; j++) { const a = j * W, b = a + nu; v.fromBufferAttribute(n, a).add(e1.fromBufferAttribute(n, b)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z); }
  return g;
}
const PLAIN = [.02, .02, .98, .1];
const dome = sheet(72, 30, (u, v, o) => crown(u * TAU + Math.PI, v, o), [0, .5, 1, 1], (u, v) => .62 + .38 * smoothstep(v, 0, .14), { loop: true, flip: true });
{ const n = dome.attributes.normal, w = 73; e1.set(0, 0, 0); for (let i = 0; i < w; i++) e1.add(e2.fromBufferAttribute(n, 29 * w + i)); e1.normalize(); for (let i = 0; i < w; i++) n.setXYZ(30 * w + i, e1.x, e1.y, e1.z); }
const lining = sheet(36, 8, (u, v, o) => { crown(u * TAU + Math.PI, v * .95, o); const k = .9; o.set(o.x * k, o.y * k - .004, o.z * k); }, PLAIN, () => .34, { loop: true });
const hem = sheet(72, 8, (u, v, o) => { const a = u * TAU + Math.PI, b = v * TAU, r = .0062; crown(a, .012, o); const l = Math.hypot(o.x, o.z), k = 1 + Math.cos(b) * r / l; o.set(o.x * k, o.y + Math.sin(b) * r, o.z * k); }, PLAIN, () => .8, { loop: true, flip: true });
// The brim: out along the top, round the edge, back underneath
const REACH = 1.62;
const brim = sheet(56, 26, (u, v, o) => {
  const a = (u * 2 - 1), th = a * REACH, over = v < .5, s = over ? Math.min(1, v / .44) : Math.min(1, (1 - v) / .44), edge = v > .44 && v < .56 ? (v - .5) / .06 : over ? -1 : 1, len = .118 * Math.cos(a * Math.PI / 2) ** .8 + .002; crown(th, .02, o);
  const k = .995 - .02 * (over ? 0 : 1), dx = Math.sin(th * .72), dz = -Math.cos(th * .72), round = Math.sqrt(Math.max(0, 1 - edge * edge)), d = s * len + round * .005; o.x = o.x * k + dx * d; o.z = o.z * k + dz * d;
  const w = Math.min(1, len / .06), wing = (o.x / .16) ** 2 * w, thick = lerp(.0068, .0052, s); o.y += -.012 * s * w - .05 * wing * s ** 1.1 - .03 * s * s * w + .014 * Math.sin(s * Math.PI) * w - edge * thick * lerp(.45, 1, w);
}, [0, 0, 1, .5], (u, v) => v < .5 ? .66 + .34 * smoothstep(v, 0, .12) : v < .56 ? .95 : .74 - .3 * smoothstep(v, .8, 1));

/* ---------- badge ---------- */
// Wraps flat artwork round the front of the crown. x runs right as you face the cap, d is how proud it stands
const MID = .053, SIZE = .056, n1 = new V();
function wrap(x, y, d, out) {
  const X = -x * SIZE, Y = MID + y * SIZE * .97; let lo = .05, hi = .75, a = 0; // find the spot on the cloth with this x and height
  for (let k = 0; k < 6; k++) { lo = .05; hi = .75; for (let i = 0; i < 16; i++) { const m = (lo + hi) / 2; crown(a, m, out); out.y < Y ? lo = m : hi = m; } crown(a, lo, out); a += (X - out.x) / .165; }
  crownNormal(a, lo, n1); return crown(a, lo, out).addScaledVector(n1, d);
}
function wrapped(g, shade) { // bends a geometry whose z is height, and paints it plain cloth
  g = g.index ? g : g.clone(); const p = g.attributes.position, v = new V(), n = p.count, uv = new Float32Array(n * 2), c = new Float32Array(n * 3), face = []; let top = 0; for (let i = 0; i < n; i++) top = Math.max(top, p.getZ(i));
  for (let i = 0; i < n; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); wrap(x, y, z, v); p.setXYZ(i, v.x, v.y, v.z); if (z > top - 1e-5) face.push([i, n1.x, n1.y, n1.z]); uv[i * 2] = .5 + x * .1; uv[i * 2 + 1] = .05 + y * .03; c.fill(shade(z), i * 3, i * 3 + 3); }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); if (!g.index) g.setIndex([...Array(n).keys()]); g.deleteAttribute('normal'); g.computeVertexNormals(); for (const f of face) g.attributes.normal.setXYZ(...f); return g; // flat tops shade like the crown under them
}
const G = new THREE.Shape(); { // a fat, slightly squared G
  const at = (r, d, sx = 1) => [Math.cos(d * Math.PI / 180) * r * .98 * sx, Math.sin(d * Math.PI / 180) * r]; const R = .72, I = .33, go = (r, a, b, sx) => { for (let i = 0; i <= 26; i++) G.lineTo(...at(r, a + (b - a) * i / 26, sx)); };
  G.moveTo(...at(R, 40)); go(R, 40, 318); G.lineTo(.62, .1); G.lineTo(.02, .1); G.lineTo(.02, -.17); G.lineTo(.28, -.17); go(I, 325, 42); G.closePath();
}
const letter = wrapped(new THREE.ExtrudeGeometry(G, { depth: .0035, bevelEnabled: true, bevelThickness: .0028, bevelSize: .035, bevelOffset: -.02, bevelSegments: 3, curveSegments: 4 }).deleteAttribute('uv').translate(0, 0, .0028), z => z > .006 ? 1 : .8);
const ring = wrapped(new THREE.TorusGeometry(1.02, .085, 10, 56).scale(1, 1, .055), () => .94);
const plate = wrapped(new THREE.RingGeometry(.0001, 1.02, 48, 9).translate(0, 0, .0016), () => 1); { const p = plate.attributes.position, c = plate.attributes.color; for (let i = 0; i < p.count; i++) { const k = 1 - .3 * smoothstep(Math.floor(i / 49), 7.4, 9); c.setXYZ(i, k, k, k); } }
const flat = g => { const o = g.toNonIndexed(); o.morphAttributes = {}; return o; }; // extruded parts have no shared corners to merge
export const clothGeometry = mergeGeometries([dome, lining, hem, brim, letter, ring].map(flat)), plateGeometry = plate;
const outline = mergeGeometries([dome, brim, hem].map(flat));

/* ---------- cloth ---------- */
// One picture for colour and one for relief. Top half: crown. Bottom half: brim, over and under.
const N = 1024, high = new Float32Array(N * N).fill(0), tone = new Uint8ClampedArray(N * N * 4);
const px = (x, y, h, k) => { x = ((x | 0) + N) % N; y |= 0; if (y < 0 || y >= N) return; high[y * N + x] += h; const i = (y * N + x) * 4; for (let q = 0; q < 3; q++) tone[i + q] *= k; };
{ let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, blot = Array.from({ length: 24 }, () => [rnd() * TAU, rnd() * TAU, 1 + Math.floor(rnd() * 5), 1 + Math.floor(rnd() * 5)]);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { // twill weave with a little wear
    const fade = y > N * .9 ? Math.max(0, 1 - (y - N * .9) / (N * .07)) : 1, tw = Math.sin((x + y) * TAU / 8) * .3 + Math.sin((x - y) * TAU / 4) * .16, f = blot[(x >> 5) % 24]; high[y * N + x] = tw * .5 * fade + (rnd() - .5) * .35;
    const wear = Math.sin(x / N * TAU * 3 + Math.sin(y / N * TAU * 2) * 2) * Math.sin(y / N * TAU * 5 + f[2] * 0), v = 240 + tw * 7 * fade + wear * 5 + (rnd() - .5) * 8, i = (y * N + x) * 4; tone[i] = tone[i + 1] = tone[i + 2] = v; tone[i + 3] = 255; }
  // stitch: a row of raised thread along a path, sunk into a soft groove
  const stitch = (len, at) => { for (let s = 0; s < len; s++) { const [x, y, nx, ny] = at(s / len), on = s % 13 < 9, bump = on ? Math.sin((s % 13 + .5) / 9 * Math.PI) : 0; for (let w = -4; w <= 4; w++) px(x + nx * w, y + ny * w, -1.5 * Math.exp(-w * w / 5) + (Math.abs(w) < 2 ? bump * 4.2 * (1 - Math.abs(w) / 2.4) : 0), Math.abs(w) < 2 && on ? 1.035 : 1 - .11 * Math.exp(-w * w / 4)); } };
  for (const a of [0, 1 / 6, 1 / 3, 2 / 3, 5 / 6]) { const X = a * N; for (let y = N / 2; y < N * .985; y++) for (let w = -4; w <= 4; w++) px(X + w, y, -3.4 * Math.exp(-w * w / 3), 1 - .2 * Math.exp(-w * w / 2)); for (const o of [-9, 9]) stitch(N * .46, s => [X + o * (1 - s * .1), N / 2 + s * N * .46, 1, 0]); }
  stitch(N, s => [s * N, N / 2 + 26, 0, 1]); stitch(N, s => [s * N, N / 2 + 38, 0, 1]);
  for (const v of [.4, .365, .3, .235, .17]) stitch(N, s => [s * N, v * N / 2, 0, 1]); for (const v of [.6, .66]) stitch(N, s => [s * N, v * N / 2, 0, 1]); // rows round the brim
}
const relief = new Uint8Array(N * N * 4); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const h = (a, b) => high[Math.min(N - 1, Math.max(0, b)) * N + (a + N) % N], dx = (h(x - 1, y) - h(x + 1, y)) * .34, dy = (h(x, y - 1) - h(x, y + 1)) * .34, l = 127 / Math.hypot(dx, dy, 1), i = (y * N + x) * 4; relief[i] = 128 + dx * l; relief[i + 1] = 128 + dy * l; relief[i + 2] = 128 + l; relief[i + 3] = 255; }
const texture = (d, srgb) => { const t = new THREE.DataTexture(d, N, N); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; };
const map = texture(new Uint8Array(tone.buffer), true), normalMap = texture(relief, false);
// Soft cloth, with the pale fuzz that felt shows at its edges
const cloth = () => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, map, normalMap, roughness: .78, metalness: 0, normalScale: new THREE.Vector2(.8, .8) }); m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'float fuzz = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 3.); outgoingLight += (diffuseColor.rgb * .4 + .02) * fuzz;\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => 'cloth'; return m; };

export class Hat extends THREE.Mesh {
  constructor(color) {
    super(clothGeometry, cloth()); this.plate = new THREE.Mesh(plateGeometry, cloth()); const line = new THREE.Mesh(outline, inkBody); line.userData.ink = true; this.add(this.plate, line); for (const m of [this, this.plate, line]) m.userData.shared = true; this.dye(color);
  }
  dye(color) { const c = new THREE.Color(color), pale = Math.min(c.r, c.g, c.b) > .8; this.material.color.copy(c); if (!pale) this.material.color.offsetHSL(0, .08, -.045); this.plate.material.color.set(pale ? 0xf2432f : 0xffffff); this.plate.material.emissive.set(pale ? 0x000000 : 0x4a4a50); } // a white cap gets a red badge, or its G would vanish
  dispose() { this.material.dispose(); this.plate.material.dispose(); }
}
