import QtQuick
import QtQuick.Shapes
import "art.mjs" as Art

// A rock resting on the beach, inked round: its foot goes into the sand, which is heaped a little
// against it and darkens where they meet; it casts a soft shadow away from the sun (the look's
// `shadowDir`); a few pebbles lie about. The stone is lit by the look's light (SceneryLight), and
// the sand is shaded right round its foot in any weather. Origin: the middle of its foot on the
// sand; `w` and `h` in pixels.
Item {
    id: rock

    required property var look

    property real w: 60
    property real h: 34
    property int seed: 1
    property color stone: "#8c8f96"
    property color stoneLit: Qt.lighter(stone, 1.3)
    property color stoneDark: Qt.darker(stone, 1.45)
    property color sand: "#f3d9a4"
    property color sandShade: "#d9b07a"
    property var shadowDir: ({ su: 0.6, sv: 0.2, per: 1 })
    // The ink round it, and its width.
    property color ink: "#2a2018"
    property real inkWidth: 1.5
    property real shadowStrength: 1

    readonly property var b: Art.boulder(w, h, seed)
    readonly property var heap: Art.sandHeap(w, h, seed)
    // Which side the light comes from, -1 (left) to 1 (right), turning over as the sun passes.
    readonly property real lightSide: look.lightSide(look.islandX + x)

    ContactShadow {
        look: rock.look
        y: rock.h * 0.14
        w: rock.w * 0.66
        d: rock.h * 0.3
        amount: 0.8
    }

    // The stone: lit on the sun's side, rounding into shade, darker still where it meets the
    // sand; a couple of cracks and a bright edge where the light catches it.
    // (Kept as a picture once lit: the light on it turns with the sun, not from frame to frame.)
    Kept {
        grid: rock.look.frontGrid
        pixels: rock.look.frontPixels
        from: Qt.point(rock.look.islandX + rock.x, rock.look.islandBase + rock.y)
        bounds: Qt.rect(-rock.w * 0.75 - 2, -rock.h * 1.5 - 2, rock.w * 1.5 + 4, rock.h * 1.95 + 4)

        Lit {
            bounds: Qt.rect(-rock.w * 0.75, -rock.h * 1.5, rock.w * 1.5, rock.h * 1.95)
            layer.effect: SceneryLight {
                look: rock.look
                atX: rock.look.islandX + rock.x
                reach: rock.w * 0.2
                ground: 1.62 / 1.95
                lift: 0.5 / 1.95
                occlusion: 0.2
            }
            Shape {
                preferredRendererType: Shape.CurveRenderer
                ShapePath {
                    strokeColor: "transparent"
                    fillGradient: RadialGradient {
                        centerX: rock.lightSide * rock.w * 0.14; centerY: -rock.h * 0.75; centerRadius: rock.w * 0.8
                        focalX: rock.lightSide * rock.w * 0.2; focalY: -rock.h * 0.85
                        GradientStop { position: 0; color: Qt.lighter(rock.stoneLit, 1.08) }
                        GradientStop { position: 0.35; color: rock.stone }
                        GradientStop { position: 0.8; color: rock.stoneDark }
                        GradientStop { position: 1; color: Qt.darker(rock.stoneDark, 1.15) }
                    }
                    PathSvg { path: rock.b.body }
                }
                ShapePath {
                    strokeColor: Qt.alpha(Qt.lighter(rock.stoneLit, 1.1), 0.55 * Math.min(1, Math.abs(rock.lightSide) * 3))
                    strokeWidth: Math.max(1, rock.w * 0.022)
                    fillColor: "transparent"
                    capStyle: ShapePath.RoundCap
                    joinStyle: ShapePath.RoundJoin
                    PathSvg { path: rock.lightSide < 0 ? rock.b.rimLeft : rock.b.rimRight }
                }
                // Its top a plane of its own, turned to the sky: paler, over a short edge.
                ShapePath {
                    strokeColor: "transparent"
                    fillGradient: LinearGradient {
                        x1: rock.lightSide * rock.w * 0.1; y1: -rock.h; x2: -rock.lightSide * rock.w * 0.1; y2: 0
                        GradientStop { position: 0; color: Qt.alpha(Qt.lighter(rock.stoneLit, 1.06), 0.9) }
                        GradientStop { position: 0.36; color: Qt.alpha(rock.stoneLit, 0.8) }
                        GradientStop { position: 0.44; color: Qt.alpha(rock.stoneLit, 0) }
                        GradientStop { position: 1; color: Qt.alpha(rock.stoneLit, 0) }
                    }
                    PathSvg { path: rock.b.body }
                }
                // Where it meets the sand, the stone darkens.
                ShapePath {
                    strokeColor: "transparent"
                    fillGradient: LinearGradient {
                        x1: 0; y1: -rock.h * 0.3; x2: 0; y2: rock.h * 0.16
                        GradientStop { position: 0; color: Qt.alpha(rock.stoneDark, 0) }
                        GradientStop { position: 1; color: Qt.alpha(Qt.darker(rock.stoneDark, 1.3), 0.5) }
                    }
                    PathSvg { path: rock.b.body }
                }
                // (Inked round, and its crack inked.)
                ShapePath {
                    strokeColor: rock.ink
                    strokeWidth: rock.inkWidth
                    joinStyle: ShapePath.RoundJoin
                    fillColor: "transparent"
                    PathSvg { path: rock.b.body }
                }
                ShapePath {
                    strokeColor: Qt.alpha(rock.ink, 0.4)
                    strokeWidth: rock.inkWidth * 0.6
                    fillColor: "transparent"
                    capStyle: ShapePath.RoundCap
                    PathSvg { path: rock.b.crack }
                }
            }
        }
    }
    // Sand drifted unevenly against its foot, hiding where it goes in: the stone darkens just
    // above it, and the sand's crest catches the light.
    Shape {
        preferredRendererType: Shape.CurveRenderer
        ShapePath {
            strokeColor: Qt.alpha(Qt.darker(rock.stoneDark, 1.35), 0.5)
            strokeWidth: Math.max(1.5, rock.h * 0.1)
            fillColor: "transparent"
            capStyle: ShapePath.RoundCap
            PathSvg { path: rock.heap.edge }
        }
        ShapePath {
            strokeColor: "transparent"
            fillGradient: LinearGradient {
                x1: 0; y1: -rock.h * 0.1; x2: 0; y2: rock.h * 0.42
                GradientStop { position: 0; color: Qt.tint(rock.sand, Qt.alpha(rock.sandShade, 0.4)) }
                GradientStop { position: 0.3; color: rock.sand }
                GradientStop { position: 0.7; color: rock.sand }
                GradientStop { position: 1; color: Qt.alpha(rock.sand, 0) }
            }
            PathSvg { path: rock.heap.heap }
        }
        ShapePath {
            strokeColor: Qt.alpha(Qt.lighter(rock.sand, 1.08), 0.8)
            strokeWidth: Math.max(1, rock.h * 0.04)
            fillColor: "transparent"
            capStyle: ShapePath.RoundCap
            PathSvg { path: rock.heap.crest }
        }
    }

    // The shadow it casts across the sand (and the heap) away from the sun, darkest at its
    // foot. It starts below the sand's edge, so it barely touches the stone itself.
    Shape {
        id: shade
        readonly property var d: rock.shadowDir || { su: 0, sv: 0, per: 0 }
        readonly property real len: rock.h * Math.min(1.4, d.per)
        readonly property real cx: d.su * len * 0.75
        readonly property real rx: rock.w * 0.52 + Math.abs(d.su) * len * 0.55
        readonly property real ry: rock.h * 0.12 + d.sv * len * 0.08
        readonly property real cy: ry + rock.h * 0.06
        opacity: 0.5 * rock.shadowStrength
        visible: opacity > 0.01
        transform: Scale { origin.x: shade.cx; origin.y: shade.cy; yScale: shade.ry / shade.rx }
        preferredRendererType: Shape.CurveRenderer
        ShapePath {
            strokeColor: "transparent"
            fillGradient: RadialGradient {
                centerX: shade.cx; centerY: shade.cy; centerRadius: shade.rx
                focalX: shade.cx * 0.35; focalY: shade.cy
                GradientStop { position: 0; color: Qt.darker(rock.sandShade, 1.5) }
                GradientStop { position: 0.55; color: Qt.alpha(Qt.darker(rock.sandShade, 1.4), 0.6) }
                GradientStop { position: 1; color: Qt.alpha(Qt.darker(rock.sandShade, 1.3), 0) }
            }
            PathAngleArc { centerX: shade.cx; centerY: shade.cy; radiusX: shade.rx; radiusY: shade.rx; startAngle: 0; sweepAngle: 360 }
        }
    }

    // A few pebbles lying about.
    Repeater {
        model: 4
        delegate: Rectangle {
            required property int index
            readonly property real side: index % 2 ? 1 : -1
            readonly property real r: rock.w * (0.025 + 0.025 * Art.hash(rock.seed * 2.3 + index))
            x: side * rock.w * (0.55 + 0.25 * Art.hash(rock.seed * 4.1 + index)) - r
            y: rock.h * (0.1 + 0.18 * Art.hash(rock.seed * 6.7 + index)) - r * 1.2
            width: 2 * r
            height: 1.4 * r
            radius: r * 0.7
            gradient: Gradient {
                GradientStop { position: 0; color: Qt.tint(rock.stoneLit, Qt.alpha(rock.sand, 0.35)) }
                GradientStop { position: 1; color: Qt.tint(rock.stoneDark, Qt.alpha(rock.sandShade, 0.35)) }
            }
        }
    }
}
