// Words. On a screen they are HTML; in a headset they are panels that float in the world.
import * as THREE from 'three';
import { C } from './build.js';
const css = c => '#' + c.toString(16).padStart(6, '0');
const FONT = '"Gorilla Pixel", "Arial Black", sans-serif';

export class Panel {
  constructor(w, h, px = 512) {
    this.cv = document.createElement('canvas'); this.cv.width = px; this.cv.height = Math.round(px * h / w);
    this.tex = new THREE.CanvasTexture(this.cv); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 4;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, side: THREE.DoubleSide }));
    this.key = '';
  }
  onTop() { Object.assign(this.mesh.material, { depthTest: false, depthWrite: false, fog: false }); this.mesh.renderOrder = 50; return this; }
  // rows: [{t, size, color, icon?, right?}] laid out top to bottom, scaled to fit
  draw(rows, { bg = css(C.ink), edge = null, align = 'center', pad = 0, solid = null } = {}) {
    const key = JSON.stringify([rows, bg, edge, rows.map(r => !!r.img)]); if (key === this.key) return this; this.key = key;
    const g = this.cv.getContext('2d'), W = this.cv.width, H = this.cv.height; pad ||= rows.length > 3 && H > 300 ? 46 : 28; g.clearRect(0, 0, W, H);
    if (solid) { g.fillStyle = solid; g.fillRect(0, 0, W, H); }
    if (bg) { // arcade marquee: rays, dots, a fat gold frame
      const m = Math.min(W, H), r = m * .16, b = Math.max(6, m * .035), rr = (k, rad) => { g.beginPath(); g.roundRect(k, k, W - 2 * k, H - 2 * k, rad); }; const [c0, c1] = bg === css(C.ink) ? ['#ff3d8b', '#4a1aa8'] : Array.isArray(bg) ? bg : [bg, '#ff5a2a'];
      rr(3, r); g.fillStyle = '#2a1036'; g.fill(); rr(3 + b * .6, r - b * .5); let f = g.createLinearGradient(0, 0, 0, H); f.addColorStop(0, '#fff3a8'); f.addColorStop(.5, edge || '#ffc21f'); f.addColorStop(1, '#ff8a1f'); g.fillStyle = f; g.fill();
      g.save(); rr(3 + b * 1.9, r - b * 1.6); g.clip(); f = g.createLinearGradient(0, 0, W * .3, H); f.addColorStop(0, c0); f.addColorStop(1, c1); g.fillStyle = f; g.fillRect(0, 0, W, H);
      g.fillStyle = 'rgba(255,255,255,.09)'; for (let i = 0; i < 18; i += 2) { g.beginPath(); g.moveTo(W / 2, H * .55); for (const k of [i, i + 1]) g.lineTo(W / 2 + Math.cos(k * .349) * W, H * .55 + Math.sin(k * .349) * W); g.fill(); }
      g.fillStyle = 'rgba(255,255,255,.13)'; const d = m * .075; for (let y = 0; y * d < H * .5; y++) for (let x = 0; x * d < W + d; x++) { g.beginPath(); g.arc((x + (y % 2) / 2) * d, y * d, d * .3 * (1 - y * d / (H * .5)), 0, 7); g.fill(); }
      g.restore();
    }
    if (rows.length === 1 && rows[0].right === undefined) { // a short label stays on one line when that is no smaller than wrapping it
      const r = rows[0]; g.font = `${r.size}px ${FONT}`; const w = g.measureText(r.t).width, one = Math.min(r.size, r.size * (W - pad * 2) / w, (H - pad) / 1.2), two = Math.min(r.size, (H - pad) / 2.4); if (one >= two && one < r.size) rows = [{ ...r, size: Math.floor(one) - 1 }];
    }
    const lines = [];
    for (const r of rows) {
      const f = `${r.size}px ${FONT}`; g.font = f;
      if (r.right !== undefined) { lines.push({ ...r, f }); continue; }
      let cur = '';
      for (const w of String(r.t).split(' ')) { const n = cur ? cur + ' ' + w : w; if (cur && g.measureText(n).width > W - pad * 2) { lines.push({ ...r, t: cur, f }); cur = w; } else cur = n; }
      lines.push({ ...r, t: cur, f });
    }
    const lh = 1.2, total = lines.reduce((s, l) => s + l.size * lh, 0), k = Math.min(1, (H - pad) / total);
    g.save(); g.translate(W / 2, H / 2); g.scale(k, k); let y = -total / 2; const half = (W / 2 - pad) / k; g.textBaseline = 'middle';
    for (const l of lines) {
      g.font = l.f; const col = l.color || css(C.cream), cy = y + l.size * lh / 2; g.lineJoin = 'miter'; g.strokeStyle = '#2a1036'; g.lineWidth = l.size * .2; g.fillStyle = col; const T = (t, x, w) => { g.strokeText(t, x, cy + l.size * .045, w); g.fillText(t, x, cy, w); };
      if (l.right !== undefined) { let x = -half; if (l.img) { g.drawImage(l.img, x, cy - l.size * .55, l.size * 1.1, l.size * 1.1); x += l.size * 1.25; } else if (l.dot) { g.beginPath(); g.arc(x + l.size * 0.35, cy, l.size * 0.33, 0, 7); g.fillStyle = l.dot; g.fill(); x += l.size; g.fillStyle = l.color || css(C.cream); } g.textAlign = 'left'; T(l.t, x, half - x - g.measureText(l.right).width - l.size * .4); g.textAlign = 'right'; T(l.right, half); }
      else { g.textAlign = align; T(l.t, align === 'center' ? 0 : -half, half * 2); }
      y += l.size * lh;
    }
    g.restore(); this.tex.needsUpdate = true; return this;
  }
}

