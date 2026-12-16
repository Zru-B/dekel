#version 440
// The palm's reflection in the water: its picture (its layer), tinted by the water's colour,
// `tint`, by `amount`. Premultiplied alpha in and out.
layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;
layout(std140, binding = 0) uniform buf {
    mat4 qt_Matrix;
    float qt_Opacity;
    vec4 tint;
    float amount;
};
layout(binding = 1) uniform sampler2D source;

void main() {
    vec4 c = texture(source, qt_TexCoord0);
    c.rgb = mix(c.rgb, tint.rgb * c.a, amount);
    fragColor = c * qt_Opacity;
}
