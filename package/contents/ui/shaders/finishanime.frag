#version 440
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
    float shaded;
    float flare;
    float bloom;
    float horizon;
    vec4 hazeColor;
    vec4 warm;
    vec4 ink;
    vec4 shore;
    vec4 foamTone;
    float shoreBand;
    float fog;
    vec4 mist;
    vec2 pixels;
    float grain;
    vec4 vignette;
    vec4 ghostBox;
};

layout(binding = 1) uniform sampler2D source;
layout(binding = 2) uniform sampler2D fg;
// The sun's beams and glow over the screen, half its resolution (flaremap.frag).
layout(binding = 3) uniform sampler2D flareMap;
// What is laid on each pixel as it is painted (papermap.frag): in red and green how far the paint
// behind the island bleeds there, in whole pixels (8 for none); in blue the unevenness of its broad
// soft patches; in alpha the film's grain.
layout(binding = 4) uniform sampler2D paper;
// The glow round the brightest things, a quarter of the screen's resolution (glow.frag), as a
// share of the most there can be.
layout(binding = 5) uniform sampler2D glowMap;
// The flare's ghosts, at three times their light (lensmap.frag).
layout(binding = 6) uniform sampler2D lensMap;
// The fog's banks, how much of one there is at each place (fogmap.frag).
layout(binding = 7) uniform sampler2D fogMap;

float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }

vec3 saturate3(vec3 c, float s) { return mix(vec3(luma(c)), c, s); }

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
    vec4 uneven = texture(paper, uv);
    if (solid < 0.6) {
        vec2 bleed = floor(uneven.rg * 255.0 + 0.5) - 8.0;
        wash = texture(source, uv + bleed / pixels).rgb;
        // The paint very slightly uneven, in broad soft patches.
        wash *= 1.0 + (uneven.b - 0.5) * 0.03;
        // Atmospheric perspective: haze thickening towards the horizon.
        float hz = exp(-abs(uv.y - horizon) * 22.0) * (0.45 - 0.25 * night);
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
    c = mix(c, vec3(0.14 + 0.72 * uneven.a), grain);

    // ---- light ------------------------------------------------------------------------------
    // Bloom: the brightest things in the sky and on the sea glow softly (glow.frag).
    c += texture(glowMap, uv).rgb * 0.06 * bloom * 3.0;
    // The sun's light: a broad warm glow round it over the sky; soft beams fanning out from it
    // across the picture, their edges split into faint rainbows; and iridescent ghosts strung
    // along the line through the middle of the screen. `flare` is how much of it there is: all
    // when the sun is up and on screen, less as it leaves (and with cloud, fog and night).
    if (flare > 0.01) {
        vec4 light = texture(flareMap, uv);
        bool sky = uv.y < horizon;
        // (The glow less over what is already bright, the clouds by the sun: it would bleach
        // them. And faint: the sky paints its own glow, behind the clouds.)
        c = mix(c, warm.rgb, light.a * flare * (1.0 - shaded) * (1.0 - 0.6 * solid) * (sky ? 1.0 : 0.5));
        // The beams are laid on as light is (never darker, never past white). Fainter over the
        // sea, and where they cross the island; and, faint, still there with the sun behind a
        // cloud, as rays from behind its edge (the glow and the ghosts, which need the sun
        // itself, go).
        vec3 beams = light.rgb * flare * (1.0 - 0.6 * shaded) * (1.0 - 0.6 * solid) * (sky ? 1.0 : 0.6);
        c = 1.0 - (1.0 - clamp(c, 0.0, 1.0)) * (1.0 - clamp(beams, 0.0, 1.0));
        if (uv.x > ghostBox.x && uv.x < ghostBox.z && uv.y > ghostBox.y && uv.y < ghostBox.w)
            c += texture(lensMap, uv).rgb / 3.0 * flare * (1.0 - shaded) * (1.0 - 0.8 * solid);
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
        float veil = 0.2 + 0.5 * texture(fogMap, uv).r;
        c = mix(c, mist.rgb, clamp(veil, 0.0, 0.7) * fog);
    }
    fragColor = vec4(c, 1.0) * qt_Opacity;
}
