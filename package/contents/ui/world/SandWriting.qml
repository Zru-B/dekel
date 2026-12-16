import QtQuick
import QtQuick.Shapes
import "sos.mjs" as Sos

// Drawings on the beach (world/sos.mjs), SOS or a doodle: the groove his stick leaves, stroke by
// stroke as he walks it, and the big wave that washes it away: a sheet of water runs up the sand
// with a foam front, turns, slides back leaving the sand dark and wet, and the letters go with it.
// Drawn on the ground in the look's island coordinates. A wave alone (no letters: `done` -1) is
// also the one that takes a sandcastle, reaching up to `top` and `span` either side.
Item {
    id: sand

    required property var look
    property var sos: null
    property var pal: ({})
    property real k: 1

    readonly property var wave: sos && sos.wave >= 0 ? Sos.swash(sos.wave) : null
    readonly property real mid: sos ? sos.left + 0.36 : 0
    readonly property real span: sos && sos.span ? sos.span : 0.62
    readonly property real upTo: sos && sos.top !== undefined ? sos.top : Sos.TOP - 0.07
    // The water's front, which is both its sheet's edge and its foam; and the wet sand's
    // outline, which stays put while the wave runs (the wave itself is new every frame).
    readonly property var front: wave && wave.reach > 0.01 ? edge(wave.reach, sos.wave) : []
    readonly property bool wet: !!wave && wave.wet > 0
    readonly property var wetSheet: wet ? sheet(edge(1, Sos.WAVE.runUp), 1.04) : []
    readonly property int renderer: Shape.CurveRenderer

    function screen(p) { return look.islandPoint(p.u, p.v) }

    // The groove of letter i so far, in screen points.
    function groove(i) {
        if (!sos || i >= Sos.figure(sos.figure || "sos", sos.left).length) return []
        if (i > sos.done || (i === sos.done && sos.current !== i)) return []
        // Read the layout here rather than through `letters`, which may not have caught up
        // with a new `sos` yet when this runs.
        const L = Sos.figure(sos.figure || "sos", sos.left)[i]
        return Sos.trail(L, i < sos.done ? L.length : sos.s).map(screen)
    }

    // How far up the beach the water's front is at u, for a reach from 0 to 1, with a lively
    // edge that tapers at both ends of the wave.
    function frontV(u, reach, w) {
        const x = (u - mid) / span, taper = Math.max(0, 1 - x * x * x * x)
        const wobble = reach * (0.025 * Math.sin(u * 37 + w * 2.5) + 0.018 * Math.sin(u * 61 - w * 4))
        return 1.04 - reach * taper * (1.04 - sand.upTo) + wobble
    }

    function edge(reach, w) {
        const out = []
        for (let i = 0; i <= 30; i++) {
            const u = mid - span + 2 * span * i / 30
            out.push(screen({ u: u, v: frontV(u, reach, w) }))
        }
        return out
    }

    function sheet(front, back) {
        const shore = []
        for (let i = 30; i >= 0; i--) shore.push(screen({ u: mid - span + 2 * span * i / 30, v: back }))
        return front.concat(shore, [front[0]])
    }

    // ---- the letters ------------------------------------------------------------------------
    Item {
        opacity: sand.sos ? 1 - sand.sos.fade : 0

        Repeater {
            model: 3
            delegate: Shape {
                id: grooveShape
                required property int index
                readonly property var points: sand.groove(index)
                visible: points.length > 1
                preferredRendererType: Shape.CurveRenderer
                ShapePath {
                    strokeColor: sand.pal.sandShade || "#b8875a"
                    strokeWidth: 3.2 * sand.k
                    fillColor: "transparent"
                    capStyle: ShapePath.RoundCap
                    joinStyle: ShapePath.RoundJoin
                    PathPolyline { path: grooveShape.points }
                }
                ShapePath {
                    strokeColor: Qt.lighter(sand.pal.sandLit || "#f3d9a4", 1.06)
                    strokeWidth: 1.2 * sand.k
                    fillColor: "transparent"
                    capStyle: ShapePath.RoundCap
                    joinStyle: ShapePath.RoundJoin
                    PathPolyline { path: grooveShape.points.map(p => Qt.point(p.x, p.y + 1.6 * sand.k)) }
                }
            }
        }
    }

    // ---- the wave ---------------------------------------------------------------------------
    Shape {
        visible: sand.wave !== null && (sand.wave.reach > 0 || sand.wave.wet > 0)
        preferredRendererType: sand.renderer

        // Wet sand where the water has been, darkening as it soaks in, fading as it dries.
        ShapePath {
            strokeColor: "transparent"
            fillColor: Qt.alpha(sand.pal.sandWet || "#c79a62", 0.5 * (sand.wave ? sand.wave.wet : 0))
            PathPolyline { path: sand.wetSheet }
        }
        // The water itself: a thin, see-through sheet of the lagoon's colour.
        ShapePath {
            strokeColor: "transparent"
            fillColor: Qt.alpha(sand.pal.lagoon || "#5fd6c6", 0.6)
            PathPolyline { path: sand.front.length ? sand.sheet(sand.front, 1.12) : [] }
        }
        // Its foam front.
        ShapePath {
            strokeColor: Qt.alpha(sand.pal.foam || "white", sand.wave ? sand.wave.foam : 0)
            strokeWidth: 3 * sand.k
            fillColor: "transparent"
            capStyle: ShapePath.RoundCap
            joinStyle: ShapePath.RoundJoin
            PathPolyline { path: sand.front }
        }
    }

    // Lace: bits of foam trailing behind the front, scattering as the water slides back.
    Repeater {
        model: sand.wave && sand.wave.reach > 0.05 ? 22 : 0
        delegate: Rectangle {
            required property int index
            readonly property real u: sand.mid + sand.span * (1.77 * ((index * 0.618) % 1) - 0.885)
            readonly property real lag: 0.04 + 0.1 * ((index * 0.37) % 1) * (1.5 - sand.wave.foam)
            readonly property point at: sand.screen({ u: u, v: sand.frontV(u, sand.wave.reach, sand.sos.wave) + lag })
            readonly property real r: (0.8 + 1.2 * ((index * 0.53) % 1)) * sand.k
            x: at.x - r
            y: at.y - r
            width: 2 * r
            height: 2 * r
            radius: r
            color: sand.pal.foam || "white"
            opacity: Math.min(1, sand.wave.foam + 0.3) * (index % 3 === 0 && sand.wave.foam < 0.5 ? 0 : 1)
        }
    }
}
