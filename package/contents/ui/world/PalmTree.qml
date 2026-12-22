import QtQuick
import QtQuick.Shapes
import "inked.mjs" as Inked
import "islands.mjs" as Islands

// A palm as flat vector shapes, drawn as an anime background draws one, in two tones with ink:
// fronds of long hanging leaflets (or fans) with ink between them, a trunk of stacked rings,
// hatched, outlined in `ink` lines `inkWidth` wide. `island` says whose palm it is: each
// island's has a form of its own (islands.mjs). The item's origin is the foot of the trunk
// and `size` is the trunk height in logical pixels. Fronds are generated as SVG path strings
// (inked.mjs) and sway as whole transforms, so the geometry is never re-tessellated while
// animating.
Item {
    id: palm

    property string island: "flat"
    readonly property var form: Islands.ISLANDS[island]

    property real size: 150
    property real time: 0
    property color trunkColor: "#916341"
    property color leafColor: "#31a95c"
    property color leafShade: "#1b7046"
    readonly property real lean: form.lean
    property color ink: "#2a2018"
    property real inkWidth: 1.5
    // Which side of it is away from the light (-1 left, 1 right): where the bark's mottling lies.
    property real shadeSide: 1
    // How much daylight there is (0 at night), for the sun on its leaves; and which side the
    // sun is on (-1 left to 1 right): the fronds on that side catch it, the others are in shade.
    property real day: 1
    property real sunSide: 0

    readonly property real crownX: lean * size
    readonly property real crownY: -size
    readonly property real baseHalfWidth: size * form.foot
    readonly property real topHalfWidth: size * form.head
    // The points that bend the trunk.
    readonly property point low: Qt.point(form.low[0] * size, form.low[1] * size)
    readonly property point high: Qt.point(form.high[0] * size, form.high[1] * size)
    // All of it, swaying fronds and all, relative to the foot, with a little room round it (for
    // a layer).
    readonly property rect bounds: Qt.rect(Math.min(-baseHalfWidth, crownX - form.room[0] * size) - 0.06 * size, crownY - 0.44 * size,
                                           Math.max(baseHalfWidth, crownX + form.room[1] * size) - Math.min(-baseHalfWidth, crownX - form.room[0] * size) + 0.12 * size,
                                           1.5 * size)

    readonly property var fronds: form.fronds

    function bezier(p0, p1, p2, p3, t) {
        const u = 1 - t
        return {
            x: u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x,
            y: u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y,
        }
    }

    function trunkSpine(t) {
        return bezier({ x: 0, y: 0 }, low, high, { x: crownX, y: crownY }, t)
    }

    // The trunk's frame at t: which way is across it (to the right) and which down it. (The
    // lone palm, all but upright, has its width laid level: the rest, square to the trunk.)
    function frame(t) {
        if (!form.turned)
            return { x: 1, y: 0 }
        const a = trunkSpine(Math.max(0, t - 0.01)), b = trunkSpine(Math.min(1, t + 0.01)), n = Math.hypot(b.x - a.x, b.y - a.y) || 1
        return { x: (a.y - b.y) / n, y: (b.x - a.x) / n }
    }
    // The trunk's outline, which the shape below fills.
    function trunkPath() {
        if (form.turned) {
            const right = [], left = []
            for (let i = 0; i <= 24; i++) {
                const c = trunkSpine(i / 24), a = frame(i / 24), w = halfWidthAt(i / 24)
                left.push(`${(c.x - a.x * w).toFixed(2)} ${(c.y - a.y * w).toFixed(2)}`)
                right.unshift(`${(c.x + a.x * w).toFixed(2)} ${(c.y + a.y * w).toFixed(2)}`)
            }
            return "M " + left.concat(right).join(" L ") + " Z"
        }
        const b = baseHalfWidth, t = topHalfWidth, s = size, cx = crownX, cy = crownY
        return `M ${-b} 0 C ${low.x - b + s * 0.01} ${low.y} ${high.x - t} ${high.y} ${cx - t} ${cy} L ${cx + t} ${cy} `
             + `C ${high.x + t} ${high.y} ${low.x + b - s * 0.01} ${low.y} ${b} 0 Z`
    }
    function halfWidthAt(t) { return baseHalfWidth + (topHalfWidth - baseHalfWidth) * t }
    // Each ring a curved ink line, and the band just under it in shade (the ring above overhangs
    // it).
    function ringLines(shadow) {
        let d = ""
        for (let i = 1; i < form.rings; i++) {
            const t = i / form.rings, c = trunkSpine(t), w = halfWidthAt(t) * 1.02, a = frame(t)
            const dy = shadow ? w * 0.35 : 0, p = (o, q) => `${c.x + a.x * o - a.y * q} ${c.y + a.y * o + a.x * q}`
            d += `M ${p(-w, dy)} Q ${p(0, w * 0.5 + dy)} ${p(w, dy)} `
        }
        return d
    }

    // How fine a frond's picture is painted: this many of its pixels to a logical pixel, twice
    // as many as the screen's own, so that turned to any angle it is read as finely as the
    // screen shows it.
    property real sharp: 2

    component Frond: Item {
        id: frond
        required property var modelData
        required property int index
        x: palm.crownX
        y: palm.crownY
        transform: [
            Rotation { angle: -(modelData.angle + 2.5 * Math.sin(palm.time * 0.7 + index * 1.7)) },
            Scale { xScale: modelData.side }
        ]
        readonly property var p: (palm.form.leaf === "fan" ? Inked.fan : Inked.frond)(modelData.length * palm.size * 0.62, modelData.droop + 0.12, index * 7 + (modelData.side > 0 ? 3 : 0), modelData.stalk)
        // (With room for the ink round it.)
        readonly property var box: Inked.pathsBox([p.full, p.low, p.stripes, p.top, p.cuts, p.rachis], palm.inkWidth + 2)
        // A dark blade of leaflets, the lit strip along its top, ink round it and between the
        // leaflets: painted once, as a picture (`sharp`) in the box its paths take, and only
        // turned as it sways; painted again when its colours change with the light. (The
        // picture's item lies at no offset of its own in the one that places it: set at a
        // fraction of a pixel, a layer is laid down half a pixel off.)
        Item {
            x: frond.box.x
            y: frond.box.y
            Item {
                width: frond.box.width
                height: frond.box.height
                layer.enabled: width > 0 && height > 0
                layer.smooth: true
                layer.textureSize: Qt.size(Math.max(1, Math.ceil(width * palm.sharp)), Math.max(1, Math.ceil(height * palm.sharp)))
                Shape {
                    id: inked
                    x: -frond.box.x
                    y: -frond.box.y
                    readonly property var p: frond.p
                    preferredRendererType: Shape.CurveRenderer
                    // (The line round a leaf a dark green, not the ink's brown; the blade deepest by the
                    // crown, its top strip and its outer end catching the light.)
                    readonly property color line: Qt.tint(palm.ink, Qt.alpha(palm.leafShade, 0.5))
                    readonly property real reach: modelData.length * palm.size * 0.62
                    // (Depth in the crown: the fronds behind, and those hanging lowest under the
                    // others, are deeper in tone and catch less of the sun.)
                    readonly property real dim: (modelData.back ? 1.32 : (modelData.angle < -10 ? 1.14 : 1)) * (1.22 - 0.22 * toSun)
                    readonly property real toSun: Math.max(0, Math.min(1, 0.5 + 0.5 * modelData.side * Math.max(-1, Math.min(1, palm.sunSide * 4))))
                    readonly property real sunny: (modelData.back ? 0.3 : (modelData.angle < -10 ? 0.7 : 1)) * (0.18 + 0.82 * toSun)
                    // The yellow-green of a leaf with the sun on it (by day: `palm.day`).
                    readonly property color sunlit: Qt.tint(palm.leafColor, Qt.rgba(0.74, 0.84, 0.42, 0.8 * palm.day * sunny))
                    ShapePath {
                        strokeColor: inked.line
                        strokeWidth: palm.inkWidth
                        joinStyle: ShapePath.RoundJoin
                        fillGradient: LinearGradient {
                            x1: 0; y1: 0; x2: inked.reach; y2: 0
                            GradientStop { position: 0; color: Qt.darker(palm.leafShade, 1.25 * inked.dim) }
                            GradientStop { position: 0.3; color: Qt.darker(Qt.tint(palm.leafShade, Qt.alpha(palm.leafColor, 0.85)), inked.dim) }
                            GradientStop { position: 0.7; color: Qt.darker(Qt.tint(palm.leafColor, Qt.alpha(inked.sunlit, 0.45)), inked.dim) }
                            GradientStop { position: 1; color: Qt.darker(Qt.tint(palm.leafColor, Qt.alpha(inked.sunlit, 0.7)), inked.dim) }
                        }
                        PathSvg { path: inked.p.full }
                    }
                    // The blade's lower part, turned from the light: a tone deeper, most by the crown.
                    ShapePath {
                        strokeColor: "transparent"
                        fillGradient: LinearGradient {
                            x1: 0; y1: 0; x2: inked.reach; y2: 0
                            GradientStop { position: 0; color: Qt.alpha(Qt.darker(palm.leafShade, 1.45 * inked.dim), 0.9) }
                            GradientStop { position: 0.5; color: Qt.alpha(Qt.darker(palm.leafShade, 1.1 * inked.dim), 0.55) }
                            GradientStop { position: 1; color: Qt.alpha(Qt.darker(palm.leafShade, inked.dim), 0.2) }
                        }
                        PathSvg { path: inked.p.low }
                    }
                    // The light between its leaflets.
                    ShapePath {
                        strokeColor: Qt.alpha(inked.sunlit, 0.7 * inked.sunny)
                        strokeWidth: Math.max(1.4, inked.reach * 0.02)
                        fillColor: "transparent"
                        capStyle: ShapePath.RoundCap
                        PathSvg { path: inked.p.stripes }
                    }
                    ShapePath {
                        strokeColor: "transparent"
                        fillGradient: LinearGradient {
                            x1: 0; y1: 0; x2: inked.reach; y2: 0
                            GradientStop { position: 0; color: Qt.darker(palm.leafColor, 1.2 * inked.dim) }
                            GradientStop { position: 0.22; color: Qt.darker(Qt.tint(palm.leafColor, Qt.alpha(inked.sunlit, 0.6)), inked.dim) }
                            GradientStop { position: 1; color: Qt.darker(Qt.lighter(inked.sunlit, 1.06), inked.dim) }
                        }
                        PathSvg { path: inked.p.top }
                    }
                    // The leaflets' lines.
                    ShapePath {
                        strokeColor: Qt.alpha(Qt.darker(palm.leafShade, 1.3), 0.5)
                        strokeWidth: palm.inkWidth * 0.6
                        fillColor: "transparent"
                        capStyle: ShapePath.RoundCap
                        PathSvg { path: inked.p.cuts }
                    }
                    ShapePath {
                        strokeColor: inked.line
                        strokeWidth: palm.inkWidth * 0.9
                        fillColor: "transparent"
                        capStyle: ShapePath.RoundCap
                        PathSvg { path: inked.p.rachis }
                    }
                }
            }
        }
    }

    Repeater {
        model: palm.fronds.filter(f => f.back)
        delegate: Frond {}
    }

    Shape {
        preferredRendererType: Shape.CurveRenderer
        ShapePath {
            strokeColor: "transparent"
            // Shading across it from the light's side is the look's to do (SceneryLight): the
            // trunk curves out of any gradient laid across it. Here it is only darker under the
            // crown and towards the foot.
            fillGradient: LinearGradient {
                x1: 0; y1: palm.crownY
                x2: 0; y2: 0
                // (The crown's shade falls a good way down it, and deep.)
                GradientStop { position: 0.0; color: Qt.darker(palm.trunkColor, 1.6) }
                GradientStop { position: 0.3; color: palm.trunkColor }
                GradientStop { position: 0.75; color: palm.trunkColor }
                GradientStop { position: 1.0; color: Qt.darker(palm.trunkColor, 1.1) }
            }
            PathSvg { path: palm.trunkPath() }
        }
    }

    // The trunk in rings, hatched, outlined in ink.
    Shape {
        preferredRendererType: Shape.CurveRenderer
        // The bark's mottling, a darker patch in each segment on the side away from the light.
        ShapePath {
            strokeColor: "transparent"
            fillColor: Qt.alpha(Qt.darker(palm.trunkColor, 1.55), 0.42)
            PathSvg { path: Inked.barkPatches(palm.trunkSpine, palm.halfWidthAt, palm.form.rings, palm.shadeSide, 9, palm.frame) }
        }
        ShapePath {
            strokeColor: Qt.alpha(Qt.darker(palm.trunkColor, 1.5), 0.55)
            strokeWidth: palm.inkWidth * 2.6
            fillColor: "transparent"
            capStyle: ShapePath.FlatCap
            PathSvg { path: palm.ringLines(true) }
        }
        ShapePath {
            strokeColor: Qt.alpha(Qt.darker(palm.trunkColor, 1.6), 0.7)
            strokeWidth: palm.inkWidth * 0.7
            fillColor: "transparent"
            capStyle: ShapePath.RoundCap
            PathSvg { path: Inked.barkMarks(palm.trunkSpine, palm.halfWidthAt, 22, 5, palm.frame) }
        }
        ShapePath {
            strokeColor: palm.ink
            strokeWidth: palm.inkWidth * 0.9
            fillColor: "transparent"
            capStyle: ShapePath.RoundCap
            PathSvg { path: palm.ringLines(false) }
        }
        ShapePath {
            strokeColor: palm.ink
            strokeWidth: palm.inkWidth
            fillColor: "transparent"
            joinStyle: ShapePath.RoundJoin
            PathSvg { path: palm.trunkPath() }
        }
    }

    // The smooth green neck some have above the bark.
    Shape {
        visible: !!palm.form.shaft
        preferredRendererType: Shape.CurveRenderer
        ShapePath {
            strokeColor: palm.ink
            strokeWidth: palm.inkWidth
            joinStyle: ShapePath.RoundJoin
            fillGradient: LinearGradient {
                x1: 0; y1: palm.crownY; x2: 0; y2: palm.crownY + 0.2 * palm.size
                GradientStop { position: 0; color: Qt.darker(palm.leafColor, 1.5) }
                GradientStop { position: 0.5; color: palm.leafColor }
                GradientStop { position: 1; color: Qt.tint(palm.leafColor, Qt.alpha(palm.trunkColor, 0.35)) }
            }
            PathSvg { path: palm.form.shaft ? Inked.neck(palm.trunkSpine, palm.halfWidthAt, palm.frame) : "" }
        }
    }

    // The dead leaves others never drop: a skirt of them, dry and pale, round the trunk.
    Repeater {
        model: palm.form.skirt ? Inked.skirt(palm.size, 3) : []
        delegate: Shape {
            id: dead
            required property var modelData
            readonly property color dry: Qt.tint(palm.trunkColor, Qt.rgba(0.72, 0.56, 0.33, 0.6 * palm.day))
            x: palm.crownX
            y: palm.crownY
            preferredRendererType: Shape.CurveRenderer
            ShapePath {
                strokeColor: palm.ink
                strokeWidth: palm.inkWidth * 0.8
                joinStyle: ShapePath.RoundJoin
                fillGradient: LinearGradient {
                    x1: 0; y1: 0; x2: 0; y2: 0.24 * palm.size
                    GradientStop { position: 0; color: Qt.darker(dead.dry, 1.75) }
                    GradientStop { position: 0.5; color: Qt.darker(dead.dry, dead.modelData.back ? 1.4 : 1.05) }
                    GradientStop { position: 1; color: Qt.darker(dead.dry, dead.modelData.back ? 1.25 : 0.95) }
                }
                PathSvg { path: dead.modelData.d }
            }
            ShapePath {
                strokeColor: Qt.alpha(palm.ink, 0.5)
                strokeWidth: palm.inkWidth * 0.6
                fillColor: "transparent"
                capStyle: ShapePath.RoundCap
                PathSvg { path: dead.modelData.rib }
            }
        }
    }

    Repeater {
        model: [{ dx: -0.035, dy: 0.03 }, { dx: 0.03, dy: 0.04 }, { dx: 0.0, dy: 0.065 }]
        delegate: Rectangle {
            required property var modelData
            readonly property real r: palm.size * 0.038
            x: palm.crownX + modelData.dx * palm.size - r
            y: palm.crownY + modelData.dy * palm.size - r
            width: 2 * r
            height: 2 * r
            radius: r
            border.width: palm.inkWidth * 0.9
            border.color: palm.ink
            gradient: Gradient {
                GradientStop { position: 0.0; color: Qt.lighter(palm.trunkColor, 1.1) }
                GradientStop { position: 1.0; color: Qt.darker(palm.trunkColor, 1.6) }
            }
        }
    }

    Repeater {
        model: palm.fronds.filter(f => !f.back)
        delegate: Frond {}
    }
}
