// Arm-powered movement: hands stick to what they touch and the body moves instead.
// There is no walking button in VR. Push, pull, climb and fling yourself.
import { Vector3 } from 'three';
import { World } from './physics.js';

export const TUNE = {
  gravity: 9.8,
  handRadius: 0.07,
  headRadius: 0.17,
  bodyRadius: 0.22,
  bodyDrop: 0.36,       // body sphere sits this far under the eyes
  armLength: 1.25,      // hands are leashed to the head at this distance
  unstick: 1.0,         // hand lets go if the real one is this far from where it is stuck
  jumpMultiplier: 1.15,
  maxJumpSpeed: 7,
  minJumpSpeed: 0.35,
  velocityWindow: 0.08, // seconds of motion averaged for a launch
  grabReach: 0.2,
  walkSpeed: 4.6, jumpSpeed: 5.6, climbSpeed: 2.8, // screen mode only
};
export const EYE = TUNE.bodyDrop + TUNE.bodyRadius; // resting eye height

const UP = new Vector3(0, 1, 0), nn = new Vector3();

export class Locomotion {
  constructor(world = new World()) {
    this.world = world;
    this.pos = new Vector3(); this.yaw = 0; this.vel = new Vector3();
    this.headLocal = new Vector3(); this.head = new Vector3();
    this.hands = [0, 1].map(() => ({ last: new Vector3(), target: new Vector3(), touching: false, held: null, holdAt: new Vector3(), gripWas: false }));
    this.history = [];
    this.grounded = false;
    this.onSlap = null; // (hand, speed, collider)
  }
  toWorld(local, out) { return out.copy(local).applyAxisAngle(UP, this.yaw).add(this.pos); }
  syncHead() { return this.toWorld(this.headLocal, this.head); }

  // Put the eyes at a world position, dropping all momentum.
  teleport(head, yaw) {
    if (yaw !== undefined) this.yaw = yaw;
    this.pos.copy(head).sub(nn.copy(this.headLocal).applyAxisAngle(UP, this.yaw));
    this.vel.set(0, 0, 0); this.history.length = 0;
    this.syncHead();
    this.resetHands();
  }
  resetHands() {
    for (const h of this.hands) { h.touching = false; h.held = null; h.fresh = true; }
  }
  // Turn around the head, not the middle of the room.
  turn(angle) {
    const pivot = this.syncHead().clone();
    this.yaw += angle;
    this.pos.sub(pivot).applyAxisAngle(UP, angle).add(pivot);
    for (const h of this.hands) { h.last.sub(pivot).applyAxisAngle(UP, angle).add(pivot); }
    this.vel.applyAxisAngle(UP, angle); this.history.length = 0;
  }

  // Knocked by somebody: hands let go for a moment so the push is not cancelled
  shove(v) { this.vel.copy(v); this.stun = 0.22; this.history.length = 0; this.grounded = false; }

  // Move head+body spheres together against the world.
  moveBody(delta) {
    const w = this.world, head = this.syncHead(), start = head.clone();
    const steps = Math.max(1, Math.ceil(delta.length() / 0.1));
    const s = delta.clone().divideScalar(steps), body = new Vector3();
    const hit = (normal) => {
      const into = this.vel.dot(normal);
      if (into < 0) this.vel.addScaledVector(normal, -into);
      if (normal.y > 0.5) this.grounded = true;
    };
    for (let i = 0; i < steps; i++) {
      head.add(s);
      for (let k = 0; k < 2; k++) {
        body.copy(head); body.y -= TUNE.bodyDrop;
        w.resolve(body, TUNE.bodyRadius, hit);
        head.copy(body); head.y += TUNE.bodyDrop;
        if (!w.resolve(head, TUNE.headRadius, hit)) break;
      }
    }
    this.pos.add(head.clone().sub(start));
    this.syncHead();
  }

  handTarget(h, local) {
    this.toWorld(local, h.target);
    const arm = nn.subVectors(h.target, this.head), l = arm.length();
    if (l > TUNE.armLength) h.target.copy(this.head).addScaledVector(arm, TUNE.armLength / l);
    return h.target;
  }

