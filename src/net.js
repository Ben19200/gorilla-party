// Online play, browser to browser. One player is the host and runs the rules; the rest send where
// they are and what they slapped, and draw what the host tells them. A public PeerJS server only
// introduces players to each other. Room codes are peer ids, so nobody has to run a room list.
import { Peer } from 'peerjs';
import { cleanCode, cleanLook, myLook } from './settings.js';
const PREFIX = 'gorilla-party-v2-', PUBLIC = 30, RATE = 48, MAX = 4;
const local = ['localhost', '127.0.0.1'].includes(location.hostname) && new URLSearchParams(location.search).get('peer'); // tests bring their own server
const options = () => (local ? { host: location.hostname, port: +local, path: '/', config: { iceServers: [] }, debug: 0 } : { debug: 0 });
const nums = (a, n) => Array.isArray(a) && a.length === n && a.every(v => Number.isFinite(v) && Math.abs(v) < 1e4);
const r3 = v => Math.round(v * 1000) / 1000, v3 = v => [r3(v.x), r3(v.y), r3(v.z)], q4 = q => [r3(q.x), r3(q.y), r3(q.z), r3(q.w)];

export class Net {
  constructor(G) { this.G = G; this.peer = null; this.role = null; this.room = null; this.busy = false; this.note = ''; this.conns = new Map(); this.hostConn = null; this.clock = 0; this.seen = 0; this.roster = []; addEventListener('pagehide', () => this.peer?.destroy()); }
  get on() { return !!this.role; }
  get client() { return this.role === 'client'; }
  get host() { return this.role === 'host'; }

  /* ---------- finding a room ---------- */
  open(id) { // resolves with a live peer, or throws 'taken' / 'offline'
    return new Promise((res, rej) => {
      const p = id ? new Peer(id, options()) : new Peer(options()); const t = setTimeout(() => { p.destroy(); rej(Error('offline')); }, 12000);
      p.once('open', () => { clearTimeout(t); p.off('error', bad); res(p); }); const bad = e => { clearTimeout(t); p.destroy(); rej(Error(e.type === 'unavailable-id' ? 'taken' : 'offline')); }; p.on('error', bad);
    });
  }
  knock(peer, id) { // resolves {conn, welcome}, or throws 'empty' / 'full' / 'unreachable'
    return new Promise((res, rej) => {
      const c = peer.connect(id, { reliable: true, serialization: 'json' }); let done = false; const end = (f, v) => { if (done) return; done = true; clearTimeout(t); peer.off('error', onErr); f(v); };
      const fail = why => { end(rej, Error(why)); c.close(); }, t = setTimeout(() => fail('unreachable'), 9000), onErr = e => fail(e.type === 'peer-unavailable' ? 'empty' : 'unreachable'); peer.on('error', onErr);
      c.on('open', () => c.send({ t: 'hi', look: myLook() })); c.on('data', m => { if (m?.t === 'full') fail('full'); else if (m?.t === 'in') end(res, { conn: c, welcome: m }); }); c.on('close', () => fail('unreachable'));
    });
  }
  async enter(id, room) {
    let guest = null;
    try {
      for (let i = 0; i < 3; i++) {
        guest ||= await this.open();
        try { const { conn, welcome } = await this.knock(guest, id); const p = guest; guest = null; this.beClient(p, conn, welcome, room); return; } catch (e) { if (e.message !== 'empty') throw e; }
        try { const p = await this.open(id); this.beHost(p, room); return; } catch (e) { if (e.message !== 'taken') throw e; } // somebody else opened it first, so knock again
      }
      throw Error('unreachable');
    } finally { guest?.destroy(); }
  }
  async attempt(note, f) {
    if (this.busy) return false; if (this.on) this.leave(); this.busy = true; this.note = note;
    try { await f(); this.note = ''; return true; }
    catch (e) { this.note = { offline: 'Cannot reach the online service. Check your connection.', full: 'That server is full. It holds 4 players.', unreachable: 'Found the server but could not connect to it.' }[e.message] || 'Something went wrong. Try again.'; this.G.show(this.note, '', 3.5, '#ff7a4a', { here: true }); return false; }
    finally { this.busy = false; }
  }
  // A code joins that server, or opens it if nobody is there yet
  private(code) { code = cleanCode(code); if (code.length < 4) { this.note = 'Codes need at least 4 letters or numbers.'; return Promise.resolve(false); } return this.attempt(`Looking for ${code}...`, () => this.enter(PREFIX + 'code-' + code, { code, pub: false })); }
  public() {
    return this.attempt('Looking for players...', async () => { let last = Error('unreachable'), bad = 0;
      for (let i = 1; i <= PUBLIC; i++) try { return await this.enter(`${PREFIX}public-${i}`, { code: `Public ${i}`, pub: true }); } catch (e) { last = e; if (e.message === 'offline' || (e.message === 'unreachable' && ++bad > 2)) throw e; }
      throw last; });
  }

