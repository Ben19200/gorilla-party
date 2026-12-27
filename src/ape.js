// The ape: head, torso and two rigged arms with fingers, unpacked from model.js.
import * as THREE from 'three';
import DATA from './model.js';
import FACE from './art/face.png';
import FUR from './art/fur.png';
import { toon } from './build.js';
const V = THREE.Vector3, M = THREE.Matrix4, UP = new V(0, 1, 0), raw = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const parts = DATA.parts.map(p => ({ pos: Float32Array.from(new Int16Array(raw(p.pos).buffer), v => v / 2e4), uv: Float32Array.from(new Int16Array(raw(p.uv).buffer), v => v / 4096), cat: raw(p.cat), idx: new Uint16Array(raw(p.idx).buffer), j: p.j && raw(p.j), w: p.w && raw(p.w) }));
export const NECK = [0, .5, 0], SHOULDER = [.156, .52, 0]; // where the head and arms join the body, in the ape's own space
const smoothstep = THREE.MathUtils.smoothstep;
// One vertex can appear twice where two colours meet; both copies share a normal so shading and outline stay whole
for (const p of parts) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p.pos, 3)); g.setIndex(new THREE.BufferAttribute(p.idx, 1)); g.computeVertexNormals(); const n = g.attributes.normal.array, sum = new Map(), key = i => p.pos.slice(i * 3, i * 3 + 3).join(); for (let i = 0; i < p.cat.length; i++) { const k = key(i), s = sum.get(k) || new V(); s.x += n[i * 3]; s.y += n[i * 3 + 1]; s.z += n[i * 3 + 2]; sum.set(k, s); } for (let i = 0; i < p.cat.length; i++) sum.get(key(i)).clone().normalize().toArray(n, i * 3); p.nor = n; }
const picture = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; }), [faceArt, furArt] = await Promise.all([picture(FACE), picture(FUR)]);
const furMap = new THREE.Texture(furArt); furMap.colorSpace = THREE.SRGBColorSpace; furMap.wrapS = furMap.wrapT = THREE.RepeatWrapping; furMap.anisotropy = 4; furMap.needsUpdate = true;
export const furMat = toon({ vertexColors: true, map: furMap });
const GAIN = 2.6; // the fur picture is mid grey, so coats are brightened to come out their own colour
// cat: 0 plain grey fur, 1 fur in the player's colour, 2 the face picture. Face triangles go last, as a second material.
function geometry(p, colour) {
  const g = new THREE.BufferGeometry(), col = new Float32Array(p.pos.length), c = new THREE.Color(), v = new V(), n = new V(), idx = [], face = []; g.setAttribute('position', new THREE.BufferAttribute(p.pos.slice(), 3)); g.setAttribute('normal', new THREE.BufferAttribute(p.nor.slice(), 3)); g.setAttribute('uv', new THREE.BufferAttribute(p.uv.slice(), 2));
  for (let i = 0; i < p.idx.length; i += 3) (p.cat[p.idx[i]] === 2 ? face : idx).push(p.idx[i], p.idx[i + 1], p.idx[i + 2]); g.setIndex([...idx, ...face]); if (face.length) { g.addGroup(0, idx.length, 0); g.addGroup(idx.length, face.length, 1); }
  for (let i = 0; i < p.cat.length; i++) { if (p.cat[i] === 1) { colour(c, v.fromArray(p.pos, i * 3), n.fromArray(p.nor, i * 3)); c.multiplyScalar(GAIN); } else c.setScalar(p.cat[i] ? 1 : GAIN * .5); c.toArray(col, i * 3); } g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
}
const tint = cast => ({ fur: new THREE.Color(cast.fur), tip: new THREE.Color(cast.tip), back: cast.back && new THREE.Color(cast.back) });
export function headGeometry(cast) { const t = tint(cast); return geometry(parts[0], (c, p) => c.copy(t.fur).lerp(t.tip, .1 + .5 * smoothstep(p.y, .1, .34))); }
export function torsoGeometry(cast) { const t = tint(cast); return geometry(parts[1], (c, p, n) => { c.copy(t.fur).lerp(t.tip, .1 + .45 * smoothstep(p.y, -.45, .1)); if (t.back && n.z > .3) c.copy(t.back); }).translate(...NECK); }

