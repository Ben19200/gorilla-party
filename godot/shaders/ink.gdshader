// A dark shell pushed out along the normals and drawn inside-out. Thicker with distance, so the line stays even.
shader_type spatial;
render_mode unshaded, cull_front, shadows_disabled, fog_disabled;
#include "color.gdshaderinc"
uniform float grow = 0.0032; uniform float least = 0.006; uniform float most = 0.09; uniform vec3 fog_color; uniform vec2 fog_range = vec2(1e4, 1e5);
varying vec3 wp;
void vertex() {
	vec3 p = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	VERTEX += normalize(NORMAL) * clamp(distance(CAMERA_POSITION_WORLD, p) * grow, least, most) / length(MODEL_MATRIX[1].xyz); wp = p;
}
void fragment() { ALBEDO = screen(mix(vec3(0.0176, 0.0052, 0.0273), fog_color, smoothstep(fog_range.x, fog_range.y, distance(CAMERA_POSITION_WORLD, wp)))); }
