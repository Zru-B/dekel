#version 440
// With hashes from "Hash without Sine" by David Hoskins (NOTICE.md).
//
// Falling rain: three layers of streaks in columns, near ones longer, faster and brighter. A
// column rains or not by `amount`; `wind` slants the columns. `unit` scales the streak sizes
// (pixels per unit at 1080 lines).
layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;
layout(std140, binding = 0) uniform buf {
    mat4 qt_Matrix;
    float qt_Opacity;
    vec2 resolution;
    float time;
    float amount;
    float wind;
    float unit;
    vec4 color;
};

float hash11(float p) {
    p = fract(p * 0.1031);
    p *= p + 33.33;
    p *= p + p;
    return fract(p);
}

void main() {
    vec2 frag = qt_TexCoord0 * resolution;
    float a = 0.0;
    for (int i = 0; i < 3; i++) {
        float f = float(i) / 2.0;
        float cw = mix(10.0, 5.0, f) * unit;
        float len = mix(28.0, 12.0, f) * unit;
        float speed = mix(1400.0, 800.0, f) * unit;
        vec2 p = frag;
        p.x += p.y * wind * 0.3;
        float col = floor(p.x / cw);
        float h1 = hash11(col * 3.7 + float(i) * 17.0);
        float h2 = hash11(col * 1.3 + float(i) * 5.1 + 7.0);
        if (h1 > amount * mix(0.5, 0.8, f))
            continue;
        float period = len * (3.0 + 5.0 * h2);
        float y = mod(p.y - time * speed * (0.85 + 0.3 * h2) + h2 * 977.0, period);
        float x = abs(p.x - (col + 0.3 + 0.4 * h2) * cw);
        float across = 1.0 - smoothstep(0.45 * unit, 0.45 * unit + 0.8, x);
        float along = step(y, len) * (0.3 + 0.7 * y / len);
        a = max(a, across * along * mix(0.6, 0.3, f));
    }
    fragColor = vec4(color.rgb * color.a, color.a) * a * qt_Opacity;
}