// The face cam: a live close-up of whoever is talking, with their words typed out
export class TalkBox {
  constructor(renderer, scene) {
    this.r = renderer; this.scene = scene; this.rt = new THREE.WebGLRenderTarget(320, 320, { type: THREE.HalfFloatType, samples: 4 }); this.cam = new THREE.PerspectiveCamera(40, 1, .05, 12); this.cam.layers.set(1);
    this.g = new THREE.Group(); this.box = new Panel(1.32, .3, 1024).onTop(); this.box.mesh.position.x = .36; const flat = (geo, m, o) => { const q = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ ...m, depthTest: false, depthWrite: false, fog: false, transparent: true })); q.renderOrder = o; this.g.add(q); return q; };
    this.ring = flat(new THREE.CircleGeometry(.235, 40), { color: 0xffffff }, 51); this.ring2 = flat(new THREE.CircleGeometry(.222, 40), { color: 0x2a1036 }, 52); this.face = flat(new THREE.CircleGeometry(.208, 40), { map: this.rt.texture, toneMapped: false }, 53); for (const m of [this.ring, this.ring2, this.face]) m.position.x = -.42; this.g.add(this.box.mesh); this.g.visible = false; scene.add(this.g); this.left = 0; this.k = 0; this.n = 0;
  }
  show(a, text, dur) { this.a = a; this.text = text; this.left = dur; this.dur = dur; this.typed = 0; this.k = this.k > .5 ? .8 : 0; this.ring.material.color.set(a.cast.color); }
  shoot(a, rt = this.rt, bg = a.cast.color) { // render only layer 1, only this actor
    const r = this.r, xr = r.xr.enabled, old = r.getRenderTarget(), cc = r.getClearColor(new THREE.Color()).clone(), al = r.getClearAlpha(), fog = this.scene.fog, vis = a.root.visible, y = a.root.rotation.y, h = new THREE.Vector3(0, .655, -.06).applyAxisAngle(new THREE.Vector3(0, 1, 0), y).add(a.root.position);
    this.cam.position.set(h.x - Math.sin(y + .22) * .76, h.y + .03, h.z - Math.cos(y + .22) * .76); this.cam.lookAt(h.x, h.y + .035, h.z); a.root.visible = true; a.root.traverse(o => o.layers.enable(1)); r.xr.enabled = false; this.scene.fog = null; r.setRenderTarget(rt); r.setClearColor(new THREE.Color(bg).lerp(new THREE.Color(0xffffff), .25), 1); r.clear(); r.render(this.scene, this.cam);
    a.root.traverse(o => o.layers.disable(1)); a.root.visible = vis; this.scene.fog = fog; r.setRenderTarget(old); r.setClearColor(cc, al); r.xr.enabled = xr;
  }
  portrait(a, px = 128) { const rt = new THREE.WebGLRenderTarget(px, px), b = new Uint8Array(px * px * 4), cv = document.createElement('canvas'); cv.width = cv.height = px; this.shoot(a, rt); this.r.readRenderTargetPixels(rt, 0, 0, px, px, b); rt.dispose(); const g = cv.getContext('2d'), d = g.createImageData(px, px), R = px / 2; for (let y = 0; y < px; y++) for (let x = 0; x < px; x++) { const s = ((px - 1 - y) * px + x) * 4, o = (y * px + x) * 4; for (let k = 0; k < 3; k++) { const v = b[s + k] / 255; d.data[o + k] = 255 * (v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055); } d.data[o + 3] = 255 * Math.max(0, Math.min(1, R - Math.hypot(x - R + .5, y - R + .5))); } g.putImageData(d, 0, 0); return cv; }
  update(dt, t, vr, head, yaw, camera) {
    this.left -= dt; const on = this.left > 0; this.k += ((on ? 1 : 0) - this.k) * Math.min(1, dt * 14); this.g.visible = this.k > .03; if (!this.g.visible) return;
    this.typed += dt * 34; const s = this.text.slice(0, Math.ceil(this.typed / 2) * 2), wob = 1 + (this.typed < this.text.length ? Math.sin(t * 18) * .02 : 0); this.box.draw([{ t: this.a.name, size: 58, color: '#ffd12e' }, { t: s || ' ', size: 74, color: '#ffffff' }], { pad: 70 });
    if (vr) { this.g.position.set(head.x - Math.sin(yaw) * 1.9, head.y - .42, head.z - Math.cos(yaw) * 1.9); this.g.rotation.set(-.18, yaw, 0); this.g.scale.setScalar(this.k * .95 * wob); }
    else { const h = 2 * Math.tan(camera.fov * Math.PI / 360), w = h * camera.aspect, sc = Math.min(.62, w * .94 / 1.75); camera.updateWorldMatrix(true, false); this.g.position.set(-.19 * sc, -h / 2 + .19 * sc + (camera.aspect < 1 ? .49 : .06), -1).applyMatrix4(camera.matrixWorld); this.g.quaternion.setFromRotationMatrix(camera.matrixWorld); this.g.scale.setScalar(this.k * sc * wob); }
    this.ring.scale.setScalar(1 + Math.sin(t * 12) * .025); if (this.n++ % 2 === 0) this.shoot(this.a);
  }
}

