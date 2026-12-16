import QtQuick
import QtQuick.Shapes

// Things that wash up or fall from the sky, drawn at their origin (the bottom middle), `k` pixels
// per puppet unit: a lifebuoy ("ring"), a beach ball, a deck chair (folded while carried, open
// when `open`), a rubber duck, a flip-flop, a book, a coconut, a wooden crate (its lid off when
// `open`), a pair of scissors (blades apart when `open`), a phone and a map. Shared by the
// bottles' drift at sea (SeaBottle.qml), the things he holds and the things on the sand
// (Props.qml).
Shape {
    id: thing

    property string kind: "ball"
    property real k: 1
    property bool open: false

    // A ring sector between radii r0 and r1 from angle a to b (degrees), round (0, cy).
    function sector(cy, r0, r1, a, b) {
        const p = (r, d) => `${(r * Math.cos(d * Math.PI / 180)).toFixed(2)} ${(cy + r * Math.sin(d * Math.PI / 180)).toFixed(2)}`
        return `M ${p(r1, a)} A ${r1} ${r1} 0 0 1 ${p(r1, b)} L ${p(r0, b)} A ${r0} ${r0} 0 0 0 ${p(r0, a)} Z`
    }
    function is(name) { return thing.kind === name }

    scale: k
    transformOrigin: Item.TopLeft
    preferredRendererType: Shape.CurveRenderer

    // Lifebuoy: white, with four red quarters.
    ShapePath {
        strokeColor: "transparent"
        fillColor: thing.is("ring") ? "#f7f4ee" : "transparent"
        fillRule: ShapePath.OddEvenFill
        PathSvg { path: "M -9 -9 A 9 9 0 1 0 9 -9 A 9 9 0 1 0 -9 -9 Z M -4.8 -9 A 4.8 4.8 0 1 0 4.8 -9 A 4.8 4.8 0 1 0 -4.8 -9 Z" }
    }
    ShapePath {
        strokeColor: "transparent"
        fillColor: thing.is("ring") ? "#e2493b" : "transparent"
        PathSvg { path: [20, 110, 200, 290].map(a => thing.sector(-9, 4.8, 9, a, a + 50)).join(" ") }
    }
    // Beach ball: white with red, blue and yellow panels.
    ShapePath {
        strokeColor: "transparent"
        fillColor: thing.is("ball") ? "#f7f4ee" : "transparent"
        PathSvg { path: "M -7 -7 A 7 7 0 1 0 7 -7 A 7 7 0 1 0 -7 -7 Z" }
    }
    ShapePath {
        strokeColor: "transparent"
        fillColor: thing.is("ball") ? "#e2493b" : "transparent"
        PathSvg { path: "M 0 -14 Q -7 -7 0 0 Q -3 -7 0 -14 Z M 0 -14 Q 7 -7 0 0 Q 3 -7 0 -14 Z" }
    }
    ShapePath {
        strokeColor: "transparent"
        fillColor: thing.is("ball") ? "#3f7fb0" : "transparent"
        PathSvg { path: "M -2 -13.7 Q -6.5 -7 -2 -0.3 Q -6.8 -2 -7 -7 Q -6.8 -12 -2 -13.7 Z" }
    }
    ShapePath {
        strokeColor: "transparent"
        fillColor: thing.is("ball") ? "#f2c14e" : "transparent"
        PathSvg { path: "M 2 -13.7 Q 6.5 -7 2 -0.3 Q 6.8 -2 7 -7 Q 6.8 -12 2 -13.7 Z" }
    }
    // Deck chair: a wooden frame and striped canvas; folded flat while carried.
    ShapePath {
        strokeColor: thing.is("chair") ? "#a0744a" : "transparent"
        strokeWidth: 1.6
        fillColor: "transparent"
        capStyle: ShapePath.RoundCap
        PathSvg { path: thing.open ? "M -12 0 L -9 -30 M 12 0 L 9 -30 M -13 0 L -8 -12 M 13 0 L 8 -12" : "M -3 4 L -3 -30 M 3 4 L 3 -30" }
    }
    ShapePath {
        strokeColor: "transparent"
        fillColor: thing.is("chair") ? "#3f7fb0" : "transparent"
        PathSvg { path: thing.open ? "M -9 -29 L 9 -29 L 10 -12 L -10 -12 Z" : "M -2.6 -28 L 2.6 -28 L 2.6 2 L -2.6 2 Z" }
    }
    ShapePath {
        strokeColor: "transparent"
        fillColor: thing.is("chair") ? "#f7f4ee" : "transparent"
        PathSvg { path: thing.open ? "M -5.5 -29 L -2 -29 L -2 -12 L -6 -12 Z M 2 -29 L 5.5 -29 L 6 -12 L 2 -12 Z" : "M -2.6 -22 L 2.6 -22 L 2.6 -17 L -2.6 -17 Z M -2.6 -10 L 2.6 -10 L 2.6 -5 L -2.6 -5 Z" }
    }
    // Rubber duck.
    ShapePath {
        strokeColor: "transparent"
        fillColor: thing.is("duck") ? "#f7d03c" : "transparent"
        PathSvg { path: "M -8 -4 Q -9 -10 -2 -9 Q -3 -16 2 -16 Q 7 -16 6 -10 Q 9 -9 8 -4 Q 6 0 0 0 Q -6 0 -8 -4 Z" }
    }
    ShapePath {
        strokeColor: "transparent"
        fillColor: thing.is("duck") ? "#f08a24" : "transparent"
        PathSvg { path: "M 6 -13 L 10 -12 L 6 -11 Z" }
    }
    ShapePath {
        strokeColor: "transparent"
        fillColor: thing.is("duck") ? "#2a1d14" : "transparent"
        PathSvg { path: "M 3 -13.6 A 0.8 0.8 0 1 0 4.6 -13.6 A 0.8 0.8 0 1 0 3 -13.6 Z" }
    }
    // Flip-flop: a pink sole and a dark strap.
    ShapePath {
        strokeColor: "transparent"
        fillColor: thing.is("flipflop") ? "#e86f9a" : "transparent"
        PathSvg { path: "M -3.5 -14 Q 0 -17 3.5 -14 Q 4.5 -7 3 -1 Q 0 1 -3 -1 Q -4.5 -7 -3.5 -14 Z" }
    }
    ShapePath {
        strokeColor: thing.is("flipflop") ? "#2a3346" : "transparent"
        strokeWidth: 1.1
        fillColor: "transparent"
        PathSvg { path: "M -3 -8 L 0 -13 L 3 -8" }
    }
    // Book: red cover, cream pages.
    ShapePath {
        strokeColor: "transparent"
        fillColor: thing.is("book") ? "#b8443a" : "transparent"
        PathSvg { path: "M -7 -13 L 7 -13 L 7 0 L -7 0 Z" }
    }
    ShapePath {
        strokeColor: "transparent"
        fillColor: thing.is("book") ? "#f4efe0" : "transparent"
        PathSvg { path: "M -6 -12 L 6 -12 L 6 -2 L -6 -2 Z" }
    }
    // Coconut.
    ShapePath {
        strokeColor: "transparent"
        fillColor: thing.is("coconut") ? "#7d5233" : "transparent"
        PathSvg { path: "M -5.5 -5.5 A 5.5 5.5 0 1 0 5.5 -5.5 A 5.5 5.5 0 1 0 -5.5 -5.5 Z" }
    }
    // A gold coin.
    ShapePath {
        strokeColor: thing.is("coin") ? "#b8860b" : "transparent"
        strokeWidth: 1
        fillColor: thing.is("coin") ? "#f2c14e" : "transparent"
        PathSvg { path: "M -5 -5 A 5 5 0 1 0 5 -5 A 5 5 0 1 0 -5 -5 Z" }
    }
    // A flat square box with a red stripe, and something that smells wonderful inside.
    ShapePath {
        strokeColor: "transparent"
        fillColor: thing.is("pizza") ? "#f4efe0" : "transparent"
        PathSvg { path: "M -11 -6 L 11 -6 L 11 0 L -11 0 Z" }
    }
    ShapePath {
        strokeColor: "transparent"
        fillColor: thing.is("pizza") ? "#d8352d" : "transparent"
        PathSvg { path: "M -11 -4 L 11 -4 L 11 -2.6 L -11 -2.6 Z" }
    }
    // Scissors, points up: steel blades crossing at the pivot, and red finger loops.
    ShapePath {
        strokeColor: "transparent"
        fillColor: thing.is("scissors") ? "#cfd6dd" : "transparent"
        PathSvg {
            path: {
                const tip = thing.open ? 3.2 : 0.7
                return `M -2.4 -5 L -0.8 -5.6 L ${tip + 0.5} -18 L ${tip - 0.7} -17.2 Z M 2.4 -5 L 0.8 -5.6 L ${-tip - 0.5} -18 L ${-tip + 0.7} -17.2 Z`
            }
        }
    }
    ShapePath {
        strokeColor: "transparent"
        fillColor: thing.is("scissors") ? "#7d8792" : "transparent"
        PathSvg { path: "M -0.9 -8.3 A 0.9 0.9 0 1 0 0.9 -8.3 A 0.9 0.9 0 1 0 -0.9 -8.3 Z" }
    }
    ShapePath {
        strokeColor: "transparent"
        fillColor: thing.is("scissors") ? "#e2493b" : "transparent"
        fillRule: ShapePath.OddEvenFill
        PathSvg {
            path: "M -5.6 -3 A 2.6 2.6 0 1 0 -0.4 -3 A 2.6 2.6 0 1 0 -5.6 -3 Z M -4.3 -3 A 1.3 1.3 0 1 0 -1.7 -3 A 1.3 1.3 0 1 0 -4.3 -3 Z"
                  + " M 0.4 -3 A 2.6 2.6 0 1 0 5.6 -3 A 2.6 2.6 0 1 0 0.4 -3 Z M 1.7 -3 A 1.3 1.3 0 1 0 4.3 -3 A 1.3 1.3 0 1 0 1.7 -3 Z"
        }
    }
    // A phone, held up: dark, with a bright screen.
    ShapePath {
        strokeColor: "transparent"
        fillColor: thing.is("phone") ? "#2a3346" : "transparent"
        PathSvg { path: "M -3 -11 L 3 -11 Q 4 -11 4 -10 L 4 -1 Q 4 0 3 0 L -3 0 Q -4 0 -4 -1 L -4 -10 Q -4 -11 -3 -11 Z" }
    }
    ShapePath {
        strokeColor: "transparent"
        fillColor: thing.is("phone") ? "#9fd6f0" : "transparent"
        PathSvg { path: "M -2.8 -9.8 L 2.8 -9.8 L 2.8 -1.6 L -2.8 -1.6 Z" }
    }
    // A map: an island on a blue sea, a dotted way to an X, and a north arrow (so it reads
    // upside down too).
    ShapePath {
        strokeColor: "transparent"
        fillColor: thing.is("map") ? "#f1e2b8" : "transparent"
        PathSvg { path: "M -10 -14 L 10 -14 L 10 0 L -10 0 Z" }
    }
    ShapePath {
        strokeColor: "transparent"
        fillColor: thing.is("map") ? "#8fc6dc" : "transparent"
        PathSvg { path: "M -8.5 -12.5 L 8.5 -12.5 L 8.5 -1.5 L -8.5 -1.5 Z" }
    }
    ShapePath {
        strokeColor: "transparent"
        fillColor: thing.is("map") ? "#7fbf6a" : "transparent"
        PathSvg { path: "M -6 -5 Q -5 -10 0 -9 Q 5 -10 6 -6 Q 4 -3 0 -4 Q -4 -2 -6 -5 Z" }
    }
    ShapePath {
        strokeColor: thing.is("map") ? "#c0392b" : "transparent"
        strokeWidth: 1
        fillColor: "transparent"
        PathSvg { path: "M 1 -8 L 3 -6 M 3 -8 L 1 -6 M -7.5 -11.5 L -7.5 -8 M -8.5 -10.5 L -7.5 -11.8 L -6.5 -10.5" }
    }
    // Wooden crate, planked; its lid leaning against it once open.
    ShapePath {
        strokeColor: "transparent"
        fillColor: thing.is("crate") ? "#b98a55" : "transparent"
        PathSvg { path: "M -9 -14 L 9 -14 L 9 0 L -9 0 Z" }
    }
    ShapePath {
        strokeColor: thing.is("crate") ? "#7a5a36" : "transparent"
        strokeWidth: 0.9
        fillColor: "transparent"
        PathSvg { path: "M -9 -9.5 L 9 -9.5 M -9 -4.8 L 9 -4.8 M -9 -14 L 9 0" }
    }
    ShapePath {
        strokeColor: "transparent"
        fillColor: thing.is("crate") ? (thing.open ? "#3a2a1c" : "#9c7244") : "transparent"
        PathSvg { path: thing.open ? "M -8 -14 L 8 -14 L 8 -12.5 L -8 -12.5 Z M 10 0 L 13 -15 L 15 -15 L 12 0 Z" : "M -10 -16 L 10 -16 L 10 -14 L -10 -14 Z" }
    }
}
