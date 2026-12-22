#version 440
// With hashes from "Hash without Sine" by David Hoskins (NOTICE.md).
//
// The anime style's clouds: one painted cumulus heap filling its item, as the backgrounds of a
// theatrical anime paint them. Its mass is a few big lobes run together on a flat base (`l0` to
// `l9`, each an oval, centre and radii in the item's units, x times its aspect; `hgt`, how high
// the heap stands above its base, and `wide`, its base's half width: world/clouds.mjs lays them
// out, and so knows what the cloud hides). Over that it billows like a cauliflower: rounded bumps
// of three sizes, the small ones riding on the big, which make its edge irregular (lumps and
// notches, never an arc of a circle) and its face a mass of billows, each lit on the side towards
// the sun (`sunDir`, towards it on screen, y down) and above, and shaded on the other, with the
// creases between them darker. So the tops and the sun's side are warm white, turning through
// cream into a cool blue-grey on the far side and along the flat underside, and the edges facing
// the sun catch a bright rim; wisps trail from its foot. `heap` heaps it higher (0 a low bank, 1 a
// towering one); `seed` makes each its own; `haze` fades it towards the sky's colour with
// distance. Premultiplied alpha.

layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;

layout(std140, binding = 0) uniform buf {
    mat4 qt_Matrix;
    float qt_Opacity;
    vec4 lit;
    vec4 mid;
    vec4 shade;
    vec4 base;
    vec4 rimColor;
    vec4 hazeColor;
    vec4 skyColor;
    vec2 size;
    vec2 sunDir;
    float seed;
    float haze;
    float heap;
    float glow;
    vec4 l0;
    vec4 l1;
    vec4 l2;
    vec4 l3;
    vec4 l4;
    vec4 l5;
    vec4 l6;
    vec4 l7;
    vec4 l8;
    vec4 l9;
    float hgt;
    float wide;
    vec2 shown;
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

vec2 hash2(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.xx + p3.yz) * p3.zy);
}

const float BASE = 0.9;
const int LOBES = 10;

// The lobes its mass is made of, how high the heap stands above its base, and its base's half
// width.
vec4 L[10];
float HGT, WIDE;

void layOut() {
    L[0] = l0; L[1] = l1; L[2] = l2; L[3] = l3; L[4] = l4;
    L[5] = l5; L[6] = l6; L[7] = l7; L[8] = l8; L[9] = l9;
    HGT = hgt;
    WIDE = wide;
}

// A field of scattered points at p: the way from the nearest one to p (xy), how far it is
// (z), and how much nearer than the second nearest (w: 0 on the border between two).
vec4 cells(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    float d1 = 8.0, d2 = 8.0;
    vec2 to = vec2(0.0);
    for (int yy = -1; yy <= 1; yy++) {
        for (int xx = -1; xx <= 1; xx++) {
            vec2 g = vec2(float(xx), float(yy));
            vec2 o = f - g - hash2(i + g);
            float d = length(o);
            if (d < d1) { d2 = d1; d1 = d; to = o; }
            else if (d < d2) d2 = d;
        }
    }
    return vec4(to, d1, d2 - d1);
}

// The puff in front at p, among round puffs scattered one to a cell, of uneven sizes, some
// standing further forward than others: the way out from its middle (xy: a unit long at its
// edge) and how high it stands there (z: 0 where there is none).
vec3 puff(vec2 p0) {
    // (The ground they lie on pulled about, so no puff is a round ball: each is a lump with
    // lumps of its own.)
    vec2 p = p0 + (vec2(noise(p0 * 1.6 + 2.3), noise(p0 * 1.6 + 11.7)) - 0.5) * 0.85
                + (vec2(noise(p0 * 4.3 + 5.1), noise(p0 * 4.3 + 17.9)) - 0.5) * 0.34;
    vec2 i = floor(p), f = fract(p);
    float best = 0.0;
    vec2 n = vec2(0.0);
    for (int yy = -1; yy <= 1; yy++) {
        for (int xx = -1; xx <= 1; xx++) {
            vec2 g = vec2(float(xx), float(yy));
            vec2 h = hash2(i + g);
            vec2 o = f - g - h;
            float R = 0.6 + 0.32 * fract(h.x * 7.3 + h.y * 3.1);
            float d = length(o) / R;
            if (d < 1.0) {
                // (Which is in front is mostly its own: so where two overlap, the bound
                // between them is the front one's round edge, not a straight line.)
                float z = 0.25 * sqrt(1.0 - d * d) * R + 0.2 + fract(h.y * 9.7 + h.x * 5.3);
                if (z > best) { best = z; n = o / R; }
            }
        }
    }
    return vec3(n, best);
}

