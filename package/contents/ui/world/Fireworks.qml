import QtQuick
import "shapes.mjs" as Shapes

// New Year's fireworks over the sea: from a few seconds before midnight until a few minutes
// after, a burst every second and a bit, each a ring of sparks that spreads, drops and fades.
// Placed by world fraction across the whole row of monitors (`toLocalX`), so screens share
// the show. `on` says it is that time; `clock` is epoch seconds.
Item {
    id: show

    property bool on: false
    property real clock: 0
    property real horizonY: height
    // The top of the open sky (below any panel along the top of the screen).
    property real skyTop: 0
    property var toLocalX: f => f * width
    property real unit: 1

    readonly property real period: 1.3
    readonly property int latest: Math.floor(clock / period)
    readonly property var colours: ["#ff5e5e", "#ffd75e", "#7fe0ff", "#b98cff", "#7dff9a", "#ffffff"]

    visible: on

    Repeater {
        model: show.on ? 3 : 0
        delegate: Item {
            id: burst
            required property int index
            readonly property int n: show.latest - index
            readonly property real age: show.clock - n * show.period
            readonly property real spread: (1 - Math.pow(1 - Math.min(1, age / 0.8), 2)) * 75 * show.unit
            readonly property real drop: age * age * 14 * show.unit
            readonly property real fade: Math.max(0, 1 - age / (show.period * 3))
            readonly property real fx: 0.1 + 0.8 * Shapes.hash(n * 3.71)
            readonly property color colour: show.colours[Math.floor(Shapes.hash(n * 9.1) * show.colours.length)]
            x: show.toLocalX(fx)
            y: show.skyTop + (show.horizonY - show.skyTop) * (0.12 + 0.3 * Shapes.hash(n * 5.3))

            // The flash as it bursts.
            Rectangle {
                visible: burst.age < 0.25
                readonly property real r: 9 * show.unit * (1 - burst.age * 2)
                x: -r
                y: -r
                width: 2 * r
                height: 2 * r
                radius: r
                color: "white"
                opacity: 0.9
            }
            Repeater {
                model: 24
                delegate: Rectangle {
                    required property int index
                    readonly property real angle: index / 24 * 2 * Math.PI
                    readonly property real r: 2.6 * show.unit
                    x: Math.round(Math.cos(angle) * burst.spread - r)
                    y: Math.round(Math.sin(angle) * burst.spread + burst.drop - r)
                    width: 2 * r
                    height: 2 * r
                    radius: r
                    color: burst.colour
                    opacity: burst.fade
                }
            }
        }
    }
}
