class_name Solid extends RefCounted
# All the solid shapes in a place. A grid keeps a short list of what is near each spot, so a headset only checks those.
const CELL := 2.0
const REACH := 2.6 # an arm, plus the most you can move in one step
var all: Array[Collider] = []
var cells := {}
var near: Array[Collider] = []
var here := Vector2i(1 << 20, 0)
var normal := Vector3.UP
var found: Collider = null

func add(c: Collider) -> Collider: all.append(c); cells.clear(); here = Vector2i(1 << 20, 0); return c

func focus(p: Vector3) -> void:
	var k := Vector2i(floori(p.x / CELL), floori(p.z / CELL))
	if k == here: return
	here = k
	if not cells.has(k):
		var list: Array[Collider] = []; var mid := Vector3((k.x + 0.5) * CELL, 0, (k.y + 0.5) * CELL)
		for c in all:
			var e := Vector3.ONE * c.half.x if c.type == Collider.BALL else (Vector3(c.half.x, c.half.y, c.half.x) if c.type == Collider.CYL else c.half)
			if c.turned: var b := c.basis; e = Vector3(absf(b.x.x) * e.x + absf(b.y.x) * e.y + absf(b.z.x) * e.z, 0, absf(b.x.z) * e.x + absf(b.y.z) * e.y + absf(b.z.z) * e.z)
			if absf(c.pos.x - mid.x) <= e.x + CELL / 2 + REACH and absf(c.pos.z - mid.z) <= e.z + CELL / 2 + REACH: list.append(c)
		cells[k] = list
	near = cells[k]

# Distance to the closest surface; found and normal describe it.
func nearest(p: Vector3, reach: float) -> float:
	var bd := INF
	found = null
	for c in near:
		var lim := c.bound + reach
		if p.distance_squared_to(c.pos) > lim * lim: continue
		var d := c.dist(p)
		if d < bd: bd = d; found = c; normal = c.normal
	return bd

func ground(p: Vector3, drop := 14.0) -> float: # height of the first surface below, or -INF
	var q := p
	while p.y - q.y < drop:
		var d := nearest(q, 3.0)
		if found and d < 0.01: return q.y
		q.y -= minf(d, 3.0) if found else 3.0
	return -INF
