# Turns raw/ (made by export.mjs) into Godot resources in world/. Run: godot --headless --path godot -s tools/pack.gd
extends SceneTree
var bin: PackedByteArray
func f32(a) -> PackedFloat32Array: return bin.slice(int(a[0]), int(a[0]) + int(a[1]) * 4).to_float32_array()
func i32(a) -> PackedInt32Array: return bin.slice(int(a[0]), int(a[0]) + int(a[1]) * 4).to_int32_array()
func v3(a) -> PackedVector3Array: return bin.slice(int(a[0]), int(a[0]) + int(a[1]) * 4).to_vector3_array()
# Quest Touch controllers only, and only what every version of the headset software accepts: one refused entry loses the whole controller
func touch_only(am: OpenXRActionMap) -> void:
	for p in am.interaction_profiles.duplicate():
		if p.interaction_profile_path != "/interaction_profiles/oculus/touch_controller": am.remove_interaction_profile(p); continue
		p.bindings = p.bindings.filter(func(b): return not b.binding_path.contains("grip_surface") and not b.binding_path.contains("palm_ext"))
func _init() -> void:
	var raw := ProjectSettings.globalize_path("res://raw/")
	bin = FileAccess.get_file_as_bytes(raw + "meshes.bin")
	var w: Dictionary = JSON.parse_string(FileAccess.get_file_as_string(raw + "world.json"))
	for m in w.meshes:
		if m.name == "banana": continue
		var a := []; a.resize(Mesh.ARRAY_MAX); a[Mesh.ARRAY_VERTEX] = v3(m.pos); a[Mesh.ARRAY_INDEX] = i32(m.idx)
		if m.has("nor"): a[Mesh.ARRAY_NORMAL] = v3(m.nor)
		if m.has("uv"): a[Mesh.ARRAY_TEX_UV] = bin.slice(int(m.uv[0]), int(m.uv[0]) + int(m.uv[1]) * 4).to_vector2_array()
		if m.has("col"):
			var c := PackedColorArray(); var b := bin.slice(int(m.col[0]), int(m.col[0]) + int(m.col[1]))
			for i in range(0, b.size(), 3): c.append(Color8(b[i], b[i + 1], b[i + 2]))
			a[Mesh.ARRAY_COLOR] = c
		if m.has("bones"): a[Mesh.ARRAY_BONES] = i32(m.bones); a[Mesh.ARRAY_WEIGHTS] = f32(m.weights)
		var st := SurfaceTool.new(); st.create_from_arrays(a); st.deindex(); st.index() # joins matching corners
		st.optimize_indices_for_cache()
		var mesh: ArrayMesh = st.commit(); ResourceSaver.save(mesh, "res://world/%s.res" % m.name, ResourceSaver.FLAG_COMPRESS)
	for f in DirAccess.get_files_at(raw):
		var n := f.get_basename()
		if f.ends_with(".png"):
			var im := Image.load_from_file(raw + f)
			if n == "shadow": im.convert(Image.FORMAT_RGB8)
			if n.begins_with("sign") or n.begins_with("hat") or n == "fur": im.generate_mipmaps()
			ResourceSaver.save(ImageTexture.create_from_image(im), "res://world/tex_%s.res" % n, ResourceSaver.FLAG_COMPRESS)
		elif f.ends_with(".wav"): ResourceSaver.save(AudioStreamWAV.load_from_file(raw + f), "res://world/snd_%s.res" % n)
		elif f.ends_with(".ogg"):
			var s := AudioStreamOggVorbis.load_from_file(raw + f); s.loop = true; ResourceSaver.save(s, "res://world/snd_%s.res" % n)
	var noise := Image.create(256, 256, false, Image.FORMAT_R8); var r := RandomNumberGenerator.new(); r.seed = 7
	for y in 256: for x in 256: noise.set_pixel(x, y, Color(r.randf(), 0, 0))
	ResourceSaver.save(ImageTexture.create_from_image(noise), "res://world/tex_noise.res")
	for m in w.meshes: for k in ["pos", "nor", "uv", "col", "idx", "bones", "weights"]: m.erase(k)
	w.meshes = w.meshes.filter(func(m): return m.name != "banana")
	var o := FileAccess.open("res://world/world.json", FileAccess.WRITE); o.store_string(JSON.stringify(w)); o.close()
	var am := OpenXRActionMap.new(); am.create_default_action_sets(); touch_only(am); ResourceSaver.save(am, "res://openxr_action_map.tres")
	print("packed ", w.meshes.size(), " meshes"); quit()
