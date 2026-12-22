#version 440
// What is bright enough to glow (glow.frag spreads it; finishanime.frag lays it on): the light of
// whatever is near white in the picture, as a share of the most there can be, at a quarter of the
// screen's resolution. Each pixel here stands for a block of the picture's; it is read at four
// points of the block, one in each quarter of its rows and of its columns, so a thin bright line
// lying either way always counts for its share, however it lies on the blocks. What is drawn on
// the island gives none (white foam and cloth stay crisp): it is looked at only where there is
// something bright. `block` is a quarter of a block, across and down, as a share of the picture.

layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;

layout(std140, binding = 0) uniform buf {
    mat4 qt_Matrix;
    float qt_Opacity;
    vec2 block;
};

layout(binding = 1) uniform sampler2D source;
layout(binding = 2) uniform sampler2D fg;

vec3 lightAt(vec2 at) {
    vec3 over = max(texture(source, at).rgb - vec3(0.94), vec3(0.0));
    if (any(greaterThan(over, vec3(0.0))))
        over *= 1.0 - texture(fg, at).a;
    return over;
}

void main() {
    vec2 uv = qt_TexCoord0;
    vec3 light = lightAt(uv + vec2(-1.5, -0.5) * block) + lightAt(uv + vec2(-0.5, 1.5) * block)
               + lightAt(uv + vec2(0.5, -1.5) * block) + lightAt(uv + vec2(1.5, 0.5) * block);
    fragColor = vec4(light / (4.0 * 0.06), 1.0);
}
