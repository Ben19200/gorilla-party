import * as THREE from 'three';
import { Locomotion, EYE } from './locomotion.js';
import { Actor } from './gorilla.js';
import { Audio } from './audio.js';
import { UI, TalkBox, Panel } from './ui.js';
import { Net } from './net.js';
import { Voice } from './voice.js';
import { actions, turnName } from './computer.js';
import { settings, TURNS, cleanLook, cleanCode, myLook } from './settings.js';
import { setupForm } from './form.js';
import { Menu } from './menu.js';
import { bananaGeometry, litMat, inkBody } from './build.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { skyU, skyMat } from './decor.js';
import { buildLobby, buildStage, playParty } from './board.js';
import { MINIGAMES, playMinigame } from './minigames.js';
const V = THREE.Vector3, UP = new V(0, 1, 0), $ = id => document.getElementById(id);

/* ---------- renderer and lights ---------- */
const canvas = $('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor'); renderer.xr.setFoveation(1);
renderer.shadowMap.enabled = true; renderer.shadowMap.autoUpdate = false; // scenery shadows are drawn once per stage
const scene = new THREE.Scene(), rig = new THREE.Group(), camera = new THREE.PerspectiveCamera(78, 1, 0.04, 260); camera.rotation.order = 'YXZ'; rig.add(camera); scene.add(rig);
const hemi = new THREE.HemisphereLight(0xffffff, 0x6a5a48, 1.7), sun = new THREE.DirectionalLight(0xffffff, 2.4); sun.position.set(14, 30, 10); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -27, right: 27, top: 27, bottom: -27, near: 1, far: 80 }); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.06; hemi.layers.enable(1); sun.layers.enable(1); scene.add(hemi, sun);
const sky = new THREE.Mesh(new THREE.SphereGeometry(180, 24, 14), skyMat); sky.renderOrder = -1; sky.frustumCulled = false; scene.add(sky);
const veil = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6), new THREE.MeshBasicMaterial({ color: 0x2a1836, side: THREE.BackSide, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false })); veil.renderOrder = 99; veil.frustumCulled = false; camera.add(veil);

/* ---------- confetti ---------- */
class Sparks {
  constructor(n = 220) { this.m = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.06), new THREE.MeshBasicMaterial(), n); this.m.frustumCulled = false; this.p = Array.from({ length: n }, () => ({ pos: new V(), vel: new V(), life: 0 })); this.i = 0; this.x = new THREE.Matrix4(); this.c = new THREE.Color(); for (let i = 0; i < n; i++) { this.m.setMatrixAt(i, this.x.makeScale(0, 0, 0)); this.m.setColorAt(i, this.c); } scene.add(this.m); }
  burst(at, n, colors) { for (let k = 0; k < n; k++) { const i = this.i = (this.i + 1) % this.p.length, p = this.p[i]; p.pos.copy(at); p.vel.set(Math.random() - 0.5, Math.random() * 0.9 + 0.2, Math.random() - 0.5).multiplyScalar(4.5); p.life = 0.7 + Math.random() * 0.6; this.m.setColorAt(i, this.c.set(colors[k % colors.length])); } this.m.instanceColor.needsUpdate = true; }
  update(dt) { this.p.forEach((p, i) => { if (p.life <= 0) return; p.life -= dt; p.vel.y -= 8 * dt; p.pos.addScaledVector(p.vel, dt); const s = Math.max(0, Math.min(1, p.life * 2.5)); this.x.makeRotationY(p.life * 12).scale(new V(s, s, s)).setPosition(p.pos); this.m.setMatrixAt(i, this.x); }); this.m.instanceMatrix.needsUpdate = true; }
}

