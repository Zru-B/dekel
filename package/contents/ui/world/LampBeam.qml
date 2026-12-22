import QtQuick
import "landmarks.mjs" as Landmarks
import "lampbeam.mjs" as Beams

// The lighthouse's beams, sweeping round after dark (shaders/lampbeam.frag). Drawn twice: once
// behind everything on the island (`side` -1, the beams beyond the lamp), once in front of the
// tower (`side` 1, those on our side of it, and the flash). Its origin is the island's.
Item {
    id: beam

    required property var look
    property real side: -1

    readonly property var what: Landmarks.LANDMARKS[look.theme] || null
    readonly property real h: look.height * look.zoom
    readonly property real dark: Math.max(0, Math.min(1, (look.night - 0.3) / 0.4))
    readonly property var lamp: what && what.lamp ? what.lamp({ h: h, P: (u, v) => { const p = look.islandPoint(u, v); return [p.x, p.y] } }) : null

    // How far the lamp stands above the horizon, in h; and the room the beams need above and
    // below it: a beam coming straight at us climbs as far again as that (lampbeam.frag, DIST
    // 2), and widens; one going away sinks to the horizon at most.
    readonly property real rise: lamp ? Math.max(0, (look.horizonY - look.islandBase - lamp.y) / h) : 0
    readonly property real above: Math.max(0.32, rise + 0.18)
    readonly property real below: Math.max(0.16, rise + 0.04)

    visible: !!lamp && dark > 0

    ShaderEffect {
        // (Room for a beam reaching out across, magnified as it comes towards us.)
        x: (beam.lamp || beam).x - width / 2
        y: (beam.lamp || beam).y - beam.above * beam.h
        width: 2.4 * beam.h
        height: (beam.above + beam.below) * beam.h
        fragmentShader: "../shaders/lampbeam.frag.qsb"
        property size size: Qt.size(width, height)
        property point at: Qt.point(width / 2, beam.above * beam.h)
        property real unit: beam.h
        // (Once round in 24 seconds, clockwise seen from above. It shows up best in fog.)
        readonly property real turn: beam.visible ? (beam.look.islandClock % 24) / 24 * 2 * Math.PI : 0
        // Where the two beams point now and how bright each is in this layer (lampbeam.mjs).
        readonly property var now: Beams.beams(turn, beam.rise, beam.side)
        property vector4d beamA: Qt.vector4d(now.a[0], now.a[1], now.a[2], now.a[3])
        property vector4d beamB: Qt.vector4d(now.b[0], now.b[1], now.b[2], now.b[3])
        property point gain: Qt.point(now.gain[0], now.gain[1])
        property real flash: now.flash
        property real strength: beam.dark * (0.5 + 0.35 * beam.look.fog)
    }
}
