#version 440
// With hashes from "Hash without Sine" by David Hoskins (NOTICE.md).
//
#extension GL_GOOGLE_include_directive : enable
// The sea, painted: deep to shallow towards us, a little of the sky's colour reflected towards the
// horizon, and the swell drawn in perspective as flat lens shapes (none far off, broad near by),
// drifting; a net of light near by; a glittering path under the sun (and the moon) and soft
// glints; haze along the horizon line; in the rain (`rain`, 0 to 1), the rings the drops make
// (rainrings.glsl). Positions in item pixels; `worldOffset` keeps the sea continuous across
// monitors.

layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;

layout(std140, binding = 0) uniform buf {
    mat4 qt_Matrix;
    float qt_Opacity;
    vec4 far;
    vec4 mid;
    vec4 near;
    vec4 skyColor;
    vec4 crestColor;
    vec4 sunColor;
    vec4 moonColor;
    vec2 size;
    float sunX;
    float moonX;
    float sunGlint;
    float moonGlint;
    float worldOffset;
    float time;
    float night;
    float clear;
    float rain;
};

float hash(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
}

// For whole-number cells (scaled off the lattice first: the hash above lines up neighbours
// on it, and a sine hash streaks on the GPU with numbers this size).
float cellHash(vec2 c) { return hash(vec2(c.x * 0.7391 + c.y * 0.2113, c.y * 1.3177 - c.x * 0.1731) + vec2(0.31, 0.17)); }

// How near p is to the border between two of a field of drifting cells (0 on it): a caustic
// net's strands.
vec2 hash2(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.xx + p3.yz) * p3.zy);
}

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

float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}

// Smooth noise with no grain of its own (gradient noise, 0 to 1): for shapes with rounded
// outlines, which the lattice of the plain noise above would square off.
float gnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    vec2 ga = hash2(i) * 2.0 - 1.0, gb = hash2(i + vec2(1.0, 0.0)) * 2.0 - 1.0;
    vec2 gc = hash2(i + vec2(0.0, 1.0)) * 2.0 - 1.0, gd = hash2(i + vec2(1.0, 1.0)) * 2.0 - 1.0;
    float a = dot(ga, f), b = dot(gb, f - vec2(1.0, 0.0)), c = dot(gc, f - vec2(0.0, 1.0)), d = dot(gd, f - vec2(1.0, 1.0));
    return 0.5 + 0.7 * mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < 4; i++) {
        v += a * noise(p);
        p = p * 2.11 + vec2(13.7, 3.1);
        a *= 0.5;
    }
    return v;
}

#include "rainrings.glsl"

