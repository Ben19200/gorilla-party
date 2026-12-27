class_name Locomotion extends RefCounted
# Arm-powered movement: hands stick to what they touch and the body moves instead. There is no walking.
# The same rules and numbers as src/locomotion.js.
const GRAVITY := 9.8
const HAND := 0.07
const HEAD := 0.17
const BODY := 0.22
const DROP := 0.36 # the body ball sits this far under the eyes
const ARM := 1.25
const UNSTICK := 1.0 # a hand lets go if the real one is this far from where it is stuck
const JUMP := 1.15
const MAX_JUMP := 7.0
const MIN_JUMP := 0.35
const WINDOW := 0.08 # seconds of motion averaged for a launch
const GRAB := 0.2
const EYE := DROP + BODY

class Hand:
	var last := Vector3.ZERO
	var target := Vector3.ZERO
	var touching := false
	var contact := false
	var fresh := true
	var held: Collider = null
	var hold_at := Vector3.ZERO
	var grip_was := false

var world := Solid.new()
var pos := Vector3.ZERO
var yaw := 0.0
var vel := Vector3.ZERO
var head_local := Vector3.ZERO
var head := Vector3.ZERO
var hands: Array[Hand] = [Hand.new(), Hand.new()]
var grounded := false
var slap := Callable() # (hand, speed, collider)
var history: Array[Vector4] = [] # movement, and how long it took

func sync_head() -> Vector3: head = to_world(head_local); return head
func to_world(p: Vector3) -> Vector3: return p.rotated(Vector3.UP, yaw) + pos

func teleport(at: Vector3, y := yaw) -> void:
	yaw = y; pos = at - head_local.rotated(Vector3.UP, yaw); vel = Vector3.ZERO; history.clear(); sync_head()
	for h in hands: h.touching = false; h.held = null; h.fresh = true

func turn(angle: float) -> void: # around the head, not the middle of the room
	var pivot := sync_head(); yaw += angle; pos = (pos - pivot).rotated(Vector3.UP, angle) + pivot
	for h in hands: h.last = (h.last - pivot).rotated(Vector3.UP, angle) + pivot; h.hold_at = (h.hold_at - pivot).rotated(Vector3.UP, angle) + pivot if h.held == null else h.hold_at
	vel = vel.rotated(Vector3.UP, angle); history.clear()

func hit(n: Vector3) -> void:
	var into := vel.dot(n)
	if into < 0.0: vel -= n * into
	if n.y > 0.5: grounded = true

# Push a ball out of everything it overlaps.
func resolve(p: Vector3, r: float, body: bool) -> Vector3:
	touched = null
	for i in 5:
		var d := world.nearest(p, r)
		if world.found == null or d >= r: break
		p += world.normal * (r - d + 1e-5); touched = world.found
		if body: hit(world.normal)
	return p
var touched: Collider = null
var swept: Collider = null

func sweep(p: Vector3, delta: Vector3, r: float) -> Vector3:
	var n := maxi(1, ceili(delta.length() / (r * 0.7))); var s := delta / n; swept = null
	for i in n:
		p = resolve(p + s, r, false)
		if touched: swept = touched
	return p

func move_body(delta: Vector3) -> void:
	sync_head(); world.focus(head); var start := head; var n := maxi(1, ceili(delta.length() / 0.1)); var s := delta / n; var down := Vector3(0, DROP, 0)
	for i in n:
		head += s
		for k in 2:
			head = resolve(head - down, BODY, true) + down; head = resolve(head, HEAD, true)
			if touched == null: break
	pos += head - start; sync_head()

func aim(h: Hand, local: Vector3) -> Vector3:
	h.target = to_world(local); var arm := h.target - head
	if arm.length() > ARM: h.target = head + arm.limit_length(ARM)
	return h.target

# head_at and spots are where your real head and hands are in the room.
func step(dt: float, head_at: Vector3, spots: Array[Vector3], grips: Array[bool], valid: Array[bool]) -> void:
	head_local = head_at; var before := pos; grounded = false; vel.y -= GRAVITY * dt; move_body(vel * dt)
	if grounded: var f := exp(-7.0 * dt); vel.x *= f; vel.z *= f
	var moves: Array[Vector3] = []
	for i in 2:
		var h := hands[i]; h.contact = false
		if not valid[i]: h.touching = false; h.held = null; h.fresh = true; continue
		var target := aim(h, spots[i])
		if h.fresh: h.last = sweep(head, target - head, HAND); h.fresh = false; h.touching = false # starts from the head, so it cannot begin inside a wall
		var was := h.touching
		if grips[i] and not h.grip_was:
			var d := world.nearest(h.last, GRAB + HAND)
			if world.found and world.found.grab and d < GRAB + HAND: h.held = world.found; h.hold_at = h.last
		h.grip_was = grips[i]
		if h.held and not grips[i]: h.held = null
		if h.held:
			h.last = h.hold_at; h.contact = true; moves.append(h.hold_at - target)
			if not was and slap.is_valid(): slap.call(i, 1.5, h.held)
			continue
		var delta := target - h.last; delta.y -= 2.0 * GRAVITY * dt * dt # keeps a resting hand in contact
		var p := sweep(h.last, delta, HAND)
		if swept:
			h.contact = true; moves.append((h.last if was else p) - target)
			if not was and slap.is_valid(): slap.call(i, delta.length() / dt, swept)
	if moves.is_empty(): move_body(Vector3.ZERO)
	else:
		vel = Vector3.ZERO; var m := moves[0]
		if moves.size() > 1: m = (m + moves[1]) * 0.5
		move_body(m)
	for i in 2:
		if not valid[i]: continue
		var h := hands[i]; var target := aim(h, spots[i])
		if h.held: h.touching = true; continue
		h.last = sweep(h.last, target - h.last, HAND); h.touching = h.contact or swept != null
		if h.last.distance_to(target) > UNSTICK: h.touching = false; h.fresh = true
	var d := pos - before; history.append(Vector4(d.x, d.y, d.z, dt)); var t := 0.0; var k := history.size(); var sum := Vector3.ZERO
	while k > 0 and t < WINDOW: k -= 1; var e := history[k]; t += e.w; sum += Vector3(e.x, e.y, e.z)
	history = history.slice(k)
	if not moves.is_empty():
		sum /= t; var sp := sum.length()
		if sp > MIN_JUMP: vel = sum * minf(JUMP, MAX_JUMP / sp)
