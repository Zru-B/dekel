#version 440
// With hashes from "Hash without Sine" by David Hoskins (NOTICE.md).
//
// The shore's unevenness along its length (shore.frag): how far up the wet sand reaches there,
// where the last wave's mark shows, how far the sheet of water laps and how thick its line of
// foam is and where it breaks, how far out the surf lies, its scallops, how far up the sand it
// comes and how deep its solid core is. Each is a noise of the place along the shore alone (and
// of the time), so they are worked out here for the whole length at once, three rows of them,
// and the shore reads them instead of working nine noises out at each of its pixels. Across:
// the place along the shore, `SPAN` scaled pixels of it, the middle of the front shore in the
// middle.

layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;

layout(std140, binding = 0) uniform buf {
    mat4 qt_Matrix;
    float qt_Opacity;
    float time;
};

const float SPAN = 1280.0;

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
    float s = (qt_TexCoord0.x - 0.5) * SPAN;
    if (qt_TexCoord0.y < 1.0 / 3.0)
        fragColor = vec4(noise(vec2(s / 46.0, 3.0)), noise(vec2(s / 9.0, 1.0)), noise(vec2(s / 30.0, time * 0.25)), noise(vec2(s / 7.0, time * 0.3)));
    else if (qt_TexCoord0.y < 2.0 / 3.0)
        fragColor = vec4(noise(vec2(s / 11.0, time * 0.15 + 5.0)), noise(vec2(s / 44.0, time * 0.18)), noise(vec2(s / 13.0, time * 0.3)), noise(vec2(s / 17.0, 7.0 + time * 0.1)));
    else
        fragColor = vec4(noise(vec2(s / 21.0, 13.0)), 0.0, 0.0, 1.0);
}
