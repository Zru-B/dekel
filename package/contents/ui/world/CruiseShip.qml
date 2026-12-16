import QtQuick
import QtQuick.Shapes
import "shapes.mjs" as Shapes

// The cruise ship: a white liner with a blue stripe, rows of portholes and a funnel. While it
// passes closest, camera flashes go off along its decks; now and then its horn puffs steam.
// Origin at the waterline, bow towards +x; `size` is its length in pixels.
Item {
    id: ship

    property real size: 160
    property real time: 0
    property real progress: 0
    property bool night: false

    readonly property real s: size / 100
    readonly property int renderer: Shape.CurveRenderer
    readonly property bool flashing: progress > 0.25 && progress < 0.75

    Shape {
        scale: ship.s
        transformOrigin: Item.TopLeft
        preferredRendererType: ship.renderer
        ShapePath { strokeColor: "transparent"; fillColor: "#f7f4ee"; PathSvg { path: "M -50 -8 L 46 -8 L 52 -14 L 50 -2 Q 47 4 40 5 L -44 5 Q -50 2 -50 -8 Z" } }
        ShapePath { strokeColor: "transparent"; fillColor: "#2f4f8f"; PathSvg { path: "M -49 -1 L 50 -1 Q 47 4 40 5 L -44 5 Q -49 2 -49 -1 Z" } }
        ShapePath { strokeColor: "transparent"; fillColor: "#eef1f4"; PathSvg { path: "M -40 -8 L -40 -17 L 30 -17 L 36 -8 Z M -30 -17 L -30 -24 L 18 -24 L 22 -17 Z" } }
        ShapePath { strokeColor: "transparent"; fillColor: "#e2493b"; PathSvg { path: "M -12 -24 L -12 -32 L -3 -32 L -2 -24 Z" } }
        ShapePath { strokeColor: "transparent"; fillColor: "#2a3346"; PathSvg { path: "M -12 -32 L -3 -32 L -3 -30 L -12 -30 Z" } }
    }

    Repeater {
        model: 24
        delegate: Rectangle {
            required property int index
            readonly property int row: Math.floor(index / 12)
            x: (-36 + (index % 12) * 6) * ship.s
            y: (-13 - row * 7) * ship.s
            width: Math.max(1, 2 * ship.s)
            height: Math.max(1, 2 * ship.s)
            radius: width / 2
            antialiasing: true
            color: ship.night ? "#ffd98a" : "#5b7fa8"
        }
    }

    Repeater {
        model: 6
        delegate: Shape {
            required property int index
            readonly property real cycle: ship.time * 1.7 + Shapes.hash(index * 7.3) * 10
            readonly property bool on: ship.flashing && (cycle % 1) < 0.12 && Shapes.hash(index + Math.floor(cycle)) > 0.45
            visible: on
            x: (-34 + Shapes.hash(index * 3.1 + Math.floor(cycle)) * 60) * ship.s
            y: (-20 - Shapes.hash(index * 5.7) * 6) * ship.s
            scale: ship.s * 1.4
            preferredRendererType: ship.renderer
            ShapePath {
                strokeColor: "transparent"
                fillColor: "white"
                PathSvg { path: Shapes.sparklePath(3) }
            }
        }
    }

    Repeater {
        model: 3
        delegate: Rectangle {
            required property int index
            readonly property real life: (ship.time / 7 + index / 3) % 1
            visible: life < 0.35
            readonly property real r: (2 + life * 10) * ship.s
            x: (-7 - life * 18) * ship.s - r
            y: (-34 - life * 22) * ship.s - r
            width: 2 * r
            height: 2 * r
            radius: r
            antialiasing: true
            color: "white"
            opacity: 0.8 * (1 - life / 0.35)
        }
    }

    // Passengers crowding the top deck while it passes closest, waving their arms.
    Repeater {
        model: ship.flashing && !ship.night ? 9 : 0
        delegate: Item {
            required property int index
            readonly property real wave: Math.sin(ship.time * (6 + index % 3) + index * 1.9)
            readonly property color shirt: ["#e2493b", "#f2c14e", "#3f7fb0", "#7fbf6a", "#e86f9a"][index % 5]
            x: (-26 + index * 5) * ship.s
            y: -24 * ship.s
            Rectangle {
                x: -Math.max(1, 0.9 * ship.s); y: -Math.max(2, 3.2 * ship.s)
                width: Math.max(1, 1.8 * ship.s); height: Math.max(2, 3.2 * ship.s)
                antialiasing: true
                color: parent.shirt
            }
            Rectangle {
                x: -Math.max(1, 0.8 * ship.s); y: -Math.max(3, 4.8 * ship.s)
                width: Math.max(1, 1.6 * ship.s); height: width
                radius: width / 2
                antialiasing: true
                color: "#e8b48a"
            }
            Rectangle {
                visible: parent.wave > -0.2
                x: (parent.wave > 0.4 ? 0.6 : -1.6) * ship.s
                y: -Math.max(4, 6.4 * ship.s)
                width: Math.max(1, 0.7 * ship.s); height: Math.max(1, 2.4 * ship.s)
                antialiasing: true
                color: "#e8b48a"
            }
        }
    }
}
