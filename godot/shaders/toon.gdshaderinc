// Shared by everything solid: light falls in flat steps, and distance fades to the fog colour.
#include "color.gdshaderinc"
uniform vec3 sun_dir; uniform vec3 sun_color; uniform vec3 hemi_sky; uniform vec3 hemi_ground; uniform vec3 fog_color; uniform vec2 fog_range;
varying vec3 wp; varying vec3 wn;
vec3 toon(vec3 c, vec3 n, float sun) {
	float d = dot(n, sun_dir), k = d < -0.3333 ? 0.376 : d < 0.3333 ? 0.69 : 1.0;
	return c * (sun_color * (0.764 * k * sun) + mix(hemi_ground, hemi_sky, n.y * 0.5 + 0.5) * 0.541);
}
vec3 fogged(vec3 c, vec3 eye) { return mix(c, fog_color, smoothstep(fog_range.x, fog_range.y, distance(eye, wp))); }
