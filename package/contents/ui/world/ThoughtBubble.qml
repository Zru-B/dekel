import QtQuick
import QtQuick.Shapes

// A wordless thought bubble: an icon in a cloud, with two trailing dots towards his head.
// Positioned by its bottom-left tail dot (bottom-right with `tailRight`, for a bubble that
// stands to the left of whoever thinks it); `unit` is pixels per bubble unit (the bubble is
// 16 x 13 units).
Item {
    id: bubble

    property var info: null
    property real unit: 2
    property color paper: "#fbfaf6"
    property color ink: "#2a3346"
    property bool tailRight: false

    readonly property string icon: info ? info.icon : ""
    readonly property real pop: info ? Math.min(1, info.age * 5) : 0

    visible: info !== null
    width: 16 * unit
    height: 13 * unit
    transformOrigin: tailRight ? Item.BottomRight : Item.BottomLeft
    scale: 0.6 + 0.4 * pop
    opacity: pop

    component Dot: Rectangle {
        antialiasing: true
        color: bubble.paper
        radius: width / 2
    }

    Dot { x: bubble.tailRight ? bubble.width - 0.1 * bubble.unit : -1.5 * bubble.unit; y: bubble.height + 2.2 * bubble.unit; width: 1.6 * bubble.unit; height: width }
    Dot { x: bubble.tailRight ? bubble.width - 2.8 * bubble.unit : 0.4 * bubble.unit; y: bubble.height + 0.2 * bubble.unit; width: 2.4 * bubble.unit; height: width }
    Rectangle {
        anchors.fill: parent
        radius: 5 * bubble.unit
        antialiasing: true
        color: bubble.paper
    }

    Item {
        x: 3 * bubble.unit
        y: 2 * bubble.unit
        width: 10 * bubble.unit
        height: 9 * bubble.unit

        Text {
            visible: ["question", "exclaim", "zzz", "grawlix", "no", "sos", "hi"].includes(bubble.icon)
            anchors.centerIn: parent
            text: ({ question: "?", exclaim: "!", zzz: "z z", grawlix: "#@!", no: "NO", sos: "SOS", hi: "Hi!" })[bubble.icon] || ""
            color: bubble.icon === "no" || bubble.icon === "sos" ? "#c8362d" : bubble.ink
            font.pixelSize: (["zzz", "grawlix", "no", "sos", "hi"].includes(bubble.icon) ? 6 : 9) * bubble.unit
            font.bold: true
            renderType: Text.QtRendering
            antialiasing: true
        }

        Row {
            visible: bubble.icon === "sigh"
            anchors.centerIn: parent
            spacing: 1.5 * bubble.unit
            Repeater {
                model: 3
                delegate: Rectangle {
                    width: Math.max(1, Math.round(1.6 * bubble.unit))
                    height: width
                    radius: width / 2
                    color: bubble.ink
                }
            }
        }

        Shape {
            visible: !["question", "exclaim", "sigh", "zzz", "grawlix", "no", "sos", "hi"].includes(bubble.icon)
            scale: bubble.unit
            transformOrigin: Item.TopLeft
            preferredRendererType: Shape.CurveRenderer
            ShapePath {
                strokeColor: "transparent"
                fillColor: ({ fish: "#3d8fc4", ship: "#2f4f8f", plane: "#c9483b", heart: "#e2493b", coconut: "#7d5233", letter: "#e9d9b8", stars: "#f2c14e", sun: "#f2b33d", music: "#7b5ea7", pizza: "#f2c14e", camera: "#2a3346" })[bubble.icon] || bubble.ink
                PathSvg {
                    path: ({
                        fish: "M 1 4.5 Q 4 1 7.5 3.5 L 10 1.5 L 9.5 4.5 L 10 7.5 L 7.5 5.5 Q 4 8 1 4.5 Z",
                        ship: "M 0.5 5 L 9.5 5 L 8 8 L 2 8 Z M 3 3 L 7 3 L 7 5 L 3 5 Z M 4.5 0.5 L 6 0.5 L 6 3 L 4.5 3 Z",
                        // A little aeroplane, side on, nose to the right: body, tail fin, the near wing.
                        plane: "M 0.7 4.4 Q 0.9 3.5 2 3.5 L 7.4 3.5 Q 9.5 3.8 9.5 4.8 Q 9.3 5.9 7.2 6 L 2.6 6 Q 1 5.7 0.7 4.4 Z M 1 3.7 L 0.5 1.3 L 2 1.3 L 3.5 3.6 Z M 4.2 4.9 L 6.6 4.9 L 5 8.6 L 3.3 8.6 Z",
                        heart: "M 5 8.5 L 1.2 4.5 Q -0.5 1.5 2.5 1 Q 4.2 0.9 5 2.6 Q 5.8 0.9 7.5 1 Q 10.5 1.5 8.8 4.5 Z",
                        coconut: "M 5 0.8 C 8 0.8 9.5 3 9.5 4.8 C 9.5 7 7.5 8.6 5 8.6 C 2.5 8.6 0.5 7 0.5 4.8 C 0.5 3 2 0.8 5 0.8 Z",
                        letter: "M 0.5 1.5 L 9.5 1.5 L 9.5 7.5 L 0.5 7.5 Z",
                        sun: "M 5 2.4 C 6.5 2.4 7.6 3.5 7.6 5 C 7.6 6.5 6.5 7.6 5 7.6 C 3.5 7.6 2.4 6.5 2.4 5 C 2.4 3.5 3.5 2.4 5 2.4 Z M 4.5 0 L 5.5 0 L 5.5 1.5 L 4.5 1.5 Z M 4.5 8.5 L 5.5 8.5 L 5.5 10 L 4.5 10 Z M 0 4.5 L 1.5 4.5 L 1.5 5.5 L 0 5.5 Z M 8.5 4.5 L 10 4.5 L 10 5.5 L 8.5 5.5 Z M 1.4 2.1 L 2.1 1.4 L 3.1 2.4 L 2.4 3.1 Z M 7.9 1.4 L 8.6 2.1 L 7.6 3.1 L 6.9 2.4 Z M 1.4 7.9 L 2.4 6.9 L 3.1 7.6 L 2.1 8.6 Z M 8.6 7.9 L 7.9 8.6 L 6.9 7.6 L 7.6 6.9 Z",
                        music: "M 3.4 1.2 L 9 0 L 9 6.6 Q 9 8.4 7.2 8.4 Q 5.8 8.4 5.8 7.2 Q 5.8 6 7.4 6 Q 7.7 6 8 6.1 L 8 2.2 L 4.4 3 L 4.4 7.8 Q 4.4 9.6 2.6 9.6 Q 1.2 9.6 1.2 8.4 Q 1.2 7.2 2.8 7.2 Q 3.1 7.2 3.4 7.3 Z",
                        pizza: "M 0.8 1.6 Q 5 -0.4 9.2 1.6 L 5 9.6 Z",
                        camera: "M 0.5 3 L 3 3 L 3.8 1.6 L 6.2 1.6 L 7 3 L 9.5 3 L 9.5 8.5 L 0.5 8.5 Z",
                        stars: "M 2.5 0.5 L 3.1 2.4 L 5 3 L 3.1 3.6 L 2.5 5.5 L 1.9 3.6 L 0 3 L 1.9 2.4 Z M 7.5 3.5 L 8.1 5.4 L 10 6 L 8.1 6.6 L 7.5 8.5 L 6.9 6.6 L 5 6 L 6.9 5.4 Z",
                    })[bubble.icon] || ""
                }
            }
            ShapePath {
                strokeColor: bubble.icon === "letter" ? "#8a6a3a" : "transparent"
                strokeWidth: 0.7
                fillColor: bubble.icon === "fish" ? "#0d2a3d" : (bubble.icon === "plane" ? "#d7ecf7" : "transparent")
                PathSvg { path: bubble.icon === "letter" ? "M 0.5 1.5 L 5 5 L 9.5 1.5" : (bubble.icon === "fish" ? "M 3 3.6 L 3.8 3.6 L 3.8 4.4 L 3 4.4 Z"
                                : (bubble.icon === "plane" ? "M 6.5 3.9 L 8 3.9 Q 8.7 4.1 8.9 4.7 L 6.5 4.7 Z" : "")) }
            }
            // A pizza slice: crust along the top, pepperoni.
            ShapePath {
                strokeColor: "transparent"
                fillColor: bubble.icon === "pizza" ? "#c8362d" : (bubble.icon === "camera" ? "#9fd6f0" : "transparent")
                PathSvg { path: bubble.icon === "pizza" ? "M 3.4 3.6 A 1 1 0 1 0 5.4 3.6 A 1 1 0 1 0 3.4 3.6 Z M 5.6 5.4 A 0.9 0.9 0 1 0 7.4 5.4 A 0.9 0.9 0 1 0 5.6 5.4 Z M 4 6.6 A 0.8 0.8 0 1 0 5.6 6.6 A 0.8 0.8 0 1 0 4 6.6 Z"
                                : (bubble.icon === "camera" ? "M 3.2 5.7 A 1.8 1.8 0 1 0 6.8 5.7 A 1.8 1.8 0 1 0 3.2 5.7 Z M 7.6 3.8 L 8.8 3.8 L 8.8 4.6 L 7.6 4.6 Z" : "") }
            }
            ShapePath {
                strokeColor: bubble.icon === "pizza" ? "#b9772f" : "transparent"
                strokeWidth: 1.1
                fillColor: "transparent"
                capStyle: ShapePath.RoundCap
                PathSvg { path: bubble.icon === "pizza" ? "M 0.8 1.6 Q 5 -0.4 9.2 1.6" : "" }
            }
        }
    }
}
