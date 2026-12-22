#version 440
// With hashes from "Hash without Sine" by David Hoskins (NOTICE.md).
//
// The unevenness of the finish's paint behind the island (finishanime.frag), over the screen: in
// red and green the noise that bleeds its edges, in blue the noise of its broad soft patches, in
// alpha the haze along the horizon (`horizon` its height, 0 to 1, down). They lie still on the
// screen, so the map is painted once (and again only when the screen's size changes), and the
// finish reads it instead of working them out at every pixel of every frame. (They change over
// thirty pixels and more, so half the screen's resolution holds them.)

layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;

layout(std140, binding = 0) uniform buf {
    mat4 qt_Matrix;
    float qt_Opacity;
    vec2 size;
    float horizon;
};

float hash(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
}

float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}

void main() {
    vec2 px = qt_TexCoord0 * size;
    float scale = size.y / 1080.0;
    fragColor = vec4(noise(px / (30.0 * scale)), noise(px / (30.0 * scale) + 7.1), noise(px / (220.0 * scale) + 3.3),
                     exp(-abs(qt_TexCoord0.y - horizon) * 22.0));
}
