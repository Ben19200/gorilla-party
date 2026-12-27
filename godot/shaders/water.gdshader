shader_type spatial;
render_mode unshaded, cull_disabled, shadows_disabled, fog_disabled;
#include "color.gdshaderinc"
void fragment() {
	vec2 q = UV; float t = TIME, x = q.x - t * 0.7, e = min(q.y, 1.0 - q.y), w = sin(x * 2.0 + sin(q.y * 9.0 + t) * 1.2) + sin(x * 3.7 - q.y * 14.0 + t * 1.3);
	vec3 c = mix(vec3(0.10, 0.38, 0.80), vec3(0.20, 0.58, 0.95), step(0.3, w)); c = mix(c, vec3(0.80, 0.95, 1.0), step(1.72, w)); ALBEDO = screen(mix(c, vec3(0.88, 0.98, 1.0), step(e, 0.035 + 0.018 * sin(x * 5.0 + t * 2.0))));
}
