#version 440
// With hashes from "Hash without Sine" by David Hoskins (NOTICE.md).
//
// A table of chance: 256 by 256 texels of four random numbers each, going round at its edges. It
// never changes, so it is painted once, and the shaders look a cell's numbers up in it (at the
// texel's middle) instead of hashing them at every pixel of every frame.

layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;

layout(std140, binding = 0) uniform buf {
    mat4 qt_Matrix;
    float qt_Opacity;
};

vec2 hash2(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.xx + p3.yz) * p3.zy);
}

void main() {
    vec2 i = floor(qt_TexCoord0 * 256.0);
    fragColor = vec4(hash2(i), hash2(i + vec2(300.0, 700.0)));
}
