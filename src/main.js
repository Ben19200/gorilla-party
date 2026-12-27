import * as THREE from 'three';
import { Locomotion, EYE } from './locomotion.js';
import { Actor } from './gorilla.js';
import { Audio } from './audio.js';
import { UI, TalkBox } from './ui.js';
import { skyU, skyMat } from './decor.js';
import { buildLobby, playParty } from './board.js';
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
const G = window.gorillaParty = {
  scene, renderer, camera, loco, vr: false, time: 0, stage: null, live: null, pen: null, running: false, started: false,
  audio: new Audio(), ui: new UI(scene), talk: new TalkBox(renderer, scene), fx: new Sparks(), actors: [0, 1, 2, 3].map(i => new Actor(i, scene)),
  get player() { return this.actors[0]; },
  until(cond, timeout = Infinity) { const end = this.time + timeout; return new Promise(res => waits.push({ cond, end, res })); },
  wait(s) { return this.until(() => false, s); },
  say(a, text, mood = 'happy', dur = 2.4) { const talk = Math.min(dur, .4 + text.length * .045); a.face.set(mood, dur + .3, talk); this.talk.show(a, text, dur); this.audio.babble(a.id, talk); },
  goal(t) { this.ui.goal = t; }, timer(t) { this.ui.timer = t; },
  async countdown(s) { let left = s, beep = 6; const f = dt => { left -= dt; this.timer(left); if (left < beep && left > 0) { beep--; this.audio.tick(); } }; this.stage.updaters.push(f); await this.until(() => left <= 0); this.stage.updaters.splice(this.stage.updaters.indexOf(f), 1); },
  cpus(f) { this.actors.forEach(a => { if (!a.human) { f(a); a.cool = 0.1 + Math.random() * 0.5; } }); },
  ease: 1.6, veil: 0, async fadeOut() { this.veil = 1; await this.wait(0.28); }, fadeIn() { this.veil = 0; },
  teleport(feet, yaw) { loco.teleport(feet.clone().setY(feet.y + EYE + 0.03), this.vr ? yaw - this.headYaw : yaw); if (!this.vr) view.pitch = -0.08; this.track(); },
  headYaw: 0, // where the real head points inside the play space
  track() { this.player.pos.copy(loco.head).setY(loco.head.y - EYE); this.player.yaw = loco.yaw + (this.vr ? this.headYaw : 0); },
  setStage(s) {
    if (this.stage && this.stage !== s) { scene.remove(this.stage.group); if (!this.stage.keep) this.old = this.stage; }
    if (this.old) { this.old.dispose(); this.old = null; } this.stage = s; scene.add(s.group); loco.world = s.world; skyU.top.value.set(s.look.top); skyU.bottom.value.set(s.look.bottom); skyU.stars.value = s.look.stars; skyU.cloud.value.set(s.look.cloud); scene.fog = new THREE.Fog(s.look.fog, s.look.fogNear, s.look.fogFar); sun.color.set(s.look.sun); hemi.color.set(s.look.bottom).lerp(new THREE.Color(0xffffff), 0.65); renderer.shadowMap.needsUpdate = true;
  },
  buzz(power, ms, hand) { if (!power) return; session?.inputSources && [...session.inputSources].forEach(src => { if (hand === undefined || src.handedness === (hand ? 'right' : 'left')) src.gamepad?.hapticActuators?.[0]?.pulse?.(Math.min(1, power), ms); }); },
};
loco.onSlap = (i, speed, c) => { G.audio.slap(speed, c?.surface); G.buzz(Math.min(1, 0.12 + speed * 0.1), 25, i); };

/* ---------- input ---------- */
const keys = new Set(), view = { pitch: -0.05, phase: 0, punch: [0, 0], next: 0 }, stick = { x: 0, y: 0, id: null }, look = { id: null };
let session = null, refSpace = null, jumpBtn = false, snapReady = true;
const blank = () => ({ pos: new V(), quat: new THREE.Quaternion(), valid: false, grip: false }); const xrIn = { head: new V(0, 1.6, 0), hands: [blank(), blank()] };
const headQ = new THREE.Quaternion(), fwd = new V(), quats = [new THREE.Quaternion(), new THREE.Quaternion()], shown = [new V(), new V()];

