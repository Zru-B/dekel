#version 440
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
    vec4 hidden;
};

// The noises the water is drawn with (waves.frag).
layout(binding = 1) uniform sampler2D waves;
// The cells of the net of light, in red and green (netcells.frag).
layout(binding = 2) uniform sampler2D netCells;
// Where the glints lie (glintmap.frag).
layout(binding = 3) uniform sampler2D glints;

#include "watertables.glsl"
#include "rainrings.glsl"

// How near p is to a strand of the net of light.
NET_BORDER(net, netCells, rg)

void main() {
    vec2 px = qt_TexCoord0 * size;
    float t = clamp(px.y / size.y, 0.0, 1.0);
    // (It pales soon coming towards us, deep only far off.)
    vec3 c = t < 0.3 ? mix(far.rgb, mid.rgb, smoothstep(0.0, 0.3, t)) : mix(mid.rgb, near.rgb, pow((t - 0.3) / 0.7, 0.6));
    // The sky in the water, at grazing angles near the horizon (only a little: the far sea is
    // a deep blue right up to the horizon).
    float s = 1.0 - t, s2 = s * s;
    c = mix(c, skyColor.rgb, s2 * s2 * s * 0.06);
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
        float wn = WAVES(waves, wq).r;
        // (Their edges as crisp as a pixel allows, no crisper.)
        float fw = max(fwidth(wn), 0.005);
        // (The short white ones' wave, further down, read here with the swell's: both their
        // slopes are taken while every pixel of a block is still at work.)
        vec2 hq = vec2(wp.x * 1.1, wp.y * 3.8) + vec2(time * 0.07, time * 0.22);
        float hn = WAVES(waves, hq).g;
        float hw = max(fwidth(hn), 0.008);
        // Where the lagoon's own colour lies over the sea and hides it altogether (`hidden`: an
        // ellipse, its middle and half its width and height in pixels; none with no width),
        // nothing more is worked out.
        vec2 inLagoon = (px - hidden.xy) / max(hidden.zw, vec2(1.0));
        if (hidden.z > 0.0 && dot(inLagoon, inLagoon) < 1.0) {
            fragColor = vec4(c, 1.0) * qt_Opacity;
            return;
        }
        // (Far off there are none: the deep sea lies flat and even to the horizon.)
        float there = smoothstep(0.05, 0.2, t);
        float face = smoothstep(0.57 - fw, 0.57 + fw, wn) * there;
        float pale = smoothstep(0.4 + fw, 0.4 - fw, wn) * there;
        // A few of the dark ones carry a breaking crest: a band of white foam along their far
        // edge, thick in the middle and tapering away at its ends.
        // (The wave beyond read only where a crest can break.)
        float breaks = 0.0;
        if (t > 0.15 && face < 1.0)
            breaks = smoothstep(0.54, 0.62, WAVES(waves, vec2(wq.x * 0.3, wq.y * 0.35) + 7.3).g) * smoothstep(0.15, 0.35, t) * (1.0 - face);
        float crestLine = 0.0;
        if (breaks > 0.0)
            crestLine = smoothstep(0.57 - fw, 0.57 + fw, WAVES(waves, wq + vec2(0.0, 0.3)).r) * breaks;
        c = mix(c, c * vec3(0.56, 0.8, 0.92), face * (1.0 - 0.35 * t));
        c = mix(c, c * 1.05 + vec3(0.03, 0.05, 0.04), pale * (0.35 + 0.4 * t));
        c = mix(c, mix(crestColor.rgb, vec3(1.0), 0.9), crestLine * (1.0 - 0.5 * night));
        // The short white ones: more of them far off, where the light skims the water.
        float dash = smoothstep(0.76 - hw, 0.76 + hw, hn);
        c = mix(c, mix(c, vec3(0.93, 0.98, 1.0), 0.7), dash * (0.65 - 0.3 * t) * smoothstep(0.02, 0.12, t) * (1.0 - 0.6 * night));
        // Near by, the water is clear: the sun's light, focused by the ripples, plays over the
        // bottom in a bright net (caustics), seen in perspective: broad soft white strands
        // round cells of water, each cell a little deeper in tone on its far side.
        // (Dimmer under cloud: `clear` is how much of the sky is.)
        float nearBy = smoothstep(0.42, 0.9, t) * (1.0 - night * 0.85) * (0.3 + 0.7 * clear);
        if (nearBy > 0.01) {
            vec2 cp = vec2((px.x + worldOffset) / size.y * 8.5, wp.y * 1.15);
            vec2 warp = (vec2(WAVES(waves, cp * 1.4 + time * 0.08).b, WAVES(waves, cp * 1.4 + 4.0 - time * 0.07).b) - 0.5) * 0.9;
            float bd = net(cp + warp);
            c *= 1.0 - 0.07 * nearBy * smoothstep(0.15, 0.5, bd) * (1.0 - face);
            c = mix(c, vec3(0.92, 1.0, 0.97), smoothstep(0.11, 0.025, bd) * nearBy * (1.0 - face * 0.5) * 0.72);
            // (The strands thicker and brighter where they meet.)
            if (bd < 0.06) {
                float knot = smoothstep(0.06, 0.0, bd) * smoothstep(0.55, 0.8, WAVES(waves, cp * 0.9 + 11.0).b);
                c = mix(c, vec3(1.0), knot * nearBy * 0.7);
            }
        }
    }
    // Rain on the water. (Round the island the lagoon is laid over this: lagoonrain.frag
    // draws its share, from the same place on the water, `wp.y` there as here.)
    if (rain > 0.01)
        c = mix(c, RING_COLOUR, ringCover(rainOnWater(px.x + worldOffset, wp.y, size.y, rain, time), night));
    // Glitter: a path under the sun, widening towards us, twinkling; and one under the moon
    // (below). (Each worked out only while its light is on the water, and its waves read only
    // where one of them can show.)
    float under = 0.0, moonGlitter = 0.0;
    if (sunGlint > 0.0) {
        float sx = (px.x - sunX) / (size.y * (0.04 + 0.32 * t));
        under = exp(-sx * sx) * sunGlint;
    }
    if (moonGlint > 0.0) {
        float mx = (px.x - moonX) / (size.y * (0.03 + 0.2 * t));
        moonGlitter = exp(-mx * mx) * moonGlint;
    }
    float glitter = under * 1.3;
    float sparkle = 0.0;
    if (max(glitter, moonGlitter) > 0.0001)
        sparkle = smoothstep(0.72, 0.92, WAVES(waves, wp * 2.3 + vec2(time * 0.9, time * 0.4)).a);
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
            float fleck = smoothstep(0.6, 0.68, WAVES(waves, fq).a);
            c += vec3(1.0, 0.97, 0.9) * fleck * light * 1.1;
            c = mix(c, c + vec3(0.1, 0.09, 0.06), light * 0.35);
        }
        // Glints: soft points of light where a ripple catches the sun (glintmap.frag has where
        // they lie, and how bright each can be), coming up and fading away again in its own
        // time, brightest under the sun (or the moon).
        vec4 glint = texture(glints, qt_TexCoord0);
        if (glint.r > 0.0) {
            float wu = (px.x - sunX) / (size.y * (0.3 + 0.7 * t));
            float gl = min(max(sunGlint, 0.6 * (1.0 - night) * clear), 0.75) * (0.3 + 0.7 * exp(-wu * wu));
            if (moonGlint > 0.0) {
                float mu = (px.x - moonX) / (size.y * (0.12 + 0.35 * t));
                gl = max(gl, exp(-mu * mu) * moonGlint * 0.7);
            }
            if (gl > 0.02) {
                vec2 twinkle = 0.5 + 0.5 * sin(time * (0.5 + 1.3 * fract(glint.ga * 53.0)) + glint.ga * 61.0);
                // (The map holds the roots of half their light.)
                float light2 = dot(glint.rb * glint.rb, twinkle * twinkle) * 2.0;
                vec3 lit = vec3(1.0, 0.985, 0.94) * clamp(light2 * gl * 2.0, 0.0, 1.0);
                c = 1.0 - (1.0 - clamp(c, 0.0, 1.0)) * (1.0 - lit);
            }
        }
    }
    c = mix(c, mix(c, sunColor.rgb, 0.35), under * 0.25 * (1.0 - t));
    c += moonColor.rgb * moonGlitter * sparkle;
    // Haze lying on the water at the horizon.
    c = mix(c, skyColor.rgb, exp(-t * 70.0) * 0.35);
    fragColor = vec4(c, 1.0) * qt_Opacity;
}
