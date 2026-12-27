import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { litMat, toon, inkBody, bananaGeometry } from './build.js';
import { Arm, FaceArt, NECK, SHOULDER, furMat, headGeometry, torsoGeometry } from './ape.js';
const V = THREE.Vector3, UP = new V(0, 1, 0), v1 = new V(), v4 = new V();

// Coats: fur, highlight, optional back
export const FURS = [
  { name: 'Chestnut', fur: 0x5a3626, tip: 0x8a5a3c }, { name: 'Silverback', fur: 0x2c2e38, tip: 0x565a6a, back: 0xb4bac4 },
  { name: 'Russet', fur: 0xb04c1a, tip: 0xe8843a }, { name: 'Chimp', fur: 0x35241d, tip: 0x6a4a38 },
  { name: 'Snow', fur: 0xd8dee8, tip: 0xffffff }, { name: 'Gold', fur: 0xe0a020, tip: 0xffdc6a },
  { name: 'Blueberry', fur: 0x2c50b8, tip: 0x6a96f4 }, { name: 'Bubblegum', fur: 0xe0559a, tip: 0xff9ccc },
  { name: 'Jungle', fur: 0x2f7a38, tip: 0x74c04a }, { name: 'Midnight', fur: 0x3a2468, tip: 0x8a5ae0 },
];
export const CAPS = [0xf2432f, 0xff8a1f, 0xffcf24, 0x8ad43a, 0x3fae3c, 0x18b8a6, 0x35c4f0, 0x2f78f0, 0x6a4ae0, 0xa64ae0, 0xf06bb0, 0xffffff, 0x9aa4b0, 0x3a3440, 0x8a5a34, 0xc8f060];
export const CAST = [{ name: 'Coco', color: CAPS[0], coat: 0 }, { name: 'Bongo', color: CAPS[7], coat: 1 }, { name: 'Mabel', color: CAPS[10], coat: 2 }, { name: 'Tank', color: CAPS[4], coat: 3 }];

/* The head, torso and arms come from ape.js; faces and caps are made here. */
function smooth(geo, color) { // solid colour, soft normals
  const g = geo.index ? geo.toNonIndexed() : geo; g.deleteAttribute('uv'); const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
function cap() { const color = 0xffffff; // soft flat cap with a stiff peak and a banana badge
  const g = [], dark = new THREE.Color(color).multiplyScalar(.72).getHex();
  const crown = new THREE.SphereGeometry(1, 26, 14, 0, Math.PI * 2, 0, Math.PI * .62), a = crown.attributes.position;
  for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), puff = 1 + .05 * Math.cos(Math.atan2(z, x) * 8) * Math.max(0, .8 - y); a.setXYZ(i, x * .15 * puff, y * .1 + (z < 0 ? -z * .028 : 0), z * .172 * puff - .008); }
  crown.computeVertexNormals(); g.push(smooth(crown, color)); g.push(smooth(new THREE.CylinderGeometry(.137, .131, .062, 26, 1, true).scale(1, 1, 1.12).translate(0, -.036, 0), dark));
  const peak = new THREE.SphereGeometry(1, 22, 10, Math.PI, Math.PI, 0, Math.PI), b = peak.attributes.position; // front half only
  for (let i = 0; i < b.count; i++) { const x = b.getX(i), y = b.getY(i), z = -Math.abs(b.getZ(i)); b.setXYZ(i, x * .132, y * .011 - .058 - x * x * .03 + z * .022, z * .125 - .1); }
  peak.computeVertexNormals(); const p2 = smooth(peak, dark); g.push(p2); { const c = p2.clone(), P = c.attributes.position, Nn = c.attributes.normal; for (let i = 0; i < P.count; i += 3) { const s = [0, 2, 1].map(k => [P.getX(i + k), P.getY(i + k), P.getZ(i + k)]); s.forEach((v, k) => { P.setXYZ(i + k, ...v); Nn.setXYZ(i + k, 0, 1, 0); }); } g.push(c); }
  return mergeGeometries(g).rotateX(-.06);
}
const badge = () => { const ban = bananaGeometry(.24, 0xffb800); ban.rotateX(-.32).translate(0, .028, -.206); return mergeGeometries([smooth(new THREE.CylinderGeometry(.046, .046, .012, 20).rotateX(Math.PI / 2 - .32).translate(0, .034, -.184), 0xffffff), ban]).rotateX(-.06); };
const HAT = [0, .335, .005]; // where the cap sits, measured from the neck