  /* ---------- hosting ---------- */
  keepAlive(p) { p.on('disconnected', () => { if (this.peer === p) setTimeout(() => { if (this.peer === p && p.disconnected && !p.destroyed) p.reconnect(); }, 2000); }); p.on('error', () => {}); p.on('call', c => this.G.voice.answer(c)); }
  beHost(peer, room) {
    const G = this.G; this.peer = peer; this.role = 'host'; this.room = room; this.keepAlive(peer); G.player.pid = peer.id;
    peer.on('connection', c => {
      const quit = () => { const a = this.conns.get(c); if (!a) return; this.conns.delete(c); const name = a.name; a.pid = null; a.role(false, false); a.look(a.home); a.place(a.pos); if (!a.out && !a.finished) G.cpuInit?.(a); G.show(`${name} left`, `${a.name} takes over`, 1.8); this.sendRoster(); };
      const old = setTimeout(() => { if (!this.conns.has(c)) c.close(); }, 10000);
      c.on('data', m => { try { if (this.host) this.fromClient(c, m, old); } catch (e) { console.warn('Ignored a bad message', e); } }); c.on('close', quit); c.on('error', quit); c.on('iceStateChanged', s => { if (s === 'failed' || s === 'closed') quit(); });
    });
    this.sendRoster(); G.show(room.pub ? 'Public server open' : `Server ${room.code}`, room.pub ? 'Anyone can join. Rivals fill in until then.' : 'Tell friends this code', 4, undefined, { here: true });
  }
  fromClient(c, m, timer) {
    const G = this.G; let a = this.conns.get(c); if (!m || typeof m !== 'object') return;
    if (m.t === 'hi' && !a) {
      a = G.actors.find(o => !o.human); if (!a) { c.send({ t: 'full' }); setTimeout(() => c.close(), 500); return; }
      clearTimeout(timer); this.conns.set(c, a); const at = a.pos.clone(); a.pid = c.peer; a.role(true, false); a.look(cleanLook(m.look)); a.tp = 1; a.heard = performance.now(); a.net = { pos: at, yaw: a.yaw, pitch: 0, hands: [0, 1].map(() => at.clone().setY(at.y + .1)), quats: a.quats.map(q => q.clone()), air: null };
      c.send({ t: 'in', me: a.id, room: this.room, roster: this.who(), at: v3(at), yaw: a.yaw, tp: a.tp, s: this.snapshot() }); this.sendRoster(); G.show(`${a.name} joined`, '', 1.8); G.snd('fanfare'); return;
    }
    if (!a) return; a.heard = performance.now();
    if (m.t === 'p') { if (m.n !== a.tp || !nums(m.v, 25)) return; const v = m.v, n = a.net; n.pos.set(v[0], v[1], v[2]); n.yaw = v[3]; n.pitch = v[4]; for (const i of [0, 1]) { const o = 5 + i * 10; for (let k = 0; k < 3; k++) a.curls[i][k] = Math.max(0, Math.min(1, v[o + 7 + k])); n.hands[i].set(v[o], v[o + 1], v[o + 2]); n.quats[i].set(v[o + 3], v[o + 4], v[o + 5], v[o + 6]).normalize(); } }
    else if (m.t === 'hit') G.slapped(a, String(m.id));
    else if (m.t === 'lob' && nums(m.o, 3) && nums(m.v, 3)) { const o = new a.pos.constructor(...m.o), v = new a.pos.constructor(...m.v).clampLength(0, 16); if (o.distanceTo(a.pos) < 3) G.lob(a, o, v, +m.n || 0); }
    else if (m.t === 'shove') G.tryShove(a, G.actors[m.id]);
    else if (m.t === 'mood') G.emote(a, m.k);
    else if (m.t === 'look') { const l = cleanLook(m.look); if (l.coat === a.cast.coat || G.time - (a.dyed ?? -9) > .5) { a.dyed = G.time; a.look(l); } else a.look({ ...l, coat: a.cast.coat }); this.sendRoster(); }
  }
  who() { return this.G.actors.map(a => ({ name: a.name, color: a.cast.color, coat: a.cast.coat, human: a.human, pid: a.pid })); }
  sendRoster() { if (!this.host) return; this.roster = this.who(); this.cast({ t: 'who', roster: this.roster }); this.G.voice.sync(); }
  cast(m, to = null) { for (const [c, a] of this.conns) if (c.open && (!to || to.includes(a.id))) c.send(m); }
  event(name, args, { to, not } = {}) { if (!this.host || !this.conns.size) return; const ids = l => l && [].concat(l).map(a => a.id), t = ids(to), n = ids(not); this.cast({ t: 'e', name, args }, t || (n ? [0, 1, 2, 3].filter(i => !n.includes(i)) : null)); }
  kick(a) { for (const [c, o] of this.conns) if (o === a) { c.send({ t: 'kick' }); setTimeout(() => c.close(), 300); } }
  snapshot() {
    const G = this.G, s = G.stage; return { k: s.key, n: s.serial, arg: s.arg, st: s.st, goal: G.goalNow, timer: G.ui.timer === null ? null : Math.ceil(G.ui.timer * 10) / 10, live: G.live, run: G.running, mode: G.audio.mode, veil: G.veil,
      a: G.actors.map(a => { const o = { p: [...v3(a.pos), r3(a.yaw)], g: a.golds, b: a.bananas, tile: a.tile, c: r3(a.cheer), out: a.out ? 1 : 0, ring: a.tint ?? null }; if (a.human) { o.pi = r3(a.pitch); o.h = a.hands.map((h, i) => [...v3(h), ...q4(a.quats[i]), ...a.curls[i].map(r3)]); } else o.air = a.hop ? r3(Math.min(1, a.hop.t)) : null; return o; }) };
  }

