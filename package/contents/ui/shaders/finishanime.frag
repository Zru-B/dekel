#version 440
// With hashes from "Hash without Sine" by David Hoskins (NOTICE.md).
//
// The anime style's finish over the whole look, as a frame of a theatrical anime: the island and
// everything on it (`fg`, its own layer) crisp, cel-shaded in flat tones and drawn round in dark
// ink; the sea and sky behind it painted flat and clean, as an anime background is (the shapes'
// edges a little unsteady, as drawn by hand); vibrant, contrasty sunlight, highlights blooming,
// the sun's beams and a lens flare when it is up and in view, and a thin haze along the horizon; a
// faint vignette and a fixed film grain. Over all of it, the ink too, the thin near part of any
// fog (`fog` how much, `mist` its colour). `ink` is the line colour; `horizon` the horizon's
// height (0 to 1, down).

layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;

layout(std140, binding = 0) uniform buf {
    mat4 qt_Matrix;
    float qt_Opacity;
    vec2 size;
    float night;
    vec2 sunPos;
    float shaded;
    float bloom;
    float time;
    float sunUp;
    float horizon;
    vec4 hazeColor;
    vec4 warm;
    vec4 ink;
    vec4 shore;
    vec4 foamTone;
    float shoreBand;
    float fog;
    float worldOffset;
    vec4 mist;
    vec2 pixels;
    float grain;
    vec4 vignette;
};

layout(binding = 1) uniform sampler2D source;
layout(binding = 2) uniform sampler2D fg;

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

float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }

vec3 saturate3(vec3 c, float s) { return mix(vec3(luma(c)), c, s); }

// A ghost of the flare: a soft disc with a brighter rim, `r` pixels across, at `at`.
float ghost(vec2 px, vec2 at, float r) {
    float d = length(px - at) / r;
    return smoothstep(1.0, 0.75, d) * (0.35 + 0.65 * smoothstep(0.55, 0.95, d));
}

// The same, iridescent: its rim split into the colours, red outermost.
// (Nothing beyond its outermost rim: there the screen is spared the three discs.)
vec3 iris(vec2 px, vec2 at, float r) {
    if (length(px - at) >= r * 1.06)
        return vec3(0.0);
    return vec3(ghost(px, at, r * 1.06), ghost(px, at, r), ghost(px, at, r * 0.94)) * vec3(1.0, 0.95, 1.05);
}