function punch() {
  if (!G.started || G.vr) return; const i = view.next; view.next = 1 - i; view.punch[i] = 1; G.audio.hiss(900, 0.08, 0.06);
  // On a screen, a slap reaches whatever you are looking at nearby.
  camera.getWorldDirection(fwd); let best = null, bs = 0.86; const d = new V();
  for (const t of G.stage.targets) { if (!t.assist) continue; d.subVectors(t.pos, loco.head); const L = d.length(); if (L > 3.2) continue; const s = d.divideScalar(L).dot(fwd) + (L < 1 ? 0.12 : 0); if (s > bs) { bs = s; best = t; } }
  if (best) { best.hit(i); G.audio.slap(4, 'wood'); }
}
addEventListener('keydown', e => { if (e.repeat) return; keys.add(e.code); if (e.code === 'KeyM') mute(); if (e.code === 'KeyF') punch(); if (G.started && ['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault(); });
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
canvas.addEventListener('contextmenu', e => e.preventDefault());

function readXR(frame) {
  const vp = frame.getViewerPose(refSpace); if (vp) { xrIn.head.copy(vp.transform.position); headQ.copy(vp.transform.orientation); fwd.set(0, 0, -1).applyQuaternion(headQ); if (Math.hypot(fwd.x, fwd.z) > 0.2) G.headYaw = Math.atan2(-fwd.x, -fwd.z); }
  xrIn.hands.forEach(h => { h.valid = false; }); let turn = 0;
  for (const src of frame.session.inputSources) {
    const i = src.handedness === 'left' ? 0 : src.handedness === 'right' ? 1 : -1; if (i < 0) continue; const h = xrIn.hands[i];
    const g = frame.getPose(src.gripSpace || src.targetRaySpace, refSpace), r = frame.getPose(src.targetRaySpace, refSpace); if (!g) continue;
    h.valid = true; h.pos.copy(g.transform.position); h.quat.copy((r || g).transform.orientation); const b = src.gamepad?.buttons; h.grip = !!(b?.[1]?.pressed || b?.[1]?.value > 0.6);
    if (i === 1) turn = src.gamepad?.axes[2] || 0;
  }
  if (Math.abs(turn) < 0.3) snapReady = true; else if (snapReady && Math.abs(turn) > 0.7) { snapReady = false; loco.turn(-Math.sign(turn) * Math.PI / 6); }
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
  if (G.player.pos.y < G.stage.killY) { G.audio.splash(); G.fx.burst(loco.head, 20, [0x8fdcd0, 0xffffff]); if (!G.stage.onFall?.()) { const [p, yw] = G.stage.respawn(); G.teleport(p, yw); } }
  rig.position.copy(loco.pos); rig.rotation.y = loco.yaw;
  if (G.vr) xrIn.hands.forEach((h, i) => { qYaw.setFromAxisAngle(UP, loco.yaw); quats[i].copy(qYaw).multiply(h.quat); if (h.valid) shown[i].copy(loco.hands[i].last); });
  else {
    camera.position.set(0, 0, 0); camera.rotation.set(view.pitch, 0, 0); const sp = Math.hypot(loco.vel.x, loco.vel.z); view.phase += dt * sp * 2.1; const run = Math.min(1, sp / 3) * (loco.grounded ? 1 : 0.2);
    for (const i of [0, 1]) {
      const s = i ? 1 : -1, w = Math.sin(view.phase + i * Math.PI), p = view.punch[i] = Math.max(0, view.punch[i] - dt * 4), e = Math.sin(p * Math.PI); const h = shown[i];
      h.set(s * (0.3 - e * 0.18), -0.34 + Math.max(0, w) * run * 0.16 + (loco.climbing ? 0.45 + Math.sin(G.time * 11 + i * Math.PI) * 0.2 : 0), -0.52 - Math.cos(view.phase + i * Math.PI) * run * 0.16);
      h.lerp(new V(s * 0.08, -0.08, -1.05), e); h.applyEuler(eul.set(view.pitch * (0.55 + e * 0.45), loco.yaw, 0)).add(loco.head); quats[i].setFromEuler(eul.set(view.pitch * 0.6 + (loco.climbing ? 1 : 0), loco.yaw, 0));
    }
  }
  G.player.poseHuman(loco.head, G.player.yaw, shown, quats, G); Object.assign(G.audio.listener, { x: loco.head.x, y: loco.head.y, z: loco.head.z });
  if (G.vr) for (const i of [0, 1]) for (const t of [...G.stage.targets]) {
    const now = xrIn.hands[i].valid && (t.test ? t.test(shown[i]) : shown[i].distanceTo(t.pos) < t.r + 0.07); if (now && !inside[i].has(t)) { inside[i].add(t); G.buzz(0.7, 40, i); t.hit(i); } else if (!now) inside[i].delete(t);
  }
}
G.step = dt => {
  if (!G.stage) return;
  G.time += dt; const s = G.stage; G.player.show(G.started); if (G.started) moveHuman(dt); else orbit();
  for (const f of [...s.updaters]) f(dt, G.time); for (const a of G.actors) a.update(dt, G.time, G);
  G.fx.update(dt); veil.material.opacity += (G.veil - veil.material.opacity) * Math.min(1, dt * 14); veil.visible = veil.material.opacity > 0.01;
  G.ui.scores(G.actors.map(a => (G.live ? { id: a.id, name: a.name, color: a.cast.color, score: G.live[a.id], dim: a.out } : { id: a.id, name: a.name, color: a.cast.color, golds: a.golds, bananas: a.bananas })));
  G.ui.update(dt, G.vr, loco.head, G.player.yaw, G.vr && xrIn.hands[0].valid ? shown[0] : null);
  G.talk.update(dt, G.time, G.vr, loco.head, G.ui.yaw, camera);
  for (let i = waits.length - 1; i >= 0; i--) { const w = waits[i], ok = w.cond(); if (ok || G.time >= w.end) { waits.splice(i, 1); w.res(!!ok); } }
  skyU.time.value = G.time; sky.position.set(rig.position.x, 0, rig.position.z);
};
// Before play begins the camera drifts across the lobby
function orbit() { const a = Math.sin(G.time * 0.12) * 0.35, wide = innerWidth / innerHeight > 1; rig.position.set(Math.sin(a) * 5.4 + (wide ? -1 : 0), 1.35, 1.6 + Math.cos(a) * 1.2); rig.rotation.y = a * 0.9 + (wide ? 0.24 : 0); camera.position.set(0, 0, 0); camera.rotation.set(wide ? 0.05 : -0.12, 0, 0); }

/* ---------- game flow ---------- */
let choose = null;
async function lobby() {
  const chosen = new Promise(r => { choose = r; }), s = buildLobby(G, c => choose(c)); if (G.stage) await G.fadeOut();
  G.setStage(s); G.live = null; G.timer(null); G.goal(G.started && !G.vr ? 'Slap the drum to start' : ''); G.actors.forEach((a, i) => { a.stopThinking(); a.cheer = 0; if (!a.human) { a.place(s.spawns[i], s.yaws[i]); a.think = () => { a.cool = 2 + Math.random() * 5; Math.random() < 0.5 ? (a.cheer = 1.2, G.started && G.talk.left < -2 && G.say(a, ['Slap the drum! SLAP IT!', 'I ate the instructions.', 'Nice hat. Mine is nicer.', 'Is that lava? That is definitely lava.', 'I call the golden banana!'][Math.floor(Math.random() * 5)], ['shock', 'smug', 'happy', 'angry'][Math.floor(Math.random() * 4)], 3)) : a.hopTo(a.pos, { dur: 0.45, height: 0.45 }); }; a.cool = Math.random() * 4; } }); G.teleport(s.spawns[0], 0); G.fadeIn(); return chosen;
}
async function main() {
  G.actors.forEach(a => { a.face.set('happy', 9); for (let i = 0; i < 70; i++) a.face.update(1 / 60, 0); a.root.rotation.y = 0; a.root.position.set(0, 0, 0); a.root.updateMatrixWorld(true); }); G.ui.faces = G.actors.map(a => { const cv = G.talk.portrait(a); a.face.left = 0; return { cv, url: cv.toDataURL() }; });
  for (;;) { G.actors.forEach(a => a.reset()); const c = await lobby(); G.goal(''); await G.wait(0.4); if (c.practice) { await playMinigame(G, c.practice, true); } else await playParty(G, c.rounds); }
}
function begin() { G.started = true; document.body.classList.add('playing'); G.audio.start(); G.goal(G.vr ? '' : 'Slap the drum to start'); const s = G.stage; G.teleport(s.spawns[0], s.yaws[0]); }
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
checkVR(); navigator.xr?.addEventListener?.('devicechange', checkVR);

let entering = false;
async function enterVR() {
  if (entering || session) return; entering = true; let s = null;
  try {
    s = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor'] });
    // Without a floor the headset starts at height zero, which arm movement copes with fine.
    try { await s.requestReferenceSpace('local-floor'); renderer.xr.setReferenceSpaceType('local-floor'); } catch { renderer.xr.setReferenceSpaceType('local'); }
    if (document.pointerLockElement) document.exitPointerLock();
    await renderer.xr.setSession(s); session = s; refSpace = renderer.xr.getReferenceSpace(); G.vr = true; Object.assign(stick, { id: null, x: 0, y: 0 }); keys.clear(); jumpBtn = false; loco.resetHands(); loco.headLocal.set(0, 1.6, 0);
    if (!G.started) begin(); else { G.audio.start(); G.teleport(G.player.pos.clone(), G.player.yaw); } G.settle = 4; // re-place once the first real head pose arrives
    if (G.ui.goal === 'Slap the drum to start') G.goal('');
    s.addEventListener('end', () => { const p = G.player.pos.clone(), y = G.player.yaw; session = null; G.vr = false; loco.headLocal.set(0, 0, 0); loco.vel.set(0, 0, 0); G.teleport(p, y); resize(); });
  } catch (e) {
    s?.end?.().catch(() => {}); const why = `VR did not start: ${e.message || e.name}.`; tell(`${why} Press Enter VR to try again.`); playBtn.hidden = false; if (G.started) G.ui.say('VR did not start', e.message || e.name, 5);
  } finally { entering = false; }
}
vrBtn.addEventListener('click', enterVR); hudVr.addEventListener('click', enterVR);

function resize() { if (renderer.xr.isPresenting) return; const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w > h ? 74 : 88; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
let last = 0; G.manual = false;
renderer.setAnimationLoop((t, frame) => {
  const dt = Math.min(1 / 20, Math.max(0.001, (t - last) / 1000)); last = t; if (G.manual) return;
  if (G.vr && frame) { refSpace = renderer.xr.getReferenceSpace(); if (refSpace) readXR(frame); if (G.settle && --G.settle === 0) { loco.headLocal.copy(xrIn.head); G.teleport(G.player.pos.clone(), G.player.yaw); } }
  G.step(dt); renderer.render(scene, camera);
});
document.fonts.load('40px "Lilita One"').catch(() => {}).finally(main);
