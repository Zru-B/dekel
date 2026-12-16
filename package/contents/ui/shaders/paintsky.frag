#version 440
// With hashes from "Hash without Sine" by David Hoskins (NOTICE.md).
//
// The sky, painted: a soft graded wash from the zenith down to the horizon, laid on with
// broad, barely-there variations in tone and long horizontal brush marks; haze thickening
// towards the horizon and warming towards a low sun; far-off islands on the horizon; the
// sun's disc behind them, its bloom, and its light flooding the sky round it. Positions are in
// item pixels; `worldOffset` (pixels) keeps the texture continuous across monitors.

layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;

layout(std140, binding = 0) uniform buf {
    mat4 qt_Matrix;
    float qt_Opacity;
    vec4 zenith;
    vec4 midSky;
    vec4 horizonSky;
    vec4 halo;
    vec4 sunColor;
    vec2 size;
    vec2 sunPos;
    float sunR;
    float sunUp;
    float lowSun;
    float cover;
    float night;
    float worldOffset;
    float time;
    vec4 seaFar;
    float sunDisc;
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

float fbm(vec2 p) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < 5; i++) {
        v += a * noise(p);
        p = p * 2.03 + vec2(17.1, 9.2);
        a *= 0.5;
    }
    return v;
}

void main() {
    vec2 px = qt_TexCoord0 * size;
    float t = clamp(px.y / size.y, 0.0, 1.0);
    // The wash: zenith to mid sky to horizon, each blend eased.
    vec3 c = t < 0.55 ? mix(zenith.rgb, midSky.rgb, smoothstep(0.0, 0.55, t))
                      : mix(midSky.rgb, horizonSky.rgb, smoothstep(0.55, 1.0, t));
    // Broad variation, as a painter's wash never lies quite even, and long faint strokes.
    vec2 w = vec2(px.x + worldOffset, px.y) / size.y;
    float n = fbm(w * vec2(1.3, 2.6) + vec2(time * 0.003, 0.0));
    // (A clean, even gradient, with hardly any of either.)
    float even = 0.25;
    c *= 1.0 + (n - 0.5) * 0.07 * (1.0 - 0.6 * night) * even;
    float stroke = noise(vec2(w.x * 1.5 + n * 2.0, w.y * 55.0));
    c += (stroke - 0.5) * 0.018 * (1.0 - 0.7 * night) * even;
    // Haze over the horizon, warmed towards a low sun. (What the sun lends the sky worked out
    // only while it is up: below, every share of it is nothing.)
    float toward = 0.0;
    vec3 haze = horizonSky.rgb;
    if (sunUp > 0.0) {
        float dx = (px.x - sunPos.x) / size.y;
        toward = exp(-dx * dx * 1.2);
        haze = mix(horizonSky.rgb, halo.rgb, 0.55 * lowSun * toward * sunUp);
    }
    c = mix(c, haze, smoothstep(0.6, 1.0, t) * (0.3 + 0.35 * lowSun) * (1.0 - 0.5 * cover));
    // Far-off islands sitting on the horizon, low and blue with distance, two rows deep: now and
    // then one in each stretch of the horizon (in world positions), a rounded hump with a
    // ragged top. (None stands taller than 0.063 of the sky: 0.035 at most, by 1.2, by 1.5.)
    float land = 0.0;
    for (int i = 0; i < 2 && px.y > size.y * 0.936 - 2.0; i++) {
        float fi = float(i);
        float x = (px.x + worldOffset) / size.y;
        float cellW = 1.1 + 0.7 * fi;
        float cell = floor(x / cellW);
        float r = hash(vec2(cell, 3.1 + fi));
        if (r < 0.6) {
            float cx = (cell + 0.2 + 0.6 * hash(vec2(cell, 7.7 + fi))) * cellW;
            float hw = (0.1 + 0.16 * hash(vec2(cell, 1.9 + fi))) * (1.0 - 0.35 * fi);
            float u = (x - cx) / hw;
            if (abs(u) < 1.0) {
                float hump = sqrt(1.0 - u * u) * (0.75 + 0.25 * cos(u * 2.7 + r * 9.0));
                float h = hump * (0.035 - 0.012 * fi) * size.y * (0.8 + 0.4 * noise(vec2(x * 30.0, fi))) * 1.5;
                if (px.y > size.y - 2.0 - h) {
                    // (Clear air: crisp islands.)
                    vec3 far = mix(mix(seaFar.rgb, vec3(0.2, 0.3, 0.38), 0.4), horizonSky.rgb, 0.2 + 0.2 * fi);
                    c = mix(c, far * (0.97 + 0.06 * noise(vec2(x * 60.0, px.y * 0.3))), 0.92);
                    land = 1.0;
                }
            }
        }
    }
    // The sun's bloom: a tight glow and a wide one, dimmed by overcast.
    if (sunUp > 0.0) {
        float d = length(px - sunPos) / max(sunR, 1.0);
        float bloom = 0.6 * exp(-d * 0.6) + 0.3 * exp(-d * 0.14);
        c = mix(c, halo.rgb, clamp(bloom * sunUp * (1.0 - 0.85 * cover), 0.0, 1.0) * 0.8);
        c += sunColor.rgb * exp(-d * d * 0.12) * 0.12 * sunUp * (1.0 - cover);
    }
    // (And the horizon's pale colour comes further up the sky.)
    c = mix(c, horizonSky.rgb, smoothstep(0.5, 0.85, t) * 0.5 * (1.0 - night));
    // The sun's light floods the sky round it, behind the clouds, as anime backgrounds paint
    // it: far out from the sun the blue pales to a clear mint, nearer to it, and low along the
    // horizon on its side, to a warm cream.
    if (sunUp > 0.0) {
        float sd = length(px - sunPos) / size.y;
        float flood = sunUp * (1.0 - cover);
        c = mix(c, vec3(0.78, 0.9, 0.87), exp(-sd * 1.25) * 0.52 * flood);
        vec3 cream = mix(halo.rgb, vec3(1.0, 0.92, 0.7), 0.8);
        c = mix(c, cream, exp(-sd * 2.3) * 0.6 * flood);
        c = mix(c, cream, toward * smoothstep(0.35, 1.0, t) * 0.85 * flood);
    }
    // The sun's disc, here in the sky, so that the islands on the horizon and every cloud (drawn
    // over the sky) pass in front of it.
    float disc = 1.0 - smoothstep(sunR - 0.8, sunR + 0.6, length(px - sunPos));
    c = mix(c, sunColor.rgb, disc * sunDisc * (1.0 - land) * step(px.y, size.y - 2.0));
    fragColor = vec4(c, 1.0) * qt_Opacity;
}