// How far each feature goes. Restraint is for other species.
const MOODS = { //  eye  browY  tilt  mouthW mouthH  hat  stretch  nod
  calm:  [1, 0, 0, .02, 0, 0, 1, 0], happy: [1.35, .02, -.18, .085, .06, .025, 1.06, .12], shock: [2.5, .06, -.12, .058, .115, .16, 1.28, .1],
  angry: [1.15, -.012, .62, .1, .055, 0, .9, -.22], sad: [1.6, .016, -.65, .05, .032, -.012, .86, -.3], smug: [.8, .008, .3, .075, .022, 0, 1.03, .2], strain: [.6, -.01, .45, .08, .03, 0, .95, -.05],
};
class Face {
  constructor(cast, parent) {
    this.cast = cast; const mk = (geo, to, line, mat = litMat) => { const m = new THREE.Mesh(geo, mat); m.userData.shared = true; to.add(m); if (line) { const q = new THREE.Mesh(geo, inkBody); q.userData.shared = q.userData.ink = true; m.add(q); } return m; };
    this.art = new FaceArt(); this.body = mk(torsoGeometry(cast), parent, true, furMat); this.head = new THREE.Group(); this.head.position.set(...NECK); parent.add(this.head); mk(headGeometry(cast), this.head, true, [furMat, this.art.mat]);
    this.hat = mk(cap(), this.head, true, toon({ vertexColors: true, color: cast.color })); mk(badge(), this.hat); this.lookUp = 0; this.p = [...MOODS.calm]; this.v = this.p.map(() => 0); this.mood = 'calm'; this.left = 0; this.talk = 0; this.blink = 2; this.wait = 0;
  }
  set(mood, dur = 1.5, talk = 0) { this.mood = mood; this.left = dur; this.talk = talk; }
  update(dt, t) {
    this.left -= dt; this.talk -= dt; const M = MOODS[this.left > 0 ? this.mood : 'calm'], p = this.p, talking = this.talk > 0; // each value is a loose spring, so faces overshoot and wobble
    const flap = talking ? .3 + 1.1 * Math.abs(Math.sin(t * 15) * Math.sin(t * 6.3 + 1)) : 1;
    for (let i = 0; i < 8; i++) { let to = M[i]; if (talking) { if (i === 4) to = Math.max(.05, to) * flap; if (i === 3) to = Math.max(.06, to) * (1.25 - flap * .3); if (i === 6) to += (flap - .8) * .14; if (i === 1) to += flap * .012; } this.v[i] += ((to - p[i]) * 260 - this.v[i] * 15) * dt; p[i] += this.v[i] * dt; }
    if ((this.blink -= dt) < -.12) this.blink = 1 + Math.random() * 3.5; const shut = this.blink < 0 && p[0] < 1.4 ? .12 : 1, e = Math.max(.2, p[0]);
    if ((this.wait -= dt) <= 0) { this.wait = .04; this.art.draw(e, shut, p[1], p[2], p[3], Math.max(0, p[4])); }
    const s = Math.max(.6, p[6]); this.head.scale.set(1 / Math.sqrt(s), s, 1 / Math.sqrt(s)); this.head.rotation.set(this.lookUp + p[7] + (talking ? Math.sin(t * 9) * .09 : 0), Math.sin(t * .7) * .12, talking ? Math.sin(t * 5.2) * .16 : 0); this.hat.position.set(0, HAT[1] + Math.max(-.01, p[5]), HAT[2]); this.hat.scale.setScalar(1.08); this.hat.rotation.set(.2, p[5] * 4, p[5] * 1.5);
  }
}

const shadowGeo = new THREE.CircleGeometry(0.36, 18).rotateX(-Math.PI / 2);
const shadowMat = new THREE.MeshBasicMaterial({ color: 0x10202a, transparent: true, opacity: 0.32, depthWrite: false });

