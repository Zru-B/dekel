import QtQuick
import QtQuick.Shapes

// A little red crab, drawn standing at its origin on the sand, `k` pixels per puppet unit
// (about 16 units across). `phase`: "walk" (scuttling, legs going), "sit", "claw" (one claw
// up), "pinch" (snapping), "dance" (claws up, bobbing), "peek" or "dive" (rising out of or
// sinking into its hole, `f` 0 to 1).
Item {
    id: crab

    property string phase: "sit"
    property real f: 1
    property real k: 1
    property real time: 0
    property color shell: "#d9573a"
    property color shade: "#a93f28"

    readonly property int renderer: Shape.CurveRenderer
    readonly property bool scuttling: phase === "walk"
    readonly property real step: scuttling ? Math.sin(time * 26) : 0
    // How far it is sunk into its hole (puppet units).
    readonly property real sunk: phase === "peek" ? 9 * (1 - f) : (phase === "dive" ? 9 * f : 0)
    readonly property real hop: phase === "dance" ? Math.abs(Math.sin(time * 9)) * 2 : 0
    readonly property real leftClaw: phase === "claw" || phase === "dance" ? (phase === "dance" ? Math.sin(time * 9) * 20 + 30 : 40)
                                                                            : (phase === "pinch" ? 25 + 25 * Math.abs(Math.sin(time * 20)) : 0)
    readonly property real rightClaw: phase === "dance" ? -Math.sin(time * 9) * 20 + 30 : 0

    // Only what is above the sand shows while it peeks out or dives in.
    Item {
        x: -12 * crab.k
        y: -20 * crab.k
        width: 24 * crab.k
        height: 20 * crab.k
        clip: crab.sunk > 0

        Shape {
            x: 12 * crab.k
            y: (20 + crab.sunk - crab.hop) * crab.k
            scale: crab.k
            transformOrigin: Item.TopLeft
            preferredRendererType: crab.renderer
            // Legs: three a side, scuttling in turn.
            ShapePath {
                strokeColor: crab.shade
                strokeWidth: 1.1
                fillColor: "transparent"
                PathSvg {
                    path: {
                        let d = ""
                        for (let i = 0; i < 3; i++) {
                            const s = (i % 2 ? 1 : -1) * crab.step * 1.3
                            d += ` M ${-4 - i} -3 L ${-8 - i * 1.5} ${-1.5 + s} L ${-9 - i * 1.5} ${0.5 + s}`
                            d += ` M ${4 + i} -3 L ${8 + i * 1.5} ${-1.5 - s} L ${9 + i * 1.5} ${0.5 - s}`
                        }
                        return d
                    }
                }
            }
            // Eyes on stalks.
            ShapePath {
                strokeColor: crab.shade
                strokeWidth: 0.9
                fillColor: "transparent"
                PathSvg { path: "M -2 -6 L -2.4 -9 M 2 -6 L 2.4 -9" }
            }
            ShapePath {
                strokeColor: "transparent"
                fillColor: "#1d1a1a"
                PathSvg { path: "M -3.4 -9.6 A 1 1 0 1 0 -1.4 -9.6 A 1 1 0 1 0 -3.4 -9.6 Z M 1.4 -9.6 A 1 1 0 1 0 3.4 -9.6 A 1 1 0 1 0 1.4 -9.6 Z" }
            }
            // The shell.
            ShapePath {
                strokeColor: "transparent"
                fillColor: crab.shell
                PathSvg { path: "M -7 -3 Q -7 -8.5 0 -8.5 Q 7 -8.5 7 -3 Q 7 -1 0 -1 Q -7 -1 -7 -3 Z" }
            }
            ShapePath {
                strokeColor: "transparent"
                fillColor: crab.shade
                PathSvg { path: "M -7 -3 Q -7 -1 0 -1 Q 7 -1 7 -3 Q 3 -2.4 0 -2.4 Q -3 -2.4 -7 -3 Z" }
            }
        }
        // Claws: an arm out to each side and a pincer, raised for a wave, a snap or a dance.
        Repeater {
            model: [-1, 1]
            delegate: Shape {
                id: claw
                required property var modelData
                readonly property real raise: modelData < 0 ? crab.leftClaw : crab.rightClaw
                x: 12 * crab.k + modelData * 6.5 * crab.k
                y: (20 + crab.sunk - crab.hop - 4.5) * crab.k
                scale: crab.k
                transformOrigin: Item.TopLeft
                preferredRendererType: crab.renderer
                transform: Rotation { angle: -claw.modelData * claw.raise }
                ShapePath {
                    strokeColor: crab.shade
                    strokeWidth: 1.3
                    fillColor: "transparent"
                    PathSvg { path: `M 0 0 L ${claw.modelData * 2.5} -2.5` }
                }
                ShapePath {
                    strokeColor: "transparent"
                    fillColor: crab.shell
                    PathSvg {
                        path: claw.modelData < 0
                            ? "M -2 -2.5 Q -6.5 -3 -6 -7 L -4.2 -5 L -3.4 -7.6 Q -0.8 -6 -2 -2.5 Z"
                            : "M 2 -2.5 Q 6.5 -3 6 -7 L 4.2 -5 L 3.4 -7.6 Q 0.8 -6 2 -2.5 Z"
                    }
                }
            }
        }
    }
}
