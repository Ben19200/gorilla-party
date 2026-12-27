// Scenery: painted grain, plus shadows from a picture taken once from the sun.
shader_type spatial;
render_mode cull_disabled, unshaded, shadows_disabled, fog_disabled;
#include "toon.gdshaderinc"
uniform sampler2D shadow : filter_nearest, repeat_disable; uniform sampler2D noise : filter_linear, repeat_enable; uniform mat4 sun_matrix; uniform bool grain = true; uniform bool shaded = true; uniform vec3 flat_color = vec3(-1.0); uniform float wave = 0.0;
float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return textureLod(noise, (i + f + 0.5) / 256.0, 0.0).r; }
float lit(vec2 uv, float z) { vec3 s = texture(shadow, uv).rgb; return step(z, s.r + s.g / 255.0 + s.b / 65025.0); }
void vertex() {
	if (wave > 0.0) VERTEX.z += 0.16 * cos(VERTEX.x * 2.2) + 0.04 * sin(TIME * 3.0 + VERTEX.x * 4.0);
	wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; wn = MODEL_NORMAL_MATRIX * NORMAL;
}
void fragment() {
	vec3 k = flat_color.r < 0.0 ? linear(COLOR.rgb) : flat_color, n = normalize(wn); if (!FRONT_FACING) n = -n; float sun = 1.0;
	if (grain) {
		float wood = step(abs(n.y), 0.8) * step(k.b * 1.9, k.r) * step(k.g * 1.35, k.r);
		float m = ns(wp.xz * 2.3 + wp.y * 1.7) * 0.6 + ns(wp.xz * 11.0 + wp.y * 9.0) * 0.4, w = ns(vec2((wp.x + wp.z * 0.7) * 13.0, wp.y * 1.6)); m = floor(m * 5.0) / 4.0; w = floor(w * 4.0) / 3.0;
		k *= mix(0.86 + 0.24 * m, 0.74 + 0.36 * w, wood);
	}
	if (shaded) {
		vec3 q = (sun_matrix * vec4(wp + n * 0.07, 1.0)).xyz * 0.5 + 0.5;
		if (all(greaterThan(q.xy, vec2(0.002))) && all(lessThan(q.xy, vec2(0.998)))) {
			float t = 1.0 / 2048.0; vec2 g = q.xy * 2048.0 - 0.5, f = fract(g), b = (floor(g) + 0.5) * t; float z = q.z - 0.001;
			sun = mix(mix(lit(b, z), lit(b + vec2(t, 0.0), z), f.x), mix(lit(b + vec2(0.0, t), z), lit(b + vec2(t), z), f.x), f.y); sun = smoothstep(0.3, 0.7, sun);
		}
		k = toon(k, n, sun);
	}
	ALBEDO = screen(fogged(k, CAMERA_POSITION_WORLD));
}
