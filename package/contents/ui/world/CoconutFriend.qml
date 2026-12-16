import QtQuick
import QtQuick.Shapes

// His coconut friend: a coconut with a face carved into it (two round eyes, a lopsided grin)
// and a tuft of palm leaf for hair, sitting on a driftwood stump (`stump`), or in his hands
// while he carves it (`carved` 0 to 1 is how much of the face is done). It dozes at night
// (`sleepy`: eyes shut). At its origin (the foot of the stump), `k` pixels per puppet unit.
Shape {
    id: friend

    property real k: 1
    property bool stump: true
    property real carved: 1
    property bool sleepy: false
    property color wood: "#9a6a45"
    property color woodDark: "#6e4730"
    property color leaf: "#3f8f5a"
    property color husk: "#7d5233"
    property color huskDark: "#5f3d25"
    property color face: "#f1e3c4"
    // The ink round it (transparent for none), in its own units.
    property color ink: "transparent"
    property real inkWidth: 1

    readonly property real lift: stump ? 9 : 0

    scale: k
    transformOrigin: Item.TopLeft
    preferredRendererType: Shape.CurveRenderer

    ShapePath {
        strokeColor: friend.stump ? friend.ink : "transparent"
        strokeWidth: friend.inkWidth
        joinStyle: ShapePath.RoundJoin
        fillColor: friend.stump ? friend.wood : "transparent"
        PathSvg { path: "M -7 0 L -6.5 -9 Q 0 -11 6.5 -9 L 7 0 Q 0 2 -7 0 Z" }
    }
    ShapePath {
        strokeColor: "transparent"
        fillColor: friend.stump ? Qt.lighter(friend.wood, 1.25) : "transparent"
        PathSvg { path: "M -6.5 -9 Q 0 -11 6.5 -9 Q 0 -7.4 -6.5 -9 Z" }
    }
    // The coconut.
    ShapePath {
        strokeColor: friend.ink
        strokeWidth: friend.inkWidth
        joinStyle: ShapePath.RoundJoin
        fillColor: friend.husk
        PathSvg { path: `M -7 ${-7 - friend.lift} Q -7.5 ${-16 - friend.lift} 0 ${-16.5 - friend.lift} Q 7.5 ${-16 - friend.lift} 7 ${-7 - friend.lift} Q 6 ${-1 - friend.lift} 0 ${-1 - friend.lift} Q -6 ${-1 - friend.lift} -7 ${-7 - friend.lift} Z` }
    }
    ShapePath {
        strokeColor: "transparent"
        fillColor: friend.huskDark
        PathSvg { path: `M 2 ${-15.5 - friend.lift} Q 6.8 ${-13 - friend.lift} 6.4 ${-6 - friend.lift} Q 5 ${-2 - friend.lift} 1 ${-1.4 - friend.lift} Q 5 ${-6 - friend.lift} 2 ${-15.5 - friend.lift} Z` }
    }
    // The carved face: pale where the husk is cut away.
    ShapePath {
        strokeColor: "transparent"
        fillColor: friend.carved > 0.3 ? friend.face : "transparent"
        PathSvg {
            path: friend.sleepy
                ? `M -4.4 ${-10.6 - friend.lift} L -1.6 ${-10.6 - friend.lift} L -1.6 ${-9.8 - friend.lift} L -4.4 ${-9.8 - friend.lift} Z M 1.6 ${-10.6 - friend.lift} L 4.4 ${-10.6 - friend.lift} L 4.4 ${-9.8 - friend.lift} L 1.6 ${-9.8 - friend.lift} Z`
                : `M -4.4 ${-10.5 - friend.lift} A 1.4 1.6 0 1 0 -1.6 ${-10.5 - friend.lift} A 1.4 1.6 0 1 0 -4.4 ${-10.5 - friend.lift} Z M 1.6 ${-10.5 - friend.lift} A 1.4 1.6 0 1 0 4.4 ${-10.5 - friend.lift} A 1.4 1.6 0 1 0 1.6 ${-10.5 - friend.lift} Z`
        }
    }
    ShapePath {
        strokeColor: friend.carved > 0.7 ? "#f1e3c4" : "transparent"
        strokeWidth: 1.1
        fillColor: "transparent"
        capStyle: ShapePath.RoundCap
        PathSvg { path: `M -3.6 ${-6.4 - friend.lift} Q 0 ${-3.6 - friend.lift} 4 ${-6.8 - friend.lift}` }
    }
    // A tuft of palm leaf for hair.
    ShapePath {
        strokeColor: "transparent"
        fillColor: friend.carved > 0.9 ? friend.leaf : "transparent"
        PathSvg { path: `M 0 ${-16 - friend.lift} Q -6 ${-22 - friend.lift} -9 ${-18 - friend.lift} Q -4 ${-19 - friend.lift} 0 ${-16 - friend.lift} Z M 0 ${-16 - friend.lift} Q 5 ${-23 - friend.lift} 9 ${-19.5 - friend.lift} Q 4 ${-19.5 - friend.lift} 0 ${-16 - friend.lift} Z M 0 ${-16 - friend.lift} Q 1 ${-23 - friend.lift} 3 ${-24 - friend.lift} Q 1.5 ${-20 - friend.lift} 0 ${-16 - friend.lift} Z` }
    }
}
