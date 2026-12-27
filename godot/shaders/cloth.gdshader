// The cap: woven cloth with raised stitching and a little fuzz at the edges.
shader_type spatial;
render_mode unshaded, shadows_disabled, fog_disabled;
#include "toon.gdshaderinc"
uniform sampler2D weave : filter_linear_mipmap_anisotropic, repeat_enable; uniform sampler2D relief : filter_linear_mipmap_anisotropic, repeat_enable; uniform vec3 dye = vec3(1.0); uniform vec3 lift = vec3(0.0);
void vertex() { wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; wn = MODEL_NORMAL_MATRIX * NORMAL; }
void fragment() {
	vec3 n = normalize(wn), v = normalize(CAMERA_POSITION_WORLD - wp), r = texture(relief, UV).xyz * 2.0 - 1.0, dx = dFdx(wp), dy = dFdy(wp); vec2 ux = dFdx(UV), uy = dFdy(UV);
	vec3 a = cross(dy, n), b = cross(n, dx), T = a * ux.x + b * uy.x, B = a * ux.y + b * uy.y; float s = max(dot(T, T), dot(B, B)); if (s > 0.0) n = normalize((T * r.x + B * r.y) * 0.8 * inversesqrt(s) + n * r.z);
	vec3 c = linear(texture(weave, UV).rgb) * linear(COLOR.rgb) * dye; float d = clamp(dot(n, sun_dir), 0.0, 1.0), h = pow(clamp(dot(n, normalize(sun_dir + v)), 0.0, 1.0), 24.0) * 0.06;
	c = c * (sun_color * d * 0.764 + mix(hemi_ground, hemi_sky, n.y * 0.5 + 0.5) * 0.541) + h * sun_color + (c * 0.4 + 0.02) * pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 3.0) + lift;
	ALBEDO = screen(fogged(c, CAMERA_POSITION_WORLD));
}
