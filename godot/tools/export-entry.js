// Runs in a browser: builds the web game's lobby, ape, cap and sounds, and hands them over as plain numbers for Godot.
import * as THREE from 'three';
import { Stage, bananaGeometry, srand, C } from '../../src/build.js';
import { buildLobby, button } from '../../src/board.js';
import { Panel } from '../../src/ui.js';
import { headGeometry, torsoGeometry, Arm, FaceArt } from '../../src/ape.js';
import { Hat, clothGeometry } from '../../src/hat.js';
import { FURS, CAPS } from '../../src/gorilla.js';
import { Audio } from '../../src/audio.js';
import { TRACKS } from '../../src/music.js';
import FACE from '../../src/art/face.png';
import FUR from '../../src/art/fur.png';

const out = { meshes: [], colliders: [], images: {}, sounds: {}, data: [], bytes: 0 };
const push = a => { const u = new Uint8Array(a.buffer.slice(a.byteOffset, a.byteOffset + a.byteLength)), at = out.bytes; out.data.push(u); out.bytes += u.length; return [at, a.length]; };
const srgb = v => (v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055), byte = v => Math.max(0, Math.min(255, Math.round(v * 255)));
// raw: keep vertex colours as they are; otherwise store them the way a screen does, so dark ones keep their detail
function mesh(name, kind, g, m4, { raw = 1, tint = false, from, count, ...more } = {}) {
  const P = g.attributes.position, idx = g.index ? Array.from(g.index.array) : [...Array(P.count).keys()], part = from === undefined ? idx : idx.slice(from, from + count);
  for (let i = 0; i < part.length; i += 3) [part[i + 1], part[i + 2]] = [part[i + 2], part[i + 1]]; // Godot winds triangles the other way
  const e = { name, kind, ...more, m: (m4 || new THREE.Matrix4()).toArray(), pos: push(Float32Array.from(P.array)), idx: push(Uint32Array.from(part)) };
  if (g.attributes.normal) e.nor = push(Float32Array.from(g.attributes.normal.array));
  if (g.attributes.uv) e.uv = push(Float32Array.from(g.attributes.uv.array));
  if (g.attributes.color) e.col = push(Uint8Array.from(g.attributes.color.array, v => byte(tint ? v / raw : srgb(v))));
  if (g.attributes.skinIndex) { e.bones = push(Int32Array.from(g.attributes.skinIndex.array)); e.weights = push(Float32Array.from(g.attributes.skinWeight.array)); }
  out.meshes.push(e); return e;
}
const canvasURL = c => c.toDataURL('image/png');
const fromTexture = t => { const { data, width: w, height: h } = t.image, c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(data.buffer, data.byteOffset, w * h * 4), w, h), 0, 0); return canvasURL(c); };

