// Paper card: dead-matte wrap lighting, shadows lerp toward a warm leak colour (never grey), a quiet fibre,
// alpha-cut silhouettes (the cut line is printed in the art), a kraft back.
shader_type spatial;
render_mode diffuse_lambert, specular_disabled, cull_disabled, depth_draw_opaque;

uniform sampler2D tex : source_color, filter_linear_mipmap_anisotropic;
uniform bool use_tex = true;
uniform vec4 tint : source_color = vec4(1.0);
uniform vec3 back_col : source_color = vec3(0.80, 0.68, 0.52);
uniform vec3 leak : source_color = vec3(0.58, 0.38, 0.31);
uniform float wrap = 0.3;
uniform float fibre = 0.05;
uniform vec2 uv_scale = vec2(1.0);
uniform float emission = 0.0;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p) {
	vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
	return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}

void fragment() {
	vec4 c = use_tex ? texture(tex, UV * uv_scale) : vec4(1.0);
	c *= tint;
	float n = vnoise(UV * uv_scale * 180.0) * 0.6 + vnoise(UV * uv_scale * 37.0) * 0.4;
	vec3 col = FRONT_FACING ? c.rgb : back_col;
	ALBEDO = col * (1.0 - fibre + fibre * 2.0 * n);
	ALPHA = c.a;
	ALPHA_SCISSOR_THRESHOLD = 0.5;
	ROUGHNESS = 1.0;
	EMISSION = col * emission;
}

void light() {
	float nl = dot(NORMAL, LIGHT);
	float front = clamp((nl + wrap) / (1.0 + wrap), 0.0, 1.0);
	vec3 shadowed = mix(leak, vec3(1.0), ATTENUATION);
	DIFFUSE_LIGHT += front * LIGHT_COLOR * shadowed / PI;   // Godot 4 multiplies by ALBEDO afterwards
}
