import QtQuick
import QtQuick.Shapes

// His straw hat off his head: flying, afloat, in a gull's feet, up in the palm. Drawn about its
// origin (the middle of the brim's underside), `k` pixels per puppet unit, as on his head
// (actors/Islander.qml).
Item {
    id: hat

    property real k: 1
    property color straw: "#ecd08e"
    property color shade: "#cfa862"
    property color ink: "#3a2a20"
    property real inkWidth: 1
    property real tilt: 0

    rotation: tilt
    Shape {
        scale: hat.k
        transformOrigin: Item.TopLeft
        preferredRendererType: Shape.CurveRenderer
        ShapePath {
            strokeColor: hat.ink
            strokeWidth: hat.inkWidth / Math.max(0.01, hat.k)
            joinStyle: ShapePath.RoundJoin
            fillColor: hat.shade
            PathSvg { path: "M -17 -1.5 Q 0 -6 17 -1.5 Q 18 1 15 1 Q 0 -2.5 -15 1 Q -18 1 -17 -1.5 Z" }
        }
        ShapePath {
            strokeColor: hat.ink
            strokeWidth: hat.inkWidth / Math.max(0.01, hat.k)
            joinStyle: ShapePath.RoundJoin
            fillColor: hat.straw
            PathSvg { path: "M -11 -2 Q -11.5 -12 -6 -13 L 6 -13 Q 11.5 -12 11 -2 Q 0 -4.5 -11 -2 Z" }
        }
        ShapePath {
            strokeColor: "transparent"
            fillColor: "#8b4a2b"
            PathSvg { path: "M -11 -4.4 Q 0 -7 11 -4.4 L 11 -2 Q 0 -4.5 -11 -2 Z" }
        }
    }
}
