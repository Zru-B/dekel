#version 440
// With hashes from "Hash without Sine" by David Hoskins (NOTICE.md).
//
// The volcano's smoke: puffs that rise one after another from its mouth, grow, drift off on the
// breeze and shrink away to nothing, inked round as one mass and lit from above in three flat
// tones, as the rest of the island is drawn; after dark lit from below (`ember`), with a few
// sparks. Positions are in pixels from the middle of the mouth (`mouth` in the item, `rim` half
// its width); `unit` is the pixels in one h (world/landmarks.mjs). `time` comes round every
// hour, which every spark's life divides into. Where the puffs are comes in `puffsA`, `puffsB`
// and `puffsC` (world/smoke.mjs): a puff to a column, its middle and its radius (none: no puff).
// Premultiplied alpha out.

layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;

layout(std140, binding = 0) uniform buf {
    mat4 qt_Matrix;
    float qt_Opacity;
    vec2 size;
    vec2 mouth;
    float rim;
    float unit;
    float time;
    float line;
    float ember;
    vec4 tone;
    vec4 dark;
    vec4 pale;
    vec4 ink;
    mat4 puffsA;
    mat4 puffsB;
    mat4 puffsC;
};

const int SPARKS = 7;

// (Without a sine: a sine of numbers in the thousands is worked out differently by each make of
// GPU, and a sine hash multiplies the difference by 43758, so the puffs and sparks would be in
// other places on each.)
float hash(float p) {
    p = fract(p * 0.1031);
    p *= p + 33.33;
    p *= p + p;
    return fract(p);
}

// How much of a pixel a shape covers, from how far inside its edge (negative) it lies.
float cover(float d) { return clamp(0.5 - d, 0.0, 1.0); }

// Puff `fi` (`puff`: its middle and radius, in pixels) at `p`: three blobs side by side, inked
// round as one. Takes each of the distances down to what this puff makes it: to the ink's outer
// edge, to the smoke's own, and to its two lighter tones'.
void puffAt(vec4 puff, float fi, vec2 p, inout float outline, inout float all, inout float middle, inout float top) {
    float r = puff.z;
    if (r < 0.4)
        return;
    // (Its three blobs, and the ink round them, lie within 2.35 r and a line's width of its
    // middle: farther off than that there is none of this puff, and it is not worked out.)
    vec2 off = p - puff.xy;
    float reach = 2.35 * r + line + 1.0;
    if (dot(off, off) > reach * reach)
        return;
    for (int j = 0; j < 3; j++) {
        float fj = float(j);
        vec2 q = puff.xy + r * vec2((fj - 1.0) * 0.9, -0.55 * hash(fi * 3.1 + fj));
        float s = r * (0.75 + 0.5 * hash(fi * 5.3 + fj * 1.7));
        float d = length(p - q) - s;
        outline = min(outline, d - line * smoothstep(0.0, unit * 0.003, s));
        all = min(all, d);
        middle = min(middle, length(p - q + vec2(0.0, 0.17 * s)) - 0.84 * s);
        top = min(top, length(p - q + vec2(-0.12 * s, 0.44 * s)) - 0.46 * s);
    }
}

void main() {
    vec2 p = qt_TexCoord0 * size - mouth;
    float outline = 1e5, all = 1e5, middle = 1e5, top = 1e5;
    for (int i = 0; i < 4; i++) {
        puffAt(puffsA[i], float(i), p, outline, all, middle, top);
        puffAt(puffsB[i], float(i + 4), p, outline, all, middle, top);
        puffAt(puffsC[i], float(i + 8), p, outline, all, middle, top);
    }
    vec3 c = mix(ink.rgb, dark.rgb, cover(all));
    c = mix(c, tone.rgb, cover(middle));
    c = mix(c, pale.rgb, cover(top));
    // Out of the mouth, so behind its near lip.
    float clear = 1.0 - smoothstep(-1.0, 1.0, p.y - 0.06 * rim);
    float a = cover(outline) * clear;
    c = mix(c, vec3(1.0, 0.52, 0.2), ember * 0.75 * exp(min(0.0, p.y) / (unit * 0.036)));

    // (The sparks only after dark, when they show.)
    float spark = 0.0;
    if (ember > 0.0) {
        for (int i = 0; i < SPARKS; i++) {
            float fi = float(i);
            float age = fract(time / 4.0 + fi / float(SPARKS));
            float way = hash(fi * 2.7) * 2.0 - 1.0;
            vec2 at = unit * vec2(way * (0.008 + 0.022 * age), -0.066 * age * (1.4 - 0.7 * age) * (0.6 + 0.5 * hash(fi * 4.9)));
            spark = max(spark, cover(length(p - at) - unit * 0.0012 * (1.0 - age)) * (1.0 - age));
        }
    }
    spark *= ember * clear;
    vec4 col = vec4(c * a, a);
    col = mix(col, vec4(1.0, 0.82, 0.42, 1.0), spark);
    fragColor = col * qt_Opacity;
}
