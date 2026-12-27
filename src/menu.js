// The headset's menu: a button on the left wrist that opens a panel of big keys to poke.
import * as THREE from 'three';
import { Panel } from './ui.js';
import { settings, TURNS } from './settings.js';
import { turnName } from './computer.js';
const V = THREE.Vector3, FONT = '"Gorilla Pixel", "Arial Black", sans-serif', W = .66, H = .5, COLS = 2, ROWS = 4, TOP = .2; // the title takes the top fifth
export class Menu {
  constructor(G, { mute, exit }) {
    this.G = G; this.mute = mute; this.exit = exit; this.open = false; this.armed = true; this.sure = 0; this.was = [null, null];
    this.tag = new Panel(.15, .066, 384); this.tag.mesh.renderOrder = 49; G.scene.add(this.tag.mesh); this.tag.mesh.visible = false;
    this.cv = document.createElement('canvas'); this.cv.width = 1024; this.cv.height = Math.round(1024 * H / W); this.tex = new THREE.CanvasTexture(this.cv); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 4;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthTest: false, depthWrite: false, fog: false })); this.mesh.renderOrder = 60; this.mesh.visible = false; this.off = new V(); G.scene.add(this.mesh);
  }
  keys() {
    const { G } = this, n = G.net, v = G.voice, home = G.stage.key === 'lobby', bye = n.client ? 'Leave server' : home ? (n.on ? 'Close server' : '') : 'Back to island';
    return [
      ['Keep playing', '#3fae3c', () => this.toggle()],
      bye ? [this.sure > 0 ? 'Sure? Poke again' : bye, '#e0262e', () => { if (this.sure <= 0) { this.sure = 4; return; } this.toggle(); if (home && n.host) G.do.leave(); else G.quit(); }] : null,
      n.on ? [`${n.room.pub ? n.room.code : 'Code ' + n.room.code}`, '#6a3fc8', () => {}] : [n.busy ? 'Looking...' : 'Play public', '#ff8a1f', () => { if (!n.busy) { this.toggle(); G.do.public(); } }],
      home ? ['Go to computer', '#ff8a1f', () => { const g = G.stage.computer.g; this.toggle(); g.updateMatrixWorld(true); G.teleport(g.localToWorld(new V(0, .04, .95)), g.rotation.y); }] : null,
      [v.on ? 'Mic is on' : 'Mic is off', '#18b8a6', () => v.toggle()], [v.deaf ? 'Voices are off' : 'Voices are on', '#18b8a6', () => { v.deaf = !v.deaf; }],
      [`Turning: ${turnName(settings.turn)}`, '#2f78f0', () => G.do.turn(TURNS[(TURNS.indexOf(settings.turn) + 1) % TURNS.length])], [G.audio.muted ? 'Sound is off' : 'Sound is on', '#2f78f0', () => this.mute()],
    ];
  }
  toggle() { // opens where you are looking and stays beside you while you move
    const { G } = this; this.open = !this.open; this.sure = 0; this.was = [null, null]; if (this.open) { const y = G.player.yaw; this.yaw = y; this.off.set(-Math.sin(y) * .5, -.1, -Math.cos(y) * .5); } G.audio.tick(this.open); G.buzz(.5, 40);
  }
  draw(keys) {
    const key = JSON.stringify([keys.map(k => k && k.slice(0, 2)), this.flash]); if (key === this.key) return; this.key = key; const g = this.cv.getContext('2d'), w = this.cv.width, h = this.cv.height, box = (x, y, bw, bh, r, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, bw, bh, r); g.fill(); }, ink = '#2a1036';
    const text = (t, x, y, size, max, c = '#fff') => { do g.font = `${size -= 2}px ${FONT}`; while (g.measureText(t).width > max); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'miter'; g.lineWidth = size * .2; g.strokeStyle = ink; g.strokeText(t, x, y); g.fillStyle = c; g.fillText(t, x, y); };
    g.clearRect(0, 0, w, h); box(2, 2, w - 4, h - 4, 60, ink); box(12, 12, w - 24, h - 24, 52, '#ffc21f'); const f = g.createLinearGradient(0, 0, w * .4, h); f.addColorStop(0, '#ff3d8b'); f.addColorStop(1, '#4a1aa8'); box(26, 26, w - 52, h - 52, 40, f); text('Menu', w / 2, h * .115, 100, w, '#ffd12e');
    keys.forEach((k, i) => { if (!k) return; const x = 44 + i % COLS * (w - 88) / COLS, y = h * TOP + Math.floor(i / COLS) * h * .19, bw = (w - 88) / COLS - 14, bh = h * .172, d = this.flash === i ? 8 : 0; box(x + 7, y, bw, bh, 44, '#2b2523'); box(x + 7, y, bw, bh - 8, 44, '#5a504d'); box(x + 15, y + 8, bw - 16, bh - 22, 36, '#120e10'); box(x + 18, y + 8 + d, bw - 22, bh - 28, 34, k[1]); const sh = g.createLinearGradient(0, y + 10 + d, 0, y + bh - 20 + d); sh.addColorStop(0, '#ffffffb0'); sh.addColorStop(.3, '#ffffff30'); sh.addColorStop(.42, '#ffffff00'); sh.addColorStop(.75, '#00000000'); sh.addColorStop(1, '#00000050'); box(x + 18, y + 8 + d, bw - 22, bh - 28, 34, sh); text(k[0], x + 7 + bw / 2, y + bh * .47 + d, 58, bw - 50); }); this.tex.needsUpdate = true;
  }
  keyAt(u, v) { const px = u * this.cv.width - 44, col = Math.floor(px / ((this.cv.width - 88) / COLS)), row = Math.floor((v - TOP) / .19); return col >= 0 && col < COLS && row >= 0 && row < ROWS ? row * COLS + col : -1; }
  update(dt, hands, valid) {
    const { G } = this, on = G.vr && G.started; if (!on) this.open = false; const head = G.loco.head; this.sure -= dt; if ((this.flashT = (this.flashT || 0) - dt) < 0) this.flash = null;
    const m = this.tag.mesh; m.visible = on && valid[0]; if (m.visible) { m.position.copy(hands[0]); m.position.y += .055; m.position.addScaledVector(new V().subVectors(head, hands[0]).normalize(), .06); m.lookAt(head); this.tag.draw([{ t: this.open ? 'Close' : 'Menu', size: 104, color: '#ffffff' }], { pad: 20 }); const d = valid[1] ? hands[1].distanceTo(m.position) : 9; if (d < .075 && this.armed) { this.armed = false; this.toggle(); } else if (d > .14) this.armed = true; }
    this.mesh.visible = this.open; if (!this.open) return; this.mesh.position.copy(head).add(this.off); this.mesh.rotation.set(-.12, this.yaw, 0, 'YXZ'); this.mesh.updateMatrixWorld(); const keys = this.keys();
    for (const i of [0, 1]) { if (!valid[i]) { this.was[i] = null; continue; } const p = this.mesh.worldToLocal(hands[i].clone()), z = p.z - .03, was = this.was[i]; this.was[i] = z; const k = this.keyAt(p.x / W + .5, .5 - p.y / H); if (was !== null && was > 0 && z <= 0 && z > -.3 && keys[k]) { this.flash = k; this.flashT = .15; G.audio.tick(true); G.buzz(.6, 30, i); keys[k][2](); break; } }
    if (this.open) this.draw(this.keys());
  }
}
