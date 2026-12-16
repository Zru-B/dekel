import QtQuick
import QtQuick.Shapes

// A sailing ship at anchor or under sail, at its origin on the waterline, bow towards +x, `size`
// its length in pixels: the pirates' (dark hull, patched sails, a black flag) or, for the rare
// rescue, a white one with a blue stripe and a red ensign.
Shape {
    id: ship

    property string kind: "pirate"
    property real size: 120
    property real time: 0
    property bool furled: false

    readonly property bool pirate: kind === "pirate"
    readonly property real bob: Math.sin(time * 1.1) * 0.8

    scale: size / 100
    transformOrigin: Item.TopLeft
    preferredRendererType: Shape.CurveRenderer

    // Hull.
    ShapePath {
        strokeColor: "transparent"
        fillColor: ship.pirate ? "#3b2a22" : "#f4f1e8"
        PathSvg { path: `M -48 ${-12 + ship.bob} L 44 ${-14 + ship.bob} L 52 ${-20 + ship.bob} Q 46 ${2 + ship.bob} 36 ${3 + ship.bob} L -40 ${3 + ship.bob} Q -48 ${-2 + ship.bob} -48 ${-12 + ship.bob} Z` }
    }
    ShapePath {
        strokeColor: "transparent"
        fillColor: ship.pirate ? "#6b4a32" : "#2f4f8f"
        PathSvg { path: `M -47 ${-7 + ship.bob} L 47 ${-9 + ship.bob} L 46 ${-6 + ship.bob} L -46 ${-4 + ship.bob} Z` }
    }
    // Masts.
    ShapePath {
        strokeColor: ship.pirate ? "#2a1d14" : "#8a8f99"
        strokeWidth: 1.8
        fillColor: "transparent"
        PathSvg { path: `M -14 ${-12 + ship.bob} L -14 ${-78 + ship.bob} M 16 ${-13 + ship.bob} L 16 ${-66 + ship.bob} M 44 ${-14 + ship.bob} L 64 ${-30 + ship.bob}` }
    }
    // Sails, billowing (or furled at anchor).
    ShapePath {
        strokeColor: "transparent"
        fillColor: ship.pirate ? "#d8ccb0" : "#fbfaf6"
        PathSvg {
            path: ship.furled
                ? `M -26 ${-70 + ship.bob} L -2 ${-70 + ship.bob} L -2 ${-67 + ship.bob} L -26 ${-67 + ship.bob} Z M 6 ${-58 + ship.bob} L 26 ${-58 + ship.bob} L 26 ${-55 + ship.bob} L 6 ${-55 + ship.bob} Z`
                : `M -28 ${-72 + ship.bob} Q -14 ${-76 + ship.bob} 0 ${-72 + ship.bob} Q 4 ${-50 + ship.bob} 0 ${-26 + ship.bob} Q -14 ${-30 + ship.bob} -28 ${-26 + ship.bob} Q -24 ${-50 + ship.bob} -28 ${-72 + ship.bob} Z`
                  + ` M 4 ${-60 + ship.bob} Q 16 ${-63 + ship.bob} 28 ${-60 + ship.bob} Q 31 ${-42 + ship.bob} 28 ${-24 + ship.bob} Q 16 ${-27 + ship.bob} 4 ${-24 + ship.bob} Q 7 ${-42 + ship.bob} 4 ${-60 + ship.bob} Z`
        }
    }
    // A patch on the pirates' sail.
    ShapePath {
        strokeColor: "transparent"
        fillColor: ship.pirate && !ship.furled ? "#b9a882" : "transparent"
        PathSvg { path: `M 10 ${-50 + ship.bob} L 18 ${-50 + ship.bob} L 18 ${-43 + ship.bob} L 10 ${-43 + ship.bob} Z` }
    }
    // The flag at the masthead, flapping: black with a white skull, or a red ensign.
    ShapePath {
        strokeColor: "transparent"
        fillColor: ship.pirate ? "#141414" : "#c8362d"
        PathSvg {
            readonly property real f: Math.sin(ship.time * 5) * 1.5
            path: `M -14 ${-78 + ship.bob} L 2 ${-77 + ship.bob + f} L 2 ${-68 + ship.bob + f} L -14 ${-69 + ship.bob} Z`
        }
    }
    ShapePath {
        strokeColor: "transparent"
        fillColor: ship.pirate ? "#f4f1e8" : "transparent"
        PathSvg { path: `M -8 ${-75.5 + ship.bob} A 2.4 2.2 0 1 0 -3.2 ${-75.5 + ship.bob} A 2.4 2.2 0 1 0 -8 ${-75.5 + ship.bob} Z M -9 ${-71.5 + ship.bob} L -2 ${-71.5 + ship.bob} L -2 ${-70.5 + ship.bob} L -9 ${-70.5 + ship.bob} Z` }
    }
}
