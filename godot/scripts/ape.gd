class_name Ape extends Node3D
# One gorilla: head, torso, cap and two arms with fingers. Your own only shows its arms.
const NECK := Vector3(0, .5, 0)
const SHOULDER := Vector3(.156, .52, 0)
const GROW := 1.3
const MOODS := {"calm": [0, 1.0, 0.0], "happy": [2, 1.06, .12], "shock": [3, 1.28, .1], "angry": [4, .9, -.22], "smug": [5, 1.03, .2]} # face picture, stretch, nod
var lobby: Lobby
var head := Node3D.new()
var body := Node3D.new()
var hat := Node3D.new()
var arms: Array[Skeleton3D] = []
var furs: Array[ShaderMaterial] = []
var face: ShaderMaterial
var cloth: ShaderMaterial
var plate: ShaderMaterial
var curls := [[.2, .25, .15], [.2, .25, .15]]
var bent := [[.2, .25, .15], [.2, .25, .15]]
var mood := "calm"
var mood_left := 0.0
var talk := 0.0
var blink := 2.0
var stretch := 1.0
var stretch_v := 0.0
var clock := randf() * 9

func part(n: String, mat: Material, to: Node3D, ink := true) -> MeshInstance3D:
	var m := MeshInstance3D.new(); m.name = n; m.mesh = Lobby.res(n); m.material_override = mat; m.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF; to.add_child(m)
	if ink: mat.next_pass = line
	return m
var line: ShaderMaterial

func _init(l: Lobby, whole: bool) -> void:
	lobby = l; line = l.paint("ink", {"grow": .0026, "least": .0035, "most": .02})
	var fur := l.paint("fur", {"fur_map": Lobby.res("tex_fur")}); furs.append(fur); add_child(body); body.add_child(head); head.position = NECK
	face = l.paint("face", {"faces": Lobby.res("tex_faces")}); cloth = l.paint("cloth", {"weave": Lobby.res("tex_hat"), "relief": Lobby.res("tex_hat_normal")}); plate = cloth.duplicate()
	if whole:
		part("ape_torso", fur, body); part("ape_head", fur, head); part("ape_face", face, head, false); head.add_child(hat); hat.position = Vector3(0, .335, .005); hat.scale = Vector3.ONE * 1.08; hat.rotation.x = .2
		part("hat_cloth", cloth, hat, false); part("hat_plate", plate, hat, false); part("hat_ink", line, hat, false)
	for s in 2:
		var d: Dictionary = l.data.arms[s]; var sk := Skeleton3D.new(); sk.name = "Arm%d" % s; sk.top_level = true; add_child(sk); arms.append(sk); var skin := Skin.new()
		for i in d.parent.size(): sk.add_bone("b%d" % i); skin.add_bind(i, Lobby.mat4(d.inv[i]))
		for i in d.parent.size(): if d.parent[i] >= 0: sk.set_bone_parent(i, int(d.parent[i])); sk.set_bone_pose_position(i, Lobby.vec(d.at[i]))
		var m := part("ape_arm_" + "lr"[s], fur, sk); m.skeleton = NodePath(".."); m.skin = skin; m.custom_aabb = AABB(Vector3.ONE * -400, Vector3.ONE * 800)

func dress(coat: int, cap: int) -> void:
	var f: Dictionary = lobby.data.furs[coat]; var a := Lobby.vec(f.fur); var b := Lobby.vec(f.tip)
	for m in furs: m.set_shader_parameter("fur", a); m.set_shader_parameter("tip", b); m.set_shader_parameter("back", Lobby.vec(f.back) if f.back else a.lerp(b, .3))
	var c := Lobby.vec(lobby.data.caps[cap]); var pale := minf(c.x, minf(c.y, c.z)) > .8
	cloth.set_shader_parameter("dye", c if pale else c * .9); plate.set_shader_parameter("dye", Lobby.vec(lobby.data.caps[0]) if pale else Vector3.ONE); plate.set_shader_parameter("lift", Vector3.ZERO if pale else Vector3.ONE * .06)

func feel(m: String, sec := 1.6) -> void: mood = m; mood_left = sec; talk = sec * .7

# Runs an arm from the shoulder to a hand. All in world space; quat points along the fingers.
func reach(s: int, shoulder: Vector3, hand: Vector3, quat: Quaternion, yaw: float, dt: float) -> void:
	var sk := arms[s]; var side := 1.0 if s else -1.0; var wrist := hand + quat * Vector3(0, .012, .075); var d := maxf(.001, shoulder.distance_to(wrist)); var L := maxf(.33, d * .505); var rise := sqrt(maxf(0, L * L - d * d / 4)); var along := (wrist - shoulder) / d
	var out := Vector3(side * .8, -.35, .75).rotated(Vector3.UP, yaw); out = (out - along * out.dot(along)).normalized(); var elbow := shoulder.lerp(wrist, .5) + out * minf(rise, .24); var len: Array = lobby.data.arms[s].len
	limb(sk, 0, shoulder, elbow, len[0]); limb(sk, 1, elbow, wrist, len[1]); sk.set_bone_pose_position(2, wrist); sk.set_bone_pose_rotation(2, quat); sk.set_bone_pose_scale(2, Vector3.ONE * GROW)
	for i in 3:
		bent[s][i] = lerpf(bent[s][i], curls[s][i], minf(1, dt * 18)); var c: float = bent[s][i]
		for j in 3:
			var e := Vector3(-c * [1.35, 1.6, 1.1][j] + .12 * (1 - c), 0, 0) if i < 2 else Vector3(-c * .5, side * -c * [.15, .5, .7][j], side * c * [1.0, .35, .2][j])
			sk.set_bone_pose_rotation(3 + i * 3 + j, Basis(Vector3.RIGHT, e.x).get_rotation_quaternion() * Basis(Vector3.UP, e.y).get_rotation_quaternion() * Basis(Vector3.BACK, e.z).get_rotation_quaternion())
func limb(sk: Skeleton3D, b: int, from: Vector3, to: Vector3, len: float) -> void:
	var dir := to - from; var up := Vector3.UP if absf(dir.normalized().y) < .999 else Vector3.RIGHT
	sk.set_bone_pose_position(b, from); sk.set_bone_pose_rotation(b, Basis.looking_at(dir, up).get_rotation_quaternion()); sk.set_bone_pose_scale(b, Vector3(1, 1, maxf(.1, dir.length() / len)))

func express(dt: float) -> void:
	clock += dt; mood_left -= dt; talk -= dt; blink -= dt
	if blink < -.12: blink = randf_range(1, 4.5)
	var m: Array = MOODS[mood if mood_left > 0 else "calm"]; var flap := absf(sin(clock * 15) * sin(clock * 6.3 + 1)); var frame: int = m[0]; var to: float = m[1]
	if talk > 0: to += (flap - .4) * .14; frame = frame if fmod(clock, .5) < .16 else 6 + int(flap * 2.99)
	elif blink < 0 and frame != 3: frame = 1
	face.set_shader_parameter("frame", frame); stretch_v += ((to - stretch) * 260 - stretch_v * 15) * minf(dt, .03); stretch += stretch_v * minf(dt, .03); var s := maxf(.6, stretch)
	head.scale = Vector3(1 / sqrt(s), s, 1 / sqrt(s)); hat.position.y = .335 + maxf(0, stretch - 1) * .45; hat.rotation = Vector3(.2, maxf(0, stretch - 1) * 1.6, maxf(0, stretch - 1) * .6)
	nod = lerpf(nod, m[2] if mood_left > 0 else 0.0, minf(1, dt * 12))
var nod := 0.0
