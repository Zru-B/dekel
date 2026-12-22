#version 440
// The glow round the brightest things in the sky and on the sea (finishanime.frag lays it on),
// worked out at a quarter of the screen's resolution: it is soft, a little of the light of
// whatever is near white (bright.frag has where that is, as small as this), read at twelve points
// round each pixel. Stored as a share of the most there can be, so that eight bits hold it finely.

layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;

layout(std140, binding = 0) uniform buf {
    mat4 qt_Matrix;
    float qt_Opacity;
    vec2 size;
};

layout(binding = 1) uniform sampler2D bright;

void main() {
    vec2 uv = qt_TexCoord0;
    float scale = size.y / 1080.0;
    vec3 glow = vec3(0.0);
    for (int i = 0; i < 12; i++) {
        float a = float(i) * 0.5236 + 0.2;
        float r = (i < 6 ? 6.0 : 15.0) * scale;
        glow += texture(bright, uv + vec2(cos(a), sin(a)) * r / size).rgb;
    }
    fragColor = vec4(glow / 12.0, 1.0);
}