export class Actor {
  constructor(id, scene) {
    this.id = id; this.scene = scene; this.human = this.local = id === 0; this.home = CAST[id]; this.pid = null;
    this.pos = new V(); this.yaw = 0; this.pitch = 0; this.hands = [new V(), new V()]; this.quats = [new THREE.Quaternion(), new THREE.Quaternion()]; this.handV = [0, 0]; this.curls = [[.2, .25, .15], [.2, .25, .15]]; this.net = null; this.air = null;
    this.root = new THREE.Group(); scene.add(this.root); this.look(CAST[id]);
    this.shadow = new THREE.Mesh(shadowGeo, shadowMat.clone()); scene.add(this.shadow);
    this.phase = Math.random() * 9; this.cheer = 0;
    this.reset(); this.stopThinking();
  }
  // Name and cap change at once; a new coat means growing a new body
  look({ name, color, coat }) {
    this.name = name; const fresh = !this.cast || this.cast.coat !== coat; this.cast = { ...FURS[coat], name, color, coat };
    if (fresh) {
      if (this.face) { this.root.clear(); this.face.body.geometry.dispose(); for (const a of this.arms) a.dispose(this.scene); this.face.head.traverse(o => o.geometry?.dispose()); this.face.art.dispose(); }
      this.arms = [-1, 1].map(s => new Arm(this.cast, s, this.scene)); this.face = new Face(this.cast, this.root); if (inkBody.userData.off) this.root.parent.traverse(o => { if (o.userData.ink) o.visible = false; });
    }
    this.face.hat.material.color.set(color); this.stale = true; this.root.visible = !this.local;
  }
  role(human, local) { if (human && !this.human) { this.think = null; this.hop = null; this.after = null; } this.human = human; this.local = local; this.net = null; this.air = null; this.face.lookUp = 0; this.root.visible = !local; }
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
    this.peak = Math.max(this.peak, this.bananas); if ((this.hop || this.air) && this.face.left <= 0) this.face.set('strain', .15); else if (this.cheer > 0 && this.face.left <= 0) this.face.set('happy', .4, .4); this.face.update(dt, t); if (this.local) return;
    if (this.net) { // someone else's machine says where this one is
      const n = this.net, k = Math.min(1, dt * 14), far = this.pos.distanceToSquared(n.pos) > 9; far ? this.pos.copy(n.pos) : this.pos.lerp(n.pos, k); this.yaw = n.yaw; this.air = n.air;
      if (this.human) { this.face.lookUp += (Math.max(-.7, Math.min(.7, n.pitch)) - this.face.lookUp) * k; this.hands.forEach((h, i) => { v4.copy(h); far ? h.copy(n.hands[i]) : h.lerp(n.hands[i], Math.min(1, dt * 20)); this.handV[i] = h.distanceTo(v4) / dt; this.quats[i].slerp(n.quats[i], k); }); this.poseRemote(dt); } else this.pose(dt, t); this.shadowAt(G); return;
    }
    if (this.human) { this.poseRemote(dt); return; }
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
    const cheer = this.cheer > 0, air = this.hop ? Math.min(1, this.hop.t) : this.air, k = air || 0, bob = Math.sin(t * 2.4 + this.phase);
    if (cheer) r.position.y += Math.abs(Math.sin(t * 9 + this.phase)) * 0.22;
    r.rotation.x = air ? (0.5 - k) * 0.7 : 0; r.rotation.z = cheer ? Math.sin(t * 9) * 0.12 : 0;
    r.scale.y = 1 + (air ? Math.sin(k * Math.PI) * 0.1 : bob * 0.015);
    r.updateMatrixWorld();
    this.arms.forEach((a, i) => {
      const s = i ? 1 : -1, hand = this.hands[i];
      if (cheer) hand.set(s * 0.42, 1.2 + Math.sin(t * 9 + i * 1.5) * 0.12, -0.05);
      else if (air) hand.set(s * 0.36, 0.1 + Math.sin(k * Math.PI) * 0.6, 0.3 - k * 0.85);
      else hand.set(s * 0.4, 0.075 + Math.max(0, Math.sin(t * 1.3 + this.phase + i * 3)) * 0.02, -0.2);
      r.localToWorld(hand); r.localToWorld(v1.set(s * SHOULDER[0], SHOULDER[1], SHOULDER[2])); const c = this.curls[i], drum = n => Math.max(0, Math.sin(t * 2.1 + this.phase + n * .9 + i * 2)) ** 6 * .5; // idle fingers drum the ground
      if (cheer) for (let n = 0; n < 3; n++) c[n] = .5 + .5 * Math.sin(t * 11 + n * 1.3 + i); else if (air) c[0] = c[1] = c[2] = k < .3 ? .7 : .05; else for (let n = 0; n < 3; n++) c[n] = .12 + drum(n);
      a.set(v1, hand, r.quaternion, r.rotation.y, c);
    });
  }
  poseRemote(dt) {
    const r = this.root; r.position.copy(this.pos); let dy = this.yaw - r.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); r.rotation.set(0, r.rotation.y + dy * Math.min(1, dt * 14), 0); r.scale.y = 1; r.updateMatrixWorld();
    this.arms.forEach((a, i) => { r.localToWorld(v1.set((i ? 1 : -1) * SHOULDER[0], SHOULDER[1], SHOULDER[2])); a.set(v1, this.hands[i], this.quats[i], r.rotation.y, this.curls[i]); });
  }
  shadowAt(G) {
    const y = G.stage.world.ground(this.pos.x, this.pos.z, this.pos.y + 0.3, 14);
    this.shadow.visible = y !== null && this.visible !== false;
    if (y !== null) { this.shadow.position.set(this.pos.x, y + 0.025, this.pos.z); this.shadow.scale.setScalar((this.ring || 1) / (1 + Math.max(0, this.pos.y - y) * 0.35)); }
  }
  show(on) { for (const a of this.arms) for (const p of a.parts) p.visible = on; if (!on) this.shadow.visible = false; }
  // Your own arms run from just under the eyes to wherever their hands are stuck
  poseHuman(head, yaw, hands, quats, G) {
    this.arms.forEach((a, i) => {
      const s = i ? 1 : -1; this.hands[i].copy(hands[i]); this.quats[i].copy(quats[i]);
      v1.set(s * 0.18, -0.26, 0.12).applyAxisAngle(UP, yaw).add(head);
      a.set(v1, hands[i], quats[i], yaw, this.curls[i]);
    });
    this.shadowAt(G);
  }
}
