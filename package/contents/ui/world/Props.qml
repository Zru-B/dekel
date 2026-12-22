import QtQuick
import QtQuick.Shapes
import "../actors/animation.mjs" as Animation
import "shapes.mjs" as Shapes
import "../actors/camp.mjs" as CampPlan
import "steady.mjs" as Steady

// The objects a gag uses, drawn from the islander state's `props` (actors/choreography.mjs).
// Positions come from the look's `islandPoint(u, v)` and the puppet's hand (`handPosition`),
// sizes from `k` (pixels per puppet unit). `part` "ground" draws what lies on the sand under
// him (SOS and the wave that washes it away, a dropped coconut); "front" what he holds or throws.
Item {
    id: props

    required property var look
    property var st: ({ props: {} })
    property var pose: ({})
    property string facing: "front"
    property real heroX: 0
    property real heroY: 0
    property real k: 1
    property string part: "front"
    property var pal: ({})
    property real time: 0
    // His skin, for the fingers closed round what he holds (Grip), as lit as the rest of him.
    property color skin: "#e8b48a"
    property color skinShade: "#c98e63"

    // (Kept while unchanged, world/steady.mjs: his state is new every frame, what he holds
    // seldom changes.)
    readonly property var memo: ({})
    readonly property var p: Steady.keep(memo, "p", st.props || {})
    readonly property var hand: Animation.handPosition(pose, facing, "right")
    readonly property var leftHand: Animation.handPosition(pose, facing, "left")
    // Standing in the water he is drawn lower, on a deck or in a hammock higher.
    readonly property real sunk: ((st.sink || 0) - (st.lift || 0)) * k
    readonly property point handAt: Qt.point(heroX + hand.x * k, heroY + hand.y * k + sunk)
    readonly property point leftHandAt: Qt.point(heroX + leftHand.x * k, heroY + leftHand.y * k + sunk)
    readonly property point grip: Qt.point((handAt.x + leftHandAt.x) / 2, (handAt.y + leftHandAt.y) / 2)
    readonly property int renderer: Shape.CurveRenderer

    readonly property var flotsam: ["ring", "ball", "chair", "duck", "flipflop", "book", "coconut", "coin", "pizza"]
    // Things standing on the sand are drawn with the layer they belong to: under him if they
    // are further back, over him if nearer.
    function layerFor(v) { return v > (st.v || 0) ? "front" : "ground" }
    function at(q) { return look.islandPoint(q.u, q.v) }
    // A fish's colour as it cooks: raw, golden, charcoal.
    function roasted(c) {
        return c < 0.45 ? Qt.tint("#9fb9c9", Qt.rgba(0.79, 0.54, 0.23, c / 0.45))
                        : Qt.tint("#c98a3a", Qt.rgba(0.16, 0.14, 0.12, Math.min(1, (c - 0.45) / 0.55)))
    }
    // The chess pieces after so many moves: his four pebbles start on the far row, the crab's
    // four shells on the near one; each move puts one piece on another square.
    function chessPieces(moves) {
        const pieces = []
        for (let i = 0; i < 8; i++) pieces.push({ c: i % 4, r: i < 4 ? 0 : 3, mine: i < 4 })
        for (let m = 0; m < moves; m++) {
            const i = (m % 2 === 0 ? 0 : 4) + Math.floor(Shapes.hash(m * 3.7 + 0.1) * 4)
            pieces[i] = { c: Math.floor(Shapes.hash(m * 5.1 + 0.2) * 4), r: Math.floor(Shapes.hash(m * 7.9 + 0.3) * 4), mine: pieces[i].mine }
        }
        return pieces
    }

    component Fish: Shape {
        id: fishShape
        property color tone: "#9fb9c9"
        property real size: 1
        scale: size * props.k
        transformOrigin: Item.TopLeft
        preferredRendererType: props.renderer
        ShapePath {
            strokeColor: "transparent"
            fillColor: fishShape.tone
            PathSvg { path: "M -6 0 Q -1 -5 4 -1 L 7 -3 L 7 3 L 4 1 Q -1 5 -6 0 Z" }
        }
    }

    // A Lit's bounds round `o` (left, top, right, bottom from it), widened to whole pixels, so its
    // layer lies close to the pixels it was drawn on and the flames come out about as sharp as
    // without it (exactly only where the island itself sits on whole pixels).
    function pixelBox(o, left, top, right, bottom) {
        const x0 = Math.floor(o.x + left), y0 = Math.floor(o.y + top)
        return Qt.rect(x0 - o.x, y0 - o.y, Math.ceil(o.x + right) - x0, Math.ceil(o.y + bottom) - y0)
    }

    component Flame: Shape {
        id: flameShape
        property real size: 1
        property real flicker: 0
        scale: props.k * size
        transformOrigin: Item.TopLeft
        preferredRendererType: props.renderer
        ShapePath {
            strokeColor: "transparent"
            fillColor: "#f28c28"
            PathSvg { path: `M -3 0 Q -3.5 -4 0 ${-9 - flameShape.flicker} Q 3.5 -4 3 0 Z` }
        }
        ShapePath {
            strokeColor: "transparent"
            fillColor: "#ffd75e"
            PathSvg { path: `M -1.6 0 Q -1.8 -2.5 0 ${-5.5 - flameShape.flicker * 0.6} Q 1.8 -2.5 1.6 0 Z` }
        }
    }

    component Blob: Rectangle {
        property real cx
        property real cy
        property real r: 2
        x: cx - r
        y: cy - r
        width: Math.max(1, 2 * r)
        height: Math.max(1, 2 * r)
        radius: r
        antialiasing: true
    }

    // (Throughout: what follows his hand or the clock does so only while it is shown, `visible ?
    // ... : ...`; every instance holds every item, and hidden ones would otherwise re-evaluate
    // every frame he moves.)

    // ---- ground layer ---------------------------------------------------------------------
    Item {
        visible: props.part === "ground"

        SandWriting {
            look: props.look
            sos: props.p.sos || null
            pal: props.pal || ({})
            k: props.k
        }

        // The crab's holes, dark dimples in the sand.
        Repeater {
            model: props.p.holes || []
            delegate: Rectangle {
                required property var modelData
                readonly property point o: props.at(modelData)
                x: o.x - width / 2
                y: o.y - height / 2
                width: Math.max(2, 7 * props.k)
                height: Math.max(1, 2.6 * props.k)
                radius: height / 2
                antialiasing: true
                color: Qt.darker(props.pal.sandShade || "#c9a36a", 1.45)
            }
        }

        // Digging: the hole (and where he came up, if on land), the heap of sand beside it, and
        // sand flying out while he digs.
        Item {
            id: digging
            readonly property var d: props.p.dig || null
            readonly property point o: d ? props.at(d.at) : Qt.point(0, 0)
            readonly property real w: d ? (10 + 28 * d.depth) * props.k : 0
            readonly property real side: d && d.at.u < 0 ? 1 : -1
            visible: !!d
            Rectangle {
                x: digging.o.x + digging.side * (digging.w * 0.6 + 4 * props.k)
                y: digging.o.y - digging.w * 0.22
                width: Math.max(2, digging.w * 0.9)
                height: Math.max(1, digging.w * 0.32)
                radius: height / 2
                antialiasing: true
                color: Qt.tint(props.pal.sandLit || "#f6d08c", Qt.alpha(props.pal.sandShade || "#c9a36a", 0.55))
                transform: Translate { x: digging.side < 0 ? -digging.w * 0.9 : 0 }
            }
            Rectangle {
                x: digging.o.x - digging.w / 2
                y: digging.o.y - digging.w * 0.15
                width: Math.max(2, digging.w)
                height: Math.max(1, digging.w * 0.3)
                radius: height / 2
                antialiasing: true
                color: Qt.darker(props.pal.sandShade || "#c9a36a", 1.6)
            }
            Rectangle {
                readonly property point e: digging.d && digging.d.exit ? props.at(digging.d.exit) : Qt.point(0, 0)
                visible: !!digging.d && !!digging.d.exit
                x: e.x - 15 * props.k
                y: e.y - 4 * props.k
                width: Math.max(2, 30 * props.k)
                height: Math.max(1, 9 * props.k)
                radius: height / 2
                antialiasing: true
                color: Qt.darker(props.pal.sandShade || "#c9a36a", 1.6)
            }
            Repeater {
                model: digging.d && digging.d.fly ? 4 : 0
                delegate: Rectangle {
                    required property int index
                    readonly property real life: (props.time * 1.6 + index / 4) % 1
                    readonly property real r: 1.6 * props.k
                    x: digging.o.x + digging.side * life * (digging.w * 0.9 + 6 * props.k) - r
                    y: digging.o.y - (Math.sin(Math.PI * life) * 26) * props.k - r
                    width: Math.max(1, 2 * r)
                    height: Math.max(1, 2 * r)
                    radius: r
                    antialiasing: true
                    color: props.pal.sandShade || "#c9a36a"
                }
            }
        }

        // Spear fishing: fish circling his legs in the water.
        Repeater {
            model: props.p.spear ? props.p.spear.fish : 0
            delegate: Fish {
                required property int index
                readonly property real a: props.time * (0.9 + index * 0.25) + index * 2.1
                x: props.heroX + Math.cos(a) * 20 * props.k
                y: props.heroY + (2 + Math.sin(a) * 4) * props.k
                size: 0.8
                tone: Qt.alpha(Qt.darker(props.pal.seaFar || "#1f5f86", 1.4), 0.6)
                transform: Scale { xScale: Math.sin(a) > 0 ? 1 : -1 }
            }
        }

        // Chess in the sand: a scratched four-by-four board, his pebbles and the crab's shells.
        Item {
            id: board
            readonly property var g: props.p.chess || null
            readonly property point o: g ? props.at(g.at) : Qt.point(0, 0)
            readonly property real w: 36 * props.k
            readonly property real d: 13 * props.k
            visible: !!g && props.part === "ground"
            // A point on the board, in squares from its far left corner (0 to 4 each way).
            function square(c, r) {
                const half = w / 2 * (0.84 + 0.16 * r / 4)
                return Qt.point(o.x - half + 2 * half * c / 4, o.y - d / 2 + d * r / 4)
            }
            Shape {
                preferredRendererType: props.renderer
                ShapePath {
                    strokeColor: Qt.darker(props.pal.sandShade || "#c9a36a", 1.3)
                    strokeWidth: Math.max(1, 0.9 * props.k)
                    fillColor: "transparent"
                    PathSvg {
                        path: {
                            if (!board.g) return ""
                            const lines = []
                            for (let i = 0; i <= 4; i++) {
                                const a = board.square(i, 0), b = board.square(i, 4), c = board.square(0, i), e = board.square(4, i)
                                lines.push(`M ${a.x} ${a.y} L ${b.x} ${b.y}`, `M ${c.x} ${c.y} L ${e.x} ${e.y}`)
                            }
                            return lines.slice(0, Math.ceil(lines.length * board.g.drawn)).join(" ")
                        }
                    }
                }
            }
            Repeater {
                model: board.g && board.g.drawn >= 1 ? props.chessPieces(board.g.moves) : []
                delegate: Rectangle {
                    required property var modelData
                    required property int index
                    readonly property real fly: board.g.flipped
                    readonly property point sq: board.square(modelData.c + 0.5, modelData.r + 0.5)
                    readonly property real r: 1.9 * props.k
                    x: sq.x + (Shapes.hash(index * 2.3) - 0.5) * 44 * props.k * fly - r
                    y: sq.y + ((Shapes.hash(index * 4.1) - 0.3) * 14 - 10 * Math.sin(Math.PI * fly)) * props.k * fly - r
                    width: Math.max(1, 2 * r)
                    height: Math.max(1, 2 * r * 0.8)
                    radius: r
                    antialiasing: true
                    color: modelData.mine ? "#5f6670" : "#f4ead8"
                }
            }
        }

        // Hammock posts, and the hammock itself while nobody is in it.
        Repeater {
            model: props.p.hammock ? [0, 1] : []
            delegate: Shape {
                id: post
                required property int index
                readonly property var h: props.p.hammock
                readonly property point foot: props.at(index === 0 ? h.a : h.b)
                readonly property real tall: 30 * props.k * h.posts[index]
                visible: tall > 0
                preferredRendererType: props.renderer
                ShapePath {
                    strokeColor: props.pal.trunkDark || "#6e4730"
                    strokeWidth: Math.max(1, 2.6 * props.k)
                    fillColor: "transparent"
                    capStyle: ShapePath.RoundCap
                    PathSvg {
                        path: `M ${post.foot.x} ${post.foot.y} L ${post.foot.x} ${post.foot.y - post.tall}`
                              + ` M ${post.foot.x} ${post.foot.y - post.tall + 3 * props.k} L ${post.foot.x - 2 * props.k} ${post.foot.y - post.tall - 1 * props.k}`
                    }
                }
            }
        }

        Repeater {
            model: props.p.coconut === "ground" || props.p.coconut === "dropped" ? (props.p.coconut === "dropped" ? 2 : 1) : 0
            delegate: Blob {
                required property int index
                cx: props.heroX + (10 + index * 5) * props.k
                cy: props.heroY - 2.5 * props.k
                r: (props.p.coconut === "dropped" ? 3.5 : 5) * props.k
                color: index === 0 ? (props.pal.trunkDark || "#6e4730") : "#f4efe0"
            }
        }
    }

    // ---- his grip ---------------------------------------------------------------------------
    // What he holds, and in which hands: his fingers close over it, drawn in front of it (his
    // palm, behind it, is the puppet's own hand), so it sits in his hand rather than on it.
    readonly property bool together: Math.hypot(handAt.x - leftHandAt.x, handAt.y - leftHandAt.y) < 18 * k
    readonly property bool holdsRight: !!(p.spear || p.rod || p.held || p.coconut === "hand" || p.book || p.conch
        || p.staff || p.stick || (p.bottle && p.bottle.state === "hand") || (p.cook && p.cook.skewer === "hand")
        || (p.umbrella && !p.umbrella.planted) || p.balloons || (p.friend && p.friend.held))
    readonly property bool holdsLeft: !!(p.spear || p.balloons || (p.friend && p.friend.held)
        || ((p.coconut === "hand" || (p.held && flotsam.includes(p.held))) && together))
    component Grip: Item {
        id: gripHand
        property point at
        property real angle: 0
        property color tone: props.skin
        x: gripHand.at.x
        y: gripHand.at.y
        rotation: gripHand.angle
        scale: props.k
        transformOrigin: Item.TopLeft
        // Four fingers curled round in front, each lit on top and shaded underneath...
        Repeater {
            model: 4
            delegate: Rectangle {
                required property int index
                x: -3.9 + index * 1.95
                y: -0.2 + [0.4, 0, 0.05, 0.5][index]
                width: 2.15
                height: 3.3
                radius: 1.07
                antialiasing: true
                gradient: Gradient {
                    GradientStop { position: 0; color: Qt.lighter(gripHand.tone, 1.08) }
                    GradientStop { position: 0.55; color: gripHand.tone }
                    GradientStop { position: 1; color: Qt.darker(gripHand.tone, 1.16) }
                }
                border.color: Qt.alpha(Qt.darker(props.skinShade, 1.25), 0.55)
                border.width: 0.35
            }
        }
        // ...and the thumb across the top.
        Rectangle {
            x: -3.8
            y: -2.6
            width: 4.6
            height: 2.1
            radius: 1.05
            rotation: -14
            antialiasing: true
            gradient: Gradient {
                GradientStop { position: 0; color: Qt.lighter(gripHand.tone, 1.06) }
                GradientStop { position: 1; color: Qt.darker(gripHand.tone, 1.1) }
            }
            border.color: Qt.alpha(Qt.darker(props.skinShade, 1.25), 0.5)
            border.width: 0.35
        }
    }

    // ---- front layer ----------------------------------------------------------------------
    Item {
        visible: props.part === "front"

        // Spear fishing: the sharpened stick in both hands, upright; under the surface its tip
        // is only a faint shape. A splash where it goes in, and what comes up on it.
        Item {
            id: spearing
            readonly property var sp: props.p.spear || null
            readonly property bool carried: props.st.clip === "walk"
            readonly property point butt: !visible ? Qt.point(0, 0) : carried ? Qt.point(props.handAt.x + 2 * props.k, props.handAt.y - 38 * props.k)
                                                 : Qt.point(props.grip.x, props.grip.y - 30 * props.k)
            readonly property point tip: !visible ? Qt.point(0, 0) : carried ? Qt.point(props.handAt.x - 1 * props.k, props.handAt.y + 24 * props.k)
                                                 : Qt.point(props.grip.x, props.grip.y + 40 * props.k)
            readonly property real surface: visible ? props.heroY : 0
            readonly property bool wet: (props.st.sink || 0) > 0
            readonly property real dry: wet ? Math.min(tip.y, surface) : tip.y
            visible: !!sp
            Shape {
                preferredRendererType: props.renderer
                ShapePath {
                    strokeColor: props.pal.trunkDark || "#6e4730"
                    strokeWidth: Math.max(1, 1.8 * props.k)
                    fillColor: "transparent"
                    capStyle: ShapePath.RoundCap
                    PathSvg { path: `M ${spearing.butt.x} ${spearing.butt.y} L ${spearing.tip.x + (spearing.butt.x - spearing.tip.x) * (spearing.tip.y - spearing.dry) / Math.max(1, spearing.tip.y - spearing.butt.y)} ${spearing.dry}` }
                }
                ShapePath {
                    strokeColor: Qt.alpha(props.pal.trunkDark || "#6e4730", 0.3)
                    strokeWidth: Math.max(1, 1.8 * props.k)
                    fillColor: "transparent"
                    PathSvg { path: spearing.tip.y > spearing.dry ? `M ${spearing.tip.x} ${spearing.dry} L ${spearing.tip.x} ${spearing.tip.y}` : "" }
                }
            }
            Loader {
                active: !!spearing.sp && !!spearing.sp.on
                x: spearing.tip.x
                y: Math.min(spearing.tip.y, spearing.surface) - 3 * props.k
                sourceComponent: Fish {
                    size: spearing.sp && spearing.sp.on === "boot" ? 1.3 : 1.2
                    tone: spearing.sp && spearing.sp.on === "boot" ? "#4a3b30" : "#9fb9c9"
                    rotation: 80 + 12 * Math.sin(props.time * 9)
                }
            }
            Repeater {
                model: spearing.sp && spearing.sp.splash >= 0 ? 7 : 0
                delegate: Rectangle {
                    required property int index
                    readonly property real f: spearing.sp.splash / 0.8
                    readonly property real a: Math.PI * (0.15 + 0.7 * index / 6)
                    readonly property real r: (1 + index % 2) * props.k
                    x: spearing.tip.x + Math.cos(a) * f * 12 * props.k - r
                    y: spearing.surface - (Math.sin(a) * f * 16 - f * f * 12) * props.k - r
                    width: 2 * r
                    height: 2 * r
                    radius: r
                    color: props.pal.foam || "white"
                    opacity: 1 - f
                }
            }
        }

        // A big leaf held over his head against the rain (`leaf`), or, "down", flung on the
        // sand beside him while he tells the sky what he thinks of it.
        Shape {
            id: leaf
            readonly property bool up: props.p.leaf === true
            visible: !!props.p.leaf
            x: up ? props.grip.x : props.heroX - 34 * props.k
            y: up ? props.grip.y - 3 * props.k : props.heroY + 3 * props.k
            transform: Scale { xScale: props.k; yScale: props.k * (leaf.up ? 1 : 0.5) }
            rotation: up ? -4 : 0
            preferredRendererType: props.renderer
            ShapePath {
                strokeColor: props.look.inkColor
                strokeWidth: props.look.inkWidth / Math.max(0.01, props.k)
                joinStyle: ShapePath.RoundJoin
                fillColor: props.look.leafA
                PathSvg { path: "M -36 3 Q -30 -9 -16 -14 Q 0 -19 18 -14 Q 31 -9 38 4 Q 26 0 14 2 Q 2 -1 -10 2 Q -24 0 -36 3 Z" }
            }
            ShapePath {
                strokeColor: props.look.leafDarkA
                strokeWidth: 1.3
                fillColor: "transparent"
                capStyle: ShapePath.RoundCap
                PathSvg { path: "M -33 2 Q 0 -13 35 3 M -16 -3 L -20 -11 M 0 -6 L 0 -16 M 16 -3 L 20 -11" }
            }
        }

        // Rain catching: a coconut shell held up, filling, then tipped to drink. (Held up, it sits
        // on his hands, cupped in them.)
        Item {
            id: shell
            readonly property var sh: props.p.shell || null
            readonly property real fill: sh ? sh.fill : 0
            visible: !!sh
            x: props.grip.x
            y: props.grip.y - (sh && sh.up ? 5 : 0) * props.k
            Shape {
                scale: props.k * 1.35
                transformOrigin: Item.TopLeft
                rotation: shell.sh && !shell.sh.up ? 35 : 0
                preferredRendererType: props.renderer
                ShapePath {
                    strokeColor: "#4a2f1e"
                    strokeWidth: 0.8
                    fillColor: "#8a5a35"
                    PathSvg { path: "M -6 0 A 6 4.6 0 0 0 6 0 Z" }
                }
                ShapePath {
                    strokeColor: "transparent"
                    fillColor: shell.fill > 0.05 ? "#8fd0ef" : "transparent"
                    PathSvg { path: `M -5 0.2 L 5 0.2 A 5 ${Math.max(0.3, 3.6 * shell.fill)} 0 0 1 -5 0.2 Z` }
                }
            }
        }

        // A seagull coming down on the SOS, standing its ground, and off again.
        Seagull {
            readonly property var g: props.p.gull || null
            readonly property point o: g ? props.at(g.at) : Qt.point(0, 0)
            visible: !!g
            x: o.x
            y: o.y - (g && g.lift ? g.lift * props.k : 0)
            phase: g ? g.phase : "stand"
            f: g ? g.f : 1
            dir: g ? (g.phase === "away" ? g.dir : -g.dir) : 1
            k: props.k
            time: visible ? props.time : 0
        }

        // A rag tied to a stick, waved at a ship on the horizon.
        Shape {
            id: rag
            visible: !!props.p.rag
            readonly property point tip: visible ? Qt.point(props.handAt.x + 4 * props.k, props.handAt.y - 34 * props.k) : Qt.point(0, 0)
            readonly property real flap: visible ? Math.sin(props.time * 9) : 0
            preferredRendererType: props.renderer
            ShapePath {
                strokeColor: props.pal.trunkDark || "#6e4730"
                strokeWidth: Math.max(1, 1.6 * props.k)
                fillColor: "transparent"
                capStyle: ShapePath.RoundCap
                PathSvg { path: rag.visible ? `M ${props.handAt.x} ${props.handAt.y + 6 * props.k} L ${rag.tip.x} ${rag.tip.y}` : "" }
            }
            ShapePath {
                strokeColor: "transparent"
                fillColor: "#f4f1e8"
                PathSvg {
                    path: {
                        const t = rag.tip, k = props.k, f = rag.flap
                        return `M ${t.x} ${t.y} Q ${t.x + 8 * k} ${t.y - 3 * k + f * 3 * k} ${t.x + 16 * k} ${t.y + f * 2 * k}`
                             + ` L ${t.x + 15 * k} ${t.y + 9 * k + f * 2 * k} Q ${t.x + 7 * k} ${t.y + 7 * k - f * 3 * k} ${t.x} ${t.y + 9 * k} Z`
                    }
                }
            }
        }

        // A coconut dropping from the crown onto his head (up the palm).
        Rectangle {
            readonly property real f: props.p.falling === undefined ? -1 : props.p.falling
            visible: f >= 0 && f <= 1
            readonly property real r: 5 * props.k
            x: props.heroX + 3 * props.k - r
            y: props.heroY + props.sunk - (112 + 70 * (1 - f * f)) * props.k - r
            width: Math.max(1, 2 * r)
            height: Math.max(1, 2 * r)
            radius: r
            antialiasing: true
            color: props.pal.trunkDark || "#6e4730"
        }

        // Wearing the lifebuoy round his waist.
        Flotsam {
            visible: !!props.p.ring
            kind: "ring"
            x: props.heroX
            y: props.heroY + props.sunk - 42 * props.k
            k: props.k * 2
            transform: Scale { yScale: 0.38 }
        }

        // Playing with the beach ball: up off his hands and down again, until it gets away.
        Flotsam {
            readonly property var b: props.p.ball || null
            readonly property real lost: b && b.lost !== undefined ? b.lost : -1
            visible: !!b && lost < 2.5
            kind: "ball"
            x: !visible ? 0 : props.grip.x + (lost >= 0 ? lost * 30 : 0) * props.k
            y: !visible ? 0 : props.grip.y - (lost >= 0 ? 60 * Math.sin(Math.min(Math.PI, lost * 1.6)) - 20 * lost : 10 + 45 * Math.abs(Math.sin((b ? b.t : 0) * 2.4))) * props.k
            k: props.k * 1.2
        }

        // His coconut friend while he carves it, and then on its stump (the camp draws it from
        // the next slot on); and what it "says", in its own small thought bubble.
        CoconutFriend {
            readonly property var f: props.p.friend || null
            readonly property point o: !visible ? Qt.point(0, 0) : f && !f.held ? props.at(CampPlan.FRIEND) : props.grip
            visible: !!f
            x: o.x
            y: o.y + (f && f.held ? 10 * props.k : 0)
            k: props.k * 1.4
            stump: !!f && !f.held
            carved: f ? f.carved : 0
            wood: props.pal.trunk || "#9a6a45"
            woodDark: props.pal.trunkDark || "#6e4730"
            leaf: props.pal.leaf || "#3f8f5a"
        }
        ThoughtBubble {
            readonly property var says: props.p.friendSays || null
            readonly property point o: props.at(CampPlan.FRIEND)
            info: says && says.icon ? says : null
            unit: 1.6 * props.k
            // On its far side from him (he sits to its right), so it is plainly the coconut's.
            tailRight: true
            x: o.x - 3 * props.k - width
            y: o.y - 40 * props.k - height
        }

        // Fishing: rod from the hand, line to a bobber out in the water, the catch on the line.
        Item {
            id: fishing
            visible: !!props.p.rod
            readonly property var rod: props.p.rod || { side: 1, line: 0, reel: 0, dip: false }
            readonly property point tip: visible ? Qt.point(props.handAt.x + rod.side * 30 * props.k, props.handAt.y - 26 * props.k) : Qt.point(0, 0)
            readonly property var water: visible ? props.look.islandPoint(props.st.u + rod.side * 0.55, 1.35) : Qt.point(0, 0)
            readonly property real out: rod.line * (1 - rod.reel)
            readonly property point bobber: Qt.point(tip.x + (water.x - tip.x) * out,
                                                     tip.y + (water.y - tip.y) * out + (rod.dip ? 2 * props.k : 0))
            Shape {
                preferredRendererType: props.renderer
                ShapePath {
                    strokeColor: props.pal.trunkDark || "#6e4730"
                    strokeWidth: Math.max(1, 1.4 * props.k)
                    fillColor: "transparent"
                    capStyle: ShapePath.RoundCap
                    startX: fishing.visible ? props.handAt.x : 0; startY: fishing.visible ? props.handAt.y : 0
                    PathLine { x: fishing.tip.x; y: fishing.tip.y }
                }
                ShapePath {
                    strokeColor: "#e8eef2"
                    strokeWidth: 0.8
                    fillColor: "transparent"
                    startX: fishing.tip.x; startY: fishing.tip.y
                    PathQuad {
                        x: fishing.bobber.x; y: fishing.bobber.y
                        controlX: (fishing.tip.x + fishing.bobber.x) / 2
                        controlY: Math.max(fishing.tip.y, fishing.bobber.y) + 6 * props.k * fishing.out
                    }
                }
            }
            Blob {
                visible: fishing.out > 0.05 && !fishing.rod.catch
                cx: fishing.bobber.x; cy: fishing.bobber.y; r: 1.8 * props.k
                color: "#e2493b"
            }
            Loader {
                active: !!fishing.rod.catch && fishing.rod.reel > 0.15
                x: fishing.bobber.x
                y: fishing.bobber.y
                sourceComponent: catchShape
            }
        }

        Loader {
            active: !!props.p.held && !props.flotsam.includes(props.p.held) && !["scissors", "phone", "map", "hat"].includes(props.p.held)
            x: props.handAt.x
            y: props.handAt.y
            sourceComponent: catchShape
        }
        // His own hat, in his hand.
        StrawHat {
            visible: props.p.held === "hat"
            x: props.handAt.x
            y: props.handAt.y + 4 * props.k
            k: props.k
            tilt: 10
            ink: props.look.inkColor
            inkWidth: props.look.inkWidth * 0.85
        }
        // Scissors in his right hand: held up, or snipping (blades opening and closing) at his
        // beard, the points towards his chin, or at his hair over his ear.
        Flotsam {
            visible: props.p.held === "scissors"
            kind: "scissors"
            open: !!props.p.clippings && Math.floor(props.time * 6) % 2 === 0
            x: props.handAt.x
            y: props.handAt.y + 3 * props.k
            rotation: props.st.clip === "snip" ? 55 : (props.st.clip === "snipHair" ? -20 : 0)
            k: props.k * 0.85
        }
        // A phone held up for a selfie, its flash going off.
        Flotsam {
            visible: props.p.held === "phone"
            kind: "phone"
            x: props.handAt.x
            y: props.handAt.y + 2 * props.k
            k: props.k
        }
        Shape {
            visible: props.p.held === "phone" && !!props.p.flash
            x: props.handAt.x
            y: props.handAt.y - 10 * props.k
            scale: props.k * 1.4
            preferredRendererType: props.renderer
            ShapePath {
                strokeColor: "transparent"
                fillColor: "#fffbe6"
                PathSvg { path: "M 0 -9 L 2 -2 L 9 0 L 2 2 L 0 9 L -2 2 L -9 0 L -2 -2 Z" }
            }
        }
        // A map unfolded in both hands; `turn` rotates it the right way up.
        Item {
            visible: props.p.held === "map"
            x: props.grip.x
            y: props.grip.y + 2 * props.k
            rotation: (props.p.turn || 0) * 180
            Flotsam {
                kind: "map"
                y: 7 * 1.3 * props.k
                k: props.k * 1.3
            }
        }
        // Clippings falling from the scissors to the sand while he snips: beard from his chin,
        // hair from beside his head.
        Repeater {
            model: props.p.clippings ? 9 : 0
            delegate: Rectangle {
                required property int index
                readonly property real phase: ((props.p.clippings ? props.p.clippings.t : 0) * 0.8 + index / 9) % 1
                readonly property real drop: props.heroY + props.sunk - props.handAt.y
                x: props.handAt.x + (Math.sin(index * 2.3 + phase * 5) * 3 + (index % 3 - 1) * 2) * props.k
                y: props.handAt.y + drop * phase * phase
                width: Math.max(1, 1.8 * props.k)
                height: Math.max(1, 0.9 * props.k)
                rotation: index * 40 + phase * 200
                antialiasing: true
                color: props.p.clippings && props.p.clippings.from === "head" ? "#5a3d28" : "#6b4a32"
                opacity: phase < 0.9 ? 1 : (1 - phase) * 10
            }
        }

        // Things that washed up or fell from the sky, held. Between his hands when they meet;
        // otherwise in his right hand: held up on it when the arm is raised, hanging from it
        // when the arm is down (so walking, or with his arms flung wide, nothing floats).
        Flotsam {
            readonly property string what: props.p.held || "ball"
            readonly property real tall: ({ ring: 18, ball: 14, chair: 34, duck: 16, flipflop: 17, book: 13, coconut: 11, coin: 10, pizza: 6 })[what] || 12
            readonly property bool together: visible && props.together
            readonly property bool raised: visible && props.handAt.y < props.heroY + props.sunk - 70 * props.k
            readonly property real size: what === "chair" ? 1 : 1.15
            visible: !!props.p.held && props.flotsam.includes(props.p.held)
            kind: what
            x: !visible ? 0 : together ? props.grip.x : props.handAt.x
            y: !visible ? 0 : (together ? props.grip.y : props.handAt.y) + (together || raised ? 4 : (tall * size - 3)) * props.k
            k: props.k * size
        }

        Component {
            id: catchShape
            Shape {
                id: caught
                readonly property string kind: props.p.held || (props.p.rod && props.p.rod.catch) || "boot"
                readonly property bool fish: kind === "fish" || kind === "bigFish" || kind === "burntFish" || kind === "roastFish"
                scale: (kind === "bigFish" ? 2 : (fish || kind === "boot" ? 1.4 : 1)) * props.k
                transformOrigin: Item.TopLeft
                // Seen from in front or behind, a plank or a log in his hand points into the
                // picture, end-on and short: drawn across, it would run through him.
                transform: Scale { xScale: (caught.kind === "plank" || caught.kind === "log") && (props.facing === "front" || props.facing === "back") ? 0.3 : 1 }
                preferredRendererType: props.renderer
                ShapePath {
                    strokeColor: "transparent"
                    fillColor: ({ boot: "#4a3b30", stone: "#8c8f96", plank: props.pal.trunk || "#9a6a45",
                                  log: props.pal.trunkDark || "#6e4730", burntFish: "#2a2420", roastFish: "#c98a3a" })[caught.kind] || "#9fb9c9"
                    PathSvg {
                        path: ({
                            boot: "M -3 -1 L 1 -1 L 1 4 L 6 5 L 6 8 L -3 8 Z",
                            stone: "M -4 -2 Q -4 -5 0 -5 Q 4 -5 4 -1 Q 4 2 0 2 Q -4 2 -4 -2 Z",
                            plank: "M -16 -3 L 16 -3 L 16 2 L -16 2 Z",
                            log: "M -18 -3 L 16 -4 Q 20 -4 20 0 Q 20 4 16 4 L -18 3 Z",
                        })[caught.kind] || "M -6 3 Q -1 -2 4 2 L 7 0 L 7 6 L 4 4 Q -1 8 -6 3 Z"
                    }
                }
            }
        }

        // The coconut in his hands while he smashes it, then its two halves.
        Blob {
            visible: props.p.coconut === "hand"
            cx: visible ? (props.handAt.x + props.leftHandAt.x) / 2 : 0
            cy: visible ? Math.min(props.handAt.y, props.leftHandAt.y) - 2 * props.k : 0
            r: 5 * props.k
            color: props.pal.trunkDark || "#6e4730"
        }
        Repeater {
            model: props.p.coconut === "open" ? 2 : 0
            delegate: Blob {
                required property int index
                cx: index === 0 ? props.handAt.x : props.leftHandAt.x
                cy: (index === 0 ? props.handAt.y : props.leftHandAt.y) - 2 * props.k
                r: 4 * props.k
                color: index === 0 ? "#f4efe0" : (props.pal.trunkDark || "#6e4730")
            }
        }

        Shark {
            look: props.look
            info: props.p.shark || null
            lost: props.p.rodLost || null
            k: props.k
            pal: props.pal || ({})
            time: props.time
        }

        // Holiday things in hand: a book, a conch-shell shofar, a staff raised over the sea.
        Item {
            visible: !!props.p.book
            x: (props.handAt.x + props.leftHandAt.x) / 2
            y: Math.min(props.handAt.y, props.leftHandAt.y)
            Rectangle {
                x: -7 * props.k; y: -9 * props.k
                width: Math.max(2, 14 * props.k); height: Math.max(2, 10 * props.k)
                antialiasing: true
                color: "#7a3b2e"
            }
            Rectangle {
                x: -6 * props.k; y: -8 * props.k
                width: Math.max(1, 12 * props.k); height: Math.max(1, 8 * props.k)
                antialiasing: true
                color: "#f4efe0"
                Rectangle { x: parent.width / 2; width: Math.max(1, 0.8 * props.k); height: parent.height; color: "#cbbd9c" }
            }
        }
        Shape {
            visible: !!props.p.conch
            x: props.handAt.x
            y: props.handAt.y
            scale: props.k
            transformOrigin: Item.TopLeft
            preferredRendererType: props.renderer
            ShapePath {
                strokeColor: "transparent"
                fillColor: "#f2d3b8"
                PathSvg { path: "M -2 -2 Q 6 -10 14 -4 Q 16 0 11 2 Q 4 3 -2 1 Z" }
            }
            ShapePath {
                strokeColor: "transparent"
                fillColor: "#d8a07a"
                PathSvg { path: "M 4 -2 Q 9 -6 12 -3 Q 9 -1 4 -2 Z" }
            }
        }
        Rectangle {
            visible: !!props.p.staff
            x: props.handAt.x - 1 * props.k
            y: props.handAt.y - 34 * props.k
            width: Math.max(1, 2.2 * props.k)
            height: Math.max(2, 50 * props.k)
            antialiasing: true
            color: props.pal.trunkDark || "#6e4730"
        }

        // The stick he drags to write in the sand, from his hand to its tip in the groove.
        Shape {
            id: stick
            visible: !!props.p.stick
            preferredRendererType: props.renderer
            readonly property point tip: props.p.stick ? props.look.islandPoint(props.p.stick.u, props.p.stick.v) : Qt.point(0, 0)
            ShapePath {
                strokeColor: props.pal.trunkDark || "#6e4730"
                strokeWidth: 2.2 * props.k
                fillColor: "transparent"
                capStyle: ShapePath.RoundCap
                startX: stick.visible ? props.handAt.x : 0; startY: stick.visible ? props.handAt.y : 0
                PathLine { x: stick.tip.x; y: stick.tip.y }
            }
        }

        // Juggling: three coconuts, each tossed up out of one hand and caught in the other.
        Repeater {
            id: juggling
            readonly property var coconuts: props.p.juggle ? Animation.juggled(props.p.juggle.t) : []
            model: coconuts.length
            delegate: Blob {
                required property int index
                readonly property var at: juggling.coconuts[index] || ({ x: 0, y: 0 })
                cx: props.heroX + at.x * props.k * (props.facing === "back" ? -1 : 1)
                cy: props.heroY + at.y * props.k + props.sunk
                r: 5.2 * props.k
                color: props.pal.trunkDark || "#6e4730"
                // (Inked, so two passing in the air stay two.)
                border.color: props.look.inkColor
                border.width: props.look.inkWidth * 0.85
            }
        }

        // Something he throws back into the sea (an old boot): from his hand or off his spear's
        // tip, in an arc, turning over as it goes, then a splash where it comes down.
        Item {
            id: tossed
            readonly property var q: props.p.tossed || null
            readonly property point from: !q ? Qt.point(0, 0) : (q.from === "spear" ? Qt.point(spearing.tip.x, Math.min(spearing.tip.y, spearing.surface) - 3 * props.k) : props.handAt)
            readonly property point to: q ? props.look.islandPoint(q.to.u, q.to.v) : Qt.point(0, 0)
            visible: !!q

            Loader {
                active: !!tossed.q && tossed.q.t < 1
                x: tossed.from.x + (tossed.to.x - tossed.from.x) * (tossed.q ? tossed.q.t : 0)
                y: tossed.from.y + (tossed.to.y - tossed.from.y) * (tossed.q ? tossed.q.t : 0)
                   - Math.sin(Math.PI * (tossed.q ? tossed.q.t : 0)) * 44 * props.k
                rotation: tossed.q ? tossed.q.t * 400 * tossed.q.side : 0
                sourceComponent: catchShape
            }
            Repeater {
                model: tossed.q && tossed.q.splash >= 0 && tossed.q.splash < 0.8 ? 11 : 0
                delegate: Rectangle {
                    required property int index
                    readonly property real f: tossed.q.splash / 0.8
                    readonly property real a: Math.PI * (0.1 + 0.8 * index / 10)
                    readonly property real r: (1.6 + 0.8 * (index % 3)) * props.k
                    x: tossed.to.x + Math.cos(a) * f * 26 * props.k - r
                    y: tossed.to.y - (Math.sin(a) * f * 40 - f * f * 30) * props.k - r
                    width: 2 * r
                    height: 2 * r
                    radius: r
                    color: props.pal.foam || "white"
                    opacity: 1 - f
                }
            }
        }

        // The bottle: in his hand, flying, then bobbing out at sea. A green glass bottle with a
        // cork and the rolled-up letter inside, big enough to read at a glance. Once it drifts
        // off, the world draws it (SeaBottle.qml).
        Item {
            id: bottle
            readonly property var b: props.p.bottle || null
            readonly property bool afloat: !!b && b.state === "floating"
            readonly property point at: {
                if (!b) return Qt.point(-1000, -1000)
                if (b.state === "hand") return props.handAt
                if (b.state === "flying") {
                    const to = props.look.islandPoint(b.to.u, b.to.v)
                    const f = b.t
                    return Qt.point(props.handAt.x + (to.x - props.handAt.x) * f,
                                    props.handAt.y + (to.y - props.handAt.y) * f - Math.sin(Math.PI * f) * 40 * props.k)
                }
                const w = props.look.islandPoint(b.at.u, b.at.v)
                return Qt.point(w.x, w.y + Math.sin(props.time * 2.2) * 1.5 * props.k)
            }
            visible: !!b
            x: at.x
            y: at.y

            // The splash as it lands.
            Repeater {
                model: bottle.afloat && bottle.b.splash !== undefined && bottle.b.splash < 0.8 ? 7 : 0
                delegate: Rectangle {
                    required property int index
                    readonly property real f: bottle.b.splash / 0.8
                    readonly property real a: Math.PI * (0.15 + 0.7 * index / 6)
                    readonly property real r: (1 + index % 2) * props.k
                    x: Math.cos(a) * f * 14 * props.k - r
                    y: -(Math.sin(a) * f * 20 - f * f * 16) * props.k - r
                    width: 2 * r
                    height: 2 * r
                    radius: r
                    color: props.pal.foam || "white"
                    opacity: 1 - f
                }
            }

            // A soft patch of lighter water round it while it floats (no outline), gone by the
            // time it reaches the shore.
            Repeater {
                model: bottle.afloat ? 3 : 0
                delegate: Rectangle {
                    required property int index
                    readonly property real w: (30 - 7 * index) * props.k * (1 + 0.08 * Math.sin(props.time * 2.2))
                    x: -w / 2
                    y: -w * 0.08
                    width: w
                    height: w * 0.22
                    radius: height / 2
                    color: props.pal.foam || "white"
                    opacity: 0.09 * Math.max(0, Math.min(1, ((bottle.b ? bottle.b.at.v : 1) - 1.02) / 0.15))
                }
            }

            Item {
                rotation: bottle.b && bottle.b.state === "flying" ? bottle.b.t * 540 : (bottle.afloat ? 72 : 0)

                Shape {
                    scale: props.k
                    transformOrigin: Item.TopLeft
                    preferredRendererType: Shape.CurveRenderer
                    ShapePath {
                        strokeColor: "transparent"
                        fillColor: "#6fb89b"
                        PathSvg { path: "M -2.4 -21 L 2.4 -21 L 2.4 -16 Q 6 -14 6 -9 L 6 3 Q 6 6 3 6 L -3 6 Q -6 6 -6 3 L -6 -9 Q -6 -14 -2.4 -16 Z" }
                    }
                    ShapePath {
                        strokeColor: "transparent"
                        fillColor: "#efe2c2"
                        PathSvg { path: "M -3 -8 L 3 -8 L 3 3 L -3 3 Z" }
                    }
                    ShapePath {
                        strokeColor: "transparent"
                        fillColor: Qt.rgba(1, 1, 1, 0.45)
                        PathSvg { path: "M -4.6 -9 L -3.2 -9 L -3.2 3 L -4.6 3 Z" }
                    }
                    ShapePath {
                        strokeColor: "transparent"
                        fillColor: "#a0744a"
                        PathSvg { path: "M -2.2 -25 L 2.2 -25 L 2.2 -20.5 L -2.2 -20.5 Z" }
                    }
                }
            }
        }
    }

    Grip {
        visible: props.part === "front" && props.holdsRight
        at: visible ? props.handAt : Qt.point(0, 0)
        angle: visible ? Animation.forearmAngle(props.pose, props.facing, "right") : 0
        tone: props.skin
    }
    Grip {
        visible: props.part === "front" && props.holdsLeft
        at: visible ? props.leftHandAt : Qt.point(0, 0)
        angle: visible ? Animation.forearmAngle(props.pose, props.facing, "left") : 0
        tone: props.skinShade
    }

    // ---- by depth: under him or over him --------------------------------------------------

    // The signal fire: a teepee of driftwood, big flames, and a column of smoke rising into the
    // sky (blown back down over him when the wind turns).
    Item {
        id: beacon
        readonly property var b: props.p.beacon || null
        readonly property point o: b ? props.at(b.at) : Qt.point(0, 0)
        visible: !!b && props.layerFor(b.at.v) === props.part
        Shape {
            preferredRendererType: props.renderer
            ShapePath {
                strokeColor: props.pal.trunkDark || "#6e4730"
                strokeWidth: Math.max(1, 2.4 * props.k)
                fillColor: "transparent"
                capStyle: ShapePath.RoundCap
                PathSvg {
                    path: {
                        if (!beacon.b) return ""
                        const o = beacon.o, k = props.k, h = 34 * beacon.b.built, n = Math.ceil(7 * beacon.b.built)
                        let d = ""
                        for (let i = 0; i < n; i++) {
                            const x = (i / 6 - 0.5) * 30
                            d += ` M ${o.x + x * k} ${o.y + (i % 2) * k} L ${o.x + x * 0.15 * k} ${o.y - h * k}`
                        }
                        return d
                    }
                }
            }
        }
        // (In a layer of their own, as the cooking fire's.)
        Lit {
            readonly property real f: props.k * Math.max(1, beacon.b ? beacon.b.flame : 0) * 2.7
            at: beacon.o
            bounds: props.pixelBox(beacon.o, -9 * props.k - 4 * f, -2 * props.k - 14 * f, 9 * props.k + 4 * f, props.k)
            Repeater {
                model: beacon.visible && beacon.b && beacon.b.flame > 0 ? 4 : 0
                delegate: Flame {
                    required property int index
                    x: (index - 1.5) * 6 * props.k
                    y: -2 * props.k
                    size: beacon.b.flame * (index === 1 || index === 2 ? 2.7 : 2)
                    flicker: 2.5 * Math.sin(props.time * 11 + index * 2.3) + Math.sin(props.time * 27 + index)
                }
            }
        }
    }
    Repeater {
        model: props.p.beacon && props.part === "front" && props.p.beacon.flame > 0 ? 10 : 0
        delegate: Rectangle {
            required property int index
            readonly property var b: props.p.beacon
            readonly property point o: props.at(b.at)
            readonly property real life: (props.time * 0.16 + index / 10) % 1
            readonly property real rise: (30 + 330 * life) * (1 - 0.78 * b.gust)
            readonly property real drift: b.side * (22 * life) * (1 - b.gust) - b.side * 120 * life * b.gust + Math.sin(props.time * 0.7 + index * 2.1) * 5
            readonly property real r: Math.max(0, (6 + 24 * life) * props.k)
            x: o.x + drift * props.k - r
            y: o.y - rise * props.k - r
            width: Math.max(1, 2 * r)
            height: Math.max(1, 2 * r)
            radius: r
            antialiasing: true
            color: Qt.tint("#ecebe6", Qt.rgba(0.45, 0.45, 0.43, 0.3 + 0.4 * life))
            opacity: (1 - life) * 0.6 * Math.min(1, b.flame * 1.4)
        }
    }

    // A crate coming down under a striped parachute, landing on the beach; opened.
    Item {
        id: crate
        readonly property var d: props.p.drop || null
        readonly property point o: d ? props.at(d.at) : Qt.point(0, 0)
        readonly property real fall: d ? d.f : 1
        readonly property real swing: visible ? Math.sin(props.time * 1.4) * 8 * (1 - fall) : 0
        readonly property point box: Qt.point(o.x + swing * props.k, o.y - 330 * (1 - fall) * props.k)
        visible: !!d && (fall < 1 ? props.part === "front" : props.layerFor(d.at.v) === props.part)
        Shape {
            visible: crate.fall < 1
            preferredRendererType: props.renderer
            ShapePath {
                strokeColor: "#8a8f99"
                strokeWidth: Math.max(1, 0.6 * props.k)
                fillColor: "transparent"
                PathSvg {
                    path: {
                        const b = crate.box, k = props.k
                        return `M ${b.x - 8 * k} ${b.y - 14 * k} L ${b.x - 20 * k} ${b.y - 40 * k} M ${b.x + 8 * k} ${b.y - 14 * k} L ${b.x + 20 * k} ${b.y - 40 * k}`
                    }
                }
            }
            ShapePath {
                strokeColor: "transparent"
                fillColor: "#e2493b"
                PathSvg {
                    path: {
                        const b = crate.box, k = props.k
                        return `M ${b.x - 24 * k} ${b.y - 40 * k} Q ${b.x - 22 * k} ${b.y - 62 * k} ${b.x} ${b.y - 62 * k} Q ${b.x + 22 * k} ${b.y - 62 * k} ${b.x + 24 * k} ${b.y - 40 * k} Z`
                    }
                }
            }
            ShapePath {
                strokeColor: "transparent"
                fillColor: "#f7f4ee"
                PathSvg {
                    path: {
                        const b = crate.box, k = props.k
                        return `M ${b.x - 8 * k} ${b.y - 40 * k} Q ${b.x - 7 * k} ${b.y - 61 * k} ${b.x} ${b.y - 62 * k} Q ${b.x + 7 * k} ${b.y - 61 * k} ${b.x + 8 * k} ${b.y - 40 * k} Z`
                    }
                }
            }
        }
        // Once down, the canopy lies on the sand beside it.
        Rectangle {
            visible: crate.fall >= 1
            x: crate.o.x + 10 * props.k
            y: crate.o.y - 3 * props.k
            width: Math.max(2, 30 * props.k)
            height: Math.max(1, 5 * props.k)
            radius: height / 2
            antialiasing: true
            color: "#e2493b"
        }
        Flotsam {
            kind: "crate"
            open: !!crate.d && crate.d.open > 0.5
            x: crate.box.x
            y: crate.box.y
            k: props.k * 1.7
        }
    }

    // A splash from the sea (`spray`: thrown up from `from` on the shore, `f` of the way to him,
    // and then `burst`, breaking over him as he lies there): foam where the wave breaks, a
    // string of water through the air, the biggest of it leading, and drops flying off him.
    Item {
        id: spray
        readonly property var w: props.p.spray || null
        readonly property point a: w ? props.at(w.from) : Qt.point(0, 0)
        // (Lying, he lies along the sand from his feet: it comes down on the middle of him.)
        // (Or on something else: `to`, a point on the island.)
        readonly property point b: w && w.to ? Qt.point(props.at(w.to).x, props.at(w.to).y - 12 * props.k)
                                 : w && w.lying ? Qt.point(props.heroX + (props.facing === "left" ? 1 : -1) * 44 * props.k, props.heroY - 9 * props.k)
                                                : Qt.point(props.heroX, props.heroY - 34 * props.k)
        readonly property real f: w ? w.f : 0
        readonly property real burst: w && w.burst !== undefined ? w.burst : -1
        readonly property real high: Math.max(70 * props.k, 0.4 * Math.hypot(b.x - a.x, b.y - a.y))
        readonly property color water: Qt.tint(props.pal.foam || "white", Qt.alpha(props.pal.lagoon || "#5fd6c6", 0.3))
        visible: !!w && props.part === "front"
        Repeater {
            model: spray.visible && spray.burst < 0 && spray.f < 0.75 ? 14 : 0
            delegate: Rectangle {
                required property int index
                readonly property real up: Math.sin(Math.PI * Math.min(1, spray.f / 0.75))
                readonly property real r: Math.max(1, (3.2 + 4.4 * ((index * 0.53) % 1)) * props.k)
                x: spray.a.x + (index - 6.5) * 8.5 * props.k * (0.6 + 0.4 * up) - r
                y: spray.a.y - (6 + 34 * ((index * 0.37) % 1)) * props.k * up - r
                width: 2 * r
                height: 2 * r
                radius: r
                antialiasing: true
                color: props.pal.foam || "white"
                opacity: 1 - spray.f / 0.75
            }
        }
        Repeater {
            model: spray.visible && spray.burst < 0 ? 14 : 0
            delegate: Rectangle {
                required property int index
                readonly property real g: Math.max(0, Math.min(1, spray.f * 1.14 - index * 0.034))
                readonly property real r: Math.max(1, (7.5 - 0.46 * index) * props.k)
                visible: g > 0
                x: spray.a.x + (spray.b.x - spray.a.x) * g + Math.sin(index * 2.4) * 4 * props.k - r
                y: spray.a.y + (spray.b.y - spray.a.y) * g - spray.high * 4 * g * (1 - g) + Math.cos(index * 1.7) * 3 * props.k - r
                width: 2 * r
                height: 2 * r
                radius: r
                antialiasing: true
                color: index % 3 === 1 ? (props.pal.foam || "white") : spray.water
            }
        }
        // Breaking over him: a sheet of it that flattens out, and drops flying up and off.
        Rectangle {
            readonly property real w: (36 + 44 * Math.max(0, spray.burst)) * props.k
            visible: spray.visible && spray.burst >= 0
            x: spray.b.x - w / 2
            y: spray.b.y - height / 2
            width: w
            height: Math.max(1, 13 * (1 - spray.burst) * props.k)
            radius: height / 2
            antialiasing: true
            color: spray.water
            opacity: 0.85 * (1 - spray.burst)
        }
        Repeater {
            model: spray.visible && spray.burst >= 0 ? 20 : 0
            delegate: Rectangle {
                required property int index
                readonly property real ang: Math.PI * (0.06 + 0.88 * ((index * 0.618) % 1))
                readonly property real far: (22 + 38 * ((index * 0.37) % 1)) * props.k
                readonly property real r: Math.max(1, (2 + 3 * ((index * 0.53) % 1)) * props.k)
                x: spray.b.x + Math.cos(ang) * far * 1.4 * spray.burst - r
                y: spray.b.y - Math.sin(ang) * far * spray.burst + 26 * props.k * spray.burst * spray.burst - r
                width: 2 * r
                height: 2 * r
                radius: r
                antialiasing: true
                color: index % 2 ? spray.water : (props.pal.foam || "white")
                opacity: 1 - spray.burst * spray.burst
            }
        }
    }

    // A mat of wet seaweed on the sand (`seaweed`: { at }).
    Shape {
        id: weed
        readonly property var c: props.p.seaweed || null
        readonly property point o: c ? props.at(c.at) : Qt.point(0, 0)
        visible: !!c && props.part === "ground"
        x: o.x
        y: o.y
        scale: props.k
        transformOrigin: Item.TopLeft
        preferredRendererType: props.renderer
        ShapePath {
            strokeColor: Qt.alpha(props.look.inkColor, 0.7)
            strokeWidth: 0.8
            fillColor: "#3d7a4a"
            PathSvg { path: "M -15 1 Q -11 -3 -6 -1 Q -2 -4 3 -1.5 Q 8 -4 14 -1 Q 17 1 13 2.5 Q 7 1 3 3 Q -3 1.5 -8 3 Q -13 3.5 -15 1 Z" }
        }
        ShapePath {
            strokeColor: "#2c5a36"
            strokeWidth: 1
            fillColor: "transparent"
            capStyle: ShapePath.RoundCap
            PathSvg { path: "M -11 0.5 Q -7 -1.5 -3 0.8 M -1 0 Q 3 -2 7 0.5 M 8 1 Q 11 -0.5 13 1" }
        }
    }

    // A small rain cloud of his own (`cloudlet`: { at, rain, fade }): dark puffs hanging over
    // island point `at`, its rain coming down on whoever is under it, its shade on the sand.
    Item {
        id: cloudlet
        readonly property var c: props.p.cloudlet || null
        readonly property point o: c ? props.at(c.at) : Qt.point(0, 0)
        readonly property real up: 158 * props.k
        readonly property real rain: c ? c.rain : 0
        visible: !!c && props.part === "front"
        opacity: c ? c.fade : 0
        // Its shade.
        Rectangle {
            x: cloudlet.o.x - 34 * props.k
            y: cloudlet.o.y - 4 * props.k
            width: 68 * props.k
            height: 9 * props.k
            radius: height / 2
            color: Qt.rgba(0.1, 0.12, 0.2, 0.22)
        }
        // The rain: streaks coming down, each in its own time.
        Repeater {
            model: cloudlet.visible && cloudlet.rain > 0.02 ? 20 : 0
            delegate: Rectangle {
                required property int index
                readonly property real fall: ((props.time * (1.7 + 0.3 * ((index * 0.37) % 1)) + index * 0.317) % 1)
                x: cloudlet.o.x + (index - 9.5) * 3.1 * props.k
                y: cloudlet.o.y - cloudlet.up + (16 + fall * 130) * props.k
                width: Math.max(2, 2.2 * props.k)
                height: 12 * props.k
                radius: width / 2
                color: "#eaf5ff"
                border.color: "#4f7fc0"
                border.width: Math.max(0.5, 0.5 * props.k)
                opacity: cloudlet.rain * (fall < 0.92 ? 1 : 0.2)
            }
        }
        // The cloud: a dark flat belly, lighter heaps on top.
        Repeater {
            model: [[-22, 4, 15, 0], [20, 5, 14, 0], [0, 8, 19, 0], [-12, -4, 14, 1], [10, -6, 15, 1], [-1, -12, 11, 1]]
            delegate: Rectangle {
                required property var modelData
                readonly property real r: modelData[2] * props.k
                x: !visible ? 0 : cloudlet.o.x + modelData[0] * props.k - r + Math.sin(props.time * 1.3 + modelData[0]) * 0.8 * props.k
                y: cloudlet.o.y - cloudlet.up + modelData[1] * props.k - r
                width: 2 * r
                height: 2 * r
                radius: r
                antialiasing: true
                color: modelData[3] ? "#a9b2c0" : "#6e7786"
                border.color: Qt.alpha(props.look.inkColor, 0.55)
                border.width: modelData[3] ? 0 : props.look.inkWidth * 0.7
            }
        }
    }

    // His hat, off his head and somewhere else (`hat`: { at, up, tilt, afloat }: over island
    // point `at`, `up` puppet units in the air; bobbing on the water, `afloat`).
    StrawHat {
        readonly property var c: props.p.hat || null
        readonly property point o: c ? props.at(c.at) : Qt.point(0, 0)
        visible: !!c && props.part === "front"
        x: o.x
        y: o.y - ((c && c.up) || 0) * props.k + (c && c.afloat ? (2 + 1.5 * Math.sin(props.time * 2.6)) * props.k : 0)
        k: props.k
        tilt: c ? (c.tilt || 0) + (c.afloat ? 5 * Math.sin(props.time * 2.1) : 0) : 0
        ink: props.look.inkColor
        inkWidth: props.look.inkWidth * 0.85
    }

    // Something he has set down on the sand (`lying`: { kind, at }).
    Flotsam {
        readonly property var c: props.p.lying || null
        readonly property point o: c ? props.at(c.at) : Qt.point(0, 0)
        visible: !!c && props.layerFor(c.at.v) === props.part
        kind: c ? c.kind : "duck"
        x: o.x
        y: o.y
        k: props.k * 1.15
    }

    // Scissors lying on the sand, or carried off.
    Flotsam {
        readonly property var c: props.p.scissors || null
        readonly property point o: c ? props.at(c.at) : Qt.point(0, 0)
        visible: !!c && props.layerFor(c.at.v) === props.part
        kind: "scissors"
        x: o.x + (c && c.carried ? 0 : -7 * props.k)
        y: o.y - (c && c.carried ? 7 : 1.5) * props.k
        rotation: c && c.carried ? -60 : 86
        k: props.k * 0.85
    }

    // What he trimmed off, in a little heap on the sand.
    Repeater {
        model: props.p.tufts ? [[-5, 0.4, 20], [-2, -0.6, -35], [1.5, 0.2, 60], [4.5, 0.6, -10], [0, 0.9, 85], [-3.5, 1.1, -70]] : []
        delegate: Rectangle {
            required property var modelData
            readonly property point o: props.p.tufts ? props.at(props.p.tufts.at) : Qt.point(0, 0)
            visible: !!props.p.tufts && props.layerFor(props.p.tufts.at.v) === props.part
            x: o.x + modelData[0] * props.k
            y: o.y + modelData[1] * props.k
            width: Math.max(1, 3.4 * props.k)
            height: Math.max(1, 1 * props.k)
            rotation: modelData[2]
            antialiasing: true
            color: modelData[2] > 0 ? "#6b4a32" : "#5a3d28"
        }
    }

    // A deck chair set up on the sand, for lounging in.
    Flotsam {
        readonly property var c: props.p.chair || null
        readonly property point o: c ? props.at(c) : Qt.point(0, 0)
        visible: !!c && props.part === "ground"
        kind: "chair"
        open: true
        x: o.x
        y: o.y
        k: props.k * 2
    }

    // A dolphin leaping past him.
    Dolphin {
        readonly property var d: props.p.dolphin || null
        readonly property point o: d ? props.at(d.at) : Qt.point(0, 0)
        visible: !!d && props.layerFor(d.at.v) === props.part
        x: o.x
        y: o.y
        f: d ? d.f : 0
        dir: d ? d.dir : 1
        k: props.k * 3
        foam: props.pal.foam || "white"
    }
// The hammock: woven cloth slung between the posts, behind him while it is empty, over
// him (sagging under him, wrapping round him) once he is in it; once a rope gives way,
// its loose end on the sand.
    Shape {
        id: hammockCloth
        readonly property var h: props.p.hammock || null
        visible: !!h && h.slung > 0 && props.part === (h.load > 0 ? "front" : "ground")
        opacity: h ? h.slung : 0
        preferredRendererType: props.renderer
        readonly property point a: h ? props.at(h.a) : Qt.point(0, 0)
        readonly property point b: h ? props.at(h.b) : Qt.point(0, 0)
        readonly property point aTop: Qt.point(a.x, a.y - 28 * props.k * (h ? h.posts[0] : 0))
        readonly property point bTop: Qt.point(b.x, b.y - 28 * props.k * (h ? h.posts[1] : 0))
        readonly property point bEnd: h ? Qt.point(bTop.x + (b.x - 9 * props.k - bTop.x) * h.snap, bTop.y + (b.y - bTop.y) * h.snap) : bTop
        readonly property real midX: !h ? 0 : (h.load > 0 && h.snap < 1 ? props.heroX : props.at({ u: (h.a.u + h.b.u) / 2, v: h.a.v }).x)
        readonly property real ground: (a.y + b.y) / 2
        readonly property real load: h ? h.load : 0
        readonly property real sag: ground - (14 - 5 * load) * props.k
        readonly property real dropped: h ? h.snap : 0
        readonly property real lowY: sag + (ground + 2 * props.k - sag) * dropped
        readonly property real topY: lowY - (2 + 8 * load) * props.k * (1 - dropped)
        readonly property real ends: (aTop.y + bEnd.y) / 2
        ShapePath {
            strokeColor: Qt.darker("#d9c49a", 1.35)
            strokeWidth: Math.max(1, 0.8 * props.k)
            fillColor: "#d9c49a"
            PathSvg {
                path: {
                    const c = hammockCloth
                    const lo = 2 * c.lowY - c.ends, hi = 2 * c.topY - c.ends
                    return `M ${c.aTop.x} ${c.aTop.y} Q ${c.midX} ${lo} ${c.bEnd.x} ${c.bEnd.y}`
                         + ` Q ${c.midX} ${hi} ${c.aTop.x} ${c.aTop.y} Z`
                }
            }
        }
        ShapePath {
            strokeColor: "#b8443a"
            strokeWidth: Math.max(1, 0.9 * props.k)
            fillColor: "transparent"
            PathSvg {
                path: {
                    const c = hammockCloth, mid = (c.lowY + c.topY) / 2
                    return `M ${c.aTop.x} ${c.aTop.y} Q ${c.midX} ${2 * mid - c.ends} ${c.bEnd.x} ${c.bEnd.y}`
                }
            }
        }
    }

    Crab {
        id: crabItem
        readonly property var c: props.p.crab || null
        readonly property point o: c ? props.at(c.at) : Qt.point(0, 0)
        visible: !!c && props.layerFor(c.at.v) === props.part
        x: o.x
        y: o.y
        phase: c ? c.phase : "sit"
        f: c && c.f !== undefined ? c.f : 1
        k: props.k
        time: visible ? props.time : 0
    }
    // What the crab is carrying off, held up over its back (`carry`).
    Shape {
        visible: crabItem.visible && !!crabItem.c.carry
        x: crabItem.o.x
        y: crabItem.o.y - 15 * props.k
        scale: props.k * 1.3
        transformOrigin: Item.TopLeft
        preferredRendererType: props.renderer
        ShapePath {
            strokeColor: "transparent"
            fillColor: "#c98a3a"
            PathSvg { path: "M -6 3 Q -1 -2 4 2 L 7 0 L 7 6 L 4 4 Q -1 8 -6 3 Z" }
        }
    }
    // A crab that has him by the seat of his shorts (`crabOn`): it goes where he goes.
    Crab {
        visible: !!props.p.crabOn && props.part === "front"
        x: props.heroX + (props.facing === "right" ? -9 : (props.facing === "left" ? 9 : 0)) * props.k
        y: props.heroY - ((props.facing === "front" ? 30 : 38) + (props.st.lift || 0)) * props.k
        phase: "pinch"
        k: props.k
        time: visible ? props.time : 0
        rotation: props.facing === "right" ? 70 : (props.facing === "left" ? -70 : 0)
    }
    // Something set down on the sand beside the fire (`dish`: his roast fish, or the empty
    // shell left in its place).
    Shape {
        id: dish
        readonly property var c: props.p.dish || null
        readonly property bool shell: !!c && c.kind === "shell"
        readonly property point o: c ? props.at(c.at) : Qt.point(0, 0)
        visible: !!c && props.layerFor(c.at.v) === props.part
        x: o.x
        y: o.y - 3 * props.k
        scale: props.k * 1.3
        transformOrigin: Item.TopLeft
        preferredRendererType: props.renderer
        ShapePath {
            strokeColor: "transparent"
            fillColor: dish.shell ? "#7d5233" : "#c98a3a"
            PathSvg { path: dish.shell ? "M -5 0 A 5 4.4 0 0 0 5 0 Z" : "M -6 3 Q -1 -2 4 2 L 7 0 L 7 6 L 4 4 Q -1 8 -6 3 Z" }
        }
        ShapePath {
            strokeColor: "transparent"
            fillColor: dish.shell ? "#f1e3c4" : "transparent"
            PathSvg { path: dish.shell ? "M -4 0 A 4 1.2 0 0 0 4 0 A 4 1.2 0 0 0 -4 0 Z" : "" }
        }
    }

    // Cooking: a ring of stones, sticks and flames; the fish beside it, on a stick in his hand,
    // or propped on a spit over the fire, roasting (and charring).
    Item {
        id: fire
        // His cooking fire, or the evening's campfire (the same stones and flames, no spit).
        readonly property var c: props.p.cook || props.p.campfire || null
        readonly property point o: c ? props.at(c.at) : Qt.point(0, 0)
        visible: !!c && props.layerFor(c.at.v) === props.part
        Repeater {
            model: fire.visible ? 6 : 0
            delegate: Rectangle {
                required property int index
                readonly property real a: Math.PI * 2 * index / 6
                readonly property real r: 2.4 * props.k
                x: fire.o.x + Math.cos(a) * 10 * props.k - r
                y: fire.o.y + Math.sin(a) * 3 * props.k - r * 0.7
                width: Math.max(1, 2 * r)
                height: Math.max(1, 1.4 * r)
                radius: r
                antialiasing: true
                color: props.pal.rock || "#8c8f96"
            }
        }
        Shape {
            preferredRendererType: props.renderer
            ShapePath {
                strokeColor: props.pal.trunkDark || "#6e4730"
                strokeWidth: Math.max(1, 1.8 * props.k)
                fillColor: "transparent"
                capStyle: ShapePath.RoundCap
                PathSvg {
                    path: {
                        const o = fire.o, k = props.k
                        return `M ${o.x - 7 * k} ${o.y} L ${o.x + 4 * k} ${o.y - 5 * k} M ${o.x + 7 * k} ${o.y} L ${o.x - 4 * k} ${o.y - 5 * k}`
                    }
                }
            }
        }
        // (The flames in a layer of their own: they change shape every frame, and a curve shape
        // that changes has the drawing of everything round it, the whole island, rebuilt. Only
        // while this fire is shown: every Props instance holds one.)
        Lit {
            readonly property real f: props.k * Math.max(1, fire.c ? fire.c.flame : 0) * 1.25
            at: fire.o
            bounds: props.pixelBox(fire.o, -3.2 * props.k - 4 * f, -2.5 * props.k - 13.5 * f, 3.2 * props.k + 4 * f, props.k)
            Repeater {
                model: fire.visible && fire.c && fire.c.flame > 0 ? 3 : 0
                delegate: Flame {
                    required property int index
                    x: (index - 1) * 3.2 * props.k
                    y: -2.5 * props.k
                    size: fire.c.flame * (index === 1 ? 1.25 : 0.9)
                    flicker: 2.2 * Math.sin(props.time * 13 + index * 2.1) + Math.sin(props.time * 31 + index)
                }
            }
        }
        // The spit: two forked sticks and a skewer across, the fish on it.
        Shape {
            visible: !!fire.c && fire.c.skewer === "spit"
            preferredRendererType: props.renderer
            ShapePath {
                strokeColor: props.pal.trunkDark || "#6e4730"
                strokeWidth: Math.max(1, 1.5 * props.k)
                fillColor: "transparent"
                capStyle: ShapePath.RoundCap
                PathSvg {
                    path: {
                        const o = fire.o, k = props.k
                        return `M ${o.x - 13 * k} ${o.y} L ${o.x - 13 * k} ${o.y - 15 * k} L ${o.x - 15 * k} ${o.y - 18 * k}`
                             + ` M ${o.x - 13 * k} ${o.y - 15 * k} L ${o.x - 11 * k} ${o.y - 18 * k}`
                             + ` M ${o.x + 13 * k} ${o.y} L ${o.x + 13 * k} ${o.y - 15 * k} L ${o.x + 11 * k} ${o.y - 18 * k}`
                             + ` M ${o.x + 13 * k} ${o.y - 15 * k} L ${o.x + 15 * k} ${o.y - 18 * k}`
                             + ` M ${o.x - 16 * k} ${o.y - 16 * k} L ${o.x + 16 * k} ${o.y - 16 * k}`
                    }
                }
            }
        }
        Fish {
            visible: !!fire.c && (fire.c.skewer === "spit" || fire.c.skewer === "ground")
            x: fire.o.x + (fire.c && fire.c.skewer === "ground" ? (fire.c.side || 1) * 16 * props.k : 0)
            y: fire.o.y - (fire.c && fire.c.skewer === "ground" ? -1.5 : 16) * props.k
            size: 1.25
            tone: props.roasted(fire.c ? fire.c.char : 0)
        }
    }
    // The skewer in his hand, reaching over the fire.
    Item {
        id: skewer
        readonly property var c: props.p.cook || null
        readonly property point o: c ? props.at(c.at) : Qt.point(0, 0)
        readonly property point end: Qt.point(o.x, o.y - 13 * props.k)
        visible: !!c && c.skewer === "hand" && props.part === "front"
        Shape {
            preferredRendererType: props.renderer
            ShapePath {
                strokeColor: props.pal.trunkDark || "#6e4730"
                strokeWidth: Math.max(1, 1.4 * props.k)
                fillColor: "transparent"
                capStyle: ShapePath.RoundCap
                PathSvg { path: skewer.visible ? `M ${props.handAt.x} ${props.handAt.y} L ${skewer.end.x} ${skewer.end.y}` : "" }
            }
        }
        Fish {
            x: skewer.end.x
            y: skewer.end.y
            size: 1.25
            tone: props.roasted(skewer.c ? skewer.c.char : 0)
        }
    }
    // Smoke from the fire, thicker and darker as the fish chars.
    Repeater {
        model: props.p.cook && props.part === "front" && props.p.cook.smoke > 0 ? 6 : 0
        delegate: Rectangle {
            required property int index
            readonly property var c: props.p.cook
            readonly property point o: props.at(c.at)
            readonly property real life: (props.time * 0.32 + index / 6) % 1
            readonly property real r: Math.max(0, (2.5 + 9 * life) * (0.5 + 0.6 * c.smoke) * props.k)
            x: o.x + (Math.sin(props.time * 0.9 + index * 1.7) * 4 + life * 14) * props.k - r
            y: o.y - (16 + 75 * life) * props.k - r
            width: Math.max(1, 2 * r)
            height: Math.max(1, 2 * r)
            radius: r
            antialiasing: true
            color: Qt.tint("#d8d8d4", Qt.rgba(0.17, 0.16, 0.15, Math.max(0, (c.char - 0.4) / 0.6)))
            opacity: (1 - life) * (0.25 + 0.45 * c.smoke)
        }
    }

    // ---- how they got here (actors/arrival.mjs) -------------------------------------------
    // A lilo, drifting with them asleep on it, or washed up; a paddleboard. Under them while
    // they are on it, else by depth.
    Item {
        id: mat
        readonly property var c: props.p.lilo || props.p.board || null
        readonly property bool board: !props.p.lilo
        readonly property point o: c ? props.at(c.at) : Qt.point(0, 0)
        visible: !!c && props.layerFor(c.at.v) === props.part
        x: o.x
        y: o.y
        rotation: c ? c.rock * 2.5 : 0
        Rectangle {
            x: -(parent.board ? 66 : 60) * props.k
            y: -(parent.board ? 5 : 10) * props.k
            width: Math.max(4, (parent.board ? 132 : 120) * props.k)
            height: Math.max(2, (parent.board ? 6 : 12) * props.k)
            radius: height / 2
            antialiasing: true
            color: parent.board ? "#2a9d8f" : "#ff7f6e"
            gradient: Gradient {
                GradientStop { position: 0; color: Qt.lighter(mat.board ? "#2a9d8f" : "#ff7f6e", 1.18) }
                GradientStop { position: 1; color: Qt.darker(mat.board ? "#2a9d8f" : "#ff7f6e", 1.15) }
            }
        }
        // The lilo's tubes, and its pillow; the board's stripe.
        Repeater {
            model: parent.board ? 0 : 5
            delegate: Rectangle {
                required property int index
                x: (-36 + index * 18) * props.k
                y: -9 * props.k
                width: Math.max(1, 1.4 * props.k)
                height: Math.max(1, 10 * props.k)
                color: Qt.alpha("#ffffff", 0.75)
            }
        }
        Rectangle {
            x: (parent.board ? -60 : 40) * props.k
            y: (parent.board ? -3.5 : -12) * props.k
            width: Math.max(2, (parent.board ? 120 : 18) * props.k)
            height: Math.max(1, (parent.board ? 1.6 : 5) * props.k)
            radius: height / 2
            antialiasing: true
            color: parent.board ? "#f7f4ee" : "#ffb3a7"
        }
    }

    // A bathtub, sailing with a towel on a brush handle and a rubber duck at the bow; sinking,
    // cut off at the surface. In front of whoever sits in it.
    Item {
        id: tub
        readonly property var c: props.p.tub || null
        readonly property point o: c ? props.at(c.at) : Qt.point(0, 0)
        readonly property real dir: c ? c.dir : 1
        // The towel sail filling and slackening in the gusts, its free corner flapping.
        readonly property real belly: visible ? 0.75 + 0.3 * Math.sin(props.time * 1.7) + 0.12 * Math.sin(props.time * 4.9 + 1.3) : 0.75
        readonly property real flap: visible ? 2.2 * Math.sin(props.time * 7.3) * Math.max(0.3, 1.05 - belly) : 0
        // The mast and sail are behind whoever sits in it, the tub and the duck in front.
        readonly property bool behind: props.part === "ground"
        visible: !!c
        x: o.x
        y: o.y
        Item {
            x: -100 * props.k
            y: -160 * props.k
            width: 200 * props.k
            height: 160 * props.k
            clip: true
            Item {
                x: 100 * props.k
                y: 160 * props.k + (tub.c ? tub.c.sink * 40 : 0) * props.k
                rotation: tub.c ? tub.c.rock * 2 : 0
                Shape {
                    scale: props.k
                    transformOrigin: Item.TopLeft
                    preferredRendererType: props.renderer
                    ShapePath {
                        strokeColor: tub.behind ? (props.pal.trunkDark || "#6e4730") : "transparent"
                        strokeWidth: 2
                        fillColor: "transparent"
                        PathSvg { path: `M ${-tub.dir * 34} -26 L ${-tub.dir * 34} -112` }
                    }
                    ShapePath {
                        strokeColor: "transparent"
                        fillColor: tub.behind ? "#7fc8e8" : "transparent"
                        PathSvg {
                            path: {
                                const d = tub.dir, b = tub.belly, f = tub.flap
                                return `M ${-d * 34} -108 L ${-d * 34} -58 Q ${-d * 10} ${-66 + 4 * b} ${d * (2 + 2 * b) + f * 0.6} ${-60 + f * 0.8}`
                                     + ` Q ${d * (-8 + 16 * b)} ${-84 - 3 * b} ${-d * 34} -108 Z`
                            }
                        }
                    }
                    ShapePath {
                        strokeColor: "transparent"
                        fillColor: tub.behind ? "#f7f4ee" : "transparent"
                        PathSvg {
                            path: {
                                const d = tub.dir, b = tub.belly
                                return `M ${-d * 34} -98 Q ${d * (-16 + 9 * b)} -86 ${d * (-8 + 11 * b)} -74 L ${d * (-12 + 10 * b)} -71 Q ${d * (-20 + 8 * b)} -83 ${-d * 34} -92 Z`
                            }
                        }
                    }
                    ShapePath {
                        strokeColor: "transparent"
                        fillGradient: LinearGradient {
                            x1: 0; y1: -30; x2: 0; y2: 2
                            GradientStop { position: 0; color: tub.behind ? "transparent" : "#ffffff" }
                            GradientStop { position: 1; color: tub.behind ? "transparent" : "#c9d3dc" }
                        }
                        PathSvg { path: "M -44 -30 L 44 -30 Q 46 -10 32 2 L -32 2 Q -46 -10 -44 -30 Z" }
                    }
                    ShapePath {
                        strokeColor: "transparent"
                        fillColor: tub.behind ? "transparent" : "#dfe6ec"
                        PathSvg { path: "M -46 -33 L 46 -33 L 46 -29 L -46 -29 Z" }
                    }
                }
                Flotsam {
                    kind: "duck"
                    visible: !tub.behind && props.p.held !== "duck"
                    x: tub.dir * 38 * props.k
                    y: -33 * props.k
                    k: props.k * 0.9
                    transform: Scale { xScale: tub.dir }
                }
            }
        }
    }

    // A beach umbrella: opened over their head as they drift down, or planted in the sand.
    Item {
        id: brolly
        readonly property var c: props.p.umbrella || null
        readonly property bool planted: !!c && !!c.planted
        readonly property point o: !c ? Qt.point(0, 0) : planted ? props.at(c.planted) : Qt.point(props.handAt.x, props.handAt.y)
        visible: !!c && (planted ? props.layerFor(c.planted.v) === props.part : props.part === "front")
        x: o.x
        y: o.y
        Shape {
            scale: props.k
            transformOrigin: Item.TopLeft
            preferredRendererType: props.renderer
            ShapePath {
                strokeColor: "#5a4a3c"
                strokeWidth: 2
                fillColor: "transparent"
                capStyle: ShapePath.RoundCap
                PathSvg { path: brolly.planted ? "M 0 2 L 0 -78" : "M -4 6 Q -4 10 0 10 Q 2 10 2 7 L 0 6 L 0 -60" }
            }
            ShapePath {
                strokeColor: "transparent"
                fillColor: "#e2493b"
                PathSvg {
                    path: {
                        const w = 48 * (brolly.c ? Math.max(0.15, brolly.c.open) : 1), top = brolly.planted ? -96 : -80, rim = top + 20, x = 0
                        return `M ${x - w} ${rim} Q ${x} ${top - 14} ${x + w} ${rim} Q ${x + w * 0.66} ${rim - 5} ${x + w * 0.33} ${rim} Q ${x} ${rim - 5} ${x - w * 0.33} ${rim} Q ${x - w * 0.66} ${rim - 5} ${x - w} ${rim} Z`
                    }
                }
            }
            ShapePath {
                strokeColor: "transparent"
                fillColor: "#f7f4ee"
                PathSvg {
                    path: {
                        const w = 48 * (brolly.c ? Math.max(0.15, brolly.c.open) : 1), top = brolly.planted ? -96 : -80, rim = top + 20, x = 0
                        return `M ${x} ${top - 7} L ${x - w * 0.33} ${rim} Q ${x - w * 0.16} ${rim - 3} ${x} ${rim} Z M ${x} ${top - 7} L ${x + w * 0.66} ${rim - 1} Q ${x + w * 0.82} ${rim - 3.5} ${x + w} ${rim} Z`
                    }
                }
            }
        }
    }

    // A bunch of party balloons on strings from their hands; one bursting as a gull pecks it.
    Item {
        id: bunch
        readonly property var c: props.p.balloons || null
        readonly property var spots: [[-16, -74], [8, -88], [22, -66], [-4, -104], [-24, -96]]
        readonly property var colours: ["#e2493b", "#f2c14e", "#3f7fb0", "#7fbf6a", "#e86f9a"]
        visible: props.part === "front" && (!!c || !!props.p.pop)
        x: props.handAt.x
        y: props.handAt.y
        Repeater {
            model: bunch.c ? bunch.c.n : 0
            delegate: Item {
                id: balloon
                required property int index
                readonly property var at: bunch.spots[index]
                Shape {
                    preferredRendererType: props.renderer
                    ShapePath {
                        strokeColor: "#f7f4ee"
                        strokeWidth: Math.max(0.8, 0.8 * props.k)
                        fillColor: "transparent"
                        PathSvg { path: `M 0 0 Q ${balloon.at[0] * 0.3 * props.k} ${balloon.at[1] * 0.5 * props.k} ${balloon.at[0] * props.k} ${(balloon.at[1] + 9) * props.k}` }
                    }
                }
                Rectangle {
                    x: (balloon.at[0] - 7) * props.k
                    y: (balloon.at[1] - 9) * props.k
                    width: Math.max(2, 14 * props.k)
                    height: Math.max(3, 18 * props.k)
                    radius: width / 2
                    antialiasing: true
                    color: bunch.colours[index]
                    gradient: Gradient {
                        GradientStop { position: 0; color: Qt.lighter(bunch.colours[index], 1.3) }
                        GradientStop { position: 1; color: Qt.darker(bunch.colours[index], 1.15) }
                    }
                }
            }
        }
        // Pop!
        Shape {
            readonly property var at: bunch.spots[Math.min(4, bunch.c ? bunch.c.n : 0)]
            visible: !!props.p.pop
            x: at[0] * props.k
            y: at[1] * props.k
            scale: props.k * (0.8 + (props.p.pop ? props.p.pop.f : 0) * 0.8)
            opacity: props.p.pop ? 1 - props.p.pop.f : 0
            preferredRendererType: props.renderer
            ShapePath {
                strokeColor: "#fff3b0"
                strokeWidth: 2
                fillColor: "transparent"
                capStyle: ShapePath.RoundCap
                PathSvg { path: "M 0 -14 L 0 -6 M 0 6 L 0 14 M -14 0 L -6 0 M 6 0 L 14 0 M -10 -10 L -5 -5 M 5 5 L 10 10 M 10 -10 L 5 -5 M -5 5 L -10 10" }
            }
        }
    }

    // A splash where someone hits the water: a ring spreading and drops thrown up.
    Item {
        readonly property var c: props.p.splash || null
        readonly property real f: c ? Math.max(0, Math.min(1, c.f)) : 0
        visible: !!c && props.part === "front" && f < 1
        x: props.heroX
        y: props.heroY
        Rectangle {
            readonly property real w: (30 + 60 * parent.f) * props.k
            x: -w / 2
            y: -w * 0.1
            width: w
            height: w * 0.2
            radius: height / 2
            color: "transparent"
            border.color: Qt.alpha("#ffffff", 0.9 * (1 - parent.f))
            border.width: Math.max(1, 2 * props.k)
        }
        Repeater {
            model: 7
            delegate: Rectangle {
                required property int index
                readonly property real a: (index - 3) * 0.42
                readonly property real f: parent.f
                x: Math.sin(a) * 44 * f * props.k
                y: -(Math.cos(a) * 70 * f - 80 * f * f) * props.k
                width: Math.max(1, 4 * props.k)
                height: Math.max(1, 4 * props.k)
                radius: width / 2
                color: "#ffffff"
                opacity: 1 - f
            }
        }
    }

    // A fly bothering him in his sleep (the mouse, hovering: actors/hover.mjs): buzzing round
    // his head, or landed on his face.
    Item {
        id: fly
        readonly property var f: props.p.fly || null
        readonly property var head: Animation.headPosition(props.pose, props.facing)
        readonly property real w: f ? f.t * 5.3 : 0
        readonly property point at: !f ? Qt.point(0, 0) : f.landed
            ? Qt.point(props.heroX + head.x * props.k, props.heroY + (head.y - 11) * props.k + props.sunk)
            : Qt.point(props.heroX + (head.x + 20 * Math.cos(w)) * props.k, props.heroY + (head.y - 16 + 8 * Math.sin(2 * w)) * props.k + props.sunk)
        readonly property real flap: f ? Math.abs(Math.sin(f.t * 70)) : 0
        visible: !!f && props.part === "front"
        // Wings, a blur either side, and the body.
        Repeater {
            model: 2
            delegate: Rectangle {
                required property int index
                readonly property real r: 2.2 * props.k
                x: fly.at.x + (index ? 0.4 : -2.4) * r
                y: fly.at.y - r * (1.2 + 0.5 * fly.flap)
                width: 2 * r
                height: r * (0.8 + 0.6 * fly.flap)
                radius: height / 2
                antialiasing: true
                color: Qt.rgba(0.9, 0.95, 1, 0.55)
            }
        }
        Rectangle {
            readonly property real r: Math.max(0.8, 1.5 * props.k)
            x: fly.at.x - r
            y: fly.at.y - r
            width: Math.max(1, 2 * r)
            height: Math.max(1, 1.6 * r)
            radius: r
            antialiasing: true
            color: "#1d1f24"
        }
    }

    // ---- light (part "light", drawn once more over everything near it) ----------------------
    // Fires light up the dark: a warm glow around them, stronger the darker it is (`glow`, 0
    // to 1, from the look).
    property real glow: 0
    component FireGlow: Item {
        id: fireGlow
        property point o
        property real power: 1
        readonly property real kk: visible ? props.k : 0
        readonly property real r: 70 * kk * (0.7 + 0.3 * Math.min(1.5, power))
        readonly property real flick: visible ? 0.9 + 0.1 * Math.sin(props.time * 9.3 + o.x) * Math.sin(props.time * 5.1) : 1
        readonly property real strength: props.glow * flick * Math.min(1, power)
        // A halo round the flames and a pool of light on the sand, fading out from the middle.
        // (Its flicker is the shape's opacity, the same as scaling each stop's alpha, so the
        // gradients themselves stay put.)
        Shape {
            preferredRendererType: Shape.CurveRenderer
            opacity: fireGlow.strength
            ShapePath {
                strokeColor: "transparent"
                fillGradient: RadialGradient {
                    centerX: fireGlow.o.x; centerY: fireGlow.o.y; centerRadius: fireGlow.r
                    focalX: fireGlow.o.x; focalY: fireGlow.o.y
                    GradientStop { position: 0; color: Qt.rgba(1, 0.66, 0.3, 0.42) }
                    GradientStop { position: 0.35; color: Qt.rgba(1, 0.6, 0.25, 0.2) }
                    GradientStop { position: 1; color: Qt.rgba(1, 0.55, 0.2, 0) }
                }
                PathAngleArc { centerX: fireGlow.o.x; centerY: fireGlow.o.y; radiusX: fireGlow.r; radiusY: fireGlow.r; startAngle: 0; sweepAngle: 360 }
            }
            ShapePath {
                strokeColor: "transparent"
                fillGradient: RadialGradient {
                    centerX: fireGlow.o.x; centerY: fireGlow.o.y + 6 * fireGlow.kk; centerRadius: fireGlow.r * 0.9
                    focalX: fireGlow.o.x; focalY: fireGlow.o.y + 6 * fireGlow.kk
                    GradientStop { position: 0; color: Qt.rgba(1, 0.72, 0.38, 0.3) }
                    GradientStop { position: 1; color: Qt.rgba(1, 0.65, 0.3, 0) }
                }
                PathAngleArc { centerX: fireGlow.o.x; centerY: fireGlow.o.y + 6 * fireGlow.kk; radiusX: fireGlow.r * 0.9; radiusY: fireGlow.r * 0.2; startAngle: 0; sweepAngle: 360 }
            }
        }
    }
    Item {
        visible: props.part === "light" && props.glow > 0.01
        FireGlow {
            visible: !!beacon.b && beacon.b.flame > 0
            o: visible ? Qt.point(beacon.o.x, beacon.o.y - 6 * props.k) : Qt.point(0, 0)
            power: beacon.b ? beacon.b.flame * 1.6 : 0
        }
        FireGlow {
            visible: !!fire.c && fire.c.flame > 0
            o: visible ? Qt.point(fire.o.x, fire.o.y - 3 * props.k) : Qt.point(0, 0)
            power: fire.c ? fire.c.flame : 0
        }
    }
}