export class UI {
  constructor(scene) {
    this.big = new Panel(1.5, 0.62, 1024).onTop(); this.obj = new Panel(1.1, 0.2, 768).onTop(); this.wrist = new Panel(0.19, 0.146, 512);
    for (const p of [this.big, this.obj, this.wrist]) { p.mesh.visible = false; scene.add(p.mesh); }
    this.left = 0; this.goal = ''; this.timer = null; this.yaw = 0; this.rows = []; this.vr = false;
    const $ = id => document.getElementById(id);
    this.el = { big: $('big'), title: $('big-t'), sub: $('big-s'), goal: $('goal'), time: $('time'), scores: $('scores') };
  }
  say(title, sub = '', dur = 3, color = css(C.yellow)) {
    this.left = dur; if (this.last !== title || !this.el.big.classList.contains('on')) { this.last = title; this.el.title.setAttribute('aria-label', title); this.el.title.replaceChildren(...title.split(' ').map((w, wi) => { const o = document.createElement('span'); o.className = 'w'; [...w].forEach((c, i) => { const q = document.createElement('span'); q.className = 'c'; q.textContent = c; q.style.animationDelay = `${(wi * 3 + i) * 22}ms`; o.append(q); }); return o; }).flatMap((o, i) => (i ? [' ', o] : [o]))); this.el.big.classList.remove('on'); void this.el.big.offsetWidth; } this.el.sub.textContent = sub; this.el.title.style.setProperty('--t', color); this.el.big.classList.add('on');
    this.big.draw([{ t: title, size: 100, color }, ...(sub ? sub.split('\n').map(t => ({ t, size: 58 })) : [])]);
  }
  hush() { this.left = 0; }
  scores(rows) { // [{name, color, bananas, golds, extra}]
    const key = JSON.stringify(rows); if (key === this.sk) return; this.sk = key;
    this.el.scores.replaceChildren(...rows.map(r => {
      const li = document.createElement('li'); if (this.faces) { const im = document.createElement('i'); im.className = 'f'; im.style.backgroundImage = `url(${this.faces[r.id].url})`; li.append(im); } li.style.setProperty('--c', css(r.color)); li.className = [r.dim && 'dim', r.me && 'me', r.talk && 'talk'].filter(Boolean).join(' ');
      const mk = (c, t) => { const s = document.createElement('span'); s.className = c; s.textContent = t; return s; };
      li.append(mk('n', r.name)); if (r.score !== undefined) li.append(mk('p', r.score)); else li.append(mk('g', r.golds), mk('b', r.bananas)); return li;
    }));
    const head = rows[0]?.score !== undefined ? [{ t: 'Score', right: '', size: 40, color: css(C.yellow) }] : [{ t: 'Golden', right: 'Bananas', size: 40, color: css(C.yellow) }];
    this.wrist.draw([...head, ...rows.map(r => ({ t: r.score !== undefined ? r.name : `${r.golds}  ${r.name}`, right: String(r.score ?? r.bananas), size: 62, dot: css(r.color), img: this.faces?.[r.id].cv }))], { edge: css(C.yellow) });
  }
  update(dt, vr, head, yaw, wristPos) {
    this.left -= dt; const on = this.left > 0;
    this.el.big.classList.toggle('on', on);
    const tm = this.timer === null ? '' : String(Math.max(0, Math.ceil(this.timer)));
    if (this.el.goal.textContent !== this.goal) this.el.goal.textContent = this.goal;
    if (this.el.time.textContent !== tm) this.el.time.textContent = tm;
    this.big.mesh.visible = vr && on; this.obj.mesh.visible = vr && !on && !!(this.goal || tm); this.wrist.mesh.visible = vr && !!wristPos && wristPos.y > head.y - 0.3; // raise your left hand to read it
    if (!vr) return;
    if (this.obj.mesh.visible) this.obj.draw([{ t: tm ? `${tm}   ${this.goal}` : this.goal, size: 60 }]);
    // Panels trail the head's turn instead of being glued to it, which is easier on the stomach.
    let d = yaw - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) > 0.3 || this.chasing) { this.chasing = Math.abs(d) > 0.04; this.yaw += d * Math.min(1, dt * 5); }
    const put = (m, dist, y) => { m.position.set(head.x - Math.sin(this.yaw) * dist, head.y + y, head.z - Math.cos(this.yaw) * dist); m.rotation.set(0, this.yaw, 0); };
    put(this.big.mesh, 2, 0.35); put(this.obj.mesh, 2, 0.95);
    if (wristPos) { this.wrist.mesh.position.copy(wristPos); this.wrist.mesh.position.y += 0.15; this.wrist.mesh.lookAt(head); }
  }
}
