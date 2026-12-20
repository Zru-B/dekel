#version 440
// What the lens adds to the picture, for the finish to lay on (finishanime.frag): in red, green
// and blue the flare's ghosts, strung along the line from the sun through the middle of the
// screen (three times as bright as they are laid on, for finer steps); in alpha how much of the
// vignette, all of it in the corners. Painted again only as the sun moves, at half the screen's
// resolution.

layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;

layout(std140, binding = 0) uniform buf {
    mat4 qt_Matrix;
    float qt_Opacity;
    vec2 size;
    vec2 sunPos;
};

// A ghost of the flare: a soft disc with a brighter rim, `r` pixels across, at `at`.
float ghost(vec2 px, vec2 at, float r) {
    float d = length(px - at) / r;
    return smoothstep(1.0, 0.75, d) * (0.35 + 0.65 * smoothstep(0.55, 0.95, d));
}

// The same, iridescent: its rim split into the colours, red outermost.
vec3 iris(vec2 px, vec2 at, float r) {
    return vec3(ghost(px, at, r * 1.06), ghost(px, at, r), ghost(px, at, r * 0.94)) * vec3(1.0, 0.95, 1.05);
}

void main() {
    vec2 px = qt_TexCoord0 * size;
    float scale = size.y / 1080.0;
    vec2 axis = size * 0.5 - sunPos;
    vec3 ghosts = iris(px, sunPos + axis * 0.55, 40.0 * scale) * 0.12
                + iris(px, sunPos + axis * 0.85, 22.0 * scale) * 0.13
                + iris(px, sunPos + axis * 1.3, 66.0 * scale) * 0.08
                + iris(px, sunPos + axis * 1.65, 15.0 * scale) * 0.13;
    float vr = length(px - size * vec2(0.5, 0.55)) / (length(size) * 0.62);
    fragColor = vec4(ghosts * 3.0, clamp((vr - 0.55) / 0.45, 0.0, 1.0));
}