void main() {
    vec2 px = qt_TexCoord0 * size;
    float t = clamp(px.y / size.y, 0.0, 1.0);
    // (It pales soon coming towards us, deep only far off.)
    vec3 c = t < 0.3 ? mix(far.rgb, mid.rgb, smoothstep(0.0, 0.3, t)) : mix(mid.rgb, near.rgb, pow((t - 0.3) / 0.7, 0.6));
    // The sky in the water, at grazing angles near the horizon (only a little: the far sea is
    // a deep blue right up to the horizon).
    c = mix(c, skyColor.rgb, pow(1.0 - t, 5.0) * 0.06);
    // Waves in perspective: across, they shrink with distance; down, rows bunch up towards the
    // horizon (a log scale of distance).
    float depth = t + 0.04;
    vec2 wp = vec2((px.x + worldOffset) / size.y * 3.0 / depth, log(depth) * 9.0);
    {
        // The swell as an anime background paints it: long lens shapes lying across the
        // water, pointed at both ends: darker ones (the troughs), paler ones between them, and
        // here and there a short white one where a crest catches the light; along the far edge
        // of a few of the dark ones a longer line of white foam.
        vec2 wq = vec2(wp.x * 0.42, wp.y * 1.35) + vec2(time * 0.04, time * 0.1);
        float wn = gnoise(wq) * 0.72 + gnoise(wq * vec2(2.1, 2.3) + 5.7) * 0.28;
        // (Their edges as crisp as a pixel allows, no crisper.)
        float fw = max(fwidth(wn), 0.005);
        // (Far off there are none: the deep sea lies flat and even to the horizon.)
        float there = smoothstep(0.05, 0.2, t);
        float face = smoothstep(0.57 - fw, 0.57 + fw, wn) * there;
        float pale = smoothstep(0.4 + fw, 0.4 - fw, wn) * there;
        // A few of the dark ones carry a breaking crest: a band of white foam along their far
        // edge, thick in the middle and tapering away at its ends.
        // (The wave beyond worked out only where a crest can break.)
        float breaks = smoothstep(0.54, 0.62, gnoise(vec2(wq.x * 0.3, wq.y * 0.35) + 7.3)) * smoothstep(0.15, 0.35, t);
        float crestLine = 0.0;
        if (breaks * (1.0 - face) > 0.0) {
            float wn2 = gnoise(wq + vec2(0.0, 0.3)) * 0.72 + gnoise((wq + vec2(0.0, 0.3)) * vec2(2.1, 2.3) + 5.7) * 0.28;
            float below = smoothstep(0.57 - fw, 0.57 + fw, wn2);
            crestLine = below * (1.0 - face) * breaks;
        }
        c = mix(c, c * vec3(0.56, 0.8, 0.92), face * (1.0 - 0.35 * t));
        c = mix(c, c * 1.05 + vec3(0.03, 0.05, 0.04), pale * (0.35 + 0.4 * t));
        c = mix(c, mix(crestColor.rgb, vec3(1.0), 0.9), crestLine * (1.0 - 0.5 * night));
        // The short white ones: more of them far off, where the light skims the water.
        vec2 hq = vec2(wp.x * 1.1, wp.y * 3.8) + vec2(time * 0.07, time * 0.22);
        float hn = gnoise(hq);
        float hw = max(fwidth(hn), 0.008);
        float dash = smoothstep(0.76 - hw, 0.76 + hw, hn);
        c = mix(c, mix(c, vec3(0.93, 0.98, 1.0), 0.7), dash * (0.65 - 0.3 * t) * smoothstep(0.02, 0.12, t) * (1.0 - 0.6 * night));
        // Near by, the water is clear: the sun's light, focused by the ripples, plays over the
        // bottom in a bright net (caustics), seen in perspective: broad soft white strands
        // round cells of water, each cell a little deeper in tone on its far side.
        // (Dimmer under cloud: `clear` is how much of the sky is.)
        float nearBy = smoothstep(0.42, 0.9, t) * (1.0 - night * 0.85) * (0.3 + 0.7 * clear);
        if (nearBy > 0.01) {
            vec2 cp = vec2((px.x + worldOffset) / size.y * 8.5, wp.y * 1.15);
            vec2 warp = (vec2(noise(cp * 1.4 + time * 0.08), noise(cp * 1.4 + 4.0 - time * 0.07)) - 0.5) * 0.9;
            float bd = border(cp + warp, time * 0.5);
            float strand = smoothstep(0.11, 0.025, bd);
            // (The strands thicker and brighter where they meet.)
            float knot = smoothstep(0.06, 0.0, bd) * smoothstep(0.55, 0.8, noise(cp * 0.9 + 11.0));
            c *= 1.0 - 0.07 * nearBy * smoothstep(0.15, 0.5, bd) * (1.0 - face);
            c = mix(c, vec3(0.92, 1.0, 0.97), strand * nearBy * (1.0 - face * 0.5) * 0.72);
            c = mix(c, vec3(1.0), knot * nearBy * 0.7);
        }
    }
    // Rain on the water. (Round the island the lagoon is laid over this: lagoonrain.frag
    // draws its share, from the same place on the water, `wp.y` there as here.)
    if (rain > 0.01)
        c = mix(c, RING_COLOUR, ringCover(rainOnWater(px.x + worldOffset, wp.y, size.y, rain, time), night));
    // Glitter: a path under the sun, widening towards us, twinkling; and one under the moon
    // (below). (Its waves worked out only where one of them can show.)
    float sx = (px.x - sunX) / (size.y * (0.04 + 0.32 * t));
    float mx = (px.x - moonX) / (size.y * (0.03 + 0.2 * t));
    float glitter = exp(-sx * sx) * sunGlint * 1.3, moonGlitter = exp(-mx * mx) * moonGlint;
    float sparkle = 0.0;
    if (max(glitter, moonGlitter) > 0.0001)
        sparkle = smoothstep(0.72, 0.92, fbm(wp * 2.3 + vec2(time * 0.9, time * 0.4)));
    c += sunColor.rgb * glitter * sparkle;
    {
        // The sun's glare: a path of light on the water under the sun, narrow far off and
        // widening towards us, broken into short flecks along the waves that shimmer as they
        // move; a soft glow under them. Nothing much off to the sides.
        // (Squared by hand: GLSL leaves pow() of a negative number undefined, and left of the
        // sun the difference is negative. And worked out only when there is light to lay.)
        float amount = max(sunGlint * 1.3, 0.3 * (1.0 - night));
        float pu = (px.x - sunX) / (size.y * (0.05 + 0.3 * t));
        float light = amount > 0.0 ? amount * exp(-pu * pu) : 0.0;
        if (light > 0.003) {
            vec2 fq = vec2(wp.x * 2.4, wp.y * 7.5) + vec2(time * 0.12, time * 0.5);
            float fleck = smoothstep(0.6, 0.68, fbm(fq));
            c += vec3(1.0, 0.97, 0.9) * fleck * light * 1.1;
            c = mix(c, c + vec3(0.1, 0.09, 0.06), light * 0.35);
        }
        // Glints: soft points of light where a ripple catches the sun, each a small glow with
        // no hard edge, coming up and fading away again in its own time; many and small far
        // off, drawn out along the water, fewer and larger near by, and the largest with a
        // faint cross of light through them. Most of them in a broad band under the sun (or
        // the moon), a few anywhere. Each keeps its place on the water.
        float wu = (px.x - sunX) / (size.y * (0.3 + 0.7 * t)), mu = (px.x - moonX) / (size.y * (0.12 + 0.35 * t));
        float wide = exp(-wu * wu);
        float mwide = exp(-mu * mu);
        float sunAmp = min(max(sunGlint, 0.6 * (1.0 - night) * clear), 0.75), moonAmp = moonGlint * 0.7;
        float gl = max(sunAmp * (0.3 + 0.7 * wide), moonGlint * mwide * 0.7);
        if (gl > 0.02 && t > 0.012) {
            // (In rows by distance, each row's cells as wide as its distance makes them: they
            // sit on the water, so they crowd together far off.)
            float gy = wp.y * 1.4, gyi = floor(gy), gyf = gy - gyi;
            float su = size.y / 583.0;
            float r = (2.2 + 6.5 * t) * su;
            // (Crowded only under a sun or a moon that shines on the water: the moon has a place
            // in the sky by day too.)
            float few = mix(0.84, 0.32, max(wide * smoothstep(0.0, 0.05, sunAmp), mwide * smoothstep(0.0, 0.05, moonAmp)));
            float rowSide = gyf < 0.5 ? -1.0 : 1.0;
            float acc = 0.0;
            for (int k = 0; k < 2; k++) {
                float row = gyi + float(k) * rowSide;
                float rowDepth = exp((row + 0.5) / 12.6);
                vec2 cellPx = vec2(rowDepth * size.y / 6.0, rowDepth * size.y / 12.6);
                float gx = (px.x + worldOffset) / cellPx.x + cellHash(vec2(row, 7.0)) * 31.0;
                float gxi = floor(gx), gxf = gx - gxi;
                float colSide = gxf < 0.5 ? -1.0 : 1.0;
                for (int j = 0; j < 2; j++) {
                    vec2 id = vec2(gxi + float(j) * colSide, row);
                    float h = cellHash(id);
                    if (h < few) continue;
                    vec2 o = 0.25 + 0.5 * hash2(id * 1.37 + 3.1);
                    vec2 dp = vec2(gxf - float(j) * colSide - o.x, gyf - float(k) * rowSide - o.y) * cellPx;
                    float big = step(0.955, h);
                    // (No bigger than its cell has room for, and fading out before the cell's
                    // neighbours end, so none is ever cut off.)
                    float rr = min(r * (0.75 + 0.8 * fract(h * 17.0)) * (1.0 + 0.9 * big), 0.3 * cellPx.y);
                    vec2 off = abs(vec2(gxf - float(j) * colSide - o.x, gyf - float(k) * rowSide - o.y));
                    float room = smoothstep(0.75, 0.4, max(off.x, off.y));
                    // (Far off, drawn out sideways.)
                    vec2 q = vec2(dp.x * mix(0.45, 1.0, smoothstep(0.05, 0.6, t)), dp.y) / rr;
                    float d2 = dot(q, q);
                    float glow = exp(-d2) + 0.22 * exp(-sqrt(d2) * 0.8);
                    if (h >= 0.955)
                        glow += 0.36 * exp(-abs(q.y) * 4.0) * exp(-abs(q.x) * 0.5) + 0.25 * exp(-abs(q.x) * 4.0) * exp(-abs(q.y) * 0.65);
                    float tw = 0.5 + 0.5 * sin(time * (0.5 + 1.3 * fract(h * 53.0)) + h * 61.0);
                    acc += glow * tw * tw * room;
                }
            }
            vec3 lit = vec3(1.0, 0.985, 0.94) * clamp(acc * gl * 2.0, 0.0, 1.0);
            c = 1.0 - (1.0 - clamp(c, 0.0, 1.0)) * (1.0 - lit);
        }
    }
    c = mix(c, mix(c, sunColor.rgb, 0.35), exp(-sx * sx) * sunGlint * 0.25 * (1.0 - t));
    c += moonColor.rgb * moonGlitter * sparkle;
    // Haze lying on the water at the horizon.
    c = mix(c, skyColor.rgb, exp(-t * 70.0) * 0.35);
    fragColor = vec4(c, 1.0) * qt_Opacity;
}
