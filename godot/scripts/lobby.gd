class_name Lobby extends Node3D
# The valley: loads the shapes made by tools/pack.gd and gives them materials and movement.
var data: Dictionary
var solid_world := Solid.new()
var buttons := {} # id -> {pos, r, node, y, k}
var signs := {}
var movers: Array[Callable] = []
var clock := 0.0

static func res(n: String) -> Resource: return load("res://world/%s.res" % n)
static func vec(a) -> Vector3: return Vector3(a[0], a[1], a[2])
static func solid(c: Dictionary) -> Collider: return Collider.make(int(c.t), vec(c.p), vec(c.h), Quaternion(c.q[0], c.q[1], c.q[2], c.q[3]) if c.q else Quaternion.IDENTITY, c.g > 0, c.s)
static func mat4(m) -> Transform3D: return Transform3D(Basis(Vector3(m[0], m[1], m[2]), Vector3(m[4], m[5], m[6]), Vector3(m[8], m[9], m[10])), Vector3(m[12], m[13], m[14]))

# A material that knows about this place's sun and fog
func paint(shader: String, more := {}) -> ShaderMaterial:
	var m := ShaderMaterial.new(); m.shader = load("res://shaders/%s.gdshader" % shader)
	var all := {"sun_dir": vec(data.sunDir), "sun_color": vec(data.sun), "hemi_sky": vec(data.hemiSky), "hemi_ground": vec(data.hemiGround), "fog_color": vec(data.look.fog), "fog_range": Vector2(data.look.fogNear, data.look.fogFar)}
	all.merge(more, true)
	for k in all: m.set_shader_parameter(k, all[k])
	return m

func _init() -> void:
	data = JSON.parse_string(FileAccess.get_file_as_string("res://world/world.json"))
	for c in data.colliders: solid_world.add(solid(c))
	var noise := res("tex_noise"); var s: Array = data.sunMatrix; var P := Projection(Vector4(s[0], s[1], s[2], s[3]), Vector4(s[4], s[5], s[6], s[7]), Vector4(s[8], s[9], s[10], s[11]), Vector4(s[12], s[13], s[14], s[15])); var sun := {"noise": noise, "shadow": res("tex_shadow"), "sun_matrix": P}
	var plain := sun.merged({"grain": false}); var glow := sun.merged({"grain": false, "shaded": false}); var kinds := {"stage": paint("stage", sun), "balloon": paint("stage", plain), "glow": paint("stage", glow), "flame": paint("stage", glow), "spin0": paint("stage", plain), "spin": paint("stage", plain), "ink": paint("ink"), "water": paint("water")}
	for m in data.meshes:
		if m.name.begins_with("ape_") or m.name.begins_with("hat_"): continue
		var n := MeshInstance3D.new(); n.name = m.name; n.mesh = res(m.name); n.transform = mat4(m.m); n.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF; add_child(n)
		match m.kind:
			"sign":
				var q := StandardMaterial3D.new(); q.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED; q.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA; q.cull_mode = BaseMaterial3D.CULL_DISABLED; q.uv1_scale = Vector3(1, -1, 1); q.uv1_offset = Vector3(0, 1, 0); q.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC; q.albedo_texture = res("tex_" + m.name); n.material_override = q; signs[m.name.trim_prefix("sign_")] = n
			"gloss": n.material_override = paint("gloss", {"color": vec(m.color)}); buttons[m.name.trim_prefix("button_")] = {"node": n, "y": n.position.y, "k": 0.0}
			"sail": n.material_override = paint("sail", plain.merged({"flat_color": vec(m.color), "wave": 1.0}))
			_: n.material_override = kinds[m.kind]
		if m.kind == "spin": movers.append(func(_dt, t): n.rotation.y = t * .5)
		elif m.kind == "flame": var k := randf() * 9; movers.append(func(_dt, t): n.basis = Basis(Vector3.UP, t * 3) * Basis.from_scale(Vector3(1 + sin(t * 17 + k) * .12, 1 + sin(t * 23 + k) * .25, 1 + cos(t * 19 + k) * .12)))
		elif m.kind == "balloon": var i := movers.size() % 3; var o := i / 3.0 * TAU + .4; movers.append(func(_dt, t): n.position = Vector3(cos(o + t * .012) * (34 + i * 5), 14 + i * 3 + sin(t * .4 + i) * .9, sin(o + t * .012) * (34 + i * 5)); n.rotation.y = t * .15 + i)
	for t in data.targets: buttons[t.id].merge({"pos": vec(t.p), "r": t.r})
	movers.append(func(dt, _t):
		for b in buttons.values(): b.k = maxf(0, b.k - dt * 4); b.node.position.y = b.y - b.k * b.r * .26)
	var ball := SphereMesh.new(); ball.radius = 180; ball.height = 360; ball.radial_segments = 24; ball.rings = 14; var sky := MeshInstance3D.new(); sky.name = "Sky"; sky.mesh = ball; sky.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	sky.material_override = paint("sky", {"top": vec(data.look.top), "bottom": vec(data.look.bottom), "cloud": vec(data.look.cloud), "noise": noise}); add_child(sky)

func show_sign(prefix: String, which: int) -> void:
	for k in signs: if k.begins_with(prefix) and k.length() == prefix.length() + 1: signs[k].visible = k == prefix + str(which)

func _process(dt: float) -> void:
	clock += dt
	for f in movers: f.call(dt, clock)
