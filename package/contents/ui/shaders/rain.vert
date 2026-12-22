#version 440
// With hashes from "Hash without Sine" by David Hoskins (NOTICE.md).
//
// Falling rain: three layers of streaks in columns, near ones longer, faster and brighter. A
// column rains or not by `amount`; `wind` slants the columns. `unit` scales the streak sizes
// (pixels per unit at 1080 lines).
//
// A column's streaks all fall down one thin line, and only along that line is anything
// painted (rain.frag): the mesh, a strip of quads one after another (world/rain.mjs says how
// many), is laid out here as one thin quad to a column, from the top of the screen to the
// bottom, `counts` of them in each layer. Four rows of the mesh's vertices make a column's
// quad: a point at its top left, its left edge, its right edge, a point at its top right; so
// what joins one quad to the next has no area, and paints nothing. A column that does not
// rain is a single point. `resolution` is the screen in the pixels all of this is measured
// in, `span` the item's own size.
layout(location = 0) in vec4 qt_Vertex;
layout(location = 1) in vec2 qt_MultiTexCoord0;
// Where a pixel is: across from its column's line, and down the screen.
layout(location = 0) out vec2 at;
// Its column's streaks: how far apart they are, how far along, how long and how bright.
layout(location = 1) out vec4 lane;
layout(std140, binding = 0) uniform buf {
    mat4 qt_Matrix;
    float qt_Opacity;
    vec2 resolution;
    vec2 span;
    float time;
    float amount;
    float wind;
    float unit;
    vec4 color;
    vec3 counts;
};

float hash11(float p) {
    p = fract(p * 0.1031);
    p *= p + 33.33;
    p *= p + p;
    return fract(p);
}

void main() {
    float lanes = counts.x + counts.y + counts.z;
    float row = floor(qt_MultiTexCoord0.y * lanes * 4.0 + 0.5);
    float k = floor(row / 4.0), role = row - 4.0 * k;
    float i = step(counts.x, k) + step(counts.x + counts.y, k);
    float f = i / 2.0;
    float cw = mix(10.0, 5.0, f) * unit;
    float len = mix(28.0, 12.0, f) * unit;
    float speed = mix(1400.0, 800.0, f) * unit;
    float slant = wind * 0.3;
    // (From the first column with any of it on the screen, however they slant.)
    float col = floor(min(0.0, resolution.y * slant) / cw) + k - (i > 0.5 ? counts.x : 0.0) - (i > 1.5 ? counts.y : 0.0);
    float h1 = hash11(col * 3.7 + i * 17.0);
    float h2 = hash11(col * 1.3 + i * 5.1 + 7.0);
    float period = len * (3.0 + 5.0 * h2);
    float centre = (col + 0.3 + 0.4 * h2) * cw;
    // (As wide as a streak with its soft edges, and no wider than its column.)
    float reach = 0.45 * unit + 0.8;
    float edge = role < 1.5 ? max(centre - reach, col * cw) : min(centre + reach, (col + 1.0) * cw);
    float down = role > 0.5 && role < 2.5 ? qt_MultiTexCoord0.x * resolution.y : 0.0;
    vec2 px = vec2(edge - down * slant, down);
    if (h1 > amount * mix(0.5, 0.8, f) || k >= lanes)
        px = vec2(0.0);
    at = vec2(edge - centre, down);
    lane = vec4(period, mod(h2 * 977.0 - time * speed * (0.85 + 0.3 * h2), period), len, mix(0.6, 0.3, f));
    gl_Position = qt_Matrix * vec4(px / resolution * span, 0.0, 1.0);
}
