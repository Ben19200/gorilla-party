// Signed-distance collision world. Everything solid is a box, cylinder or sphere.
import { Vector3, Quaternion, Euler } from 'three';

const q = new Vector3(), n = new Vector3(), best = new Vector3(), step = new Vector3(), tmp = new Vector3();

export class Collider {
  constructor(type, pos, dims, rot, opts = {}) {
    this.type = type;
    this.pos = pos.clone();
    this.enabled = true;
    this.grab = !!opts.grab; // grip button can hold on to it
    this.surface = opts.surface || 'wood';
    if (type === 'box') { this.h = dims.clone().multiplyScalar(0.5); this.bound = this.h.length(); }
    else if (type === 'cyl') { this.r = dims.r; this.hh = dims.h / 2; this.bound = Math.hypot(this.r, this.hh); }
    else { this.r = dims.r; this.bound = this.r; }
    this.q = rot ? new Quaternion().setFromEuler(new Euler(rot.x || 0, rot.y || 0, rot.z || 0, 'YXZ')) : null;
    this.qi = this.q ? this.q.clone().invert() : null;
  }
  // Signed distance from p to the surface; writes the outward normal.
  dist(p, out) {
    q.subVectors(p, this.pos);
    if (this.type === 'sphere') {
      const l = q.length();
      l > 1e-6 ? out.copy(q).divideScalar(l) : out.set(0, 1, 0);
      return l - this.r;
    }
    if (this.qi) q.applyQuaternion(this.qi);
    let d;
    if (this.type === 'box') {
      const ax = Math.abs(q.x) - this.h.x, ay = Math.abs(q.y) - this.h.y, az = Math.abs(q.z) - this.h.z;
      const sx = q.x < 0 ? -1 : 1, sy = q.y < 0 ? -1 : 1, sz = q.z < 0 ? -1 : 1;
      if (ax > 0 || ay > 0 || az > 0) {
        out.set(Math.max(ax, 0) * sx, Math.max(ay, 0) * sy, Math.max(az, 0) * sz);
        d = out.length(); out.divideScalar(d);
      } else if (ay >= ax && ay >= az) { out.set(0, sy, 0); d = ay; }
      else if (ax >= az) { out.set(sx, 0, 0); d = ax; }
      else { out.set(0, 0, sz); d = az; }
    } else {
      const rad = Math.hypot(q.x, q.z), ar = rad - this.r, ay = Math.abs(q.y) - this.hh, sy = q.y < 0 ? -1 : 1;
      const nx = rad > 1e-6 ? q.x / rad : 1, nz = rad > 1e-6 ? q.z / rad : 0;
      if (ar > 0 || ay > 0) {
        const cr = Math.max(ar, 0), cy = Math.max(ay, 0);
        d = Math.hypot(cr, cy);
        out.set(nx * cr / d, sy * cy / d, nz * cr / d);
      } else if (ay >= ar) { out.set(0, sy, 0); d = ay; }
      else { out.set(nx, 0, nz); d = ar; }
    }
    if (this.q) out.applyQuaternion(this.q);
    return d;
  }
}

export class World {
  constructor() { this.colliders = []; this.killY = -1; }
  add(c) { this.colliders.push(c); return c; }

  // Closest surface within `reach`. Returns {d, c}; normal is copied to `normal`.
  nearest(p, reach, normal) {
    let bd = Infinity, bc = null;
    for (const c of this.colliders) {
      if (!c.enabled) continue;
      const lim = c.bound + reach;
      if (tmp.subVectors(p, c.pos).lengthSq() > lim * lim) continue;
      const d = c.dist(p, n);
      if (d < bd) { bd = d; bc = c; best.copy(n); }
    }
    if (normal) normal.copy(best);
    return { d: bd, c: bc };
  }

  // Push a sphere out of everything. Returns the last collider touched, or null.
  resolve(p, r, onHit) {
    let hit = null;
    const nn = this._nn || (this._nn = new Vector3());
    for (let i = 0; i < 5; i++) {
      const { d, c } = this.nearest(p, r, nn);
      if (!c || d >= r) break;
      p.addScaledVector(nn, r - d + 1e-5);
      hit = c;
      onHit && onHit(nn, c);
    }
    return hit;
  }

  // Move a sphere by `delta` in small steps, sliding along whatever it meets.
  sweep(p, delta, r, onHit) {
    const len = delta.length();
    const steps = Math.max(1, Math.ceil(len / (r * 0.7)));
    const s = step.copy(delta).divideScalar(steps).clone();
    let hit = null;
    for (let i = 0; i < steps; i++) { p.add(s); hit = this.resolve(p, r, onHit) || hit; }
    return hit;
  }

  // Height of the first surface below (x, fromY, z), or null.
  ground(x, z, fromY, maxDrop = 40) {
    const p = new Vector3(x, fromY, z), nn = new Vector3();
    while (fromY - p.y < maxDrop) {
      const { d, c } = this.nearest(p, 3, nn);
      if (c && d < 0.01) return p.y;
      p.y -= c ? Math.min(d, 3) : 3;
    }
    return null;
  }
}
