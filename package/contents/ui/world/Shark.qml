import QtQuick
import QtQuick.Shapes

// The shark that takes his bait (actors/choreography.mjs, `props.shark` and `props.rodLost`):
// a fin cutting through the water, the leap out of the shallows with its jaws open, the splash
// as it drops back, and his rod spinning away into the sea. Positions are island points, sizes
// in puppet units times `k`.
Item {
    id: shark

    required property var look
    property var info: null
    property var lost: null
    property real k: 1
    property var pal: ({})
    property real time: 0

    readonly property int renderer: Shape.CurveRenderer
    readonly property color grey: "#6d7c89"
    readonly property color greyDark: "#4f5b66"

    function at(p) { return look.islandPoint(p.u, p.v) }

    // ---- the fin ------------------------------------------------------------------------------
    Item {
        visible: !!shark.info && shark.info.phase === "fin"
        readonly property point p: shark.info && shark.info.at ? shark.at(shark.info.at) : Qt.point(0, 0)
        x: p.x
        // (Bobbing only while it shows: every Props instance holds one.)
        y: !visible ? 0 : p.y + Math.sin(shark.time * 3) * 0.8 * shark.k
        transform: Scale { xScale: shark.info && shark.info.toward < 0 ? -1 : 1 }

        Shape {
            scale: shark.k * 1.3
            transformOrigin: Item.TopLeft
            preferredRendererType: shark.renderer
            ShapePath {
                strokeColor: "transparent"
                fillColor: shark.greyDark
                PathSvg { path: "M -7 0 Q -3 -6 3 -12 Q 2 -5 7 0 Z" }
            }
            // Its wake: white lines spreading behind it.
            ShapePath {
                strokeColor: shark.pal.foam || "white"
                strokeWidth: 1.2
                fillColor: "transparent"
                PathSvg { path: "M -8 0.5 L -18 -1.5 M -8 1.5 L -17 4" }
            }
        }
    }

    // ---- the leap -----------------------------------------------------------------------------
    Item {
        visible: !!shark.info && shark.info.phase === "leap"
        readonly property point p: shark.info && shark.info.at ? shark.at(shark.info.at) : Qt.point(0, 0)
        readonly property real f: shark.info ? shark.info.f || 0 : 0
        x: p.x
        y: p.y - (shark.info ? shark.info.height || 0 : 0) * 55 * shark.k
        transform: Scale { xScale: shark.info && shark.info.toward < 0 ? -1 : 1 }

        Item {
            rotation: (parent.f - 0.5) * 70
            Shape {
                scale: shark.k * 1.25
                transformOrigin: Item.TopLeft
                preferredRendererType: shark.renderer
                ShapePath {
                    strokeColor: "transparent"
                    fillColor: shark.grey
                    PathSvg { path: "M -34 0 L -48 -15 L -42 0 L -48 13 Z" }
                }
                ShapePath {
                    strokeColor: "transparent"
                    fillColor: shark.grey
                    PathSvg { path: "M -36 0 Q -20 -12 8 -12 Q 28 -11 38 -3 L 25 -1 L 35 9 Q 18 12 0 10 Q -20 9 -36 0 Z" }
                }
                ShapePath {
                    strokeColor: "transparent"
                    fillColor: shark.greyDark
                    PathSvg { path: "M -4 -11 L 5 -26 L 12 -11 Z M 2 6 L -6 16 L 9 8 Z" }
                }
                ShapePath {
                    strokeColor: "transparent"
                    fillColor: "#eef1f3"
                    PathSvg { path: "M -28 3 Q -10 10 6 9 Q 20 10 33 8 L 25 1 Q 8 5 -28 3 Z" }
                }
                ShapePath {
                    strokeColor: "transparent"
                    fillColor: "#5a1f24"
                    PathSvg { path: "M 25 -1 L 37 -3 L 35 8 Z" }
                }
                ShapePath {
                    strokeColor: "transparent"
                    fillColor: "white"
                    PathSvg { path: "M 28 -1.6 L 29 1 L 30.2 -1.9 Z M 31.5 -2.2 L 32.5 0.4 L 33.6 -2.5 Z M 28 3.4 L 29 1.2 L 30 4 Z M 31 5.2 L 32 2.6 L 33 6 Z" }
                }
                ShapePath {
                    strokeColor: "transparent"
                    fillColor: "#1c2026"
                    PathSvg { path: "M 19 -7.4 Q 20.5 -7.4 20.5 -6 Q 20.5 -4.6 19 -4.6 Q 17.5 -4.6 17.5 -6 Q 17.5 -7.4 19 -7.4 Z" }
                }
                ShapePath {
                    strokeColor: shark.greyDark
                    strokeWidth: 1.2
                    fillColor: "transparent"
                    PathSvg { path: "M 10 -5 Q 9 -1 10 3 M 7 -5 Q 6 -1 7 3" }
                }
            }
        }
    }

    // ---- splashes -----------------------------------------------------------------------------
    // Droplets thrown up where it bursts out and where it falls back.
    Repeater {
        model: 9
        delegate: Rectangle {
            required property int index
            readonly property bool on: !!shark.info && (shark.info.phase === "splash" || (shark.info.phase === "leap" && shark.info.f < 0.3))
            readonly property real f: !shark.info ? 0 : (shark.info.phase === "splash" ? Math.min(1, shark.info.f * 1.6) : shark.info.f / 0.3)
            readonly property real a: Math.PI * (0.1 + 0.8 * index / 8)
            readonly property point base: shark.info && shark.info.at
                ? shark.at(shark.info.phase === "leap" ? { u: shark.info.at.u, v: 1.12 } : shark.info.at) : Qt.point(0, 0)
            readonly property real r: (1.6 + (index % 3) * 0.8) * shark.k
            visible: on && f < 1
            x: base.x + Math.cos(a) * f * 26 * shark.k - r
            y: base.y - (Math.sin(a) * f * 34 - f * f * 30) * shark.k - r
            width: 2 * r
            height: 2 * r
            radius: r
            color: shark.pal.foam || "white"
            opacity: 1 - f
        }
    }

    // ---- the rod, flying away -----------------------------------------------------------------
    Item {
        visible: !!shark.lost && shark.lost.f < 1
        readonly property point from: shark.lost ? shark.at(shark.lost.from) : Qt.point(0, 0)
        readonly property point to: shark.lost ? shark.at(shark.lost.to) : Qt.point(0, 0)
        readonly property real f: shark.lost ? shark.lost.f : 0
        x: from.x + (to.x - from.x) * f
        y: from.y - 55 * shark.k + (to.y - from.y + 55 * shark.k) * f - Math.sin(Math.PI * f) * 45 * shark.k
        rotation: f * 900
        Rectangle {
            x: -16 * shark.k
            y: -0.8 * shark.k
            width: 32 * shark.k
            height: Math.max(1, 1.6 * shark.k)
            antialiasing: true
            color: shark.pal.trunkDark || "#6e4730"
        }
    }
}
