import QtQuick
import QtQuick.Shapes

// A dolphin leaping out of the water and back in, at its origin (where it breaks the surface), `k`
// pixels per unit (it is 40 units long: a look scales it to about 1.3 times his height, as a
// bottlenose is to a man, before distance), heading `dir` (1 right, -1 left); `f` 0 to 1 through
// the leap. A splash where it leaves the water and where it goes back in.
Item {
    id: dolphin

    property real f: 0
    property real k: 1
    property real dir: 1
    property color foam: "white"

    readonly property real span: 46
    readonly property real along: (f - 0.5) * span
    readonly property real rise: Math.sin(Math.PI * f) * 26
    // Nose up on the way out, down on the way back in.
    readonly property real pitch: -Math.cos(Math.PI * f) * 50

    Item {
        transform: Scale { xScale: dolphin.dir < 0 ? -1 : 1 }
        Shape {
            x: dolphin.along * dolphin.k
            y: -dolphin.rise * dolphin.k
            scale: dolphin.k
            rotation: dolphin.pitch
            transformOrigin: Item.TopLeft
            visible: dolphin.f > 0.04 && dolphin.f < 0.96
            preferredRendererType: Shape.CurveRenderer
            ShapePath {
                strokeColor: "transparent"
                fillColor: "#6f8fa8"
                PathSvg { path: "M -16 0 Q -10 -6 2 -6 Q 10 -6 15 -2 L 19 -1 L 15 0.5 Q 8 4 -2 3.5 Q -10 3 -16 0 Z M -16 0 L -21 -4 L -19 0 L -21 4 Z M -1 -5.5 Q 2 -11 5 -10 Q 4 -7 5 -5.5 Z" }
            }
            ShapePath {
                strokeColor: "transparent"
                fillColor: "#c9d8e2"
                PathSvg { path: "M -8 1.5 Q 2 4 12 0.5 Q 8 3.5 -2 3.6 Q -6 3.2 -8 1.5 Z" }
            }
            ShapePath {
                strokeColor: "transparent"
                fillColor: "#1d2a33"
                PathSvg { path: "M 9.5 -3 A 0.7 0.7 0 1 0 10.9 -3 A 0.7 0.7 0 1 0 9.5 -3 Z" }
            }
        }
        // Splashes where it breaks the surface.
        Repeater {
            model: [0, 1]
            delegate: Repeater {
                id: splash
                required property int modelData
                readonly property real age: modelData === 0 ? dolphin.f : dolphin.f - 0.85
                model: age >= 0 && age < 0.35 ? 6 : 0
                delegate: Rectangle {
                    required property int index
                    readonly property real g: splash.age / 0.35
                    readonly property real a: Math.PI * (0.15 + 0.7 * index / 5)
                    readonly property real r: (1 + index % 2) * dolphin.k
                    x: (splash.modelData === 0 ? -dolphin.span / 2 : dolphin.span / 2) * dolphin.k + Math.cos(a) * g * 10 * dolphin.k - r
                    y: -(Math.sin(a) * g * 14 - g * g * 10) * dolphin.k - r
                    width: 2 * r
                    height: 2 * r
                    radius: r
                    color: dolphin.foam
                    opacity: 1 - g
                }
            }
        }
    }
}
