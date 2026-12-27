// Vertex colour is a recipe: red takes the fur colour, green the highlight, blue the back; an even grey stays plain.
shader_type spatial;
render_mode unshaded, shadows_disabled, fog_disabled;
#include "toon.gdshaderinc"
uniform sampler2D fur_map : filter_linear_mipmap, repeat_enable; uniform vec3 fur; uniform vec3 tip; uniform vec3 back;
void vertex() { wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; wn = MODEL_NORMAL_MATRIX * NORMAL; }
void fragment() {
	vec3 k = COLOR.rgb, c = min(k.r, min(k.g, k.b)) > 0.2 ? vec3(0.5) : fur * k.r + tip * k.g + back * k.b;
	ALBEDO = screen(fogged(toon(c * 2.6 * linear(texture(fur_map, vec2(UV.x, 1.0 - UV.y)).rgb), normalize(wn), 1.0), CAMERA_POSITION_WORLD));
}