/* ---------- the face picture ---------- */
// At rest this is the picture untouched. Any other mood is redrawn over it in the same ink style.
const W = 360, clean = document.createElement('canvas'); clean.width = clean.height = W;
{ const x = clean.getContext('2d'); x.drawImage(faceArt, 0, 0, W, W); for (const [cx, cy, rx, ry] of [[111, 111, 63, 56], [248, 111, 63, 56], [180, 279, 84, 24]]) { x.save(); x.beginPath(); x.ellipse(cx, cy, rx, ry, 0, 0, 7); x.clip(); x.drawImage(furArt, 0, 0, W, W); x.restore(); } }
export class FaceArt {
  constructor() { const c = document.createElement('canvas'); c.width = c.height = W; this.x = c.getContext('2d'); this.map = new THREE.CanvasTexture(c); this.map.colorSpace = THREE.SRGBColorSpace; this.map.generateMipmaps = false; this.map.minFilter = THREE.LinearFilter; this.mat = toon({ map: this.map }); this.was = ''; this.draw(1, 1, 0, 0, 0, 0); }
  // eye size, lid (1 open), brow lift, brow tilt, mouth width and height
  draw(eye, lid, lift, tilt, wide, high) {
    const now = [eye * 30, lid * 5, lift * 300, tilt * 20, wide * 200, high * 300].map(Math.round).join(); if (now === this.was) return; this.was = now; this.map.needsUpdate = true;
    const x = this.x, open = high > .012, still = Math.abs(eye - 1) < .04 && lid === 1 && Math.abs(tilt) < .05 && Math.abs(lift) < .004, oval = (cx, cy, rx, ry, f) => { x.fillStyle = f; x.beginPath(); x.ellipse(cx, cy, Math.max(.5, rx), Math.max(.5, ry), 0, 0, 7); x.fill(); }; x.lineCap = x.lineJoin = 'round';
    if (still && !open) { x.drawImage(faceArt, 0, 0, W, W); return; } x.drawImage(clean, 0, 0);
    if (open) { const w = Math.min(118, 26 + wide * 900), h = Math.min(66, 8 + high * 430), cy = 276 - h * .28; oval(180, cy, w + 9, h + 9, '#000'); x.save(); x.beginPath(); x.ellipse(180, cy, w, h, 0, 0, 7); x.clip(); x.fillStyle = '#4a0f18'; x.fillRect(0, 0, W, W); oval(180, cy + h * .8, w * .62, h * .55, '#f0697a');
      x.fillStyle = '#fff'; x.strokeStyle = '#000'; x.lineWidth = 4; for (let i = -3; i < 3; i++) for (const s of [-1, 1]) { const t = w / 3, H = h * (s < 0 ? .42 : .3); x.beginPath(); x.roundRect(180 + i * t, s < 0 ? cy - h : cy + h - H, t, H, 5); x.fill(); x.stroke(); } x.restore(); }
    else x.drawImage(faceArt, 96, 256, 168, 46, 96, 256, 168, 46);
    const k = eye < 1 ? eye : 1 + (Math.min(eye, 2.9) - 1) * .3, small = 1 / Math.max(1, 1 + (eye - 1.3) * .75);
    for (const s of [-1, 1]) { const cx = 180 + s * (68.5 + (k - 1) * 40), cy = 111 - (k - 1) * 34, rx = 59 * k, ry = 51 * k * lid; oval(cx, cy, rx, ry, '#000'); if (lid > .5) { oval(cx, cy, rx - 5, ry - 5, '#fff'); oval(cx, cy, (rx - 10) * small, (ry - 9) * small, '#000'); oval(cx + 28 * k * small, cy - 26 * k * small, 11 * Math.max(.6, small) * k, 11 * Math.max(.6, small) * k, '#fff'); }
      if (Math.abs(tilt) > .1 || lift > .012) { x.strokeStyle = '#000'; x.lineWidth = 17; const y = cy - ry * (tilt > .1 ? .62 : 1) - 8 - lift * 260, d = tilt * 40; x.beginPath(); x.moveTo(cx - s * 48, Math.max(12, y + d)); x.quadraticCurveTo(cx, Math.max(8, y - 12), cx + s * 48, Math.max(12, y - d)); x.stroke(); } }
  }
  dispose() { this.map.dispose(); this.mat.dispose(); }
}
/* ---------- arms ---------- */
const inkArm = new THREE.MeshBasicMaterial({ color: 0x24102e, side: THREE.BackSide });
inkArm.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <skinning_vertex>', '#include <skinning_vertex>\n transformed += normalize(objectNormal) * clamp(distance(cameraPosition, transformed) * .0026, .0022, .02);'); };
// Rest pose: each arm bone looks down its own length; the hand looks along the fingers with the knuckles up
const REST = DATA.bones.map((l, s) => {
  const b = l.map(p => new V(...p)), look = (a, c) => new M().lookAt(a, c, UP).setPosition(a), f = b[12].clone().add(b[13]).multiplyScalar(.5).sub(b[2]).normalize(), z = f.clone().negate(), thumb = b[9].clone().add(b[10]).multiplyScalar(.5).sub(b[2]), x = thumb.addScaledVector(f, -thumb.dot(f)).normalize().multiplyScalar(s ? -1 : 1), y = new V().crossVectors(z, x), hand = new M().makeBasis(x, y, z).setPosition(b[2]), inv = hand.clone().invert(), local = b.map(p => p.clone().applyMatrix4(inv));
  return { len: [b[0].distanceTo(b[1]), b[1].distanceTo(b[2])], world: [look(b[0], b[1]), look(b[1], b[2]), hand, ...[3, 4, 5, 6, 7, 8, 9, 10, 11].map(i => hand.clone().multiply(new M().makeTranslation(local[i])))], local };
});
const q1 = new THREE.Quaternion(), m4 = new M(), v2 = new V(), v3 = new V(), v4 = new V(), v5 = new V(), GROW = 1.3;
export class Arm {
  constructor(cast, side, parent) {
    this.side = side; const s = side > 0 ? 1 : 0, R = this.rest = REST[s], p = parts[2 + s], t = tint(cast), n = p.cat.length, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
    const g = geometry(p, (c, q) => c.copy(t.fur).lerp(t.tip, .1 + .5 * smoothstep(-q.y, 0, .55)));
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { si[i * 4 + k] = p.j[i * 3 + k]; sw[i * 4 + k] = p.w[i * 3 + k] / 255; } g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    const m = this.mesh = new THREE.SkinnedMesh(g, furMat), bones = this.bones = R.world.map(() => new THREE.Bone()); m.add(bones[0], bones[1], bones[2]); this.joints = [0, 1, 2].map(f => [0, 1, 2].map(k => { const b = bones[3 + f * 3 + k], at = R.local[3 + f * 3 + k]; (k ? bones[2 + f * 3 + k] : bones[2]).add(b); b.position.copy(at); if (k) b.position.sub(R.local[2 + f * 3 + k]); return b; }));
    m.bind(new THREE.Skeleton(bones, R.world.map(w => w.clone().invert())), new M()); m.frustumCulled = false; m.userData.shared = true; m.name = 'arm';
    const ink = new THREE.SkinnedMesh(g, inkArm); ink.bind(m.skeleton, new M()); ink.frustumCulled = false; ink.userData.shared = ink.userData.ink = true; m.add(ink); parent.add(m); this.parts = [m]; this.curl = [.2, .25, .15]; this.want = [.2, .25, .15]; this.clock = 0;
  }
  bone(b, from, to, len) { b.position.copy(from); b.quaternion.setFromRotationMatrix(m4.lookAt(from, to, UP)); b.scale.z = Math.max(.1, from.distanceTo(to) / len); }
  // curl: how closed the index finger, the other finger and the thumb are, 0 to 1
  set(shoulder, hand, quat, yaw, curl) {
    const [up, fore, palm] = this.bones, now = performance.now(), k = Math.min(1, (now - this.clock) / 1000 * 18); this.clock = now; if (quat) palm.quaternion.copy(quat); palm.scale.setScalar(GROW);
    const wrist = v5.set(0, .012, .075).applyQuaternion(palm.quaternion).add(hand); palm.position.copy(wrist); // the grip point sits in the palm, just ahead of the wrist
    const d = shoulder.distanceTo(wrist), L = Math.max(.33, d * .505), rise = Math.sqrt(Math.max(0, L * L - d * d / 4)); v2.subVectors(wrist, shoulder).normalize();
    v3.set(this.side * .8, -.35, .75).applyAxisAngle(UP, yaw); v3.addScaledVector(v2, -v3.dot(v2)).normalize(); v4.lerpVectors(shoulder, wrist, .5).addScaledVector(v3, Math.min(rise, .24)); this.bone(up, shoulder, v4, this.rest.len[0]); this.bone(fore, v4, wrist, this.rest.len[1]);
    if (curl) for (let i = 0; i < 3; i++) this.want[i] = curl[i];
    this.joints.forEach((f, i) => { const c = this.curl[i] += (this.want[i] - this.curl[i]) * k; f.forEach((b, j) => { if (i < 2) b.rotation.set(-c * [1.35, 1.6, 1.1][j] + .12 * (1 - c), 0, 0); else b.rotation.set(-c * .5, this.side * -c * [.15, .5, .7][j], this.side * c * [1, .35, .2][j]); }); });
  }
  dispose(parent) { parent.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh.skeleton.dispose(); }
}