/* ---------- shared game state ---------- */
const loco = new Locomotion(), waits = [];
const EMOTES = [['Ooh ooh AHH AHH!', 'happy'], ['GRRRRRR!', 'angry'], ['WHAAAAT?!', 'shock'], ['Heh heh heh.', 'smug']], stages = new Set(), arr = v => [v.x, v.y, v.z], vec = a => new V(a[0], a[1], a[2]); let serial = 0;
// Calls that change what players see or hear act here and are also sent to everyone the host is running
const G = window.gorillaParty = {
  scene, renderer, camera, loco, vr: false, time: 0, stage: null, live: null, pen: null, running: false, started: false, me: 0, goalNow: ['', null, ''],
  audio: new Audio(), ui: new UI(scene), talk: new TalkBox(renderer, scene), fx: new Sparks(), actors: [0, 1, 2, 3].map(i => new Actor(i, scene)),
  get player() { return this.actors[this.me]; },
  get gang() { return this.actors.filter(a => a.human); }, // the real players. There are four seats, and empty ones stay out of sight
  other(a) { const l = this.gang.filter(o => o !== a); return l[Math.floor(Math.random() * l.length)] || null; },
  // A seat for somebody who arrives part-way through. In knockout games they watch until the next one.
  admit(a) { const s = this.stage, late = this.net.host && !!s.perch, near = this.gang.filter(o => o !== a); a.reset(); a.ready(); if (s.key === 'board') { a.tile = Math.min(...near.map(o => o.tile)); return [s.at(a), s.dirOf(a.tile)]; } if (late) { a.out = a.finished = true; return [s.perch, s.perchYaw]; } return [s.spawns[a.id] || s.spawns.find(Boolean), s.yaws[a.id] || 0]; },
  until(cond, timeout = Infinity) { const end = this.time + timeout; return new Promise(res => waits.push({ cond, end, res })); },
  wait(s) { return this.until(() => false, s); },
  hears({ to, not }) { const has = l => [].concat(l).includes(this.player); return to ? has(to) : !(not && has(not)); },
  show(title, sub, dur, color, o = {}) { if (o.here || this.hears(o)) this.ui.say(title, sub, dur, color || undefined); if (!o.here) this.net.event('show', [title, sub, dur, color], o); },
  duo(a, mine, theirs) { if (a.human) this.show(...mine.concat([undefined, undefined]).slice(0, 4), { to: a }); this.show(...theirs.concat([undefined, undefined]).slice(0, 4), a.human ? { not: a } : {}); },
  snd(name, ...args) { this.audio[name](...args); this.net.event('snd', [name, args]); },
  sndTo(a, name, ...args) { if (a.local) this.audio[name](...args); else if (a.human) this.net.event('snd', [name, args], { to: a }); },
  buzzTo(a, power, ms) { if (a.local) this.buzz(power, ms); else if (a.human) this.net.event('buzz', [power, ms], { to: a }); },
  burst(at, n, colors) { this.fx.burst(at, n, colors); this.net.event('burst', [arr(at), n, colors]); },
  mood(a, mood, dur, talk) { a.face.set(mood, dur, talk); this.net.event('mood', [a.id, mood, dur, talk]); },
  say(a, text, mood = 'happy', dur = 2.4) { if (!a) return; this.speak(a, text, mood, dur); this.net.event('say', [a.id, text, mood, dur]); },
  speak(a, text, mood, dur) { const talk = Math.min(dur, .4 + text.length * .045); a.face.set(mood, dur + .3, talk); this.talk.show(a, text, dur); this.audio.babble(a.id, talk); },
  goal(t, a, mine) { this.goalNow = [t, a ? a.id : null, mine ?? '']; }, timer(t) { this.ui.timer = t; },
  async countdown(s) { let left = s, beep = 6; const f = dt => { left -= dt; this.timer(left); if (left < beep && left > 0) { beep--; this.snd('tick'); } }; this.stage.updaters.push(f); await this.until(() => left <= 0); this.stage.updaters.splice(this.stage.updaters.indexOf(f), 1); },
  veil: 0, ownVeil: 0,
  dim(a, v) { if (!a) this.veil = v; else if (a.local) this.ownVeil = v; else if (a.human) this.net.event('veil', [v], { to: a }); }, async fadeOut(a) { this.dim(a, 1); await this.wait(0.28); }, fadeIn(a) { this.dim(a, 0); },
  setPen(a, p, r) { if (a.local) this.pen = p && { p, r }; else if (a.human) this.net.event('pen', [p && arr(p), r], { to: a }); },
  tp(a, p, yaw) { if (a.local) { this.teleport(p, yaw); return; } a.place(p, yaw); if (a.human && a.net) { a.net.pos.copy(p); a.net.yaw = yaw; a.hands.forEach((h, i) => { h.copy(p); a.net.hands[i].copy(p); }); a.tp++; this.net.event('tp', [arr(p), yaw, a.tp], { to: a }); } },
  arrive(at, yaw) { this.teleport(vec(at), yaw); },
  teleport(feet, yaw) { loco.teleport(feet.clone().setY(feet.y + EYE + 0.03), this.vr ? yaw - this.headYaw : yaw); if (!this.vr) view.pitch = -0.08; this.track(); },
  headYaw: 0, headPitch: 0, // where the real head points inside the play space
  track() { const p = this.player; p.pos.copy(loco.head).setY(loco.head.y - EYE); p.yaw = loco.yaw + (this.vr ? this.headYaw : 0); p.pitch = this.vr ? this.headPitch : view.pitch; },
  setStage(s) {
    if (this.stage && this.stage !== s) { scene.remove(this.stage.group); if (!this.stage.keep) this.old = this.stage; }
    if (this.old) { this.old.dispose(); stages.delete(this.old); this.old = null; } stages.add(s); this.stage = s; this.audio.play(s.key); this.clearLobs(); scene.add(s.group); loco.world = s.world; skyU.top.value.set(s.look.top); skyU.bottom.value.set(s.look.bottom); skyU.stars.value = s.look.stars; skyU.cloud.value.set(s.look.cloud); scene.fog = new THREE.Fog(s.look.fog, s.look.fogNear, s.look.fogFar); sun.color.set(s.look.sun); hemi.color.set(s.look.bottom).lerp(new THREE.Color(0xffffff), 0.65); renderer.shadowMap.needsUpdate = true; if (inkBody.userData.off) dropInk();
    if (!this.net.client) { s.serial = ++serial; if (this.net.host) this.net.cast({ t: 's', ...this.net.snapshot() }); } // the new place reaches players before anything that happens in it
  },
  mirror(key, arg) { this.pen = null; this.ownVeil = 0; this.setStage(buildStage(this, key, arg)); },
  buzz(power, ms, hand) { if (!power) return; session?.inputSources && [...session.inputSources].forEach(src => { if (hand === undefined || src.handedness === (hand ? 'right' : 'left')) src.gamepad?.hapticActuators?.[0]?.pulse?.(Math.min(1, power), ms); }); },

  /* ----- what players do to things and to each other; decided by the host ----- */
  touch(t, i) { if (t.local) { t.local(); return; } t.fx?.(); if (this.net.client) this.net.send({ t: 'hit', id: t.id }); else { this.net.event('fx', [t.id], { not: this.player }); this.stage.hits[t.id]?.(this.player); } },
  slapped(a, id) { const t = this.stage.targets.find(q => q.id === id); if (!t) return; t.fx?.(); this.net.event('fx', [id], { not: a }); if (Object.hasOwn(this.stage.hits, id)) this.stage.hits[id]?.(a); },
  tryShove(a, b) { if (!b?.human || a === b || !this.stage.shoves || !this.running || a.finished || b.finished || a.pos.distanceTo(b.pos) > 2.2 || this.time - (a.shoved ?? -9) < .4) return; a.shoved = this.time; this.shove(b, new V(b.pos.x - a.pos.x, 0, b.pos.z - a.pos.z).normalize(), 4.4, a); },
  shove(b, dir, power) {
    if (!this.running || b.finished) return; const v = dir.clone().multiplyScalar(power).setY(2.2); this.snd('bonk'); this.burst(b.pos.clone().setY(b.pos.y + .6), 8, [0xffffff, 0xffc91f]); this.mood(b, 'shock', .7, .4);
    if (b.local) loco.shove(v); else this.net.event('push', [arr(v)], { to: b });
  },
  emote(a, k) { const e = EMOTES[k]; if (!e || this.time - (a.emoted ?? -9) < 1.4) return; a.emoted = this.time; this.say(a, e[0], e[1], 1.7); },
  lob(by, o, v, n = 0) { // a banana peel through the air
    if (!this.stage.throws || this.time - (by.lobbed ?? -9) < .35) return; by.lobbed = this.time; const id = `${by.id}:${n || this.time.toFixed(3)}`; this.fly(id, by, o, v); if (this.net.client) this.net.send({ t: 'lob', o: arr(o), v: arr(v), n }); else this.net.event('lob', [id, by.id, arr(o), arr(v)], by.human ? { not: by } : {});
  },
  fly(id, by, o, v) { const m = new THREE.Mesh(peelGeo, litMat); m.userData.shared = true; m.position.copy(o); scene.add(m); lobs.push({ id, by, p: o.clone(), v: v.clone(), t: 0, m }); this.audio.hiss(1500, .12, .08); },
  splat(id, at, hit) { const i = lobs.findIndex(l => l.id === id); if (i >= 0) { scene.remove(lobs[i].m); lobs.splice(i, 1); } this.fx.burst(vec(at), hit === null ? 5 : 18, [0xffd12e, 0xfff3a8, 0xc8962a]); this.audio.hiss(500, .15, .22); if (hit === null) return; const a = this.actors[hit]; a.face.set('shock', 1.2, .5); if (a.local) { goo.left = 1.3; this.buzz(.9, 120); } },
  clearLobs() { for (const l of lobs) scene.remove(l.m); lobs.length = 0; },

  /* ----- starting over, and following a host ----- */
  abandon() { waits.length = 0; Object.assign(this, { live: null, running: false, pen: null, veil: 0, ownVeil: 0 }); this.goal(''); this.timer(null); for (const s of stages) if (s !== this.stage) { s.dispose(); stages.delete(s); } if (this.stage) this.stage.keep = false; this.actors.forEach(a => { a.cheer = 0; a.finished = a.out = false; a.team(null); }); },
  restart() { this.abandon(); if (!this.net.client) { this.me = 0; play(); } },
  quit() { if (this.net.client) this.net.leave('You left the server.'); else if (this.stage.key !== 'lobby') this.restart(); },
  openForm() { form.open(); },
};
// What a host may ask of this machine
G.remote = {
  show: (t, s, d, c) => G.ui.say(String(t), String(s ?? ''), d || 2, c || undefined), snd: (n, a) => { if (['banana', 'bad', 'tick', 'bonk', 'splash', 'boom', 'drum', 'fanfare'].includes(n)) G.audio[n](...a); }, buzz: (p, ms) => G.buzz(p, ms), burst: (p, n, c) => G.fx.burst(vec(p), Math.min(n, 80), c),
  mood: (i, m, d, t) => G.actors[i].face.set(m, d, t ?? 0), say: (i, t, m, d) => G.speak(G.actors[i], String(t), m, d), veil: v => { G.ownVeil = v; }, pen: (p, r) => { G.pen = p && { p: vec(p), r }; }, fx: id => G.stage.targets.find(t => t.id === id)?.fx?.(), push: v => loco.shove(vec(v)), lob: (id, by, o, v) => G.fly(id, G.actors[by], vec(o), vec(v)), splat: (id, at, hit) => G.splat(id, at, hit),
};
const lobs = [], peelGeo = mergeGeometries([0, 1, 2, 3].map(i => bananaGeometry(.95).rotateZ(1.9).translate(.07, -.02, 0).rotateY(i * Math.PI / 2)));
const goo = { left: 0, m: [[-.18, .1, .11], [.2, .13, .09], [.05, -.12, .13], [-.27, -.1, .06], [.29, -.06, .07], [0, .2, .06]].map(([x, y, r]) => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 18), new THREE.MeshBasicMaterial({ color: 0xffd12e, transparent: true, opacity: .9, depthTest: false, depthWrite: false, fog: false })); m.position.set(x, y, -.6); m.renderOrder = 98; m.visible = false; camera.add(m); return m; }) };
G.voice = new Voice(G); G.net = new Net(G); G.voice.volume = settings.volume; G.do = actions(G);
function moveLobs(dt) {
  for (const l of [...lobs]) {
    l.t += dt; l.v.y -= 9.8 * dt; l.p.addScaledVector(l.v, dt); l.m.position.copy(l.p); l.m.rotation.set(l.t * 9, l.t * 7, 0); let hit = null;
    if (!G.net.client && l.t > .06) { hit = G.actors.find(a => a.human && a !== l.by && !a.out && Math.hypot(a.pos.x - l.p.x, a.pos.y + .5 - l.p.y, a.pos.z - l.p.z) < .48); if (hit) { const at = arr(l.p); G.splat(l.id, at, hit.id); G.net.event('splat', [l.id, at, hit.id]); G.stage.onSplat?.(l.by, hit); continue; } }
    const y = G.stage.world.ground(l.p.x, l.p.z, l.p.y + .35, .4); if (y !== null || l.t > 5 || l.p.y < G.stage.killY) G.splat(l.id, arr(l.p), null);
  }
  goo.left -= dt; goo.m.forEach((m, i) => { m.visible = goo.left > 0; if (m.visible) { m.scale.set(Math.min(1, goo.left * 2), Math.min(1, goo.left * 2) * (1 + (1.3 - goo.left) * .4), 1); m.position.y -= dt * .05 * (i % 3); } });
}
// Two raised hands meeting is a high five. On the board it pays, once a minute per pair.
const fives = new Map();
function highFives() {
  if (G.net.client || !G.net.on || G.running) return; const H = G.actors.filter(a => a.human);
  H.forEach((a, i) => H.slice(i + 1).forEach(b => { const k = a.id + '-' + b.id, last = fives.get(k) || { at: -9, paid: -99 }; if (G.time - last.at < 2) return; for (const p of a.hands) for (const q of b.hands) if (p.distanceTo(q) < .22 && p.y > a.pos.y + .45) { last.at = G.time; const pay = G.stage.key === 'board' && G.time - last.paid > 60; if (pay) { last.paid = G.time; a.bananas += 2; b.bananas += 2; } fives.set(k, last); G.burst(p.clone().lerp(q, .5), 24, [0xffc91f, 0xff8fd0, 0x6affe0]); G.snd('banana'); G.show('High five!', pay ? `+2 bananas for ${a.name} and ${b.name}` : `${a.name} and ${b.name}`, 1.4); for (const o of [a, b]) { G.buzzTo(o, 1, 90); G.mood(o, 'happy', 1.5); } return; } }));
}
// Name tags float over real players
const tags = G.actors.map(() => { const p = new Panel(1.1, .24, 512); p.mesh.visible = false; scene.add(p.mesh); return p; });
function nameTags() { G.actors.forEach((a, i) => { const m = tags[i].mesh, on = m.visible = a.human && !a.local && G.started; if (!on) return; const talk = a.voice > .015, d = loco.head.distanceTo(a.pos); tags[i].draw([{ t: a.name, size: 84, color: talk ? '#8dff8a' : '#ffffff' }], { pad: 24, edge: talk ? '#8dff8a' : null }); m.position.copy(a.pos); m.position.y += 1.32 + d * .015; m.scale.setScalar(.75 + d * .05); m.lookAt(loco.head); }); }
function portraits() { const a = G.actors.find(o => o.stale); if (!a || !G.ui.faces) return; a.stale = false; a.face.set('happy', 9); for (let i = 0; i < 70; i++) a.face.update(1 / 60, 0); const y = a.root.rotation.x; a.root.rotation.x = 0; a.root.updateMatrixWorld(true); const cv = G.talk.portrait(a); a.root.rotation.x = y; a.face.left = 0; G.ui.faces[a.id] = { cv, url: cv.toDataURL() }; a.ver = (a.ver || 0) + 1; }
loco.onSlap = (i, speed, c) => { G.audio.slap(speed, c?.surface); G.buzz(Math.min(1, 0.12 + speed * 0.1), 25, i); };

