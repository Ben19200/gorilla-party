shader_type spatial;
render_mode unshaded, cull_front, shadows_disabled, fog_disabled;
#include "color.gdshaderinc"
uniform vec3 top; uniform vec3 bottom; uniform vec3 cloud; uniform sampler2D noise : filter_linear, repeat_enable; varying vec3 p;
float ns(vec2 q) { vec2 i = floor(q), f = fract(q); f = f * f * (3.0 - 2.0 * f); return textureLod(noise, (i + f + 0.5) / 256.0, 0.0).r; }
void vertex() { p = VERTEX; }
void fragment() {
	vec3 d = normalize(p), s = normalize(vec3(0.45, 0.42, -0.75)), c = mix(bottom, top, pow(clamp(d.y, 0.0, 1.0), 0.42)); float a = dot(d, s), ang = atan(d.x - s.x, d.y - s.y);
	c += bottom * 0.16 * (0.5 + 0.5 * sin(ang * 14.0 + TIME * 0.15)) * pow(max(a, 0.0), 5.0); c = mix(c, vec3(1.0, 0.95, 0.8), smoothstep(0.9945, 0.9955, a)); c += vec3(1.0, 0.8, 0.5) * 0.24 * pow(max(a, 0.0), 18.0);
	if (d.y > 0.02) { vec2 q = d.xz / (d.y + 0.18) * 1.15 + TIME * 0.012; float f = ns(q) * 0.55 + ns(q * 2.3) * 0.3 + ns(q * 5.1) * 0.15, k = smoothstep(0.53, 0.545, f) * smoothstep(0.02, 0.12, d.y); c = mix(c, mix(cloud * 0.84, cloud, step(0.62, f)), k * 0.95); }
	ALBEDO = screen(c);
}
