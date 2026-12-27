// Voice chat. Whoever has a mic on calls everybody else directly; sound comes from their gorilla.
export class Voice {
  constructor(G) { this.G = G; this.mic = null; this.out = new Map(); this.in = new Map(); this.muted = new Set(); this.deaf = false; this.volume = 1; this.note = ''; this.level = 0; }
  get on() { return !!this.mic; }
  async toggle() {
    if (this.mic) { this.mic.getTracks().forEach(t => t.stop()); this.mic = null; this.meter = null; for (const c of this.out.values()) c.close(); this.out.clear(); this.note = 'Mic is off'; return; }
    if (this.asking) return; this.asking = true; this.note = 'Asking for your microphone...';
    try { this.mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); this.note = 'Mic is on'; this.G.audio.start(); this.meter = this.listen(this.mic); this.mic.getTracks()[0].onended = () => { if (this.mic) this.toggle(); }; this.sync(); }
    catch (e) { this.note = e?.name === 'NotFoundError' ? 'No microphone found' : 'Microphone was not allowed. Check this site’s permissions.'; } finally { this.asking = false; }
  }
  listen(stream) { const c = this.G.audio.ctx; if (!c) return null; const src = c.createMediaStreamSource(stream), an = c.createAnalyser(); an.fftSize = 512; src.connect(an); return { src, an, buf: new Float32Array(512) }; }
  loud(m) { if (!m) return 0; m.an.getFloatTimeDomainData(m.buf); let s = 0; for (const v of m.buf) s += v * v; return Math.sqrt(s / m.buf.length); }
  // Keep calls matched to who is in the room
  sync() {
    const net = this.G.net, ids = net.on ? this.G.actors.filter(a => a.human && !a.local && a.pid).map(a => a.pid) : [];
    for (const [id, c] of this.out) if (!ids.includes(id)) { c.close(); this.out.delete(id); } for (const [id, v] of this.in) if (!ids.includes(id) && (!net.on || performance.now() - v.born > 5000)) this.drop(id);
    if (this.mic && net.peer) for (const id of ids) if (!this.out.has(id)) { const c = net.peer.call(id, this.mic); if (!c) continue; this.out.set(id, c); const gone = () => { if (this.out.get(id) === c) this.out.delete(id); }; c.on('close', gone); c.on('error', gone); }
  }
  answer(call) { call.answer(); this.drop(call.peer); const v = { call, born: performance.now() }; this.in.set(call.peer, v); call.on('stream', s => { if (v.tag) return; v.tag = new window.Audio(); v.tag.srcObject = s; v.tag.muted = true; v.tag.play().catch(() => {}); v.stream = s; }); const gone = () => { if (this.in.get(call.peer) === v) this.drop(call.peer); }; call.on('close', gone); call.on('error', gone); }
  drop(id) { const v = this.in.get(id); if (!v) return; this.in.delete(id); v.call.close(); v.m?.src.disconnect(); v.gain?.disconnect(); v.pan?.disconnect(); if (v.tag) v.tag.srcObject = null; }
  wire(v) { const c = this.G.audio.ctx; if (!c) return; v.m = this.listen(v.stream); v.gain = c.createGain(); v.pan = new PannerNode(c, { panningModel: 'HRTF', distanceModel: 'inverse', refDistance: 2.5, rolloffFactor: .55 }); v.m.src.connect(v.gain); v.gain.connect(v.pan); v.pan.connect(c.destination); }
  update(dt) {
    const G = this.G, c = G.audio.ctx; this.level = this.loud(this.meter); G.actors.forEach(a => { a.voice = 0; }); G.player.voice = this.level;
    if (c) { const l = c.listener, h = G.loco.head, y = G.player.yaw, set = (k, v) => { if (l[k]) l[k].value = v; }; if (l.positionX) { set('positionX', h.x); set('positionY', h.y); set('positionZ', h.z); set('forwardX', -Math.sin(y)); set('forwardY', 0); set('forwardZ', -Math.cos(y)); } else { l.setPosition(h.x, h.y, h.z); l.setOrientation(-Math.sin(y), 0, -Math.cos(y), 0, 1, 0); } }
    for (const [id, v] of this.in) {
      const a = G.actors.find(o => o.pid === id && o.human && !o.local); if (v.stream && !v.m && a) this.wire(v); if (!v.m) continue;
      const off = !a || this.deaf || this.muted.has(id); v.gain.gain.value = off ? 0 : this.volume * 1.3; if (!a) continue; const p = a.pos; v.pan.positionX.value = p.x; v.pan.positionY.value = p.y + .7; v.pan.positionZ.value = p.z;
      a.voice = off ? 0 : this.loud(v.m); if (a.voice > .015) a.face.set(a.voice > .13 ? 'shock' : a.voice > .06 ? 'strain' : 'happy', .4, .16); // shouting makes the eyes pop
    }
  }
}
