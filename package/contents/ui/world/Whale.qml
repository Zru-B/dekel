import QtQuick
import QtQuick.Shapes

// A whale surfacing far out: its back rolls up out of the water and over (`roll` 0 to 1), with a
// spout of spray first (`spout` 0 to 1, or -1) and its tail flukes lifting as it dives. At its
// origin on the water, `k` pixels per unit, heading `dir`.
Item {
    id: whale

    property real roll: 0
    property real spout: -1
    property real k: 1
    property real dir: 1
    property color foam: "white"

    readonly property real up: Math.max(0, Math.sin(Math.PI * Math.min(1, roll / 0.75)))
    readonly property real flukes: roll > 0.7 ? Math.sin(Math.PI * (roll - 0.7) / 0.3) : 0

    Item {
        transform: Scale { xScale: whale.dir < 0 ? -1 : 1 }
        // Everything below the waterline is cut off.
        Item {
            x: -40 * whale.k
            y: -30 * whale.k
            width: 80 * whale.k
            height: 30 * whale.k
            clip: true
            Shape {
                x: 40 * whale.k
                y: 30 * whale.k
                scale: whale.k
                transformOrigin: Item.TopLeft
                preferredRendererType: Shape.CurveRenderer
                ShapePath {
                    strokeColor: "transparent"
                    fillColor: "#3d4d63"
                    PathSvg {
                        path: {
                            const h = 7 * whale.up, shift = (whale.roll - 0.4) * 24
                            return `M ${-20 + shift} 1 Q ${-6 + shift} ${-h * 1.6} ${12 + shift} ${-h * 0.6} L ${15 + shift} ${-h - 2.5 * whale.up} L ${16 + shift} ${-h * 0.4} Q ${20 + shift} 0 ${22 + shift} 1 Z`
                        }
                    }
                }
                ShapePath {
                    strokeColor: "transparent"
                    fillColor: whale.flukes > 0 ? "#3d4d63" : "transparent"
                    PathSvg {
                        path: {
                            const f = whale.flukes * 14
                            return `M 18 1 L 19 ${-f * 0.7} Q 12 ${-f - 2} 9 ${-f - 1} Q 16 ${-f * 0.8} 19.5 ${-f * 0.75} Q 23 ${-f * 0.8} 30 ${-f - 1} Q 27 ${-f - 2} 20 ${-f * 0.7} L 21 1 Z`
                        }
                    }
                }
            }
        }
        // The spout: a fan of spray rising and drifting.
        Repeater {
            model: whale.spout >= 0 ? 7 : 0
            delegate: Rectangle {
                required property int index
                readonly property real a: (index / 6 - 0.5) * 0.9
                readonly property real reach: (14 + 6 * Math.cos(a * 3)) * Math.min(1, whale.spout * 2.5)
                readonly property real r: (1.4 + whale.spout * 1.6) * whale.k
                x: (-8 + Math.sin(a) * reach) * whale.k - r
                y: -(2 + Math.cos(a) * reach - whale.spout * whale.spout * 6) * whale.k - r
                width: 2 * r
                height: 2 * r
                radius: r
                color: whale.foam
                opacity: (1 - whale.spout) * 0.85
            }
        }
    }
}
