#version 440
// The sun's light over the screen, for the finish to lay on (finishanime.frag): in red, green and
// blue its beams, broad and soft, reaching right across the picture, each with a rainbow along
// its edges (the colours read a little apart); in alpha the broad warm glow round it. They change
// only as the sun moves and its colour turns, so the map is painted again only then, and, as
// they are soft, at half the screen's resolution. What changes faster (a cloud before the sun),
// and what is in the light's way, the finish reckons itself.

layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;

layout(std140, binding = 0) uniform buf {
    mat4 qt_Matrix;
    float qt_Opacity;
    vec2 size;
    vec2 sunPos;
    vec4 warm;
};

// The beams by angle (beams.frag): red how bright, the rest their tint.
layout(binding = 1) uniform sampler2D beams;

// The beams in direction `ang` (radians), from the strip (which wraps round, so there is no
// seam where the angle does).
vec4 beamAt(float ang) { return texture(beams, vec2(ang / 6.2831853 + 0.5, 0.5)); }

void main() {
    vec2 d = qt_TexCoord0 * size - sunPos;
    float dist = length(d) / size.y;
    float ang = atan(d.y, d.x);
    vec4 mid = beamAt(ang);
    vec3 rays = vec3(beamAt(ang - 0.04).r, mid.r, beamAt(ang + 0.04).r);
    float reach = exp(-dist * 0.85) * smoothstep(0.04, 0.3, dist);
    vec3 tint = mix(mix(warm.rgb, vec3(1.0), 0.6), mid.gba, 0.26);
    fragColor = vec4(tint * rays * reach * 0.44, exp(-dist * 1.7) * 0.1);
}
