#version 440
// What the finish lays on each pixel as it paints it (finishanime.frag), worked out once for the
// screen, pixel for pixel: in red and green how far the paint behind the island bleeds there, in
// whole pixels of the picture, across and down (8 for none: the noise of washmap.frag, as far
// as it reaches from a pixel's middle); in blue the unevenness of its broad soft patches; in
// alpha the film's grain, from the random numbers (dice.frag). `size` the screen's size in
// logical pixels, `pixels` in the picture's own.

layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;

layout(std140, binding = 0) uniform buf {
    mat4 qt_Matrix;
    float qt_Opacity;
    vec2 size;
    vec2 pixels;
};

layout(binding = 1) uniform sampler2D washMap;
layout(binding = 2) uniform sampler2D dice;

void main() {
    vec2 uv = qt_TexCoord0;
    float scale = size.y / 1080.0;
    vec4 uneven = texture(washMap, uv);
    vec2 bleed = (uneven.rg - 0.5) * 2.4 * scale;
    // (The pixel the finish would read `bleed` logical pixels from this one's middle.)
    vec2 reach = floor(uv * pixels + bleed * pixels / size) - floor(uv * pixels);
    fragColor = vec4((clamp(reach, -8.0, 8.0) + 8.0) / 255.0, uneven.b, texture(dice, uv * pixels / 256.0).r);
}
