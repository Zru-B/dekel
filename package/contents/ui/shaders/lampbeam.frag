#version 440
// The lighthouse's two beams, opposite each other, turning. Each is a straight shaft of light at
// the lamp's height, drawn in perspective: the lamp stands above the horizon, and we are DIST
// beam-lengths away. So a beam swinging towards us climbs and widens as it comes nearer (and
// sweeps across faster), one swinging away sinks towards the horizon and narrows; and, the haze
// scattering light forwards, the one coming towards us is several times brighter than the one
// going away. As one passes over us the lamp flashes, its glare filling the haze round it.
// Which way each beam runs and how bright it is here comes worked out (world/lampbeam.mjs):
// `beamA` and `beamB`, each its centre line on the screen (a unit vector, y down), that line's
// length in h before it is magnified, and how far it points towards us (-1 to 1); `gain`, how
// bright each is in this layer (which draws the beams on our side of the lamp, or those beyond
// it: none of one, 0); `flash`, how much of the flash. `at` is the lamp, in the item's pixels,
// and `unit` the pixels in one h (world/landmarks.mjs). Light only: added to what is behind it.

layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;

layout(std140, binding = 0) uniform buf {
    mat4 qt_Matrix;
    float qt_Opacity;
    vec2 size;
    vec2 at;
    float unit;
    float strength;
    float flash;
    vec2 gain;
    vec4 beamA;
    vec4 beamB;
};

// How far off we are, in beam lengths.
const float DIST = 2.0;

// One beam (`b`: its line, length and how far towards us it points) at `p` (in h from the lamp,
// y down).
float beam(vec2 p, vec4 b) {
    // Its centre line is a straight line on the screen: a point `t` (0 to 1) along the beam is
    // seen magnified by w = 1 / (1 - t near / DIST), that much farther along the line.
    float along = dot(p, b.xy);
    if (along <= 0.0)
        return 0.0;
    float q = along / b.z, den = 1.0 + q * b.w / DIST;
    if (den <= 0.0)
        return 0.0;
    float t = q / den;
    if (t >= 1.0)
        return 0.0;
    float w = 1.0 / (1.0 - t * b.w / DIST);
    float half_ = (0.0035 + 0.048 * t) * w;
    float d = (p.x * b.y - p.y * b.x) / half_;
    // (Beyond four half-widths it is under 1e-11: none of it.)
    if (abs(d) > 4.0)
        return 0.0;
    return exp(-d * d * 1.6) * pow(1.0 - t, 1.4) * smoothstep(0.0, 0.012, along) * 0.95;
}

void main() {
    vec2 p = (qt_TexCoord0 * size - at) / unit;
    // (Each beam worked out only by the layer that draws some of it, and the flash only while
    // it flashes: most of the turn, one layer has none of a beam.)
    float light = 0.0;
    if (gain.x > 0.0)
        light += beam(p, beamA) * gain.x;
    if (gain.y > 0.0)
        light += beam(p, beamB) * gain.y;
    if (flash > 0.0) {
        // The flash, as a beam points straight at us (a few degrees either way): a bright core,
        // its glare in the haze round the lamp, and a faint streak across.
        float r = length(p);
        light += flash * (exp(-r * 30.0) * 0.9 + exp(-r * 7.0) * 0.45 + exp(-abs(p.y) * 120.0 - abs(p.x) * 5.0) * 0.3);
    }
    // (Most of the layer has none of either beam: nothing more is worked out there.)
    if (light <= 0.0) {
        fragColor = vec4(0.0);
        return;
    }
    // (Kept from blowing out where the beam comes at us brightest; and faded out at the edges
    // of the item, so that nothing of it ends in a straight line.)
    vec2 e = min(qt_TexCoord0, 1.0 - qt_TexCoord0);
    light = (1.0 - exp(-light * 1.25)) * smoothstep(0.0, 0.03, e.x) * smoothstep(0.0, 0.08, e.y);
    fragColor = vec4(vec3(1.0, 0.93, 0.7) * light * strength, 0.0) * qt_Opacity;
}