/* ---------- input ---------- */
const keys = new Set(), view = { pitch: -0.05, phase: 0, punch: [0, 0], next: 0 }, stick = { x: 0, y: 0, id: null }, look = { id: null };
let session = null, refSpace = null, jumpBtn = false, snapReady = true;
const blank = () => ({ pos: new V(), quat: new THREE.Quaternion(), valid: false, grip: false, curl: [.1, .1, 0] }); const xrIn = { head: new V(0, 1.6, 0), hands: [blank(), blank()] };
const headQ = new THREE.Quaternion(), fwd = new V(), quats = [new THREE.Quaternion(), new THREE.Quaternion()], shown = [new V(), new V()];

function punch() {
  if (!G.started || G.vr) return; const i = view.next; view.next = 1 - i; view.punch[i] = 1; G.audio.hiss(900, 0.08, 0.06);
  // On a screen, a slap reaches whatever you are looking at nearby.
  camera.getWorldDirection(fwd); let best = null, bs = 0.86; const d = new V();
  for (const t of G.stage.targets) { if (!t.assist) continue; d.subVectors(t.pos, loco.head); const L = d.length(); if (L > 3.2) continue; const s = d.divideScalar(L).dot(fwd) + (L < 1 ? 0.12 : 0); if (s > bs) { bs = s; best = t; } }
  if (best) { G.touch(best, i); G.audio.slap(4, 'wood'); }
  if (G.stage.shoves) { let near = null, nd = 1.75; for (const a of G.gang) if (!a.local) { d.subVectors(a.pos, G.player.pos); const L = d.length(); if (L < nd && (d.x * fwd.x + d.z * fwd.z) / (L || 1) > .4) { nd = L; near = a; } } if (near) shoveFrom(near); }
}
function shoveFrom(a) { if (G.net.client) { if (G.time - (G.shoveT ?? -9) > .4) { G.shoveT = G.time; G.net.send({ t: 'shove', id: a.id }); } } else G.tryShove(G.player, a); }
function throwFlat() { if (!G.started || G.vr) return; camera.getWorldDirection(fwd); G.lob(G.player, loco.head.clone().addScaledVector(fwd, .45), fwd.clone().multiplyScalar(10).setY(fwd.y * 10 + 1.6), ++lobN); }
function emote(k) { if (!G.started) return; if (G.net.client) G.net.send({ t: 'mood', k }); else G.emote(G.player, k); }
let lobN = 0; const held = [0, 1].map(() => { const m = new THREE.Mesh(peelGeo, litMat); m.visible = false; m.userData.shared = true; scene.add(m); return { m, on: false, track: [] }; });
// Hold trigger to pick up a peel, swing, let go
function throwVR(i, h, dt) {
  const q = held[i], at = shown[i]; q.track.push([G.time, at.clone()]); while (q.track.length > 2 && G.time - q.track[0][0] > .09) q.track.shift();
  if (h.trigger && !q.was && G.stage.throws) { q.on = true; G.buzz(.4, 30, i); } if (q.on && !h.trigger) { q.on = false; const [t0, p0] = q.track[0], v = at.clone().sub(p0).divideScalar(Math.max(.02, G.time - t0)).multiplyScalar(1.5).clampLength(0, 15); if (v.length() > 1.2) G.lob(G.player, at.clone(), v, ++lobN); }
  if (!G.stage.throws || !h.valid) q.on = false; q.was = h.trigger; q.m.visible = q.on; q.m.position.copy(at); q.m.position.y += .06;
}
addEventListener('keydown', e => { if (e.repeat || form.isOpen) return; if (e.code === 'KeyQ') throwFlat(); if (e.code === 'KeyE' && G.started) form.open(); { const k = /^Digit([1-4])$/.exec(e.code); if (k) emote(k[1] - 1); } keys.add(e.code); if (e.code === 'KeyM') mute(); if (e.code === 'KeyF') punch(); if (G.started && ['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault(); });
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
const turnView = (dx, dy, k) => { loco.yaw -= dx * k; view.pitch = Math.max(-1.45, Math.min(1.45, view.pitch - dy * k)); };
let drag = null;
canvas.addEventListener('pointerdown', e => {
  if (!G.started || G.vr) return;
  if (e.pointerType === 'touch') { canvas.setPointerCapture(e.pointerId); if (e.clientX < innerWidth * 0.45 && stick.id === null) Object.assign(stick, { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0 }); else if (look.id === null) Object.assign(look, { id: e.pointerId, px: e.clientX, py: e.clientY, moved: 0 }); return; }
  if (document.pointerLockElement === canvas) { punch(); return; }
  drag = { x: e.clientX, y: e.clientY, moved: 0 }; try { const p = canvas.requestPointerLock?.(); p?.catch?.(() => {}); } catch { /* drag to look still works */ }
});
addEventListener('pointermove', e => {
  if (e.pointerType === 'touch') { if (e.pointerId === stick.id) { const dx = (e.clientX - stick.ox) / 55, dy = (e.clientY - stick.oy) / 55, l = Math.max(1, Math.hypot(dx, dy)); stick.x = dx / l; stick.y = -dy / l; } else if (e.pointerId === look.id) { const dx = e.clientX - look.px, dy = e.clientY - look.py; look.px = e.clientX; look.py = e.clientY; look.moved += Math.abs(dx) + Math.abs(dy); turnView(dx, dy, 0.006); } return; }
  if (document.pointerLockElement === canvas) turnView(e.movementX, e.movementY, 0.0023); else if (drag) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.moved += Math.abs(dx) + Math.abs(dy); turnView(dx, dy, 0.005); }
});
const lift = e => { if (e.pointerId === stick.id) Object.assign(stick, { id: null, x: 0, y: 0 }); if (e.pointerId === look.id) { if (look.moved < 8 && e.type === 'pointerup') punch(); look.id = null; } if (drag && e.pointerType !== 'touch') { if (drag.moved < 5 && document.pointerLockElement !== canvas) punch(); drag = null; } };
addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
const jb = $('jump'); jb.addEventListener('pointerdown', e => { e.preventDefault(); jumpBtn = true; jb.setPointerCapture(e.pointerId); }); for (const n of ['pointerup', 'pointercancel']) jb.addEventListener(n, () => { jumpBtn = false; }); $('slap').addEventListener('pointerdown', e => { e.preventDefault(); punch(); });
$('throw').addEventListener('pointerdown', e => { e.preventDefault(); throwFlat(); });
canvas.addEventListener('contextmenu', e => e.preventDefault());

// No controllers: read real fingers. A fist grips, a pinch throws.
function bareHand(frame, src, h) {
  const P = n => frame.getJointPose(src.hand.get(n), refSpace)?.transform, at = n => { const t = P(n); return t && new V().copy(t.position); }, w = P('wrist'), wr = at('wrist'); if (!w) return; h.quat.copy(w.orientation);
  const bend = f => { const a = at(f + '-finger-phalanx-proximal'), b = at(f + '-finger-tip'); return a && b ? Math.max(0, Math.min(1, (1.8 - b.distanceTo(wr) / Math.max(.01, a.distanceTo(wr))) / .85)) : 0; }, knuckle = at('middle-finger-phalanx-proximal'), thumb = at('thumb-tip');
  h.curl[0] = bend('index'); h.curl[1] = (bend('middle') + bend('ring')) / 2; if (knuckle && thumb) h.curl[2] = Math.max(0, Math.min(1, (.95 - thumb.distanceTo(knuckle) / Math.max(.01, wr.distanceTo(knuckle))) / .55)); h.grip = h.curl[1] > .65;
}
function readXR(frame, dt) {
  const vp = frame.getViewerPose(refSpace); if (vp) { xrIn.head.copy(vp.transform.position); headQ.copy(vp.transform.orientation); fwd.set(0, 0, -1).applyQuaternion(headQ); if (Math.hypot(fwd.x, fwd.z) > 0.2) G.headYaw = Math.atan2(-fwd.x, -fwd.z); G.headPitch = Math.asin(Math.max(-1, Math.min(1, fwd.y))); }
  xrIn.hands.forEach(h => { h.valid = false; }); let turn = 0;
  for (const src of frame.session.inputSources) {
    const i = src.handedness === 'left' ? 0 : src.handedness === 'right' ? 1 : -1; if (i < 0) continue; const h = xrIn.hands[i];
    const g = frame.getPose(src.gripSpace || src.targetRaySpace, refSpace), r = frame.getPose(src.targetRaySpace, refSpace); if (!g) continue;
    h.valid = true; h.pos.copy(g.transform.position); h.quat.copy((r || g).transform.orientation); const b = src.gamepad?.buttons; h.grip = !!(b?.[1]?.pressed || b?.[1]?.value > 0.6); h.trigger = !!(b?.[0]?.pressed || b?.[0]?.value > 0.6);
    { const v = n => Math.max(b?.[n]?.value || 0, b?.[n]?.touched ? .22 : .04), c = h.curl; c[0] = v(0); c[1] = Math.max(.08, v(1)); c[2] = [2, 3, 4, 5].some(n => b?.[n]?.touched || b?.[n]?.pressed) ? .85 : .05; } // lift a finger off the controller and it straightens
    if (src.hand && frame.getJointPose) bareHand(frame, src, h);
    [4, 5].forEach((n, j) => { const on = !!b?.[n]?.pressed, k = i * 2 + j; if (on && !h['b' + n]) emote(k); h['b' + n] = on; });
    if (i === 0) { G.leaveT = b?.[3]?.pressed ? (G.leaveT || 0) + dt : 0; if (G.leaveT > 1.5) { G.leaveT = -99; G.quit(); } if (!b?.[3]?.pressed && h.stick > 0 && h.stick < .5) menu.toggle(); h.stick = Math.max(0, G.leaveT); }
    if (i === 1) turn = src.gamepad?.axes[2] || 0;
  }
  if (!settings.turn) { if (Math.abs(turn) > 0.15) loco.turn(-turn * dt * 2.1); }
  else if (Math.abs(turn) < 0.3) snapReady = true; else if (snapReady && Math.abs(turn) > 0.7) { snapReady = false; loco.turn(-Math.sign(turn) * settings.turn * Math.PI / 180); }
}

/* ---------- one tick of the game ---------- */
const qYaw = new THREE.Quaternion(), eul = new THREE.Euler(0, 0, 0, 'YXZ'), inside = [new Set(), new Set()];
function moveHuman(dt) {
  if (G.vr) loco.updateArms(dt, xrIn);
  else {
    const k = (a, b) => (keys.has(a) || keys.has(b) ? 1 : 0); let x = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft') + stick.x, y = k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown') + stick.y; const l = Math.max(1, Math.hypot(x, y));
    loco.updateKeys(dt, { x: x / l, y: y / l, jump: keys.has('Space') || jumpBtn });
  }
  if (G.pen) { const dx = loco.head.x - G.pen.p.x, dz = loco.head.z - G.pen.p.z, d = Math.hypot(dx, dz); if (d > G.pen.r) { const s = G.pen.r / d - 1; loco.pos.x += dx * s; loco.pos.z += dz * s; loco.syncHead(); } }
  G.track();
  if (G.player.pos.y < G.stage.killY && !(G.stage.fallOut && G.running && !G.player.out)) { G.audio.splash(); G.fx.burst(loco.head, 20, [0x8fdcd0, 0xffffff]); const [p, yw] = G.player.out && G.running && G.stage.perch ? [G.stage.perch, G.stage.perchYaw] : G.stage.respawn(); G.teleport(p, yw); }
  rig.position.copy(loco.pos); rig.rotation.y = loco.yaw;
  if (G.vr) xrIn.hands.forEach((h, i) => { qYaw.setFromAxisAngle(UP, loco.yaw); quats[i].copy(qYaw).multiply(h.quat); if (h.valid) shown[i].copy(loco.hands[i].last); h.curl.forEach((c, n) => { G.player.curls[i][n] = c; }); });
  else {
    camera.position.set(0, 0, 0); camera.rotation.set(view.pitch, 0, 0); const sp = Math.hypot(loco.vel.x, loco.vel.z); view.phase += dt * sp * 2.1; const run = Math.min(1, sp / 3) * (loco.grounded ? 1 : 0.2);
    for (const i of [0, 1]) {
      const s = i ? 1 : -1, w = Math.sin(view.phase + i * Math.PI), p = view.punch[i] = Math.max(0, view.punch[i] - dt * 4), e = Math.sin(p * Math.PI); const h = shown[i];
      h.set(s * (0.3 - e * 0.18), -0.34 + Math.max(0, w) * run * 0.16 + (loco.climbing ? 0.45 + Math.sin(G.time * 11 + i * Math.PI) * 0.2 : 0), -0.52 - Math.cos(view.phase + i * Math.PI) * run * 0.16);
      { const c = G.player.curls[i], g = Math.max(e > .05 ? 1 : 0, loco.climbing ? .75 : 0); for (let n = 0; n < 3; n++) c[n] = Math.max(g, .1 + .14 * Math.sin(G.time * 1.7 + n + i * 2) ** 2 + run * .35 * Math.max(0, w)); } h.lerp(new V(s * 0.08, -0.08, -1.05), e); h.applyEuler(eul.set(view.pitch * (0.55 + e * 0.45), loco.yaw, 0)).add(loco.head); quats[i].setFromEuler(eul.set(view.pitch * 0.6 + (loco.climbing ? 1 : 0), loco.yaw, 0));
    }
  }
  G.player.poseHuman(loco.head, G.player.yaw, shown, quats, G); Object.assign(G.audio.listener, { x: loco.head.x, y: loco.head.y, z: loco.head.z });
  if (G.vr) for (const i of [0, 1]) { if (G.stage.shoves && xrIn.hands[i].valid) { const sp = shown[i].distanceTo(held[i].last ||= shown[i].clone()) / dt; held[i].last.copy(shown[i]); if (sp > 1.4 && sp < 30) for (const a of G.gang) if (!a.local && Math.hypot(a.pos.x - shown[i].x, a.pos.z - shown[i].z) < .44 && Math.abs(a.pos.y + .5 - shown[i].y) < .55) { shoveFrom(a); G.buzz(.8, 60, i); } } throwVR(i, xrIn.hands[i], dt); }
  if (G.vr) for (const i of [0, 1]) for (const t of [...G.stage.targets]) {
    if (t.local) continue;
    const now = xrIn.hands[i].valid && (t.test ? t.test(shown[i]) : shown[i].distanceTo(t.pos) < t.r + 0.07); if (now && !inside[i].has(t)) { inside[i].add(t); G.buzz(0.7, 40, i); G.touch(t, i); } else if (!now) inside[i].delete(t);
  }
}
G.step = dt => {
  if (!G.stage) return;
  G.time += dt; const s = G.stage; if (G.started) moveHuman(dt); else orbit();
  for (const f of [...s.updaters]) f(dt, G.time); for (const a of G.actors) a.update(dt, G.time, G);
  menu.update(dt, shown, G.vr ? xrIn.hands.map(h => h.valid) : [false, false]); moveLobs(dt); highFives(); G.voice.update(dt); nameTags(); portraits(); G.net.tick(dt); form.tick(dt); G.ui.goal = G.goalNow[1] === G.me ? G.goalNow[2] : G.goalNow[0];
  G.fx.update(dt); veil.material.opacity += (Math.max(G.veil, G.ownVeil) - veil.material.opacity) * Math.min(1, dt * 14); veil.visible = veil.material.opacity > 0.01;
  G.ui.scores(G.gang.map(a => (G.live ? { id: a.id, name: a.name, color: a.cast.color, score: G.live[a.id], dim: a.out, v: a.ver, me: a.local, talk: a.voice > .015 } : { id: a.id, name: a.name, color: a.cast.color, golds: a.golds, bananas: a.bananas, v: a.ver, me: a.local, talk: a.voice > .015 })));
  G.ui.update(dt, G.vr, loco.head, G.player.yaw, G.vr && xrIn.hands[0].valid ? shown[0] : null);
  G.talk.update(dt, G.time, G.vr, loco.head, G.ui.yaw, camera);
  for (let i = waits.length - 1; i >= 0; i--) { const w = waits[i], ok = w.cond(); if (ok || G.time >= w.end) { waits.splice(i, 1); w.res(!!ok); } }
  skyU.time.value = G.time; sky.position.set(rig.position.x, 0, rig.position.z);
};
const MEET = new V(1.1, .04, -1.7);
// Before play begins the camera drifts across the lobby
function orbit() { if (G.stage.key === 'lobby') { G.player.place(MEET, Math.PI - .25); if (G.time % 7 < .02) G.player.cheer = 1.3; } const a = Math.sin(G.time * 0.12) * 0.35, wide = innerWidth / innerHeight > 1; rig.position.set(Math.sin(a) * 4, 5.6, 3.6); rig.rotation.y = a * 0.7 + (wide ? 0.2 : 0); camera.position.set(0, 0, 0); camera.rotation.set(wide ? -0.36 : -0.42, 0, 0); }

/* ---------- game flow ---------- */
async function lobby() {
  let choose; const chosen = new Promise(r => { choose = r; }), s = buildLobby(G); s.hits.go = () => choose({ rounds: s.st.rounds }); for (const n of [3, 5, 8]) s.hits['r' + n] = () => { s.st.rounds = n; };
  for (const d of MINIGAMES) s.hits['mg:' + d.key] = a => { if (d.many && G.gang.length < 2) G.show(d.name, 'This one needs 2 players. Invite a friend online.', 3, undefined, { to: a }); else choose({ practice: d }); };
  if (G.stage) await G.fadeOut(); G.setStage(s); G.live = null; G.timer(null); G.goal(G.started && !G.vr ? 'Slap the red button to start' : '');
  G.actors.forEach((a, i) => { a.ready(); a.cheer = 0; a.team(null); G.tp(a, s.spawns[i], s.yaws[i]); });
  G.fadeIn(); return chosen;
}
async function play() { // the host's game, over and over. abandon() leaves it waiting forever, which ends it.
  for (;;) { G.actors.forEach(a => a.reset()); const c = await lobby(); G.goal(''); await G.wait(0.4); if (c.practice) await playMinigame(G, c.practice, true); else await playParty(G, c.rounds); }
}
function main() { G.player.look(cleanLook(myLook())); G.actors.forEach(a => { a.root.rotation.y = 0; a.root.position.set(0, 0, 0); }); G.ui.faces = []; for (const _ of G.actors) portraits(); play(); }
function begin() { G.started = true; document.body.classList.add('playing'); G.audio.start(); if (!G.net.client) G.goal(G.vr || G.stage.key !== 'lobby' ? '' : 'Slap the red button to start'); G.teleport(...G.stage.respawn()); }
G.menu = new Menu(G, { mute: () => mute() }); const menu = G.menu;
function mute() { $('mute').textContent = G.audio.toggle() ? 'Sound off' : 'Sound on'; }
$('mute').addEventListener('click', mute); $('play').addEventListener('click', () => { begin(); canvas.focus(); });

/* ---------- getting into VR ---------- */
const vrBtn = $('vr'), hudVr = $('hudvr'), playBtn = $('play'), note = $('vrnote'), HOME = 'https://ben19200.github.io/gorilla-party/';
const headset = /OculusBrowser|Quest|Pico|Wolvic|\bVR\b/i.test(navigator.userAgent); let framed = false; try { framed = self !== top; } catch { framed = true; }
const tell = (text, link) => { note.textContent = text; if (link) { const a = document.createElement('a'); a.href = link; a.target = '_blank'; a.rel = 'noopener'; a.textContent = link.replace('https://', ''); note.append(' ', a); } };
async function checkVR() {
  let ok = false; try { ok = !!(await navigator.xr?.isSessionSupported('immersive-vr')); } catch { /* blocked inside a frame */ }
  vrBtn.hidden = hudVr.hidden = !ok; playBtn.hidden = ok && headset; playBtn.classList.toggle('second', ok || headset);
  if (ok) tell(headset ? 'Press Enter VR, then allow it if the browser asks. You move by swinging your arms.' : 'Clear some space around you. You will swing your arms a lot.');
  else if (framed) tell('VR is blocked inside this page. For VR, open this in your headset’s browser:', HOME);
  else if (headset) tell('This browser is not offering VR. Open this page in the headset’s own browser, and check VR is allowed for this site.');
  else tell('To play in VR, open this page in your headset’s browser.');
}
if (location.hostname.endsWith('github.io') || location.hostname === 'localhost') navigator.serviceWorker?.register('sw.js').catch(() => {}); // keeps a copy for playing offline
checkVR(); navigator.xr?.addEventListener?.('devicechange', checkVR);

let entering = false;
async function enterVR() {
  if (entering || session) return; entering = true; let s = null;
  try {
    s = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'hand-tracking'] });
    // Without a floor the headset starts at height zero, which arm movement copes with fine.
    try { await s.requestReferenceSpace('local-floor'); renderer.xr.setReferenceSpaceType('local-floor'); } catch { renderer.xr.setReferenceSpaceType('local'); }
    if (document.pointerLockElement) document.exitPointerLock();
    await renderer.xr.setSession(s); session = s; refSpace = renderer.xr.getReferenceSpace(); G.vr = true; Object.assign(stick, { id: null, x: 0, y: 0 }); keys.clear(); jumpBtn = false; loco.resetHands(); loco.headLocal.set(0, 1.6, 0);
    if (!G.started) begin(); else { G.audio.start(); G.teleport(G.player.pos.clone(), G.player.yaw); } G.settle = 4; // re-place once the first real head pose arrives
    if (G.goalNow[0] === 'Slap the red button to start') G.goal('');
    s.addEventListener('end', () => { const p = G.player.pos.clone(), y = G.player.yaw; session = null; G.vr = false; loco.headLocal.set(0, 0, 0); loco.vel.set(0, 0, 0); G.teleport(p, y); resize(); });
  } catch (e) {
    s?.end?.().catch(() => {}); const why = `VR did not start: ${e.message || e.name}.`; tell(`${why} Press Enter VR to try again.`); playBtn.hidden = false; if (G.started) G.show('VR did not start', e.message || e.name, 5, undefined, { here: true });
  } finally { entering = false; }
}
vrBtn.addEventListener('click', enterVR); hudVr.addEventListener('click', enterVR);