float dome(float d) { return sqrt(max(0.0, 1.0 - d * d)); }

// The cloud at q: how far inside it (x: positive within, in lobe radii) and how far in from
// the edge of its mass, before the billows (y: 0 at the middle, 1 at the edge). `fs` scales
// the billows to the heap's size on screen.
vec3 FIELD;
void field(vec2 q, float fs) {
    float s = 0.0;
    for (int i = 0; i < LOBES; i++) {
        vec4 l = L[i];
        s += exp(-10.0 * length((q - l.xy) / l.zw));
    }
    float e = -log(max(s, 1e-9)) / 10.0;
    vec2 p = q + vec2(seed * 1.37, seed * 0.71);
    vec4 w1 = cells(p * fs), w2 = cells(p * fs * 2.3 + 7.3), w3 = cells(p * fs * 5.0 + 3.1);
    float b1 = dome(w1.z), b2 = dome(w2.z), b3 = dome(w3.z);
    float bumps = 0.4 * b1 + 0.35 * b2 + 0.25 * b3;
    // (The billows shape its edge; within, the mass is whole.)
    float inside = (1.0 - e) + 1.3 * (bumps - 0.8) * clamp((e - 0.4) / 0.4, 0.0, 1.0);
    FIELD = vec3(inside, e, 0.0);
}

