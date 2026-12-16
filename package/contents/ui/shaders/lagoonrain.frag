#version 440
#extension GL_GOOGLE_include_directive : enable
// Rain on the lagoon: the sea draws the rings the drops make (paintsea.frag), but round the
// island the lagoon's colour is laid over the sea and hides them. This draws the same rings
// again (rainrings.glsl) over the lagoon, in an item holding its ellipse, as much of them as
// the lagoon hides: `origin` is the item's place on the sea (in the sea's pixels) and
// `seaHeight` the sea's height, so both work the rings out alike. Premultiplied alpha.

layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;

layout(std140, binding = 0) uniform buf {
    mat4 qt_Matrix;
    float qt_Opacity;
    vec2 size;
    vec2 origin;
    float seaHeight;
    float worldOffset;
    float time;
    float night;
    float rain;
};

#include "rainrings.glsl"

void main() {
    // (As the lagoon's colour does: whole to more than halfway out, gone at its edge.)
    float hides = smoothstep(1.0, 0.6, length((qt_TexCoord0 - 0.5) * 2.0));
    vec2 px = origin + qt_TexCoord0 * size;
    float t = px.y / seaHeight;
    if (hides <= 0.0 || t <= 0.0) {
        fragColor = vec4(0.0);
        return;
    }
    float rings = rainOnWater(px.x + worldOffset, log(t + 0.04) * 9.0, seaHeight, rain, time);
    float a = ringCover(rings, night) * hides;
    fragColor = vec4(RING_COLOUR * a, a) * qt_Opacity;
}
