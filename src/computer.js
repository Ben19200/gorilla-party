// The island computer: a chunky terminal with keys you poke. The same actions back the on-screen form.
import * as THREE from 'three';
import { C, toon, inkStage } from './build.js';
import { FURS, CAPS } from './gorilla.js';
import { Panel } from './ui.js';
import { settings, save, TURNS, cleanName, cleanCode } from './settings.js';
const V = THREE.Vector3, css = c => '#' + c.toString(16).padStart(6, '0'), FONT = '"Gorilla Pixel", "Arial Black", sans-serif';
const PAGES = ['Online', 'Name', 'Colour', 'Turning', 'Voice', 'Players'], ROWS = ['1234567890', 'QWERTYUIOP', 'ASDFGHJKL<', 'ZXCVBNM_>>'], W = 1.25, H = 0.84, CW = W / 10, CH = H / 6;
export const turnName = t => (t ? `Snap ${t}°` : 'Smooth');

// Every setting in one place, shared by the computer and the form
export const actions = G => ({
  name(n) { n = cleanName(n); if (!n) return false; settings.name = n; save(); G.net.lookChanged(); return true; },
  cap(i) { settings.cap = (i + CAPS.length) % CAPS.length; save(); G.net.lookChanged(); }, coat(i) { settings.coat = (i + FURS.length) % FURS.length; save(); G.net.lookChanged(); },
  turn(t) { settings.turn = t; save(); }, volume(v) { settings.volume = Math.max(0, Math.min(2, Math.round(v * 4) / 4)); G.voice.volume = settings.volume; save(); },
  code() { const L = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', r = crypto.getRandomValues(new Uint32Array(6)); return [...r].map(v => L[v % L.length]).join(''); },
  join(c) { settings.code = cleanCode(c); save(); return G.net.private(c); }, public: () => G.net.public(), leave: () => G.net.leave('You left the server.'),
  mute(a) { const m = G.voice.muted; m.has(a.pid) ? m.delete(a.pid) : m.add(a.pid); },
});

export class Computer {
  constructor(G, s, x, z, yaw) {
    this.G = G; this.do = actions(G); this.page = 0; this.name = settings.name; this.code = settings.code; this.was = [null, null]; this.flash = null; this.flashT = 0; this.kick = false;
    const g = this.g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = yaw; s.group.add(g); const at = (lx, y, lz) => { const p = new V(lx, y, lz).applyAxisAngle(new V(0, 1, 0), yaw); return [p.x + x, p.y, p.z + z]; }, rot = { y: yaw };
    s.box(...at(0, .22, -.32), 1.1, .44, .34, C.bark, { rot }); s.box(...at(0, .98, -.34), 1.62, 1.12, .3, C.teal, { rot }); s.box(...at(0, 1.02, -.175), 1.44, .9, .05, 0x2a1036, { rot, solid: false }); s.box(...at(0, 1.6, -.34), 1.3, .12, .4, C.yellow, { rot, solid: false });
    for (const k of [-1, 1]) { s.ball(...at(k * .5, 1.75, -.34), .07, k > 0 ? C.coral : C.yellow, { glow: true, solid: false }); s.box(...at(k * .52, .16, .16), .09, .32, .09, C.barkLight, { rot, solid: false }); }
    this.screen = new Panel(1.34, .82, 1024); this.screen.mesh.position.set(0, 1.02, -.14); g.add(this.screen.mesh);
    const kb = this.kb = new THREE.Group(); kb.position.set(0, .4, .22); kb.rotation.x = -.95; g.add(kb); const slab = new THREE.BoxGeometry(W + .1, H + .1, .07), body = new THREE.Mesh(slab, toon({ color: 0x4a1aa8 })), line = new THREE.Mesh(slab, inkStage); body.position.z = line.position.z = -.045; kb.add(body, line); line.userData.ink = true;
    this.cv = document.createElement('canvas'); this.cv.width = 1024; this.cv.height = Math.round(1024 * H / W); this.tex = new THREE.CanvasTexture(this.cv); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 4; kb.add(new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: this.tex, transparent: true })));
    const near = new V(...at(0, .9, 0)); s.targets.push({ pos: near, r: 0, assist: true, test: () => false, local: () => { if (!G.vr) G.openForm(); } });
    s.updaters.push(dt => this.update(dt)); this.draw();
  }
  options() {
    const { G } = this, v = G.voice, others = G.actors.filter(a => a.human && !a.local);
    return [['Play public', 'Random code', 'Join code', G.net.on ? 'Leave' : ''], ['Save', 'Clear', '', ''], ['Cap -', 'Cap +', 'Fur -', 'Fur +'], TURNS.map(turnName), [v.on ? 'Mic off' : 'Mic on', v.deaf ? 'Hear all' : 'Mute all', 'Quieter', 'Louder'], [0, 1, 2].map(i => (others[i] ? (this.kick ? 'Kick ' : v.muted.has(others[i].pid) ? 'Unmute ' : 'Mute ') + (i + 1) : '')).concat(G.net.host && others.length ? (this.kick ? 'Cancel' : 'Kick...') : '')][this.page];
  }
  rows() {
    const { G } = this, n = G.net, v = G.voice, hi = '#ffe45c', t = (t, size = 62, color = '#ffffff') => ({ t, size, color }), cur = G.time % 1 < .5 ? '_' : ' ';
    const status = n.busy ? n.note : n.on ? `In ${n.room.pub ? n.room.code : 'server ' + n.room.code}${n.host ? ', hosting' : ''}` : n.note || 'Playing on your own';
    return [[t('Private server code', 60), t((this.code || '') + cur, 120, hi), t(status, 52, n.on ? '#8dff8a' : '#ffb0d8'), t('Enter joins it, or opens it if empty', 44)],
      [t('Your name', 60), t(this.name + cur, 120, hi), t(this.name === settings.name ? 'Saved' : 'Press Enter to save', 52, '#8dff8a')],
      [t(`Cap ${settings.cap + 1} of ${CAPS.length}`, 84, css(CAPS[settings.cap])), t(FURS[settings.coat].name + ' fur', 84, css(FURS[settings.coat].tip)), t('Everyone sees your colours', 48)],
      [t('Right stick turning', 60), t(turnName(settings.turn), 120, hi), t(settings.turn ? 'Snap turning is easier on the stomach' : 'Smooth can feel queasy at first', 48)],
      [t(v.on ? 'Your mic is on' : 'Your mic is off', 92, v.on ? '#8dff8a' : '#ff8a7a'), t(v.on ? '|'.repeat(1 + Math.min(20, Math.round(v.level * 150))) : v.note || ' ', 54, hi), t(v.deaf ? 'You hear nobody' : `Voices at ${Math.round(v.volume * 100)}%`, 60), t('Voice only works on a server', 44)],
      [t(n.on ? `${G.actors.filter(a => a.human).length} of 4 players` : 'Join a server first', 60, hi), ...G.actors.filter(a => a.human && !a.local).map((a, i) => t(`${i + 1}. ${a.name}${v.muted.has(a.pid) ? ' (muted)' : ''}`, 66, css(a.cast.color)))]][this.page];
  }
  draw() {
    this.screen.draw(this.rows(), { bg: ['#1a2a6a', '#5a1a8a'], pad: 60 }); const opts = this.options(), key = JSON.stringify([this.page, opts, this.flash]); if (key === this.kk) return; this.kk = key;
    const g = this.cv.getContext('2d'), u = this.cv.width / 10, h = this.cv.height / 6; g.clearRect(0, 0, 1024, this.cv.height);
    const cap = (x, y, w, t, col, id) => { if (!t) return; const d = this.flash === id ? 7 : 0; const box = (k, up, r, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(x * u + k, y * h + k + up, w * u - 2 * k, h - 2 * k - 8, r); g.fill(); }; box(4, 8, 30, '#2b2523'); box(4, 0, 30, '#5a504d'); box(10, 1, 25, '#120e10'); box(12, d, 24, col); const sh = g.createLinearGradient(0, y * h + 12 + d, 0, y * h + h - 20 + d); sh.addColorStop(0, '#ffffffb0'); sh.addColorStop(.3, '#ffffff30'); sh.addColorStop(.42, '#ffffff00'); sh.addColorStop(.75, '#00000000'); sh.addColorStop(1, '#00000050'); box(12, d, 24, sh); let s = 54; do g.font = `${s -= 2}px ${FONT}`; while (g.measureText(t).width > w * u - 34); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'miter'; g.lineWidth = 9; g.strokeStyle = '#2a1036'; g.strokeText(t, (x + w / 2) * u, y * h + h * .46 + d); g.fillStyle = '#fff'; g.fillText(t, (x + w / 2) * u, y * h + h * .46 + d); };
    PAGES.forEach((p, i) => cap(i * 10 / 6, 0, 10 / 6, p, i === this.page ? '#ff3d8b' : '#2f78f0', 'p' + i)); opts.forEach((o, i) => cap(i * 2.5, 1, 2.5, o, '#18b8a6', 'o' + i));
    ROWS.forEach((r, y) => [...r].forEach((c, x) => { if (c === '>') { if (x === 8) cap(8, y + 2, 2, 'Enter', '#3fae3c', 'enter'); } else cap(x, y + 2, 1, c === '<' ? 'Del' : c, c === '<' ? '#e0262e' : y ? '#ff8a1f' : '#ffb800', c); })); this.tex.needsUpdate = true;
  }
  keyAt(u, v) { const x = u * 10, y = Math.floor(v * 6); if (y === 0) return 'p' + Math.floor(x / 10 * 6); if (y === 1) return 'o' + Math.floor(x / 2.5); const c = ROWS[y - 2][Math.floor(x)]; return c === '>' ? 'enter' : c; }
  press(k) {
    this.flash = k; this.flashT = .15; const { G } = this, d = this.do; G.audio.tick(k === 'enter');
    if (k[0] === 'p' && k.length === 2) { this.page = +k[1]; this.kick = false; if (this.page === 1) this.name = settings.name; }
    else if (k[0] === 'o' && k.length === 2) this.option(+k[1]);
    else if (k === 'enter') { if (this.page === 0) d.join(this.code); else if (this.page === 1 && d.name(this.name)) this.name = settings.name; }
    else if (this.page < 2) { const f = this.page ? 'name' : 'code', now = this[f]; if (k === '<') this[f] = now.slice(0, -1); else if (f === 'code') this.code = cleanCode(now + k); else if (now.length < 12) this.name = now + (k === '_' ? ' ' : now && now.at(-1) !== ' ' ? k.toLowerCase() : k); }
  }
  option(i) {
    const { G } = this, d = this.do, v = G.voice, o = G.actors.filter(a => a.human && !a.local)[i];
    if (this.page === 0) { if (i === 0) d.public(); else if (i === 1) this.code = d.code(); else if (i === 2) d.join(this.code); else if (G.net.on) d.leave(); }
    else if (this.page === 1) { if (i === 0) this.press('enter'); else if (i === 1) this.name = ''; }
    else if (this.page === 2) i < 2 ? d.cap(settings.cap + (i ? 1 : -1)) : d.coat(settings.coat + (i === 3 ? 1 : -1));
    else if (this.page === 3) d.turn(TURNS[i]);
    else if (this.page === 4) { if (i === 0) v.toggle(); else if (i === 1) v.deaf = !v.deaf; else d.volume(settings.volume + (i === 3 ? .25 : -.25)); }
    else if (i === 3) this.kick = G.net.host && !this.kick; else if (o) { if (this.kick) { G.net.kick(o); this.kick = false; } else d.mute(o); }
  }
  // A key goes down when a hand passes through the face of the keyboard from above
  update(dt) {
    if ((this.flashT -= dt) < 0) this.flash = null; const { G } = this;
    if (G.vr) for (const i of [0, 1]) {
      const p = this.kb.worldToLocal(G.player.hands[i].clone()), z = p.z - .05, u = p.x / W + .5, v = .5 - p.y / H, was = this.was[i]; this.was[i] = z;
      if (was !== null && was > 0 && z <= 0 && z > -.25 && u >= 0 && u < 1 && v >= 0 && v < 1) { this.press(this.keyAt(u, v)); G.buzz(.5, 25, i); }
    }
    if ((this.wait = (this.wait || 0) - dt) < 0 || this.flashT > .13) { this.wait = .12; this.draw(); }
  }
}
