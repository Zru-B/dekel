import QtQuick
import QtQuick.Shapes

// A visitor from somewhere else (docs/SPOILERS.md): a little silver saucer with a dome and
// blinking lights, and while `beam` a cone of pale light down to `target` (a point in the
// parent). `carry` draws a coconut riding the beam up (`lift` 0 to 1) when there is no friend to
// take a look at. At its origin (the middle of the saucer), `k` pixels per unit.
Item {
    id: saucer

    property real k: 1
    property real time: 0
    property bool beam: false
    property point target: Qt.point(0, 100)
    property bool carry: false
    property real lift: 0

    readonly property real blink: Math.floor(time * 4)

    Shape {
        visible: saucer.beam
        preferredRendererType: Shape.CurveRenderer
        ShapePath {
            strokeColor: "transparent"
            fillGradient: LinearGradient {
                x1: 0; y1: 0
                x2: 0; y2: saucer.target.y
                GradientStop { position: 0; color: Qt.rgba(0.85, 1, 0.75, 0.55) }
                GradientStop { position: 1; color: Qt.rgba(0.85, 1, 0.75, 0.15) }
            }
            PathSvg { path: `M ${-6 * saucer.k} 0 L ${6 * saucer.k} 0 L ${saucer.target.x + 26 * saucer.k} ${saucer.target.y} L ${saucer.target.x - 26 * saucer.k} ${saucer.target.y} Z` }
        }
    }
    Rectangle {
        visible: saucer.carry && saucer.lift > 0
        readonly property real r: 5 * saucer.k
        x: saucer.target.x * (1 - saucer.lift) - r
        y: saucer.target.y * (1 - saucer.lift) + 6 * saucer.k * saucer.lift - r
        width: 2 * r
        height: 2 * r
        radius: r
        color: "#7d5233"
    }
    Shape {
        scale: saucer.k
        transformOrigin: Item.TopLeft
        preferredRendererType: Shape.CurveRenderer
        ShapePath {
            strokeColor: "transparent"
            fillColor: "#bfe6ff"
            PathSvg { path: "M -9 -3 Q -9 -12 0 -12 Q 9 -12 9 -3 Z" }
        }
        ShapePath {
            strokeColor: "transparent"
            fillColor: "#9aa4ad"
            PathSvg { path: "M -26 0 Q -20 -6 0 -6 Q 20 -6 26 0 Q 20 5 0 5 Q -20 5 -26 0 Z" }
        }
        ShapePath {
            strokeColor: "transparent"
            fillColor: "#6f7a85"
            PathSvg { path: "M -26 0 Q 0 3 26 0 Q 20 5 0 5 Q -20 5 -26 0 Z" }
        }
    }
    Repeater {
        model: 5
        delegate: Rectangle {
            required property int index
            readonly property real r: 1.5 * Math.max(1, saucer.k)
            x: (-16 + index * 8) * saucer.k - r
            y: 1 * saucer.k - r
            width: 2 * r
            height: 2 * r
            radius: r
            color: ["#ff5e5e", "#ffd75e", "#7dff9a", "#7fe0ff", "#e87aa6"][(index + saucer.blink) % 5]
        }
    }
}
