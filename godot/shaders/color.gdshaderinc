// Light is added up in linear colour. The Compatibility renderer shows ALBEDO as it is, so screen() encodes it at the end.
vec3 linear(vec3 c) { return mix(pow((c + 0.055) / 1.055, vec3(2.4)), c / 12.92, lessThan(c, vec3(0.04045))); }
vec3 screen(vec3 c) { return max(1.055 * pow(max(c, vec3(0.0)), vec3(0.41667)) - 0.055, vec3(0.0)); }