void main() {
    vec2 uv = qt_TexCoord0;
    // (Painted only where it can be seen: `shown`, the rows of it within the sky, from the top
    // one to the bottom one as shares of its height. A tall heap stands half above the top of
    // the screen.)
    if (uv.y < shown.x || uv.y > shown.y) {
        fragColor = vec4(0.0);
        return;
    }
    float aspect = size.x / size.y;
    vec2 q = vec2(uv.x * aspect, uv.y);
    layOut();
    // (Its billows some 70, 32 and 15 pixels across.)
    float fs = max(5.0, size.y / 88.0);
    field(q, fs);
    vec3 f0 = FIELD;
    // Its edge: crisp, a pixel or two soft, as a painted cloud's against the sky.
    float soft = 0.02 + 0.02 * noise(q * 31.0 + seed);
    float cover = smoothstep(0.0, soft, f0.x);
    float up = clamp((BASE - uv.y) / max(0.1, HGT), 0.0, 1.0);
    // Cut flat underneath.
    cover *= smoothstep(BASE + 0.015, BASE - 0.005, uv.y);
    // Wisps trailing from its foot, either side: thin streaks of its shade.
    float wx = abs(q.x - 0.5 * aspect) / max(0.01, WIDE * 1.45);
    float streak = smoothstep(0.5, 0.72, noise(vec2(q.x * 2.2 + seed * 1.3, uv.y * 46.0 + seed)));
    float wisp = streak * smoothstep(BASE - 0.085, BASE - 0.03, uv.y) * smoothstep(BASE + 0.035, BASE + 0.005, uv.y)
               * (1.0 - smoothstep(0.75, 1.0, wx)) * 0.6;
    if (cover <= 0.001 && wisp <= 0.001) {
        fragColor = vec4(0.0);
        return;
    }
    // The whole heap's form, as one rounded mass: lit broadly on the sun's side and above.
    float top = BASE - HGT;
    vec2 mass = vec2(0.5 * aspect, (BASE + top) * 0.5);
    vec2 massR = vec2(WIDE * 1.2, max(0.05, (BASE - top) * 0.55));
    vec2 mo = (q - mass) / massR;
    vec3 nBig = normalize(vec3(mo, sqrt(max(0.05, 1.0 - dot(mo, mo)))));
    vec3 l = normalize(vec3(sunDir.x, sunDir.y - 0.5, 0.3));
    vec2 l2 = normalize(l.xy);
    // Painted as an anime background paints a cumulus: warm white where the sun is on it, cream
    // where it turns away, and a cool blue-grey in shade: the heap's broad form decides how much
    // of it is in light, and each puff, of three sizes, is lit on its side towards the sun and
    // shaded on the other, so lit puffs stand out against the shade behind them and shaded
    // ones nestle among the lit.
    vec2 pq = q + vec2(seed * 1.37, seed * 0.71);
    vec3 big = puff(pq * fs * 0.62 + 1.7), small = puff(pq * fs * 1.5 + 5.3), fine = puff(pq * fs * 3.6 + 9.1);
    // (Each puff a ball lit from the sun's side and in front: most of it in the light, a
    // crescent of it, on its far side and underneath, turned away.)
    vec3 l3 = normalize(vec3(l2 * 0.65, 0.76));
    float turnBig = big.z > 0.0 ? dot(vec3(big.xy, sqrt(max(0.0, 1.0 - dot(big.xy, big.xy)))), l3) - 0.62 : 0.0;
    float turnSmall = small.z > 0.0 ? dot(vec3(small.xy, sqrt(max(0.0, 1.0 - dot(small.xy, small.xy)))), l3) - 0.62 : 0.0;
    float turnFine = fine.z > 0.0 ? dot(vec3(fine.xy, sqrt(max(0.0, 1.0 - dot(fine.xy, fine.xy)))), l3) - 0.62 : 0.0;
    float light = dot(nBig, l) + 0.42 * turnBig + 0.2 * turnSmall + 0.06 * turnFine - 0.1;
    // (Unless the sun is low, down by their foot: then it lights them from below.)
    float fromBelow = glow * smoothstep(-0.45, -0.15, sunDir.y);
    // (Higher up, more light; the lower billows in the shadow of those above.)
    light += 0.5 * (up - 0.45) * (1.0 - fromBelow) + 0.25 * fromBelow * (0.5 - up);
    // (Each tone turning into the next softly within a puff; crisp only where one puff's
    // edge lies over another.)
    float litPart = smoothstep(-0.1, 0.1, light);
    float bright = smoothstep(0.14, 0.4, light);
    // In the shade its puffs still show: each paler on top, where the sky's light falls on
    // it, and deeper on its far side and in the pockets between.
    float local = 0.6 * turnBig + 0.4 * turnSmall;
    vec3 inShade = mix(mix(shade.rgb, base.rgb, 0.6), mix(shade.rgb, mid.rgb, 0.3), smoothstep(-0.8, 0.3, local));
    vec3 c = mix(inShade, mid.rgb, litPart);
    c = mix(c, lit.rgb, bright);
    // The base: flat and in shade.
    c = mix(c, base.rgb, smoothstep(BASE - 0.12 * mix(0.45, 1.0, heap), BASE - 0.01, uv.y) * 0.8 * (1.0 - 0.75 * fromBelow));
    // Sunlit edges: a bright rim where the cloud's edge faces the sun.
    float rimEdge = 1.0 - smoothstep(0.0, 0.1, f0.x);
    float facing = clamp(dot(normalize(mo + vec2(1e-4)), normalize(sunDir)), 0.0, 1.0);
    c = mix(c, mix(lit.rgb, rimColor.rgb, 0.5), rimEdge * facing * (0.5 + 0.5 * glow) * 0.6);
    // The sky's own colour in it: the shade lit by the blue sky about it.
    c = mix(c, skyColor.rgb * 0.92, (1.0 - litPart) * 0.1);
    // Further down the heap, nearer the horizon, the air between thickens: hazier.
    c = mix(c, hazeColor.rgb, haze + (1.0 - up) * 0.05);
    // The wisps, where there is no cloud over them.
    vec3 wc = mix(mix(shade.rgb, base.rgb, 0.5), skyColor.rgb, 0.35);
    wc = mix(wc, hazeColor.rgb, haze + 0.12);
    float a = max(cover, wisp);
    c = mix(wc, c, cover / max(a, 1e-4));
    fragColor = vec4(c * a, a) * qt_Opacity;
}
