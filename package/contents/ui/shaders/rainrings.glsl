// With hashes from "Hash without Sine" by David Hoskins (NOTICE.md).
//
// Rain on the water: the rings the drops make. Shared (#include) by the sea (paintsea.frag)
// and by the lagoon's share of them (lagoonrain.frag), which is laid over the lagoon's colour
// and has to draw the very same rings in the very same places as the sea under it.
//
// Where a drop lands a ring spreads and fades, a second one following it. The water is cut
// into rows by distance (`k` of them to a unit of `wy`, nine times the log of the distance),
// each row into cells, and each cell has room for one drop at a time, somewhere inside it, its
// rings never reaching the cell's edges, so no neighbours need asking. Seen from low down a
// ring is an ellipse, RING_FLAT times as wide as it is tall. `x` in pixels along the water
// (the world's, so the rings carry across monitors), `sy` the sea's height in pixels, `amount`
// how many of the drops there are (0 to 1).

const float RING_FLAT = 2.6;

vec2 ringHash2(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.xx + p3.yz) * p3.zy);
}

// (For whole-number cells: scaled off the lattice first, on which this hash lines up.)
float ringHash(vec2 c) { return ringHash2(vec2(c.x * 0.7391 + c.y * 0.2113, c.y * 1.3177 - c.x * 0.1731) + vec2(0.31, 0.17)).x; }

float rainRings(float x, float wy, float sy, float k, float salt, float amount, float time) {
    float gy = wy * k + salt * 3.7, row = floor(gy);
    // (The row's height on screen: far off there is no room for a ring, and none is drawn.)
    float ch = exp((row + 0.5 - salt * 3.7) / (9.0 * k)) * sy / (9.0 * k);
    float room = smoothstep(4.0, 9.0, ch);
    if (room <= 0.0) return 0.0;
    float gx = x / (ch * RING_FLAT) + ringHash(vec2(row, salt)) * 31.0, col = floor(gx);
    vec2 id = vec2(col, row + salt * 57.0);
    float h = ringHash(id);
    // (Each cell to its own beat; each of its drops somewhere else in it, or missing.)
    float beat = time / (0.8 + 0.8 * h) + h * 9.0, n = floor(beat), age = beat - n;
    n = mod(n, 1024.0);
    vec2 pick = ringHash2(id * vec2(0.7391, 1.3177) + n * vec2(0.2713, 0.6131) + salt);
    if (pick.x > amount) return 0.0;
    vec2 o = 0.32 + 0.36 * ringHash2(id * vec2(1.1731, 0.6113) + n * vec2(0.4177, 0.1931) + 3.1);
    float len = length(vec2(gx - col - o.x, gy - row - o.y)) * ch;
    float rad = 0.3 * ch * (0.1 + 0.9 * sqrt(age)) * (0.65 + 0.35 * pick.y);
    float fade = (1.0 - age) * (1.0 - age);
    float line = smoothstep(2.0, 0.7, abs(len - rad));
    float inner = smoothstep(1.6, 0.6, abs(len - rad * 0.5)) * smoothstep(0.2, 0.4, age) * 0.55;
    float splash = smoothstep(2.4, 0.9, len) * smoothstep(0.12, 0.0, age);
    return room * ((line + inner) * fade + splash);
}

// All of them: small rings thick on the water, and larger ones among them (0 to 1).
float rainOnWater(float x, float wy, float sy, float amount, float time) {
    return clamp(rainRings(x, wy, sy, 1.9, 0.0, amount, time) + rainRings(x, wy, sy, 1.05, 1.0, amount * 0.8, time), 0.0, 1.0);
}

// How much of a ring's colour to lay on the water for that much of a ring.
const vec3 RING_COLOUR = vec3(0.9, 0.96, 1.0);
float ringCover(float rings, float night) { return 0.8 * rings * (0.8 - 0.5 * night); }