// How bright the sun's beams are in direction `ang` (radians): a few soft beams of different
// widths and strengths, fixed in the sky.
// (Read round a circle, so there is no seam where the angle wraps.) A few broad ones with
// soft edges, of uneven widths.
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
    vec2 uv = qt_TexCoord0;
    vec2 px = uv * size;
    float scale = size.y / 1080.0;
    vec4 here = texture(fg, uv);
    float solid = here.a;

    // ---- behind: painted flat and clean ------------------------------------------------------
    // The sea and sky as an anime background is painted: flat, clean colour, its shapes' edges
    // a little unsteady, as drawn by hand (no paper showing, no grain: gouache, not wash).
    // (Each of the two worked out only where it shows: behind, where the front's cover is
    // short of 0.6; in front, where there is any. The same texture() in a branch as below.)
    vec3 wash = vec3(0.0);
    if (solid < 0.6) {
        vec2 bleed = (vec2(noise(px / (30.0 * scale)), noise(px / (30.0 * scale) + 7.1)) - 0.5) * 2.4 * scale;
        wash = texture(source, uv + bleed / size).rgb;
        // The paint very slightly uneven, in broad soft patches.
        wash *= 1.0 + (noise(px / (220.0 * scale) + 3.3) - 0.5) * 0.03;
        // Atmospheric perspective: haze thickening towards the horizon.
        float y = uv.y;
        float hz = exp(-abs(y - horizon) * 22.0) * (0.45 - 0.25 * night);
        wash = mix(wash, hazeColor.rgb, hz * 0.35);
    }

    // ---- in front: cel-shaded and inked --------------------------------------------------------
    vec3 cel = vec3(0.0);
    if (solid > 0.0)
        cel = texture(source, uv).rgb;
    if (solid > 0.002) {
        // Flat tones: the value pulled to a few steps (the lighting already turns in two).
        float l = luma(cel);
        float steps = 4.0;
        float band = (floor(l * steps) + smoothstep(0.35, 0.65, fract(l * steps))) / steps;
        cel *= mix(1.0, band / max(l, 0.02), 0.16);
        cel = saturate3(cel, 1.18);
        // The line: round the outline (where the layer's cover falls away) and along the
        // strongest edges within it.
        float w = 1.1 * scale;
        float minA = 1.0, edge = 0.0;
        vec3 c0 = here.rgb / max(here.a, 0.001);
        for (int i = 0; i < 8; i++) {
            float a = float(i) * 0.785398;
            vec4 s = texture(fg, uv + vec2(cos(a), sin(a)) * w / size);
            minA = min(minA, s.a);
            vec3 cs = s.rgb / max(s.a, 0.001);
            edge = max(edge, s.a > 0.5 ? abs(luma(cs) - luma(c0)) + 0.5 * length(cs - c0) : 0.0);
        }
        float outline = smoothstep(0.35, 0.05, minA) * smoothstep(0.2, 0.6, solid);
        // Along the shore (within `shoreBand` pixels of the front shore's arc, an ellipse's
        // lower half: centre `shore.xy`, radii `shore.zw`; and round the dune's two ends) the
        // sand, the water lapping over it and the foam are no edges to ink: no line round the
        // surf's foam (known by its colour, `foamTone`), and none within.
        vec2 sq = px - shore.xy, sr = max(shore.zw, vec2(1.0));
        float sd;
        if (sq.y >= 0.0) {
            float e = length(sq / sr);
            sd = (1.0 - e) / max(length(sq / (sr * sr)) / max(e, 1e-4), 1e-6);
        } else {
            sd = (sr.x + 0.75 * sq.y - abs(sq.x)) * 0.8;
        }
        float atShore = (1.0 - smoothstep(shoreBand, shoreBand * 1.3, sd)) * step(-shoreBand, sd) * smoothstep(-0.45 * sr.y, -0.25 * sr.y, sq.y);
        outline *= 1.0 - atShore * (1.0 - smoothstep(0.12, 0.24, length(c0 - foamTone.rgb)));
        float inner = smoothstep(0.16, 0.32, edge) * 0.75 * (1.0 - night * 0.4) * (1.0 - atShore);
        float line = max(outline, inner);
        vec3 lineColour = mix(ink.rgb, cel * 0.28, 0.35);
        cel = mix(cel, lineColour, line * 0.92);
    }
    vec3 c = mix(wash, cel, smoothstep(0.0, 0.6, solid));

    // A faint vignette drawing the eye in (only a touch: the corners stay bright), and a fixed
    // film grain for warmth (all but none, in device pixels: `pixels` is the picture's size in
    // them; fading by night, when it would stand out against the dark), laid on the picture as
    // it is painted, before the light and the grade. (Here rather than as full-screen layers of
    // their own, which would each cost a blend over the whole screen every frame.)
    float vr = length(px - size * vec2(0.5, 0.55)) / (length(size) * 0.62);
    c = mix(c, vignette.rgb, 0.08 * clamp((vr - 0.55) / 0.45, 0.0, 1.0));
    vec2 gp = floor(uv * pixels);
    c = mix(c, vec3(hash(gp) * 0.6 + hash(floor(gp / 2.0) + 17.0) * 0.4), grain);

    // ---- light ------------------------------------------------------------------------------
    // Bloom: the brightest things in the sky and on the sea glow softly (not what is drawn on
    // the island: white foam and cloth stay crisp). The island is looked at only where there is
    // something bright (a texture() in a branch: `fg` has no mipmaps, so it reads the same texel
    // whatever level the branch's derivatives would pick; textureLod would need an extension on
    // GLSL ES 100 and 120).
    vec3 glow = vec3(0.0);
    for (int i = 0; i < 12; i++) {
        float a = float(i) * 0.5236 + 0.2;
        float r = (i < 6 ? 6.0 : 15.0) * scale;
        vec2 at = uv + vec2(cos(a), sin(a)) * r / size;
        vec3 over = max(texture(source, at).rgb - vec3(0.94), vec3(0.0));
        if (any(greaterThan(over, vec3(0.0))))
            glow += over * (1.0 - texture(fg, at).a);
    }
    c += glow / 12.0 * bloom * 3.0;
    // The sun's light: a broad warm glow round it over the sky; soft beams fanning out from it
    // across the picture, their edges split into faint rainbows; and iridescent ghosts strung
    // along the line through the middle of the screen. When the sun is up and on screen (or
    // just off it).
    vec2 sp = sunPos;
    float inView = smoothstep(-0.25, 0.05, min(min(sp.x / size.x, 1.0 - sp.x / size.x), min(sp.y / size.y, horizon - sp.y / size.y)));
    float flare = sunUp * inView * (1.0 - night);
    if (flare > 0.01) {
        vec2 d = px - sp;
        float dist = length(d) / size.y;
        // (Less over what is already bright, the clouds by the sun: it would bleach them.)
        // (Faint: the sky paints its own glow, behind the clouds.)
        c = mix(c, warm.rgb, exp(-dist * 1.7) * 0.1 * flare * (1.0 - shaded) * (1.0 - 0.6 * solid) * (uv.y < horizon ? 1.0 : 0.5));
        // The beams: broad and soft, reaching right across the picture, each with a rainbow
        // along its edges (the colours read a little apart), laid on as light is (never darker,
        // never past white). Fainter over the sea, and where they cross the island; and, faint,
        // still there with the sun behind a cloud, as rays from behind its edge (the glow and
        // the ghosts, which need the sun itself, go).
        float ang = atan(d.y, d.x);
        vec3 beams = vec3(beam(ang - 0.04), beam(ang), beam(ang + 0.04));
        float reach = exp(-dist * 0.85) * smoothstep(0.04, 0.3, dist);
        vec3 tint = mix(mix(warm.rgb, vec3(1.0), 0.6), beamTint(ang), 0.26);
        vec3 bl = tint * beams * reach * flare * (1.0 - 0.6 * shaded) * 0.44 * (1.0 - 0.6 * solid) * (uv.y < horizon ? 1.0 : 0.6);
        c = 1.0 - (1.0 - clamp(c, 0.0, 1.0)) * (1.0 - clamp(bl, 0.0, 1.0));
        // Ghosts of the flare, strung along the line through the middle of the screen.
        vec2 axis = size * 0.5 - sp;
        float ghosts = flare * (1.0 - shaded) * (1.0 - 0.8 * solid);
        c += iris(px, sp + axis * 0.55, 40.0 * scale) * 0.12 * ghosts;
        c += iris(px, sp + axis * 0.85, 22.0 * scale) * 0.13 * ghosts;
        c += iris(px, sp + axis * 1.3, 66.0 * scale) * 0.08 * ghosts;
        c += iris(px, sp + axis * 1.65, 15.0 * scale) * 0.13 * ghosts;
    }

    // ---- grade: vibrant and clear --------------------------------------------------------------
    c = clamp(c, 0.0, 1.0);
    vec3 curve = c * c * (3.0 - 2.0 * c);
    c = mix(c, curve, 0.22);
    c = saturate3(c, 1.1 - 0.1 * night);

    // ---- fog: what lies between us and the island ------------------------------------------------
    // A thin veil over everything, lines and all (so they soften with the colours under them),
    // and in it long low banks drifting across, over the water and the foot of the island.
    if (fog > 0.003) {
        // (The banks only low down, where there are any.)
        float low = smoothstep(horizon - 0.16, horizon + 0.12, uv.y) * (1.0 - 0.5 * smoothstep(0.8, 1.0, uv.y));
        float veil = 0.2;
        if (low > 0.0) {
            vec2 q = vec2((px.x + worldOffset) / 620.0, px.y / 150.0) / scale;
            float bank = fbm(q * vec2(1.0, 1.0) + vec2(time * 0.022, 0.0)) * 0.6 + fbm(q * 1.9 + vec2(time * 0.037, 4.7)) * 0.4;
            veil += 0.5 * smoothstep(0.4, 0.68, bank) * low;
        }
        c = mix(c, mist.rgb, clamp(veil, 0.0, 0.7) * fog);
    }
    fragColor = vec4(c, 1.0) * qt_Opacity;
}
