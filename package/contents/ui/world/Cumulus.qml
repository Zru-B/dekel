import QtQuick
import "clouds.mjs" as Clouds

// One painted cumulus heap, filling the item (shaders/cumulus.frag): `box` is its measure and
// what shapes it (clouds.mjs heapBox or bankBox). Costly to paint, so painted once into a layer
// and again only when its light changes enough to see: the sun's direction is rounded, so
// drifting along doesn't repaint it.
ShaderEffect {
    id: cloud

    required property var look
    property var box: ({ y: 0, w: 1, h: 1, seed: 0, heap: 0, haze: 0 })
    // What tints the rim a low sun gives it.
    property color rimTint: look.pal.halo
    property real rimAmount: 0.5

    y: box.y
    width: box.w
    height: box.h
    layer.enabled: true
    fragmentShader: "../shaders/cumulus.frag.qsb"

    // The lobes of its mass, as the shader takes them (and as the look asks clouds.mjs what it
    // hides).
    readonly property var lay: Clouds.layOut(box.w / Math.max(1, box.h), box.heap, box.seed)
    function lobe(i) { return Qt.vector4d(lay.l[i][0], lay.l[i][1], lay.l[i][2], lay.l[i][3]) }
    property vector4d l0: lobe(0)
    property vector4d l1: lobe(1)
    property vector4d l2: lobe(2)
    property vector4d l3: lobe(3)
    property vector4d l4: lobe(4)
    property vector4d l5: lobe(5)
    property vector4d l6: lobe(6)
    property vector4d l7: lobe(7)
    property vector4d l8: lobe(8)
    property vector4d l9: lobe(9)
    property real hgt: lay.hgt
    property real wide: lay.wide
    // The rows of it that lie within the sky (which cuts off what is above its top and below
    // the horizon), as shares of its height, and a pixel more: only those are painted.
    property point shown: Qt.point(Math.max(0, (-y - 1) / Math.max(1, height)), Math.min(1, (look.horizonY - y + 1) / Math.max(1, height)))

    property color lit: look.cumulusLit
    property color mid: look.cumulusMid
    property color shade: look.cumulusShade
    property color base: look.cumulusBase
    property color rimColor: look.settled(Qt.tint("#fff6dc", Qt.alpha(rimTint, rimAmount * look.lowSun)))
    property color hazeColor: look.cumulusHaze
    property color skyColor: look.skyAt(y + height * 0.45)
    property size size: Qt.size(width, height)
    property point sunDir: {
        const dx = look.sunX - (x + width / 2), dy = look.sunY - (y + height * 0.4), l = Math.hypot(dx, dy) || 1
        return Qt.point(Math.round(dx / l * 20) / 20, Math.round(Math.min(dy / l, -0.2) * 20) / 20)
    }
    property real seed: box.seed
    property real haze: box.haze
    property real heap: box.heap
    property real glow: Math.round(look.sunUp * (1 - look.cover) * (0.3 + 0.7 * look.lowSun) * 20) / 20
}
