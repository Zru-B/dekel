#version 440
// With hashes from "Hash without Sine" by David Hoskins (NOTICE.md).
//
// A figure (the islander, a visitor) lit as the scene is lit, applied to the figure's layer:
// a warm key light from the sun's side (`side`: -1 left, 1 right) and the sky's cooler light
// on the other, a rim of light along the edges facing the sun, a little shade towards the feet
// (`feet`: the layer's y of the feet, 0 to 1), then the scene's night and low-sun grading.
// Wet from the sea (`wetAll` all over, or `wetLow` below the layer's y `wetLine`): a touch
// darker, a sharper shine along the lit edges, and drops of water standing on skin and cloth.
// `cel` (0 to 1): two flat tones instead of a gradual turn. Premultiplied alpha in and out.

layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;

layout(std140, binding = 0) uniform buf {
    mat4 qt_Matrix;
    float qt_Opacity;
    vec4 key;
    vec4 fill;
    vec4 grade;
    vec2 size;
    float side;
    float strength;
    float rim;
    float feet;
    float night;
    float gradeAmount;
    float darken;
    float wetAll;
    float wetLow;
    float wetLine;
    float cel;
};

layout(binding = 1) uniform sampler2D source;

float hash(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
}

// For whole-number cells (scaled off the lattice first: the hash above lines up neighbours on
// it). Without a sine, as smoke.frag: a sine hash would put his wet glints in other places on
// each make of GPU.
float cellHash(vec2 c) { return hash(vec2(c.x * 0.7391 + c.y * 0.2113, c.y * 1.3177 - c.x * 0.1731) + vec2(0.31, 0.17)); }

void main() {
    vec2 uv = qt_TexCoord0;
    vec4 c = texture(source, uv);
    if (c.a <= 0.001) {
        fragColor = vec4(0.0);
        return;
    }
    vec3 rgb = c.rgb / c.a;
    // Where in the figure's width this is: towards the sun lit, away from it in the sky's light.
    float across = (uv.x - 0.5) * 2.0 * side;
    float lit = clamp(0.5 + across * 0.9, 0.0, 1.0);
    // (Cel: two flat tones, a narrow band of shade down the far side.)
    vec3 light = mix(fill.rgb, key.rgb, mix(smoothstep(0.1, 0.9, lit), smoothstep(0.3, 0.36, lit), cel));
    rgb *= mix(vec3(1.0), light, strength);
    // A rim of light: here is inside, but a little way towards the sun is outside.
    vec2 toward = vec2(side, -0.35) * vec2(2.5 / size.x, 2.5 / size.y);
    float outside = 1.0 - texture(source, uv + toward).a;
    rgb += key.rgb * outside * rim * 0.9;
    float wet = max(wetAll, wetLow * step(wetLine, uv.y));
    if (wet > 0.001) {
        rgb *= 1.0 - 0.08 * wet;
        float edge = 1.0 - texture(source, uv + vec2(side, -0.35) * vec2(1.2 / size.x, 1.2 / size.y)).a;
        rgb += mix(key.rgb, vec3(1.0), 0.5) * edge * wet * 0.5 * (0.35 + rim) * (1.0 - 0.6 * night);
        vec2 cellPos = uv * size / 3.0;
        float h = cellHash(floor(cellPos));
        if (h > 0.972) {
            vec2 f = fract(cellPos) - 0.5;
            float glint = smoothstep(0.26, 0.0, length(f + vec2(side * 0.1, 0.1)));
            // (Not on dark hair, where a pair of them reads as eyes.)
            float onLight = smoothstep(0.25, 0.45, dot(rgb, vec3(0.299, 0.587, 0.114)));
            rgb = mix(rgb, vec3(1.0), glint * wet * 0.7 * onLight * (1.0 - 0.6 * night));
        }
    }
    // A touch of shade low down, where the light is blocked by the body.
    rgb *= 1.0 - 0.12 * strength * smoothstep(feet - 0.25, feet, uv.y);
    // The scene's grading: darker and bluer at night, warmer with a low sun.
    rgb = mix(rgb, rgb * grade.rgb, gradeAmount);
    rgb *= 1.0 - darken;
    fragColor = vec4(rgb * c.a, c.a) * qt_Opacity;
}
