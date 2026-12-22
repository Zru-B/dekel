#version 440
// With hashes from "Hash without Sine" by David Hoskins (NOTICE.md).
//
// The fog's banks, for the finish to lay over the picture (finishanime.frag): long low banks
// drifting across in the thin veil between us and the island, over the water and the island's
// foot. How much of one there is at each place, 0 to 1: only low down (`horizon` the horizon's
// height, 0 to 1, down), where there are any. They are soft and broad, far broader than they
// are deep, so they are painted here at a quarter of the screen's resolution across and half
// of it down, and the finish reads them, instead of working two noises of four octaves each out
// at every pixel of the screen. `size` the screen's in logical pixels; `worldOffset` keeps them
// continuous across monitors; `time` drifts them.

layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;

layout(std140, binding = 0) uniform buf {
    mat4 qt_Matrix;
    float qt_Opacity;
    vec2 size;
    float horizon;
    float worldOffset;
    float time;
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

float fbm(vec2 p) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < 4; i++) {
        v += a * noise(p);
        p = p * 2.07 + vec2(11.3, 5.7);
        a *= 0.5;
    }
    return v;
}

void main() {
    vec2 uv = qt_TexCoord0;
    float low = smoothstep(horizon - 0.16, horizon + 0.12, uv.y) * (1.0 - 0.5 * smoothstep(0.8, 1.0, uv.y));
    float banks = 0.0;
    // (Worked out only low down, where there are any.)
    if (low > 0.0) {
        vec2 px = uv * size;
        float scale = size.y / 1080.0;
        vec2 q = vec2((px.x + worldOffset) / 620.0, px.y / 150.0) / scale;
        float bank = fbm(q * vec2(1.0, 1.0) + vec2(time * 0.022, 0.0)) * 0.6 + fbm(q * 1.9 + vec2(time * 0.037, 4.7)) * 0.4;
        banks = smoothstep(0.4, 0.68, bank) * low;
    }
    fragColor = vec4(banks, 0.0, 0.0, 1.0);
}
