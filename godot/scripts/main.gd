extends Node3D
# Gorilla Party for headsets, stage one: the valley, your gorilla, and moving with your arms.
const TURNS := [30, 45, 90, 0] # 0 turns smoothly
const SPAWN := Vector3(0, .7, .9)
const PODIUM := Vector3(0, .13, -2.9)
const FACES := [["happy", "smug"], ["shock", "angry"]] # left X Y, right A B
var lobby: Lobby
var me: Ape
var twin: Ape
var loco := Locomotion.new()
var rig := XROrigin3D.new()
var eyes := XRCamera3D.new()
var grips: Array[XRController3D] = []
var aims: Array[XRController3D] = []
var spots: Array[Vector3] = [Vector3(-.3, 1.2, -.3), Vector3(.3, 1.2, -.3)]
var turns: Array[Quaternion] = [Quaternion.IDENTITY, Quaternion.IDENTITY]
var held: Array[bool] = [false, false]
var valid: Array[bool] = [false, false]
var pressed := [{}, {}]
var inside := [{}, {}]
var snap_ready := true
var started := false
var settings := {"cap": 0, "fur": 0, "turn": 0, "music": 0}
var tune := AudioStreamPlayer.new()
var voices: Array[AudioStreamPlayer3D] = []
var voice := 0
var sim := false # true when a test drives the head and hands
var shadow := MeshInstance3D.new()

func _ready() -> void:
	var f := ConfigFile.new()
	if f.load("user://settings.cfg") == OK: for k in settings: settings[k] = int(f.get_value("me", k, 0))
	settings.cap = posmod(settings.cap, 16); settings.fur = posmod(settings.fur, 10); settings.turn = posmod(settings.turn, 4); settings.music = posmod(settings.music, 2)
	var env := WorldEnvironment.new(); env.environment = Environment.new(); env.environment.background_mode = Environment.BG_COLOR; add_child(env)
	lobby = Lobby.new(); add_child(lobby); loco.world = lobby.solid_world; loco.slap = slapped
	eyes.near = .04; eyes.far = 260; rig.add_child(eyes); add_child(rig)
	for i in 2: for list in [grips, aims]: var c := XRController3D.new(); c.tracker = ["left_hand", "right_hand"][i]; c.pose = "grip" if list == grips else "aim"; rig.add_child(c); list.append(c)
	me = Ape.new(lobby, false); add_child(me); twin = Ape.new(lobby, true); twin.position = PODIUM; twin.rotation.y = PI; add_child(twin)
	for i in 6: var v := AudioStreamPlayer3D.new(); v.unit_size = 4; add_child(v); voices.append(v)
	tune.stream = Lobby.res("snd_lobby"); tune.volume_db = -9; add_child(tune); tune.play()
	var q := PlaneMesh.new(); q.size = Vector2(.8, .8); shadow.mesh = q; var sm := ShaderMaterial.new(); sm.shader = Shader.new(); sm.shader.code = "shader_type spatial; render_mode unshaded, fog_disabled, shadows_disabled; void fragment() { ALBEDO = vec3(.06, .13, .16); ALPHA = .34 * smoothstep(.5, .4, length(UV - .5)); }"; shadow.material_override = sm; add_child(shadow)
	apply(); loco.head_local = Vector3(0, 1.6, 0); loco.teleport(SPAWN, 0.0)
	var xr := XRServer.find_interface("OpenXR")
	if xr and xr.is_initialized():
		get_viewport().use_xr = true; DisplayServer.window_set_vsync_mode(DisplayServer.VSYNC_DISABLED); Engine.max_fps = 0
	elif not sim: push_warning("No headset found. This game is played in VR.")

func apply() -> void:
	for a: Ape in [me, twin]: a.dress(settings.fur, settings.cap)
	lobby.show_sign("turn", settings.turn); lobby.show_sign("music", settings.music); tune.stream_paused = settings.music == 1
func save() -> void:
	var f := ConfigFile.new()
	for k in settings: f.set_value("me", k, settings[k])
	f.save("user://settings.cfg")

func sound(n: String, at: Vector3, vol := 1.0, pitch := 1.0) -> void:
	var v := voices[voice]; voice = (voice + 1) % voices.size(); v.stream = Lobby.res("snd_" + n); v.position = at; v.volume_db = linear_to_db(clampf(vol, .01, 1)); v.pitch_scale = pitch; v.play()
func buzz(i: int, amp: float, sec: float) -> void: grips[i].trigger_haptic_pulse("haptic", 0, clampf(amp, 0, 1), sec, 0)
func slapped(i: int, speed: float, c: Collider) -> void:
	sound("slap_" + (c.surface if c.surface in ["leaf", "stone"] else "wood"), loco.hands[i].last, .2 + speed * .12, randf_range(.92, 1.1)); buzz(i, .12 + speed * .1, .025)

