# The movement rules, checked with pretend hands. Run: godot --headless --path godot -s tests/move_test.gd
extends SceneTree
const DT := 1.0 / 72
var l: Locomotion
var bad := 0
var min_z := 0.0
func setup() -> void: l = Locomotion.new(); l.world.add(Collider.make(Collider.BOX, Vector3(0, -1, 0), Vector3(30, 1, 30))); l.head_local = Vector3(0, 1.6, 0); l.teleport(Vector3(0, 1.2, 0), 0.0)
func run(sec: float, a: Vector3, b: Vector3, grip := false) -> float: # both hands go from a to b, measured from the eyes
	var n := roundi(sec / DT); var top := -INF
	for i in n:
		var p := a.lerp(b, float(i) / n); l.step(DT, Vector3(0, 1.6, 0), [Vector3(p.x, 1.6 + p.y, p.z), Vector3(-p.x, 1.6 + p.y, p.z)], [grip, grip], [true, true]); top = maxf(top, l.head.y); min_z = minf(min_z, l.head.z)
	return top
func ok(what: String, yes: bool, v) -> void: print("ok   " if yes else "FAIL ", what, "  ", v); bad += 0 if yes else 1
func _init() -> void:
	setup(); run(2, Vector3(-.4, -.2, -.3), Vector3(-.4, -.2, -.3)); ok("settles at gorilla height", absf(l.head.y - Locomotion.EYE) < .03, l.head.y)
	setup(); run(2, Vector3(-.3, -.85, -.1), Vector3(-.3, -.85, -.1)); ok("arms hold you up", l.head.y > .85 and l.head.y < 1.0, l.head.y)
	setup(); run(1, Vector3(-.3, -.8, -.5), Vector3(-.3, -.8, -.5)); run(.25, Vector3(-.3, -.8, -.5), Vector3(-.3, -.8, .5)); ok("pulling back runs forward", l.head.z < -.8, l.head.z); run(.3, Vector3(-.3, -.1, .4), Vector3(-.3, -.1, .4)); ok("and keeps going", l.head.z < -1.6, l.head.z)
	setup(); run(1, Vector3(-.3, -.4, -.2), Vector3(-.3, -.4, -.2)); run(.12, Vector3(-.3, -.4, -.2), Vector3(-.3, -1, -.2)); var hi := run(1, Vector3(-.3, -.2, -.2), Vector3(-.3, -.2, -.2)); ok("a fast shove jumps", hi > 1.7, hi)
	setup(); run(1, Vector3(-.3, -.4, -.2), Vector3(-.3, -.4, -.2)); run(1.5, Vector3(-.3, -.4, -.2), Vector3(-.3, -1, -.2)); hi = run(1, Vector3(-.3, -.2, -.2), Vector3(-.3, -.2, -.2)); ok("a slow one does not", hi < 1.2, hi)
	setup(); l.world.add(Collider.make(Collider.BOX, Vector3(0, 1.3, -.5), Vector3(1, .1, .1), Quaternion.IDENTITY, true)); run(1, Vector3(-.3, 0, -.3), Vector3(-.3, 0, -.3)); run(.5, Vector3(-.3, 0, -.33), Vector3(-.3, .55, -.33)); var y := l.head.y; run(.8, Vector3(-.3, .55, -.33), Vector3(-.3, -.05, -.33), true); run(1, Vector3(-.3, -.05, -.33), Vector3(-.3, -.05, -.33), true); ok("grip climbs and hangs", l.head.y > y + .4, l.head.y - y)
	setup(); l.world.add(Collider.make(Collider.BOX, Vector3(0, 5, -3), Vector3(20, 6, .2)))
	min_z = 0
	for i in 14: run(.12, Vector3(-.3, -.8, -.5), Vector3(-.3, -.8, .5)); run(.2, Vector3(-.3, -.3, .5), Vector3(-.3, -.3, -.5))
	ok("walls stop you", min_z > -2.8 and min_z < -2 and is_finite(l.head.z), min_z)
	var a := l.sync_head(); l.turn(.7); ok("turning keeps your head still", l.sync_head().distance_to(a) < 1e-4, 0)
	# the real lobby: wander everywhere with random shoves, and time it
	setup(); l.world = Solid.new(); for c in JSON.parse_string(FileAccess.get_file_as_string("res://world/world.json")).colliders: l.world.add(Lobby.solid(c))
	l.teleport(Vector3(0, .7, .6), 0.0); seed(3); var low := INF; var far := 0.0; var worst := 0; var total := 0; var n := 0
	for i in 400:
		l.yaw += randf_range(-.6, .6); var t := Time.get_ticks_usec(); run(.14, Vector3(-.3, -.75, -.6), Vector3(-.3, -.95, .5)); run(.12, Vector3(-.3, -.2, .5), Vector3(-.3, -.2, -.6)); t = Time.get_ticks_usec() - t; total += t; n += 19; low = minf(low, l.head.y); far = maxf(far, Vector2(l.head.x, l.head.z).length())
	ok("never leaves the valley or falls through", low > -.6 and far < 18.2 and far > 8, [low, far]); ok("quick enough", total / n < 1500, "%d microseconds a frame" % (total / n))
	print("ALL OK" if bad == 0 else "%d FAILED" % bad); quit(bad)
