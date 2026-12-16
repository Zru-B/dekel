#version 440
// The volcano's lava, applied to its painting's layer: brighter and darker places creep down
// it. `unit` is the pixels in one h (world/landmarks.mjs); `time` comes round after a whole
// number of both waves. Premultiplied alpha in and out.

layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;

layout(std140, binding = 0) uniform buf {
    mat4 qt_Matrix;
    float qt_Opacity;
    vec2 size;
    float unit;
    float time;
};

layout(binding = 1) uniform sampler2D source;

void main() {
    vec4 c = texture(source, qt_TexCoord0);
    vec2 at = qt_TexCoord0 * size / unit;
    float flow = 0.6 * sin(at.y * 330.0 + 1.5 * sin(at.x * 190.0) - time) + 0.4 * sin(at.y * 140.0 - at.x * 90.0 - 2.0 * time);
    // (Only the hot part: its line of ink stays as it is.)
    float hot = smoothstep(0.35, 0.8, c.r);
    c.rgb = min(c.rgb * (1.0 + 0.14 * flow * hot), vec3(c.a));
    fragColor = c * qt_Opacity;
}