  // input: { head: Vector3, hands: [{pos, grip, valid}, ...] } in play-space coordinates
  updateArms(dt, input) {
    const T = TUNE, w = this.world;
    this.headLocal.copy(input.head); this.stun = Math.max(0, (this.stun || 0) - dt);
    const before = this.pos.clone();
    this.grounded = false;
    this.vel.y -= T.gravity * dt;
    this.moveBody(this.vel.clone().multiplyScalar(dt));
    if (this.grounded) { const f = Math.exp(-7 * dt); this.vel.x *= f; this.vel.z *= f; }

    const moves = [];
    this.hands.forEach((h, i) => {
      const inp = input.hands[i];
      h.contact = false;
      if (!inp || !inp.valid || this.stun > 0) { h.touching = false; h.held = null; h.fresh = true; return; }
      const target = this.handTarget(h, inp.pos);
      // A hand that just appeared starts from the head, so it cannot begin inside a wall.
      if (h.fresh) { h.last.copy(this.head); w.sweep(h.last, target.clone().sub(this.head), T.handRadius); h.fresh = false; h.touching = false; }
      const was = h.touching;

      if (inp.grip && !h.gripWas) {
        const near = w.nearest(h.last, T.grabReach + T.handRadius);
        if (near.c && near.c.grab && near.d < T.grabReach + T.handRadius) { h.held = near.c; h.holdAt.copy(h.last); }
      }
      h.gripWas = inp.grip;
      if (h.held && (!inp.grip || !h.held.enabled)) h.held = null;
      if (h.held) {
        h.last.copy(h.holdAt); h.contact = true;
        moves.push(h.holdAt.clone().sub(target));
        if (!was) this.onSlap?.(i, 1.5, h.held);
        return;
      }
      const delta = target.clone().sub(h.last);
      delta.y -= 2 * T.gravity * dt * dt; // keeps a resting hand in contact
      const p = h.last.clone(), c = w.sweep(p, delta, T.handRadius);
      if (c) {
        h.contact = true;
        moves.push((was ? h.last : p).clone().sub(target));
        if (!was) this.onSlap?.(i, delta.length() / dt, c);
      }
    });

    if (moves.length) {
      this.vel.set(0, 0, 0);
      const m = moves[0];
      if (moves[1]) m.add(moves[1]).multiplyScalar(0.5);
      this.moveBody(m);
    } else this.moveBody(new Vector3());

    this.hands.forEach((h, i) => {
      const inp = input.hands[i];
      if (!inp || !inp.valid) return;
      const target = this.handTarget(h, inp.pos);
      if (this.stun > 0) { h.last.copy(target); return; }
      if (h.held) { h.touching = true; return; }
      const p = h.last.clone(), c = w.sweep(p, target.clone().sub(p), T.handRadius);
      h.last.copy(p);
      h.touching = h.contact || !!c;
      if (h.last.distanceTo(target) > T.unstick) { h.touching = false; h.fresh = true; }
    });

    this.history.push({ dt, d: this.pos.clone().sub(before) });
    let t = 0, k = this.history.length;
    const avg = new Vector3();
    while (k > 0 && t < T.velocityWindow) { k--; t += this.history[k].dt; avg.add(this.history[k].d); }
    this.history.splice(0, k);
    if (moves.length) {
      avg.divideScalar(t);
      const sp = avg.length();
      if (sp > T.minJumpSpeed) this.vel.copy(avg).multiplyScalar(Math.min(T.jumpMultiplier, T.maxJumpSpeed / sp));
    }
  }

  // Keyboard, mouse and touch. move: x right, y forward, already clamped to length 1.
  updateKeys(dt, { x, y, jump }) {
    const T = TUNE;
    this.headLocal.set(0, 0, 0);
    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    const wx = (x * cos - y * sin) * T.walkSpeed, wz = (-x * sin - y * cos) * T.walkSpeed;
    this.stun = Math.max(0, (this.stun || 0) - dt); const k = this.stun > 0 ? 0 : 1 - Math.exp(-(this.grounded ? 14 : 5) * dt);
    this.vel.x += (wx - this.vel.x) * k; this.vel.z += (wz - this.vel.z) * k;
    this.vel.y -= T.gravity * dt;
    const wasGrounded = this.grounded;
    if (jump && wasGrounded) { this.vel.y = T.jumpSpeed; this.jumped = true; this.onSlap?.(0, 3, null); }
    // Holding jump beside something solid climbs it.
    this.climbing = false;
    if (jump && !wasGrounded && this.vel.y < T.climbSpeed) {
      const chest = this.head.clone(); chest.y -= 0.3;
      const near = this.world.nearest(chest, 0.55, nn);
      if (near.c && near.d < 0.5 && nn.y < 0.6 && nn.y > -0.4) { this.vel.y = T.climbSpeed; this.climbing = true; }
    }
    this.grounded = false;
    this.moveBody(this.vel.clone().multiplyScalar(dt));
  }
}
