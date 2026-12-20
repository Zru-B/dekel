#version 440
// With hashes from "Hash without Sine" by David Hoskins (NOTICE.md).
//
// Where the cells' middles of two nets on the water lie (NET_BORDER, watertables.glsl, draws a
// net along the borders between them): 64 by 64 cells, going round, a texel to a cell, one net's
// in red and green, the other's in blue and alpha. Each middle circles slowly inside its cell;
// `turn` is how far round, in radians, for each net. It changes with every step of the water's
// clock, but one sine to a cell here spares nine to a pixel there.

layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;

layout(std140, binding = 0) uniform buf {
    mat4 qt_Matrix;
    float qt_Opacity;
    vec2 turn;
};

vec2 hash2(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.xx + p3.yz) * p3.zy);
}

void main() {
    vec2 own = 6.2831 * hash2(floor(qt_TexCoord0 * 64.0));
    fragColor = vec4(0.5 + 0.42 * sin(turn.x + own), 0.5 + 0.42 * sin(turn.y + own));
}
