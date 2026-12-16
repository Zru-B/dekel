import QtQuick
import QtQuick.Shapes

// A rainbow arching over the sea, one foot coming down at `foot` (a point in the parent) on the
// beach, the arch rising towards the side `side` points away from; `radius` in pixels; `f` its
// strength (fading in and out).
Shape {
    id: bow

    property point foot: Qt.point(0, 0)
    property int side: 1
    property real radius: 300
    property real f: 1

    readonly property real band: Math.max(2, radius * 0.018)
    readonly property real cx: foot.x - side * radius

    opacity: 0.42 * f
    preferredRendererType: Shape.CurveRenderer

    ShapePath {
        strokeColor: "#e2493b"
        strokeWidth: bow.band
        fillColor: "transparent"
        PathAngleArc { centerX: bow.cx; centerY: bow.foot.y; radiusX: bow.radius - 0 * bow.band; radiusY: (bow.radius - 0 * bow.band) * 0.9; startAngle: 180; sweepAngle: 180 }
    }
    ShapePath {
        strokeColor: "#f28c28"
        strokeWidth: bow.band
        fillColor: "transparent"
        PathAngleArc { centerX: bow.cx; centerY: bow.foot.y; radiusX: bow.radius - 1 * bow.band; radiusY: (bow.radius - 1 * bow.band) * 0.9; startAngle: 180; sweepAngle: 180 }
    }
    ShapePath {
        strokeColor: "#f2c14e"
        strokeWidth: bow.band
        fillColor: "transparent"
        PathAngleArc { centerX: bow.cx; centerY: bow.foot.y; radiusX: bow.radius - 2 * bow.band; radiusY: (bow.radius - 2 * bow.band) * 0.9; startAngle: 180; sweepAngle: 180 }
    }
    ShapePath {
        strokeColor: "#5fb05a"
        strokeWidth: bow.band
        fillColor: "transparent"
        PathAngleArc { centerX: bow.cx; centerY: bow.foot.y; radiusX: bow.radius - 3 * bow.band; radiusY: (bow.radius - 3 * bow.band) * 0.9; startAngle: 180; sweepAngle: 180 }
    }
    ShapePath {
        strokeColor: "#3f7fb0"
        strokeWidth: bow.band
        fillColor: "transparent"
        PathAngleArc { centerX: bow.cx; centerY: bow.foot.y; radiusX: bow.radius - 4 * bow.band; radiusY: (bow.radius - 4 * bow.band) * 0.9; startAngle: 180; sweepAngle: 180 }
    }
    ShapePath {
        strokeColor: "#7b5ea7"
        strokeWidth: bow.band
        fillColor: "transparent"
        PathAngleArc { centerX: bow.cx; centerY: bow.foot.y; radiusX: bow.radius - 5 * bow.band; radiusY: (bow.radius - 5 * bow.band) * 0.9; startAngle: 180; sweepAngle: 180 }
    }
}
