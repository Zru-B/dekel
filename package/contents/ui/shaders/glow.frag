#version 440
// The glow round the brightest things in the sky and on the sea (finishanime.frag lays it on),
// worked out at a quarter of the screen's resolution: it is soft, a little of the light of
// whatever is near white, read at twelve points round each pixel, which at every pixel of the
// screen would be a tenth of the GPU's work. What is drawn on the island gives none (white foam
// and cloth stay crisp): it is looked at only where there is something bright. (A texture() in a
// branch: `fg` has no mipmaps, so it reads the same texel whatever level the branch's derivatives
// would pick; textureLod would need an extension on GLSL ES 100 and 120.) Stored as a share of
// the most there can be, so that eight bits hold it finely.

layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;

layout(std140, binding = 0) uniform buf {
    mat4 qt_Matrix;
    float qt_Opacity;
    vec2 size;
};

layout(binding = 1) uniform sampler2D source;
layout(binding = 2) uniform sampler2D fg;

void main() {
    vec2 uv = qt_TexCoord0;
    float scale = size.y / 1080.0;
    vec3 glow = vec3(0.0);
    for (int i = 0; i < 12; i++) {
        float a = float(i) * 0.5236 + 0.2;
        float r = (i < 6 ? 6.0 : 15.0) * scale;
        vec2 at = uv + vec2(cos(a), sin(a)) * r / size;
        vec3 over = max(texture(source, at).rgb - vec3(0.94), vec3(0.0));
        if (any(greaterThan(over, vec3(0.0))))
            glow += over * (1.0 - texture(fg, at).a);
    }
    fragColor = vec4(glow / (12.0 * 0.06), 1.0);
}
