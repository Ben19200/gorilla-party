shader_type spatial;
render_mode unshaded, shadows_disabled, fog_disabled;
#include "toon.gdshaderinc"
uniform sampler2D faces : filter_linear, repeat_disable; uniform int frame = 0;
void vertex() { wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; wn = MODEL_NORMAL_MATRIX * NORMAL; }
void fragment() {
	vec2 at = clamp(vec2(UV.x, 1.0 - UV.y), 0.003, 0.997);
	ALBEDO = screen(fogged(toon(linear(texture(faces, (at + vec2(float(frame % 3), float(frame / 3))) / 3.0).rgb), normalize(wn), 1.0), CAMERA_POSITION_WORLD));
}
