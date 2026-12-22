#version 440
// With hashes from "Hash without Sine" by David Hoskins (NOTICE.md).
//
// The anime style's shore, over the island's sand: the beach runs down to the front shore, an
// arc (the lower half of an ellipse `apron` island heights deep below the dune's foot), and
// round the dune's two ends. Along it the sand is wet and dark, its edge with the dry sand
// wandering; a thin sheet of clear water laps up over it and slides back, a line of foam at its
// edge; and at the water's edge itself lies the surf: a band of crisp white foam hugging the
// beach, scalloped, with holes where the sea shows through. Item: round the island's foot, its
// origin (the middle of the dune's foot) at `origin` pixels; the island `w` wide and `h` high
// (pixels). Premultiplied alpha.

layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;

layout(std140, binding = 0) uniform buf {
    mat4 qt_Matrix;
    float qt_Opacity;
    vec2 size;
    vec2 origin;
    float w;
    float h;
    float apron;
    float time;
    vec4 wetSand;
    vec4 water;
    vec4 foam;
};

// What varies along the shore alone, worked out for its whole length (shorestrip.frag): across,
// the place along it; down, three rows of four.
layout(binding = 1) uniform sampler2D strip;

float hash(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
}

vec2 hash2(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.xx + p3.yz) * p3.zy);
}

