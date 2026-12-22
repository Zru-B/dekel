#version 440
// What stands in the breeze (the bamboo), bent by it: applied to its picture once it is lit and
// kept (world/Kept.qml, world/Landmark.qml), so the light on it is worked out once and only the
// bending in every frame. `inner` is the thing's own box within the picture (its left, top,
// width and height as shares of the picture's): what stands above the ground in it (`ground`,
// the box's v of the ground) bends sideways by up to `sway` of the box's width at its top,
// `breeze` being the time. Premultiplied alpha in and out.

layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;

layout(std140, binding = 0) uniform buf {
    mat4 qt_Matrix;
    float qt_Opacity;
    vec4 inner;
    float ground;
    float sway;
    float breeze;
};

layout(binding = 1) uniform sampler2D source;

void main() {
    vec2 uv = (qt_TexCoord0 - inner.xy) / inner.zw;
    float up = clamp((ground - uv.y) / max(ground, 0.001), 0.0, 1.0);
    uv.x += sway * up * up * (0.7 * sin(breeze + uv.x * 6.0) + 0.3 * sin(2.0 * breeze + uv.x * 15.0));
    fragColor = texture(source, uv * inner.zw + inner.xy) * qt_Opacity;
}