const form = setupForm(G, { framed, home: HOME }); $('quit').addEventListener('click', () => { G.quit(); canvas.focus(); });
function resize() { if (renderer.xr.isPresenting) return; const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w > h ? 74 : 88; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
// If a headset cannot hold a steady rate, the ink outlines go first: they are nearly half the drawing
let pace = 1 / 72, seen = 0; const dropInk = () => scene.traverse(o => { if (o.userData.ink) o.visible = false; });
function watchSpeed(dt) { pace += (dt - pace) * .01; seen += dt; if (!inkBody.userData.off && seen > 6 && pace > 1 / 58) { inkBody.userData.off = true; dropInk(); } }
let last = 0; G.manual = false;
renderer.setAnimationLoop((t, frame) => {
  const dt = Math.min(1 / 20, Math.max(0.001, (t - last) / 1000)); last = t; if (G.manual) return; if (G.vr) watchSpeed(dt);
  if (G.vr && frame) { refSpace = renderer.xr.getReferenceSpace(); if (refSpace) readXR(frame, dt); if (G.settle && --G.settle === 0) { loco.headLocal.copy(xrIn.head); G.teleport(G.player.pos.clone(), G.player.yaw); } }
  G.step(dt); renderer.render(scene, camera);
});
document.fonts.load('40px "Gorilla Pixel"').catch(() => {}).finally(main);
