import QtQuick
import QtQuick.Shapes

// A small cargo ship far out on the horizon: a dark hull, stacked containers, a white bridge at
// the stern and a thin trail of smoke; lit windows at night. Origin at the waterline, bow
// towards +x; `size` is its length in pixels.
Shape {
    id: ship

    property real size: 60
    property bool night: false

    scale: size / 100
    transformOrigin: Item.TopLeft
    preferredRendererType: Shape.CurveRenderer

    ShapePath { strokeColor: "transparent"; fillColor: "#3a4150"; PathSvg { path: "M -50 -9 L 46 -9 L 52 -13 L 48 0 L -46 0 Z" } }
    ShapePath { strokeColor: "transparent"; fillColor: "#b8443a"; PathSvg { path: "M -47 -2 L 49 -2 L 48 0 L -46 0 Z" } }
    ShapePath { strokeColor: "transparent"; fillColor: "#d9573a"; PathSvg { path: "M -28 -15 L -12 -15 L -12 -9 L -28 -9 Z M 14 -15 L 26 -15 L 26 -9 L 14 -9 Z" } }
    ShapePath { strokeColor: "transparent"; fillColor: "#3f7fb0"; PathSvg { path: "M -12 -15 L 2 -15 L 2 -9 L -12 -9 Z M -24 -21 L -6 -21 L -6 -15 L -24 -15 Z M 26 -15 L 38 -15 L 38 -9 L 26 -9 Z" } }
    ShapePath { strokeColor: "transparent"; fillColor: "#f2c14e"; PathSvg { path: "M 2 -15 L 14 -15 L 14 -9 L 2 -9 Z M -6 -21 L 10 -21 L 10 -15 L -6 -15 Z" } }
    ShapePath { strokeColor: "transparent"; fillColor: "#eef1f4"; PathSvg { path: "M -46 -9 L -46 -24 L -34 -24 L -34 -9 Z" } }
    ShapePath { strokeColor: "transparent"; fillColor: "#2a3346"; PathSvg { path: "M -42 -30 L -38 -30 L -38 -24 L -42 -24 Z" } }
    ShapePath {
        strokeColor: "transparent"
        fillColor: ship.night ? "#ffd75e" : "#7fa3b8"
        PathSvg { path: "M -45 -21 L -35 -21 L -35 -19 L -45 -19 Z" }
    }
    ShapePath {
        strokeColor: "transparent"
        fillColor: Qt.rgba(0.85, 0.85, 0.85, ship.night ? 0.15 : 0.45)
        PathSvg { path: "M -42 -31 Q -52 -36 -62 -35 Q -72 -34 -80 -38 Q -70 -39 -62 -38 Q -52 -39 -40 -32 Z" }
    }
}