  /* ---------- joining ---------- */
  beClient(peer, conn, w, room) {
    const G = this.G; this.peer = peer; this.role = 'client'; this.room = room; this.hostConn = conn; this.keepAlive(peer); this.seen = performance.now(); this.tp = w.tp;
    G.abandon(); G.me = w.me; G.actors.forEach((a, i) => { a.stopThinking(); a.role(w.roster[i].human, i === w.me); }); this.takeRoster(w.roster); this.apply(w.s, true); G.arrive(w.at, w.yaw);
    conn.on('data', m => { if (this.hostConn === conn) this.fromHost(m); }); const lost = () => { if (this.hostConn === conn) this.leave('The host left, so the server closed.'); }; conn.on('close', lost); conn.on('error', lost);
    G.show(room.pub ? room.code : `Server ${room.code}`, 'You are in!', 3, undefined, { here: true });
  }
  fromHost(m) {
    const G = this.G; this.seen = performance.now(); if (!m) return;
    if (m.t === 's') this.apply(m); else if (m.t === 'who') this.takeRoster(m.roster); else if (m.t === 'kick') this.leave('The host removed you from the server.');
    else if (m.t === 'e') { if (m.name === 'tp') { this.tp = m.args[2]; G.arrive(m.args[0], m.args[1]); } else if (Object.hasOwn(G.remote, m.name)) G.remote[m.name](...m.args); }
  }
  takeRoster(list) { const G = this.G; this.roster = list; list.forEach((r, i) => { const a = G.actors[i]; a.pid = r.pid; if (a.human !== r.human) a.role(r.human, i === G.me); if (a.name !== r.name || a.cast.color !== r.color || a.cast.coat !== r.coat) a.look(r); }); G.voice.sync(); }
  apply(s, first) {
    const G = this.G; if (first || s.k !== G.stage.key || s.n !== this.stageN) { this.stageN = s.n; G.mirror(s.k, s.arg); } Object.assign(G.stage.st, s.st); G.live = s.live; G.running = s.run; G.goalNow = s.goal; G.timer(s.timer); G.audio.mode = s.mode; G.veil = s.veil;
    s.a.forEach((o, i) => { const a = G.actors[i]; a.golds = o.g; a.bananas = o.b; a.tile = o.tile; a.out = !!o.out; if (o.c > a.cheer || !o.c) a.cheer = o.c; if ((a.tint ?? null) !== o.ring) a.team(o.ring); if (i === G.me) return;
      const n = a.net ||= { pos: a.pos.clone(), hands: a.hands.map(h => h.clone()), quats: a.quats.map(q => q.clone()) }; n.pos.set(o.p[0], o.p[1], o.p[2]); n.yaw = o.p[3]; n.air = o.air ?? null; n.pitch = o.pi || 0; o.h?.forEach((h, k) => { n.hands[k].set(h[0], h[1], h[2]); n.quats[k].set(h[3], h[4], h[5], h[6]); for (let c = 0; c < 3; c++) a.curls[k][c] = h[7 + c]; }); if (first) a.pos.copy(n.pos); });
  }
  send(m) { if (this.hostConn?.open) this.hostConn.send(m); }
  lookChanged() { if (this.client) this.send({ t: 'look', look: myLook() }); else { this.G.player.look(cleanLook(myLook())); this.sendRoster(); } }

