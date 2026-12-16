import QtQuick
import QtQuick.Shapes

// A seagull, drawn at its origin (its feet), `k` pixels per puppet unit, facing `dir` (1
// right, -1 left). `phase`: "land" (gliding down from the sky onto the spot, `f` 0 to 1),
// "stand" (perched, pecking now and then), "away" (flapping up and off, `f` 0 to 1), "fly"
// (just flapping).
Item {
    id: gull

    property string phase: "stand"
    property real f: 1
    property real k: 1
    property real dir: 1
    property real time: 0

    readonly property int renderer: Shape.CurveRenderer
    readonly property bool flying: phase !== "stand" && !(phase === "land" && f >= 1)
    // Where it is relative to its spot, in puppet units: coming down from up and behind,
    // going off up and ahead.
    readonly property real ease: 0.5 - 0.5 * Math.cos(Math.PI * Math.max(0, Math.min(1, f)))
    readonly property real offX: phase === "land" ? -dir * 90 * (1 - ease) : (phase === "away" ? dir * 160 * f : 0)
    readonly property real offY: phase === "land" ? -120 * (1 - ease) * (1 - ease) : (phase === "away" ? -130 * f * f - 20 * f : 0)
    readonly property real flap: flying ? Math.sin(time * (phase === "land" && f > 0.7 ? 18 : 11)) : 0
    readonly property real peck: phase === "stand" && Math.sin(time * 1.7) > 0.8 ? 3 : 0

    Item {
        x: gull.offX * gull.k
        y: gull.offY * gull.k
        transform: Scale { xScale: gull.dir < 0 ? -1 : 1 }

        Shape {
            scale: gull.k
            transformOrigin: Item.TopLeft
            preferredRendererType: gull.renderer
            // Legs while standing.
            ShapePath {
                strokeColor: gull.flying ? "transparent" : "#e98b3a"
                strokeWidth: 1
                fillColor: "transparent"
                PathSvg { path: "M -1 -6 L -1.5 0 M 1.5 -6 L 1.8 0" }
            }
            // Far wing (flying).
            ShapePath {
                strokeColor: "transparent"
                fillColor: gull.flying ? "#9aa4ad" : "transparent"
                PathSvg { path: `M -2 -11 Q 0 ${-11 - 10 * gull.flap} 6 ${-12 - 13 * gull.flap} Q 4 -11 2 -10 Z` }
            }
            // Body and tail.
            ShapePath {
                strokeColor: "transparent"
                fillColor: "#f4f5f2"
                PathSvg { path: `M -11 ${-9 + gull.peck * 0.2} Q -6 -14 2 -12 Q 7 -11 8 ${-14 + gull.peck} Q 11 ${-15 + gull.peck} 11 ${-12 + gull.peck} Q 10 -7 3 -5.5 Q -4 -5 -11 -9 Z` }
            }
            // Folded wing (standing) or near wing (flying).
            ShapePath {
                strokeColor: "transparent"
                fillColor: "#9aa4ad"
                PathSvg {
                    path: gull.flying ? `M -3 -10 Q -1 ${-10 + 12 * gull.flap} 4 ${-11 + 15 * gull.flap} Q 3 -9 1 -9 Z`
                                      : "M -10 -9.4 Q -5 -12 2 -10.5 Q 0 -7.5 -6 -7.8 Z"
                }
            }
            ShapePath {
                strokeColor: "transparent"
                fillColor: "#2b2f33"
                PathSvg { path: gull.flying ? "M -12 -9.2 L -9 -10 L -9.5 -8.4 Z" : "M -12 -9.2 L -8.5 -9.6 L -9.5 -8.2 Z" }
            }
            // Beak and eye.
            ShapePath {
                strokeColor: "transparent"
                fillColor: "#f2c14e"
                PathSvg { path: `M 10.6 ${-13.6 + gull.peck} L 14.5 ${-12.6 + gull.peck} L 10.6 ${-12 + gull.peck} Z` }
            }
            ShapePath {
                strokeColor: "transparent"
                fillColor: "#1d1a1a"
                PathSvg { path: `M 8.6 ${-13.2 + gull.peck} A 0.6 0.6 0 1 0 9.8 ${-13.2 + gull.peck} A 0.6 0.6 0 1 0 8.6 ${-13.2 + gull.peck} Z` }
            }
        }
    }
}
