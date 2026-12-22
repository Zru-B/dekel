#version 440
// Falling rain: a pixel on a column's line (rain.vert, which says what the rain is and lays
// the lines out). `at` is where the pixel is, across from the line and down the screen; `lane`
// its column's streaks: how far apart they are, how far along, how long and how bright. A
// streak is brightest at its head, the lower end, and soft at its sides.
layout(location = 0) in vec2 at;
layout(location = 1) in vec4 lane;
layout(location = 0) out vec4 fragColor;
layout(std140, binding = 0) uniform buf {
    mat4 qt_Matrix;
    float qt_Opacity;
    vec2 resolution;
    vec2 span;
    float time;
    float amount;
    float wind;
    float unit;
    vec4 color;
    vec3 counts;
};

void main() {
    float y = mod(at.y + lane.y, lane.x);
    float across = 1.0 - smoothstep(0.45 * unit, 0.45 * unit + 0.8, abs(at.x));
    float along = step(y, lane.z) * (0.3 + 0.7 * y / lane.z);
    fragColor = vec4(color.rgb * color.a, color.a) * (across * along * lane.w * qt_Opacity);
}
