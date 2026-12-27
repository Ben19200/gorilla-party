class_name Collider extends RefCounted
# One solid shape: box, cylinder or ball. Knows how far a point is from its surface.
enum { BOX, CYL, BALL }
var type := BOX
var pos := Vector3.ZERO
var half := Vector3.ONE # box: half size. cylinder: radius, half height. ball: radius.
var turned := false
var basis := Basis.IDENTITY
var back := Basis.IDENTITY
var bound := 1.0
var grab := false
var surface := "wood"
var normal := Vector3.UP # written by dist()

static func make(t: int, p: Vector3, h: Vector3, q := Quaternion.IDENTITY, g := false, s := "wood") -> Collider:
	var c := Collider.new(); c.type = t; c.pos = p; c.half = h; c.grab = g; c.surface = s
	c.bound = h.length() if t == BOX else (Vector2(h.x, h.y).length() if t == CYL else h.x)
	if not q.is_equal_approx(Quaternion.IDENTITY): c.turned = true; c.basis = Basis(q); c.back = c.basis.transposed()
	return c

func dist(p: Vector3) -> float:
	var q := p - pos
	if type == BALL:
		var l := q.length()
		normal = q / l if l > 1e-6 else Vector3.UP
		return l - half.x
	if turned: q = back * q
	var d: float
	if type == BOX:
		var a := q.abs() - half
		if a.x > 0.0 or a.y > 0.0 or a.z > 0.0:
			normal = Vector3(maxf(a.x, 0.0) * (-1.0 if q.x < 0.0 else 1.0), maxf(a.y, 0.0) * (-1.0 if q.y < 0.0 else 1.0), maxf(a.z, 0.0) * (-1.0 if q.z < 0.0 else 1.0))
			d = normal.length(); normal /= d
		elif a.y >= a.x and a.y >= a.z: normal = Vector3(0, -1.0 if q.y < 0.0 else 1.0, 0); d = a.y
		elif a.x >= a.z: normal = Vector3(-1.0 if q.x < 0.0 else 1.0, 0, 0); d = a.x
		else: normal = Vector3(0, 0, -1.0 if q.z < 0.0 else 1.0); d = a.z
	else:
		var rad := sqrt(q.x * q.x + q.z * q.z)
		var ar := rad - half.x
		var ay := absf(q.y) - half.y
		var sy := -1.0 if q.y < 0.0 else 1.0
		var nx := q.x / rad if rad > 1e-6 else 1.0
		var nz := q.z / rad if rad > 1e-6 else 0.0
		if ar > 0.0 or ay > 0.0:
			var cr := maxf(ar, 0.0)
			var cy := maxf(ay, 0.0)
			d = sqrt(cr * cr + cy * cy); normal = Vector3(nx * cr / d, sy * cy / d, nz * cr / d)
		elif ay >= ar: normal = Vector3(0, sy, 0); d = ay
		else: normal = Vector3(nx, 0, nz); d = ar
	if turned: normal = basis * normal
	return d
