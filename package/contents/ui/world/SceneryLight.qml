import QtQuick

// The scene's light on a piece of scenery (a palm, the hut, a rock), as its layer's effect
// (shaders/scenerylight.frag): warm from the sun's side by day, raking and warmer as the sun
// gets low; the moon's cool light by night; spread out and from overhead under cloud, when the
// form all but flattens. The layer must hold all of the thing: for one drawn round its origin,
// give it a `layer.sourceRect`.
ShaderEffect {
    id: light

    required property var look
    // Where it stands, in the look's pixels: the light's side is worked out from here.
    property real atX: 0
    // How far in from its edges, in pixels, the form turns from lit to shade (about half the
    // width of its slenderest parts); the layer's v of the ground and how far up (in v) the
    // shade at its foot reaches; how strongly all this shows.
    property real reach: 8
    property real ground: 1
    property real lift: 0.1
    property real occlusion: 0.3
    property real amount: 1
    // For a thing painted by daylight, what the light is now; and how far it sways at its top
    // (a share of the layer's width), and the time, if it does.
    property vector4d tone: Qt.vector4d(1, 1, 1, 1)
    property real sway: 0
    property real breeze: 0

    readonly property real byMoon: look.moonlit
    readonly property real elevation: Math.max(0, look.scene.sun.elevation) * (1 - byMoon) + Math.max(0, look.scene.moon.elevation) * byMoon
    readonly property real side: look.lightSide(atX)
    readonly property real high: 0.3 + 0.9 * Math.min(1, elevation / 50)
    readonly property real cover: Math.max(look.cover, look.scene.weather.rain || 0)
    readonly property color sunlight: Qt.tint("#fff3e0", Qt.alpha(look.pal.sun, 0.6 * look.lowSun))
    // (A deep shade, so a trunk or a rock rounds clearly from its lit side to its dark.)
    readonly property color skylight: "#8d8fae"
    readonly property color moonlight: "#c4d2f4"
    readonly property color nightShade: "#8592b8"
    readonly property color sand: look.pal.sandLit

    // Colour `a` times `ga`, turning into `b` times `gb` as `t` goes from 0 to 1.
    function blend(a, ga, b, gb, t) {
        return Qt.vector4d(a.r * ga * (1 - t) + b.r * gb * t, a.g * ga * (1 - t) + b.g * gb * t, a.b * ga * (1 - t) + b.b * gb * t, 1)
    }

    fragmentShader: "../shaders/scenerylight.frag.qsb"
    property vector4d key: blend(sunlight, 1.2 + 0.15 * look.lowSun, moonlight, 1.1, byMoon)
    property vector4d fill: blend(skylight, 1.0, nightShade, 0.95, byMoon)
    property vector4d bounce: blend(sand, 0.16 * (1 - 0.5 * cover), sand, 0, byMoon)
    property size size: Qt.size(width, height)
    property point dir: Qt.point(side * (1 - 0.75 * cover), -(high + 1.5 * cover))
    property real strength: amount * (0.85 - 0.55 * cover) * (1 - 0.35 * byMoon)
    property real rim: amount * (look.sunUp * (0.3 + 0.7 * look.lowSun) * (1 - 0.7 * look.sunShaded) + 0.2 * byMoon) * (1 - cover)
    // (The turn from light to shade is short, between a cel's hard edge and a painting's soft
    // one.)
    property real cel: 0.3
}
