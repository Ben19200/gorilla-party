# Plays the real game with pretend hands and saves pictures. Run under a screen: godot --path godot -s tests/shots.gd -- FOLDER
extends SceneTree
var g
func _initialize() -> void: go()
# Drawing is off while the game plays, so this runs quickly; it needs --fixed-fps
func wait(n: int) -> void:
	RenderingServer.render_loop_enabled = false
	for i in n: await process_frame
	RenderingServer.render_loop_enabled = true
	await process_frame; await process_frame
func snap(n: String) -> void: await RenderingServer.frame_post_draw; root.get_texture().get_image().save_png(OS.get_cmdline_user_args()[0] + "/gd-%s.png" % n)
func pose(l: Vector3, r: Vector3) -> void: g.spots.assign([Vector3(0, 1.6, 0) + l, Vector3(0, 1.6, 0) + r])
func go() -> void:
	root.size = Vector2i(1200, 800); g = load("res://main.tscn").instantiate(); g.set("sim", true); root.add_child(g); await process_frame; var cam := Camera3D.new(); cam.fov = 80; cam.near = .04; cam.far = 260; root.add_child(cam); cam.current = true; g.eyes.current = false; cam.current = true
	g.valid.assign([true, true]); g.settings = {"cap": 0, "fur": 0, "turn": 0, "music": 0}; g.apply(); g.loco.head_local = Vector3(0, 1.6, 0)
	pose(Vector3(-.3, -.35, -.5), Vector3(.3, -.35, -.5)); await wait(20); var on := func(): cam.global_position = g.loco.head; cam.basis = Basis(Vector3.UP, g.loco.yaw)
	on.call(); await wait(2); await snap("eyes"); g.me.curls = [[1, 1, 1], [0, .9, .9]]; g.emote("shock"); pose(Vector3(-.4, .3, -.45), Vector3(.35, .05, -.5)); await wait(16); on.call(); await wait(1); await snap("copy")
	cam.look_at_from_position(Vector3(.35, .85, -1.9), Vector3(0, .78, -2.9)); g.press("cap", 0); g.press("fur", 0); g.twin.mood_left = 0; g.twin.talk = 0; await wait(25); await snap("ape")
	for v in [["valley", Vector3(9, 6.5, 12), Vector3(-2, 0, -6)], ["bridge", Vector3(0, 1.6, -3.4), Vector3(-5.5, .6, -9)], ["buttons", Vector3(1, 1.1, 0), Vector3(3.6, .55, -.9)], ["sign", Vector3(-1.2, 1.1, -.8), Vector3(-3.5, 1.4, -2.1)]]: cam.look_at_from_position(v[1], v[2]); await wait(3); await snap(v[0])
	var b: Dictionary = g.lobby.buttons.turn; g.loco.teleport(b.pos + Vector3(-.5, .5, 0), -PI / 2); pose(Vector3(-.3, -.1, -.3), Vector3(0, .1, -.5)); await wait(20); pose(Vector3(-.3, -.1, -.3), Vector3(0, -.5, -.5)); await wait(12); print("ok   button pressed by hand" if g.settings.turn == 1 else "FAIL button %s" % g.settings)
	print("draws ", RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_DRAW_CALLS_IN_FRAME), " triangles ", RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_PRIMITIVES_IN_FRAME)); quit()
