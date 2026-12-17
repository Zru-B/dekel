#version 440
// With hashes from "Hash without Sine" by David Hoskins (NOTICE.md).
//
// The sun's beams all the way round it, as a strip to look up by angle (finishanime.frag): across
// the strip the angle from -pi to pi; in red how bright the beam is that way, in green, blue and
// alpha its tint. They are fixed in the sky, so the strip is painted once, and the finish reads
// it instead of working the noise out at every pixel of the screen.

layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;

layout(std140, binding = 0) uniform buf {
    mat4 qt_Matrix;
    float qt_Opacity;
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

// How bright the sun's beams are in direction `ang` (radians): a few soft beams of different
// widths and strengths. (Read round a circle, so there is no seam where the angle wraps.) A few
// broad ones with soft edges, of uneven widths.
float beam(float ang) {
    vec2 a = vec2(cos(ang), sin(ang));
    float n = noise(a * 2.0 + 3.1) * 0.7 + noise(a * 4.4 + 9.7) * 0.3;
    return smoothstep(0.46, 0.7, n);
}

// A beam's own tint in direction `ang`: each a different pale colour of the rainbow.
vec3 beamTint(float ang) {
    vec2 a = vec2(cos(ang), sin(ang));
    float h = noise(a * 4.3 + 13.7) * 1.6;
    return 0.5 + 0.5 * cos(6.2831 * (h + vec3(0.0, 0.33, 0.67)));
}

void main() {
    float ang = (qt_TexCoord0.x - 0.5) * 6.2831853;
    fragColor = vec4(beam(ang), beamTint(ang));
}
