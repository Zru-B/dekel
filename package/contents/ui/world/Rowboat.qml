import QtQuick
import QtQuick.Shapes

// A rowboat at its origin on the water, bow towards +x, `k` pixels per puppet unit, with whoever
// sits in it (`seated`: "pirate", "sailor" or "islander", drawn head and shoulders) and its oars
// going while `rowing`; `cargo` piles planks in the stern.
Item {
    id: boat

    property var seated: []
    property bool rowing: false
    property bool cargo: false
    property bool parcel: false
    property real k: 1
    property real time: 0

    readonly property real stroke: rowing ? Math.sin(time * 3.2) : 0

    component Rower: Item {
        id: rower
        property string who: "pirate"
        property real at: 0
        x: at * boat.k
        Shape {
            scale: boat.k
            transformOrigin: Item.TopLeft
            preferredRendererType: Shape.CurveRenderer
            // Shoulders in the shirt, head, beard and hat.
            ShapePath {
                strokeColor: "transparent"
                fillColor: ({ pirate: "#1d1d22", sailor: "#f7f7f2", courier: "#d8352d" })[rower.who] || "#2f4f8f"
                PathSvg { path: "M -7 -10 Q -7 -18 0 -18 Q 7 -18 7 -10 Z" }
            }
            ShapePath {
                strokeColor: "transparent"
                fillColor: "#e8b48a"
                PathSvg { path: "M -4.5 -22 A 4.5 4.8 0 1 0 4.5 -22 A 4.5 4.8 0 1 0 -4.5 -22 Z" }
            }
            ShapePath {
                strokeColor: "transparent"
                fillColor: rower.who === "sailor" || rower.who === "courier" ? "transparent" : "#4a3020"
                PathSvg { path: "M -4.5 -21 Q 0 -14 4.5 -21 Q 3 -17.5 0 -17 Q -3 -17.5 -4.5 -21 Z" }
            }
            ShapePath {
                strokeColor: "transparent"
                fillColor: ({ pirate: "#1d1d22", sailor: "#f7f7f2", islander: "#e9a23b", courier: "#d8352d" })[rower.who] || "#e9a23b"
                PathSvg {
                    path: rower.who === "pirate" ? "M -8 -25 Q -6 -31 -3 -29.5 Q 0 -33 3 -29.5 Q 6 -31 8 -25 Q 0 -27 -8 -25 Z"
                        : (rower.who === "sailor" ? "M -5 -25.5 Q -5 -30 0 -30 Q 5 -30 5 -25.5 Z"
                        : (rower.who === "courier" ? "M -5 -25.5 Q -5 -30 0 -30 Q 5 -30 5 -25.5 Z M 4 -26.5 L 10 -25.5 L 4 -24.8 Z" : "M -8 -25 Q 0 -27 8 -25 L 7 -24 Q 0 -25.6 -7 -24 Z M -5 -25.5 Q -5 -30 0 -30 Q 5 -30 5 -25.5 Z"))
                }
            }
        }
    }

    // Oars, sweeping.
    Shape {
        scale: boat.k
        transformOrigin: Item.TopLeft
        visible: boat.seated.length > 0
        preferredRendererType: Shape.CurveRenderer
        ShapePath {
            strokeColor: "#a0744a"
            strokeWidth: 1.4
            fillColor: "transparent"
            PathSvg { path: `M ${-4 + boat.stroke * 2} -12 L ${-14 - boat.stroke * 8} 4 M ${4 + boat.stroke * 2} -12 L ${14 - boat.stroke * 8} 5` }
        }
    }
    Repeater {
        model: boat.seated
        delegate: Rower {
            required property var modelData
            required property int index
            who: modelData
            at: boat.seated.length === 1 ? 0 : (index === 0 ? 8 : -9)
        }
    }
    Shape {
        scale: boat.k
        transformOrigin: Item.TopLeft
        preferredRendererType: Shape.CurveRenderer
        // A flat square box in the bow.
        ShapePath {
            strokeColor: "transparent"
            fillColor: boat.parcel ? "#f4efe0" : "transparent"
            PathSvg { path: "M 10 -14 L 22 -14 L 22 -10 L 10 -10 Z" }
        }
        ShapePath {
            strokeColor: "transparent"
            fillColor: boat.parcel ? "#d8352d" : "transparent"
            PathSvg { path: "M 10 -12.6 L 22 -12.6 L 22 -11.6 L 10 -11.6 Z" }
        }
        // Planks in the stern.
        ShapePath {
            strokeColor: "transparent"
            fillColor: boat.cargo ? "#b98a55" : "transparent"
            PathSvg { path: "M -22 -12 L -6 -15 L -5 -12.5 L -21 -9.5 Z M -21 -9.5 L -5 -12 L -4 -9.5 L -20 -7 Z" }
        }
        ShapePath {
            strokeColor: "transparent"
            fillColor: "#8a5a35"
            PathSvg { path: "M -24 -10 L 24 -10 L 28 -14 Q 26 0 18 1 L -18 1 Q -24 -2 -24 -10 Z" }
        }
        ShapePath {
            strokeColor: "transparent"
            fillColor: "#6b4428"
            PathSvg { path: "M -23 -6 L 25 -6 L 24 -3.5 L -22 -3.5 Z" }
        }
    }
}