// How near p is to the border between two of a field of drifting cells (0 on it): the strands
// of a lace of foam.
float border(vec2 p, float t) {
    vec2 i = floor(p), f = fract(p);
    float d1 = 8.0, d2 = 8.0;
    for (int yy = -1; yy <= 1; yy++) {
        for (int xx = -1; xx <= 1; xx++) {
            vec2 g = vec2(float(xx), float(yy));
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

void main() {
    vec2 p = qt_TexCoord0 * size - origin;
    float scale = h / 160.0;
    float rx = w * 0.5, ry = apron * h;
    // How far inside the island's outline this is, in pixels (negative: out in the water);
    // `along`, a length along the shore, for what varies along it.
    float d, along;
    if (p.y >= 0.0) {
        float e = length(vec2(p.x / rx, p.y / ry));
        vec2 g = vec2(p.x / (rx * rx), p.y / (ry * ry)) / max(e, 1e-4);
        d = (1.0 - e) / max(length(g), 1e-6);
        along = atan(p.x / rx, p.y / ry) * rx * 0.75;
    } else {
        // The dune's ends, rising from its foot.
        float yy = p.y / h;
        float left = -rx - 0.1455 * w * yy, right = rx + 0.1 * w * yy;
        d = min(p.x - left, right - p.x) * mix(1.0, 0.78, clamp(-yy / 0.15, 0.0, 1.0));
        along = (p.x > 0.0 ? 1.0 : -1.0) * (1.5708 * rx * 0.75 - p.y);
    }
    // (Round the ends it fades out as the shore turns away behind the dune.)
    float up = smoothstep(-0.17 * h, -0.02 * h, p.y);
    // Everything below lies between the surf's farthest reach out in the water (48 scaled
    // pixels) and the mark of the last wave up the sand (34): nothing to work out beyond them.
    if (up <= 0.0 || d < -49.0 * scale - 1.0 || d > 34.0 * scale + 2.0) {
        fragColor = vec4(0.0);
        return;
    }
    float s = along / scale;
    // (The rows are read at their middles: between two, their numbers would mix.)
    float su = s / 1280.0 + 0.5;
    vec4 first = texture(strip, vec2(su, 1.0 / 6.0)), second = texture(strip, vec2(su, 0.5));
    float lap = 0.5 + 0.5 * sin(time * 0.9 + s * 0.006);
    vec4 c = vec4(0.0);
    float on = smoothstep(-0.6, 0.6, d);

    // Wet sand, darker towards the water; its edge with the dry sand wanders.
    float wetW = (15.0 + 13.0 * first.r + 3.0 * sin(s / 13.0)) * scale;
    float wet = (1.0 - smoothstep(wetW - 1.2, wetW + 1.2, d)) * on * up;
    vec3 wetCol = mix(wetSand.rgb, wetSand.rgb * vec3(0.86, 0.82, 0.8), 1.0 - smoothstep(0.0, wetW * 0.55, d));
    c = vec4(wetCol, 1.0) * wet * 0.92;
    // A paler line where the last wave reached, just above the wet.
    float mark = (1.0 - smoothstep(0.8, 1.8, abs(d - wetW - 2.2 * scale))) * on * up;
    c = mix(c, vec4(1.0, 0.97, 0.88, 1.0) * 0.5, mark * 0.5 * step(0.3, first.g));

    // The sheet of water lapping over it, clear, and the line of foam at its edge.
    float edge = (2.5 + 7.5 * lap + 5.0 * (first.b - 0.5)) * scale;
    // (Beyond the sand it thins away over a few pixels, so the island's outline is soft there
    // and the finish finds nothing to ink.)
    float sheet = (1.0 - smoothstep(edge - 1.0, edge + 1.0, d)) * smoothstep(-10.0 * scale, 0.0, d) * up;
    c = mix(c, vec4(mix(water.rgb, vec3(1.0), 0.3), 1.0) * 0.5, sheet);
    float lw = (1.3 + 1.1 * first.a) * scale;
    float line = (1.0 - smoothstep(lw - 0.7, lw + 0.7, abs(d - edge))) * on * up;
    line *= smoothstep(0.25, 0.4, second.r);
    c = mix(c, vec4(foam.rgb, 1.0), line * 0.95);

    // The surf at the water's edge: a thick band of white foam, solid along the beach, its
    // seaward side opening into broad strands looping round patches of the shallows, its edge
    // in rounded scallops; a little of it up on the sand. Its seaward parts in soft blue-grey
    // shade here and there, as foam heaped up has.
    float out0 = (13.0 + 26.0 * pow(second.g, 1.3) + 3.0 * lap) * scale;
    float scallop = (second.b - 0.5) * 12.0 * scale;
    float inn = (2.0 + 4.0 * second.a) * scale;
    float band = smoothstep(-out0 - scallop - 0.8, -out0 - scallop + 0.8, d) * (1.0 - smoothstep(inn - 0.8, inn + 0.8, d));
    // (Its strands and shading worked out only within it.)
    if (band > 0.0) {
        vec2 lp = vec2(s / 40.0, (d / scale + time * 1.2) / 15.0);
        vec2 warp = (vec2(noise(lp * 0.6 + 3.0), noise(lp * 0.6 + 8.0)) - 0.5) * 0.9;
        float cell = border(lp + warp, time * 0.2);
        float core = (6.5 + 8.0 * texture(strip, vec2(su, 5.0 / 6.0)).r) * scale;
        float holes = smoothstep(0.24, 0.32, cell) * smoothstep(-core + 1.0, -core - 2.0, d);
        band *= 1.0 - holes;
        float heaped = smoothstep(0.5, 0.68, noise(vec2(s / 16.0, d / scale / 6.0 + 3.0))) * smoothstep(-1.0 * scale, -5.0 * scale, d);
        c = mix(c, vec4(mix(foam.rgb, foam.rgb * vec3(0.8, 0.9, 0.96), heaped * 0.85), 1.0), band * up);
    }
    // Flecks of foam left on the wet sand.
    vec2 fc = floor(vec2(s, d / scale) / 4.0);
    float fleck = step(0.965, hash(fc + floor(time * 0.15) * 7.3)) * (1.0 - smoothstep(wetW * 0.3, wetW * 0.9, d)) * step(inn, d) * on * up;
    c = mix(c, vec4(foam.rgb, 1.0), fleck * 0.85);
    fragColor = c * qt_Opacity;
}
