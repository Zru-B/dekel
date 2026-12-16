#version 440
// Scenery (a palm, the hut, a rock) lit as the scene is lit, applied to its layer. A flat shape
// has no surface to light, so its form is read from its outline: near an edge that faces the
// light (`dir`, towards it, in pixels, y down) a point is lit, near one facing away it is in
// shade, and it turns from one to the other over `reach` pixels, so a trunk rounds across its
// width and a frond catches the light along one edge. Then a rim of light where an edge faces
// the light, warm light thrown up from the sand into the shade low down, and the shade where it
// meets the ground (`ground`: the layer's v of the ground, below which it counts as going on
// into the sand; `lift`: how far up that shade goes).
// `key` and `fill` multiply the colour on the lit and shaded sides. `cel` (0 to 1) turns it into
// two flat tones with a sharp boundary, lit all over but for the side away from the light, as
// cel animation is painted. `tone` multiplies the colour first, for a thing painted by daylight
// (world/Landmark.qml). What stands above the ground bends in the breeze by up to `sway` (a
// share of the width, at the layer's top), `breeze` being the time. Premultiplied alpha in/out.

layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;

layout(std140, binding = 0) uniform buf {
    mat4 qt_Matrix;
    float qt_Opacity;
    vec4 key;
    vec4 fill;
    vec4 bounce;
    vec2 size;
    vec2 dir;
    float reach;
    float strength;
    float rim;
    float ground;
    float lift;
    float occlusion;
    float cel;
    vec4 tone;
    float sway;
    float breeze;
};

layout(binding = 1) uniform sampler2D source;

// How much of the thing is here: below the ground it goes on (into the sand), so its foot is no
// edge for the light to fall on or leave.
float solid(vec2 uv) {
    return max(texture(source, uv).a, step(ground, uv.y));
}

void main() {
    vec2 uv = qt_TexCoord0;
    if (sway > 0.0) {
        float up = clamp((ground - uv.y) / max(ground, 0.001), 0.0, 1.0);
        uv.x += sway * up * up * (0.7 * sin(breeze + uv.x * 6.0) + 0.3 * sin(2.0 * breeze + uv.x * 15.0));
    }
    vec4 c = texture(source, uv);
    if (c.a <= 0.001) {
        fragColor = vec4(0.0);
        return;
    }
    vec3 rgb = c.rgb / c.a * tone.rgb;
    vec2 px = 1.0 / size;
    vec2 l = normalize(dir);
    vec2 across = vec2(-l.y, l.x);

    // How much of the shape lies away from the light, less how much towards it, at three
    // distances, each over a short arc: 1 at an edge facing the light, -1 at one facing away.
    float facing = 0.0;
    for (int i = 1; i <= 3; i++) {
        float r = reach * float(i) / 3.0;
        vec2 o = l * r * px;
        vec2 s = across * r * 0.6 * px;
        float towards = 0.5 * solid(uv + o) + 0.25 * (solid(uv + o + s) + solid(uv + o - s));
        float away = 0.5 * solid(uv - o) + 0.25 * (solid(uv - o + s) + solid(uv - o - s));
        facing += away - towards;
    }
    facing = clamp(facing / 3.0 * 1.6, -1.0, 1.0);
    // A painter's turn from light into shade: lit on the side towards the light, then the core
    // of the shadow just past the turn, a little lighter again at the far edge (light thrown
    // back onto it from round about, warm from the sand low down).
    float twoTone = smoothstep(-0.16, -0.1, facing);
    float lit = mix(smoothstep(0.0, 0.7, facing), twoTone, cel);
    float shade = mix(smoothstep(0.0, 0.45, -facing), 1.0 - twoTone, cel);
    float reflected = smoothstep(0.7, 1.0, -facing);
    vec3 light = mix(vec3(1.0), key.rgb, lit);
    light = mix(light, fill.rgb, shade * (1.0 - 0.35 * reflected));
    rgb *= mix(vec3(1.0), light, strength);
    float low = smoothstep(ground - 3.0 * lift, ground, uv.y);
    rgb += bounce.rgb * reflected * (0.4 + 0.6 * low) * strength * (1.0 - 0.7 * cel);

    // A rim of light: here is inside, but a pixel or two towards the light is outside.
    float outside = 1.0 - solid(uv + l * 1.8 * px);
    rgb += key.rgb * outside * rim * 0.45;

    // Shade where it meets the ground.
    rgb *= 1.0 - occlusion * smoothstep(ground - lift, ground, uv.y);

    fragColor = vec4(rgb * c.a, c.a) * qt_Opacity;
}
