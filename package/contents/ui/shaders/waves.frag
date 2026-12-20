#version 440
// With hashes from "Hash without Sine" by David Hoskins (NOTICE.md).
//
// The noises the water is drawn with, as a tile that goes round at its edges: sixteen cells of
// noise across and down. In red the swell (two octaves of smooth noise), in green one octave of
// it, in blue plain noise, in alpha four octaves of that. The water moves by sliding over them,
// so the tile never changes: it is painted once, and the sea and the shallows read it (with
// WAVES, watertables.glsl) instead of working the noise out at every pixel.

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

float hash(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
}

// Both noises go round after `n` cells. `salt` sets one noise apart from another (each octave
// its own: the same numbers at two scales would show as a pattern). The salts are chosen so that so
// small a piece of each noise has as much of its highs and lows as an endless one: as much of the
// water in crests, troughs and flecks (and kept small, as a hash of large numbers comes out
// differently on each make of GPU).
float noise(vec2 p, float n, float salt) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(mod(i, n) + salt), hash(mod(i + vec2(1.0, 0.0), n) + salt), u.x),
               mix(hash(mod(i + vec2(0.0, 1.0), n) + salt), hash(mod(i + vec2(1.0, 1.0), n) + salt), u.x), u.y);
}

// Smooth noise with no grain of its own (gradient noise, 0 to 1): for shapes with rounded
// outlines, which the lattice of the plain noise above would square off.
float gnoise(vec2 p, float n, float salt) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    vec2 ga = hash2(mod(i, n) + salt) * 2.0 - 1.0, gb = hash2(mod(i + vec2(1.0, 0.0), n) + salt) * 2.0 - 1.0;
    vec2 gc = hash2(mod(i + vec2(0.0, 1.0), n) + salt) * 2.0 - 1.0, gd = hash2(mod(i + vec2(1.0, 1.0), n) + salt) * 2.0 - 1.0;
    float a = dot(ga, f), b = dot(gb, f - vec2(1.0, 0.0)), c = dot(gc, f - vec2(0.0, 1.0)), d = dot(gd, f - vec2(1.0, 1.0));
    return 0.5 + 0.7 * mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

void main() {
    vec2 p = qt_TexCoord0 * 16.0;
    // (Each octave twice as fine as the last, and shifted, so their cells' corners never meet.)
    float swell = gnoise(p, 16.0, 100.0) * 0.72 + gnoise(p * 2.0 + vec2(0.61, 0.27), 32.0, 120.0) * 0.28;
    float fine = 0.5 * noise(p, 16.0, 30.0) + 0.25 * noise(p * 2.0 + vec2(0.37, 0.71), 32.0, 50.0)
               + 0.125 * noise(p * 4.0 + vec2(0.71, 0.13), 64.0, 90.0) + 0.0625 * noise(p * 8.0 + vec2(0.19, 0.47), 128.0, 160.0);
    fragColor = vec4(swell, gnoise(p, 16.0, 240.0), noise(p, 16.0, 180.0), fine);
}