window.run = async () => {
  await document.fonts.load('40px "Gorilla Pixel"');
  /* ---------- lobby ---------- */
  const tag = (name, kind) => { const f = Stage.prototype[name]; Stage.prototype[name] = function (...a) { const n = this.group.children.length, r = f.apply(this, a); this.group.children.slice(n).forEach(o => { o.userData.move = kind; }); return r; }; };
  tag('torch', 'flame'); tag('balloons', 'balloon'); tag('raft', 'sail'); tag('statue', 'spin'); tag('valley', 'water');
  let s; const finish = Stage.prototype.finish; Stage.prototype.finish = function () { // last chance to add things before the shapes are merged
    const at = (a, r = 3.5) => [Math.cos(a) * r, Math.sin(a) * r];
    [['cap', 'Cap colour', 0xe8121c], ['fur', 'Fur colour', 0xffd60a], ['turn', null, 0x35e01e], ['music', null, 0x1566d8]].forEach(([id, label, color], i) => { const [x, z] = at(-.75 + i * .33), n = this.group.children.length; button(this, x, z, color, label || ' ', id, { yaw: Math.atan2(-x, -z), w: 1.05 });
      const [dome, sign] = this.group.children.slice(n); dome.userData.button = id; dome.position.y = .38 + .29 * .42; sign.userData.sign = label ? id : 'drop';
      const more = { turn: ['Snap 30°', 'Snap 45°', 'Snap 90°', 'Smooth turn'], music: ['Music on', 'Music off'] }[id]; more?.forEach((t, k) => { const p = new Panel(1.05, .3, 512); p.draw([{ t, size: 96 }], { pad: 20 }); p.mesh.position.copy(sign.position); p.mesh.rotation.copy(sign.rotation); p.mesh.userData.sign = id + k; this.group.add(p.mesh); }); });
    const how = new Panel(2.9, 1.9, 1024); how.draw([{ t: 'How to move', size: 100, color: '#ffc91f' }, ...['Your legs do nothing. Push off with your hands.', 'Pull the ground back to run. Shove down hard to jump.', 'Squeeze grip to hang from wood and leaves.', 'Right stick turns. A B X Y make faces.'].map(t => ({ t, size: 62 }))]); how.mesh.position.set(-3.5, 1.6, -2.1); how.mesh.rotation.y = Math.atan2(3.5, 2.7); how.mesh.userData.sign = 'how'; this.group.add(how.mesh);
    this.cyl(-3.55, .4, -2.14, .09, .8, C.bark, { solid: false, sides: 7 }); this.cyl(0, .06, -2.9, .62, .12, C.cream, { sides: 20 }); this.cyl(0, .125, -2.9, .52, .02, C.coral, { sides: 20, solid: false });
    return finish.call(this);
  };
  s = buildLobby({ bare: true, vr: true, me: 0, audio: { drum() {} } }); s.group.updateMatrixWorld(true);
  const signs = {}; let n = 0;
  s.group.traverse(o => {
    if (!o.isMesh || o.userData.sign === 'drop') return; const id = n++, move = o.userData.move || o.parent.userData.move, mat = o.material;
    if (mat.map) { const name = o.userData.sign || 'sign' + id; out.images[`sign_${name}`] = canvasURL(mat.map.image); mesh(`sign_${name}`, 'sign', o.geometry, o.matrixWorld); return; }
    if (o.userData.button) { mesh(`button_${o.userData.button}`, 'gloss', o.geometry, o.matrixWorld, { color: mat.uniforms.c.value.toArray() }); return; }
    if (move === 'water') { mesh('water', 'water', o.geometry, o.matrixWorld); return; }
    const kind = o.userData.ink ? 'ink' : move ? move : s.group.children.includes(o) && mat.type === 'MeshBasicMaterial' ? 'glow' : 'stage';
    mesh(`${kind}${id}`, move === 'sail' && o.parent !== s.group ? 'spin0' : kind, o.geometry, o.matrixWorld, mat.color && !mat.vertexColors ? { color: mat.color.toArray() } : {});
  });
  for (const c of s.world.colliders) if (c.enabled) out.colliders.push({ t: { box: 0, cyl: 1, sphere: 2 }[c.type], p: c.pos.toArray(), h: c.h ? c.h.toArray() : [c.r, c.hh || 0, 0], q: c.q ? c.q.toArray() : null, g: c.grab ? 1 : 0, s: c.surface, b: c.bound });
  out.targets = s.targets.map(t => ({ id: t.id, p: t.pos.toArray(), r: t.r })); out.look = s.look; out.killY = s.killY;
  for (const k of ['top', 'bottom', 'fog', 'cloud']) out.look[k] = new THREE.Color(s.look[k]).toArray();
  const lin = h => new THREE.Color(h).toArray(); out.sun = lin(s.look.sun); out.hemiSky = new THREE.Color().fromArray(out.look.bottom).lerp(new THREE.Color(0xffffff), .65).toArray(); out.hemiGround = lin(0x6a5a48);
  /* ---------- the sun's shadows, drawn once ---------- */
  { const N = 2048, r = new THREE.WebGLRenderer(), cam = new THREE.OrthographicCamera(-27, 27, 27, -27, 1, 80), rt = new THREE.WebGLRenderTarget(N, N, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), sc = new THREE.Scene(); cam.position.set(14, 30, 10); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
    const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'void main(){ float d=gl_FragCoord.z*255.; vec3 c; c.r=floor(d); d=fract(d)*255.; c.g=floor(d); c.b=floor(fract(d)*255.); gl_FragColor=vec4(c/255.,1.); }' });
    s.group.traverse(o => { if (o.isMesh && o.castShadow && !o.userData.move) sc.add(new THREE.Mesh(o.geometry, m)); }); r.setRenderTarget(rt); r.setClearColor(0xffffff, 1); r.clear(); r.render(sc, cam); const b = new Uint8Array(N * N * 4); r.readRenderTargetPixels(rt, 0, 0, N, N, b); for (let i = 3; i < b.length; i += 4) b[i] = 255; out.images.shadow = fromTexture({ image: { data: b, width: N, height: N } });
    out.sunMatrix = cam.projectionMatrix.clone().multiply(cam.matrixWorldInverse).toArray(); out.sunDir = cam.position.clone().normalize().toArray(); }
  /* ---------- ape: colours become recipes (red fur, green highlight, blue back, grey plain) so any coat can be mixed on the headset ---------- */
  const recipe = { fur: 0xff0000, tip: 0x00ff00, back: 0x0000ff }, GAIN = 2.6, T = { raw: GAIN, tint: true }, head = headGeometry(recipe), [g0, g1] = head.groups;
  mesh('ape_head', 'fur', head, null, { ...T, from: g0.start, count: g0.count }); mesh('ape_face', 'face', head, null, { ...T, from: g1.start, count: g1.count }); mesh('ape_torso', 'fur', torsoGeometry(recipe), null, T);
  out.arms = [-1, 1].map(side => { const a = new Arm(recipe, side, new THREE.Group()), sk = a.mesh.skeleton; mesh(side < 0 ? 'ape_arm_l' : 'ape_arm_r', 'fur', a.mesh.geometry, null, T); return { len: a.rest.len, inv: sk.boneInverses.map(m => m.toArray()), parent: a.bones.map(b => a.bones.indexOf(b.parent)), at: a.bones.map(b => b.position.toArray()) }; });
  const hat = new Hat(0xffffff); mesh('hat_cloth', 'cloth', clothGeometry); mesh('hat_plate', 'cloth', hat.plate.geometry); mesh('hat_ink', 'ink', hat.children[1].geometry); mesh('banana', 'stage', bananaGeometry(1));
  out.images.hat = fromTexture(hat.material.map); out.images.hat_normal = fromTexture(hat.material.normalMap); out.images.fur = FUR; out.furs = FURS.map(f => ({ name: f.name, fur: lin(f.fur), tip: lin(f.tip), back: f.back ? lin(f.back) : null })); out.caps = CAPS.map(lin);
  // Every expression the ape needs, side by side: calm, blink, happy, shock, angry, smug, then three mouths for talking
  { const art = new FaceArt(), c = document.createElement('canvas'); c.width = 360 * 3; c.height = 360 * 3; const x = c.getContext('2d'); [[1, 1, 0, 0, 0, 0], [1, .12, 0, 0, 0, 0], [1.35, 1, .02, -.18, .085, .06], [2.5, 1, .06, -.12, .058, .115], [1.15, 1, -.012, .62, .1, .055], [.8, 1, .008, .3, .075, .022], [1.2, 1, .01, -.1, .07, .03], [1.3, 1, .02, -.1, .07, .08], [1.5, 1, .03, -.15, .08, .12]].forEach((p, i) => { art.draw(...p); x.drawImage(art.map.image, i % 3 * 360, Math.floor(i / 3) * 360); }); out.images.faces = canvasURL(c); }
  /* ---------- sound ---------- */
  const RATE = 32000, wav = async (sec, f, wrap = 0) => { const ctx = new OfflineAudioContext(1, Math.ceil((sec + wrap) * RATE), RATE), a = new Audio(); a.ctx = ctx; a.out = ctx.createGain(); a.out.gain.value = .9; a.out.connect(ctx.destination); a.music = ctx.createGain(); a.music.gain.value = .6; a.music.connect(a.out); const n = RATE * .4; a.noise = ctx.createBuffer(1, n, RATE); const d = a.noise.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; f(a); const b = (await ctx.startRendering()).getChannelData(0), L = Math.round(sec * RATE), o = new Int16Array(L); for (let i = 0; i < L; i++) { const v = b[i] + (wrap && L + i < b.length ? b[L + i] : 0); o[i] = Math.max(-1, Math.min(1, v)) * 32767; } let bin = ''; const u = new Uint8Array(o.buffer); for (let i = 0; i < u.length; i += 8192) bin += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(bin); };
  for (const k of ['wood', 'leaf', 'stone']) out.sounds['slap_' + k] = await wav(.2, a => a.slap(4, k)); out.sounds.splash = await wav(.55, a => a.splash()); out.sounds.press = await wav(.3, a => { a.drum(1); a.bonk(); }); out.sounds.babble = await wav(1.1, a => a.babble(0, 1));
  { const t = TRACKS.lobby, steps = 256, beat = 30 / t.bpm; out.sounds.lobby = await wav(steps * beat, a => { let at = 0; for (let i = 0; i < steps; i++) { a.beat(t, i, { dest: a.music, time: at }); at += beat * ((i + 1) % 2 ? 1 + t.swing : 1 - t.swing); } }, 1); }
  const all = new Uint8Array(out.bytes); let at = 0; for (const d of out.data) { all.set(d, at); at += d.length; } delete out.data; let bin = ''; for (let i = 0; i < all.length; i += 8192) bin += String.fromCharCode(...all.subarray(i, i + 8192)); out.bin = btoa(bin); return out;
};
