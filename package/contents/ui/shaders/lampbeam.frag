#version 440
// The lighthouse's two beams, opposite each other, turning: `turn` is which way one points (0
// to the right, a quarter turn on towards us). Each is a straight shaft of light at the lamp's
// height, drawn in perspective: the lamp stands `rise` (in h) above the horizon, and we are
// `dist` beam-lengths away. So a beam swinging towards us climbs and widens as it comes nearer
// (and sweeps across faster), one swinging away sinks towards the horizon and narrows; and,
// the haze scattering light forwards, the one coming towards us is several times brighter than
// the one going away. As one passes over us the lamp flashes, its glare filling the haze round
// it. `side` says which half this layer draws: 1 the beams on our side of the lamp (drawn in
// front of the tower), -1 those beyond it (behind everything on the island); a beam passing
// across is shared between the two. `at` is the lamp, in the item's pixels, and `unit` the
// pixels in one h (world/landmarks.mjs). Light only: added to what is behind it.

layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;

layout(std140, binding = 0) uniform buf {
    mat4 qt_Matrix;
    float qt_Opacity;
    vec2 size;
    vec2 at;
    float unit;
    float turn;
    float strength;
    float rise;
    float side;
};

// How far the beam reaches seen side-on, in h; how far off we are, in beam lengths.
const float REACH = 0.82;
const float DIST = 2.0;
// The haze's forward scattering (Henyey-Greenstein), relative to side-on.
float phase(float c) {
    const float g = 0.3;
    float k = 1.0 + g * g;
    return pow(k / (k - 2.0 * g * c), 1.5);
}

// One beam at `p` (in h from the lamp, y down), pointing `across` to the right and `near`
// towards us.
float beam(vec2 p, float across, float near) {
    // Its centre line, a straight line on the screen: a point `t` (0 to 1) along the beam is
    // seen magnified by w = 1 / (1 - t near / DIST), at REACH t across w, and rise t near w /
    // DIST higher.
    vec2 dir = vec2(REACH * across, -rise * near / DIST);
    float len = max(length(dir), 1e-4);
    dir /= len;
    float along = dot(p, dir);
    if (along <= 0.0)
        return 0.0;
    float q = along / len, den = 1.0 + q * near / DIST;
    if (den <= 0.0)
        return 0.0;
    float t = q / den;
    if (t >= 1.0)
        return 0.0;
    float w = 1.0 / (1.0 - t * near / DIST);
    float half_ = (0.0035 + 0.048 * t) * w;
    float d = (p.x * dir.y - p.y * dir.x) / half_;
    // (Beyond four half-widths it is under 1e-11: none of it.)
    if (abs(d) > 4.0)
        return 0.0;
    return exp(-d * d * 1.6) * pow(1.0 - t, 1.4) * smoothstep(0.0, 0.012, along) * 0.95 * phase(near);
}

// How much of a beam this layer draws.
float share(float near) {
    float front = smoothstep(-0.2, 0.2, near);
    return side > 0.0 ? front : 1.0 - front;
}

void main() {
    vec2 p = (qt_TexCoord0 * size - at) / unit;
    float c = cos(turn), s = sin(turn);
    // (Each beam worked out only by the layer that draws some of it, and the flash only while
    // it flashes: most of the turn, one layer has none of a beam.)
    float sa = share(s), sb = share(-s);
    float light = 0.0;
    if (sa > 0.0)
        light += beam(p, c, s) * sa;
    if (sb > 0.0)
        light += beam(p, -c, -s) * sb;
    if (side > 0.0) {
        // The flash, as a beam points straight at us (a few degrees either way): a bright core,
        // its glare in the haze round the lamp, and a faint streak across.
        float off = abs(asin(clamp(c, -1.0, 1.0)));
        float flash = exp(-off * off / 0.0081) * step(0.0, abs(s) - 0.5);
        if (flash > 0.0) {
            float r = length(p);
            light += flash * (exp(-r * 30.0) * 0.9 + exp(-r * 7.0) * 0.45 + exp(-abs(p.y) * 120.0 - abs(p.x) * 5.0) * 0.3);
        }
    }
    // (Kept from blowing out where the beam comes at us brightest; and faded out at the edges
    // of the item, so that nothing of it ends in a straight line.)
    vec2 e = min(qt_TexCoord0, 1.0 - qt_TexCoord0);
    light = (1.0 - exp(-light * 1.25)) * smoothstep(0.0, 0.03, e.x) * smoothstep(0.0, 0.08, e.y);
    fragColor = vec4(vec3(1.0, 0.93, 0.7) * light * strength, 0.0) * qt_Opacity;
}
