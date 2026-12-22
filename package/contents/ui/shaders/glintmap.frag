#version 440
// Where the glints on the sea lie (paintsea.frag lights them): soft points of light where a ripple
// catches the sun, each a small glow with no hard edge; many and small far off, drawn out along
// the water, fewer and larger near by, and the largest with a faint cross of light through them.
// Most of them in a broad band under the sun (or the moon), a few anywhere. Each keeps its place
// on the water, so the map is painted again only as the sun and the moon move, pixel for pixel
// as large as the sea; the sea has only their twinkling left to work out.
//
// Two glints can reach a pixel: in red the brighter one's light (its root, for finer steps in the
// faint), in green which one it is (a number that sets its twinkle), in blue and alpha the other.
// `sunOn` and `moonOn` (0 to 1) are whether the sun and the moon shine on the water.

layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;

layout(std140, binding = 0) uniform buf {
    mat4 qt_Matrix;
    float qt_Opacity;
    vec2 size;
    float sunX;
    float moonX;
    float sunOn;
    float moonOn;
    float worldOffset;
};

// Random numbers (dice.frag).
layout(binding = 1) uniform sampler2D dice;

void main() {
    vec2 px = qt_TexCoord0 * size;
    float t = qt_TexCoord0.y;
    if (t <= 0.012) {
        fragColor = vec4(0.0);
        return;
    }
    // (Crowded only under a sun or a moon that shines on the water: the moon has a place in the
    // sky by day too.)
    float wu = (px.x - sunX) / (size.y * (0.3 + 0.7 * t)), mu = (px.x - moonX) / (size.y * (0.12 + 0.35 * t));
    float few = mix(0.84, 0.32, max(exp(-wu * wu) * sunOn, exp(-mu * mu) * moonOn));
    // (In rows by distance, each row's cells as wide as its distance makes them: they sit on the
    // water, so they crowd together far off.)
    float gy = log(t + 0.04) * 12.6, gyi = floor(gy), gyf = gy - gyi;
    float r = (2.2 + 6.5 * t) * size.y / 583.0;
    // (Far off, drawn out sideways.)
    float stretch = mix(0.45, 1.0, smoothstep(0.05, 0.6, t));
    float rowSide = gyf < 0.5 ? -1.0 : 1.0;
    vec2 first = vec2(0.0), second = vec2(0.0);
    for (int k = 0; k < 2; k++) {
        float row = gyi + float(k) * rowSide;
        vec2 cellPx = exp((row + 0.5) / 12.6) * size.y * vec2(1.0 / 6.0, 1.0 / 12.6);
        float gx = (px.x + worldOffset) / cellPx.x + texture(dice, vec2(row + 0.5, 7.5) / 256.0).a * 31.0;
        float gxi = floor(gx), gxf = gx - gxi;
        float colSide = gxf < 0.5 ? -1.0 : 1.0;
        for (int j = 0; j < 2; j++) {
            vec4 own = texture(dice, (vec2(gxi + float(j) * colSide, row) + 0.5) / 256.0);
            if (own.r < few)
                continue;
            vec2 off = vec2(gxf - float(j) * colSide, gyf - float(k) * rowSide) - 0.25 - 0.5 * own.gb;
            float big = step(0.955, own.r);
            // (No bigger than its cell has room for, and fading out before the cell's
            // neighbours end, so none is ever cut off.)
            float rr = min(r * (0.75 + 0.8 * fract(own.a * 17.0)) * (1.0 + 0.9 * big), 0.3 * cellPx.y);
            float room = smoothstep(0.75, 0.4, max(abs(off.x), abs(off.y)));
            vec2 q = off * cellPx * vec2(stretch, 1.0) / rr;
            float d2 = dot(q, q);
            float glow = exp(-d2) + 0.22 * exp(-sqrt(d2) * 0.8)
                       + big * (0.36 * exp(-abs(q.y) * 4.0 - abs(q.x) * 0.5) + 0.25 * exp(-abs(q.x) * 4.0 - abs(q.y) * 0.65));
            vec2 glint = vec2(glow * room, own.a);
            if (glint.x > first.x) {
                second = first;
                first = glint;
            } else if (glint.x > second.x) {
                second = glint;
            }
        }
    }
    // (Halved: a big one's middle, its cross and all, is brighter than 1.)
    fragColor = vec4(sqrt(first.x * 0.5), first.y, sqrt(second.x * 0.5), second.y);
}