  tick() {
    const now = performance.now(); if (!this.on || now - this.clock < RATE) return; this.clock = now; const G = this.G, p = G.player;
    if (this.host) { if (this.conns.size) { const s = { t: 's', ...this.snapshot() }; for (const [c, a] of this.conns) { if (performance.now() - a.heard > 15000) { this.kick(a); a.heard = performance.now(); } else if (c.open && !(c.dataChannel?.bufferedAmount > 60000)) c.send(s); } } }
    else { this.send({ t: 'p', n: this.tp, v: [...v3(p.pos), r3(p.yaw), r3(p.pitch), ...p.hands.flatMap((h, i) => [...v3(h), ...q4(p.quats[i]), ...p.curls[i].map(r3)])] }); if (performance.now() - this.seen > 12000) this.leave('Lost contact with the host.'); }
  }
  leave(why = '') {
    if (!this.on) return; const was = this.role, G = this.G, p = this.peer; this.role = null; this.peer = null; this.hostConn = null; this.room = null; this.conns.clear(); this.roster = []; this.note = why; G.voice.sync(); setTimeout(() => p?.destroy(), 100);
    G.actors.forEach((a, i) => { a.pid = null; a.stopThinking(); a.role(i === 0, i === 0); a.look(i ? a.home : cleanLook(myLook())); a.team(null); }); if (was) G.restart(); if (why) G.show('Back on your own island', why, 4.5, '#ff7a4a', { here: true });
  }
}
