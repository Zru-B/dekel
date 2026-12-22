#version 440
#extension GL_GOOGLE_include_directive : enable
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

// The noises the water is drawn with (waves.frag).
layout(binding = 1) uniform sampler2D waves;
// The cells of the two nets of light: the broad one's in red and green, the fine one's in blue
// and alpha; and, in blue and alpha, those of the foam's lace (netcells.frag).
layout(binding = 2) uniform sampler2D lightCells;
layout(binding = 3) uniform sampler2D laceCells;
// Random numbers (dice.frag).
layout(binding = 4) uniform sampler2D dice;

#include "watertables.glsl"

NET_BORDER(broadNet, lightCells, rg)
NET_BORDER(fineNet, lightCells, ba)
NET_BORDER(laceNet, laceCells, ba)

float noise(vec2 p) { return WAVES(waves, p).b; }

// The same for what runs along a line, straight from the random numbers, eased from one to the
// next: the tile holds a cell in 32 steps, and they would show along so fine a line.
float along(vec2 p) {
    vec2 i = floor(p), f = p - i;
    return texture(dice, (i + f * f * (3.0 - 2.0 * f) + 0.5) / 256.0).r;
}

void main() {
    vec2 uv = qt_TexCoord0;
    vec2 e = (uv - 0.5) * 2.0;
    float r = length(e);
    // The surf's ring, and how fast it widens per pixel: worked out, not read off `rr`, whose slope
    // jumps where the ring's two halves meet. Only a pixel's width is read (dFdx), and that before
    // any pixel leaves below: it is read across a block of four, while all four are still here.
    vec2 radii = ring.x > 0.0 ? vec2(ring.x, e.y > 0.0 ? ringLow : ring.y) : vec2(1.0);
    vec2 er = e / radii;
    float rr = length(er);
    float slope = length(er / (radii * size)) * 2.0 / max(rr, 1e-5) * abs(dFdx(uv.x * size.x));
    // In the shallows: brightest just off the beach, fading out to their edge. (None inside the
    // ring, where the dune lies over them.)
    float fade = smoothstep(1.0, 0.55, r);
    if (fade <= 0.001 || (strength <= 0.001 && ring.x <= 0.0) || (ring.x > 0.0 && rr < 0.96)) {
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
        float a = broadNet(p + warp);
        float b = fineNet(p * 1.7 + warp * 1.3 + 3.7);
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
                        + (16.0 + 10.0 * fk) * unit * (along(vec2(th * 4.0 + fk * 7.0 + time * 0.05, fk)) - 0.5)
                        + 3.0 * unit * sin(th * (15.0 + 5.0 * fk) + time * (0.5 - 0.1 * fk) + fk);
                // (Each a brushstroke: thick in places, thinning away to nothing at its breaks.)
                float w = (7.5 - 1.6 * fk) * unit * (0.35 + 1.1 * along(vec2(th * 16.0 + fk * 3.0, fk + 5.0)));
                float line = 1.0 - smoothstep(w - 0.8, w + 0.8, abs(dpx - R));
                float broken = smoothstep(0.2 + 0.1 * fk, 0.3 + 0.1 * fk, along(vec2(th * (7.0 + 3.0 * fk) - time * 0.06, fk * 3.1 + 10.0)));
                foamA = max(foamA, line * broken * (1.0 - 0.15 * fk));
            }
            // The lace between the first two lines: a net of white strands, thinning outwards.
            // (Worked out only there.)
            if (dpx > 8.0 * unit && dpx < 52.0 * unit) {
                vec2 lp = vec2(th * 17.0, dpx / (12.0 * unit) - time * 0.14);
                vec2 warp = (vec2(noise(lp * 0.5 + 3.0), noise(lp * 0.5 + 8.0)) - 0.5) * 0.8;
                float strands = 1.0 - smoothstep(0.15, 0.22, laceNet(lp + warp));
                float between = smoothstep(8.0 * unit, 16.0 * unit, dpx) * (1.0 - smoothstep(34.0 * unit, 52.0 * unit, dpx));
                foamA = max(foamA, strands * between * 0.9);
            }
        }
        c = mix(c, vec4(foam.rgb, 1.0), clamp(foamA * front, 0.0, 1.0) * (0.75 + 0.25 * strength));
    }
    fragColor = c * qt_Opacity;
}
