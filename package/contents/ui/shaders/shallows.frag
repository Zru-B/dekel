#version 440
// With hashes from "Hash without Sine" by David Hoskins (NOTICE.md).
//
// Light in the shallows round the island, over the lagoon's colour, filling an item that
// holds the shallows' ellipse: caustics, the sun's light focused into a bright, slowly
// shifting net on the sandy bottom, seen through clear water, squashed by the low view;
// strongest near the sand, fading out where the shallows do. `strength` is how much light
// there is to see it by. And the surf round the island (`ring`: its inner edge, as a fraction
// of the item's half size, `ringLow` for its lower half). Premultiplied alpha.

layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;

layout(std140, binding = 0) uniform buf {
    mat4 qt_Matrix;
    float qt_Opacity;
    vec2 size;
    float time;
    float strength;
    vec4 tint;
    vec2 ring;
    vec4 foam;
    float ringLow;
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

float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}

// How near p is to the border between two of a field of drifting cells (0 on it).
float border(vec2 p, float t) {
    vec2 i = floor(p), f = fract(p);
    float d1 = 8.0, d2 = 8.0;
    for (int y = -1; y <= 1; y++) {
        for (int x = -1; x <= 1; x++) {
            vec2 g = vec2(float(x), float(y));
            vec2 o = 0.5 + 0.42 * sin(t + 6.2831 * hash2(i + g));
            float d = length(g + o - f);
            if (d < d1) { d2 = d1; d1 = d; }
            else if (d < d2) d2 = d;
        }
    }
    return d2 - d1;
}

void main() {
    vec2 uv = qt_TexCoord0;
    vec2 e = (uv - 0.5) * 2.0;
    float r = length(e);
    // The surf's ring, and how fast it widens per pixel: taken before any pixel leaves below. (A
    // slope is read across a block of four pixels, so it must be taken while all four are still
    // here.)
    vec2 er = ring.x > 0.0 ? e / vec2(ring.x, e.y > 0.0 ? ringLow : ring.y) : e;
    float rr = length(er);
    float slope = length(vec2(dFdx(rr), dFdy(rr)));
    // In the shallows: brightest just off the beach, fading out to their edge.
    float fade = smoothstep(1.0, 0.55, r);
    if (fade <= 0.001 || (strength <= 0.001 && ring.x <= 0.0)) {
        fragColor = vec4(0.0);
        return;
    }
    vec2 px = uv * size;
    float scale = size.y / 300.0;
    float light = 0.0;
    {
        // Caustics: two nets of light, a fine one over a broad one, both wandering.
        // (Warped hard, so the net's strands curve and bunch as caustics do, brighter where
        // they meet.)
        vec2 p = vec2(px.x, px.y * 2.6) / (34.0 * scale);
        vec2 warp = (vec2(noise(p * 1.3 + time * 0.06), noise(p * 1.3 + 4.0 - time * 0.05)) - 0.5) * 1.6;
        float a = border(p + warp, time * 0.55);
        float b = border(p * 1.7 + warp * 1.3 + 3.7, time * 0.7 + 2.0);
        float strand = smoothstep(0.09, 0.0, a), fine = smoothstep(0.07, 0.0, b);
        light = strand * 0.7 + fine * 0.35 + strand * fine * 0.8;
        light *= 0.6 + 0.6 * noise(p * 0.45 + time * 0.1);
    }
    float a = clamp(light * fade * strength, 0.0, 1.0);
    vec4 c = vec4(tint.rgb * a, a);
    if (ring.x > 0.0) {
        // The surf round the island: three wavy lines of white foam
        // going out from the beach, crisp-edged and broken here and there, curling as they go,
        // and between the first two a lace of foam (a net of white strands), thinning outwards.
        // (The ring's lower half: the arc of the front shore.)
        float front = smoothstep(-0.45, 0.1, er.y);
        // How far out from the beach's wet edge, in pixels (as near as its slope says), and a
        // pixel unit for the island's size on screen.
        float dpx = (rr - 1.0) / max(1e-5, slope);
        float unit = size.y / 420.0;
        float foamA = 0.0;
        // (Only out from the beach, and no farther than the third line can reach, about 140
        // units: beyond that there is no foam to work out.)
        if (dpx >= 0.0 && dpx < 150.0 * unit + 2.0 && er.y > -0.45) {
            float th = atan(er.y, er.x);
            for (int k = 0; k < 3; k++) {
                float fk = float(k);
                float R = (30.0 + 30.0 * fk + 7.0 * fk * fk) * unit
                        + (16.0 + 10.0 * fk) * unit * (noise(vec2(th * 4.0 + fk * 7.0 + time * 0.05, fk)) - 0.5)
                        + 3.0 * unit * sin(th * (15.0 + 5.0 * fk) + time * (0.5 - 0.1 * fk) + fk);
                // (Each a brushstroke: thick in places, thinning away to nothing at its breaks.)
                float w = (7.5 - 1.6 * fk) * unit * (0.35 + 1.1 * noise(vec2(th * 16.0 + fk * 3.0, fk + 2.0)));
                float line = 1.0 - smoothstep(w - 0.8, w + 0.8, abs(dpx - R));
                float broken = smoothstep(0.2 + 0.1 * fk, 0.3 + 0.1 * fk, noise(vec2(th * (7.0 + 3.0 * fk) - time * 0.06, fk * 3.1)));
                foamA = max(foamA, line * broken * (1.0 - 0.15 * fk));
            }
            // The lace between the first two lines: a net of white strands, thinning outwards.
            // (Worked out only there.)
            if (dpx > 8.0 * unit && dpx < 52.0 * unit) {
                vec2 lp = vec2(th * 17.0, dpx / (12.0 * unit) - time * 0.14);
                vec2 warp = (vec2(noise(lp * 0.5 + 3.0), noise(lp * 0.5 + 8.0)) - 0.5) * 0.8;
                float strands = 1.0 - smoothstep(0.15, 0.22, border(lp + warp, time * 0.15));
                float between = smoothstep(8.0 * unit, 16.0 * unit, dpx) * (1.0 - smoothstep(34.0 * unit, 52.0 * unit, dpx));
                foamA = max(foamA, strands * between * 0.9);
            }
        }
        c = mix(c, vec4(foam.rgb, 1.0), clamp(foamA * front, 0.0, 1.0) * (0.75 + 0.25 * strength));
    }
    fragColor = c * qt_Opacity;
}