func press(id: String, i: int) -> void:
	var b: Dictionary = lobby.buttons[id]; b.k = 1.0; sound("press", b.pos); buzz(i, .7, .04)
	match id:
		"cap": settings.cap = (settings.cap + 1) % 16
		"fur": settings.fur = (settings.fur + 1) % 10
		"turn": settings.turn = (settings.turn + 1) % 4
		"music": settings.music = 1 - settings.music
	if id in ["cap", "fur"]: twin.feel("happy", .9)
	apply(); save()

# Reads the headset: where your head and hands are, and what your fingers are doing.
func read_controls(dt: float) -> void:
	var at := eyes.position
	if not started: # wait for the headset, then face the gorilla whichever way you stand
		if at.length() < .05: valid.assign([false, false]); return
		var f := -eyes.basis.z; started = true; loco.head_local = at; loco.teleport(SPAWN, -atan2(-f.x, -f.z))
	elif at.distance_to(loco.head_local) > .4: var keep := loco.head; loco.head_local = at; loco.teleport(keep) # recentred, or put back on: stay put
	loco.head_local = at
	for i in 2:
		var g := grips[i]; valid[i] = g.get_has_tracking_data()
		if not valid[i]: continue
		spots[i] = g.position; turns[i] = (aims[i] if aims[i].get_has_tracking_data() else g).basis.get_rotation_quaternion(); held[i] = g.get_float("grip") > .6
		var rest := func(n: String) -> bool: return g.is_button_pressed(n)
		me.curls[i] = [maxf(g.get_float("trigger"), .22 if rest.call("trigger_touch") else .04), maxf(.08, g.get_float("grip")), .85 if ["ax_touch", "by_touch", "primary_touch", "ax_button", "by_button"].any(rest) else .05]
		for k in 2:
			var on := g.is_button_pressed(["ax_button", "by_button"][k])
			if on and not pressed[i].get(k, false): emote(FACES[i][k])
			pressed[i][k] = on
	var x := grips[1].get_vector2("primary").x; var step: int = TURNS[settings.turn]
	if step == 0: if absf(x) > .15: loco.turn(-x * dt * 2.1)
	elif absf(x) < .3: snap_ready = true
	elif snap_ready and absf(x) > .7: snap_ready = false; loco.turn(-signf(x) * deg_to_rad(step))

func emote(m: String) -> void: twin.feel(m); sound("babble", PODIUM + Vector3.UP * .6, .8, {"happy": 1.1, "smug": .85, "shock": 1.35, "angry": .7}[m])

func _process(dt: float) -> void:
	dt = clampf(dt, .001, .05)
	if not sim: read_controls(dt)
	loco.step(dt, loco.head_local, spots, held, valid)
	if loco.head.y < lobby.data.killY: sound("splash", loco.head); loco.teleport(SPAWN, 0.0)
	rig.position = loco.pos; rig.rotation.y = loco.yaw
	var face := eyes.basis.get_rotation_quaternion() if not sim else look; var f := face * Vector3.FORWARD; var turn := Quaternion(Vector3.UP, loco.yaw)
	if Vector2(f.x, f.z).length() > .2: yaw = atan2(-f.x, -f.z) + loco.yaw
	twin.body.position = Vector3.ZERO; var t := twin.global_transform
	for i in 2:
		var h := loco.hands[i].last if valid[i] else loco.head + Vector3(.35 if i else -.35, -.5, -.1).rotated(Vector3.UP, yaw); var s := 1.0 if i else -1.0; var q := turn * turns[i]
		me.reach(i, loco.head + Vector3(s * .18, -.26, .12).rotated(Vector3.UP, yaw), h, q, yaw, dt)
		# The gorilla on the podium copies you like a mirror: your left hand is its right
		var o := 1 - i; var rel := (h - loco.head).rotated(Vector3.UP, -yaw); rel.x = -rel.x; rel.y = maxf(rel.y, -.52); var lq := Quaternion(Vector3.UP, -yaw) * q; lq = Quaternion(lq.x, -lq.y, -lq.z, lq.w)
		twin.curls[o] = me.curls[i]; twin.reach(o, t * Vector3(-s * Ape.SHOULDER.x, Ape.SHOULDER.y, 0), t * (Vector3(0, .62, -.03) + rel), t.basis.get_rotation_quaternion() * lq, twin.rotation.y, dt)
	twin.express(dt); var e := (Quaternion(Vector3.UP, loco.yaw - yaw) * face).get_euler(); twin.head.rotation = Vector3(clampf(e.x, -.7, .7) + twin.nod, 0, -e.z)
	for i in 2: for id in lobby.buttons:
		var now: bool = valid[i] and loco.hands[i].last.distance_to(lobby.buttons[id].pos) < lobby.buttons[id].r + .07
		if now and not inside[i].get(id, false): press(id, i)
		inside[i][id] = now
	lobby.get_node("Sky").position = Vector3(loco.head.x, 0, loco.head.z)
	var y := loco.world.ground(loco.head + Vector3.DOWN * .4); shadow.visible = y > -90; if shadow.visible: shadow.position = Vector3(loco.head.x, y + .025, loco.head.z)
var yaw := 0.0
var look := Quaternion.IDENTITY
