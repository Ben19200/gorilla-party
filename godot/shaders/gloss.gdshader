// Arcade buttons: the shine is worked out from where you look, so it slides as you move your head.
shader_type spatial;
render_mode unshaded, shadows_disabled, fog_disabled;
#include "color.gdshaderinc"
uniform vec3 color; varying vec3 n; varying vec3 w;
void vertex() { w = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; n = MODEL_NORMAL_MATRIX * NORMAL; }
void fragment() {
	vec3 N = normalize(n), V = normalize(CAMERA_POSITION_WORLD - w), R = reflect(-V, N), L = normalize(vec3(0.45, 0.8, 0.4));
	float d = 0.62 + 0.5 * smoothstep(-0.1, 0.9, dot(N, L)), f = pow(1.0 - max(dot(N, V), 0.0), 4.0), a = atan(R.x, R.z);
	float lamp = smoothstep(0.22, 0.5, R.y) * (1.0 - smoothstep(0.62, 0.84, R.y)) * smoothstep(0.1, 0.8, sin(a * 2.0 + 0.6)), spot = smoothstep(0.955, 0.985, dot(R, L));
	ALBEDO = screen(color * d + vec3(lamp * 0.6 + spot * 0.6 + f * 0.3 * smoothstep(-0.1, 0.4, R.y)));
}
