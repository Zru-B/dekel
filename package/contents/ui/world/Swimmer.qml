import QtQuick
import QtQuick.Shapes
import "../actors"

// Someone swimming, as vector shapes: low in the water the way a real swimmer is, the body
// a dim shape under the surface. Seen from the side (`facing` "left" or "right") a front crawl:
// head turning to breathe, arms recovering over the water in turn and reaching in ahead,
// kicks churning white behind and a trail of foam. Seen head-on ("front", swimming towards
// the viewer) or from behind ("back"), the arms come over and in, a V of wake opens behind.
// Not going anywhere (`moving` false), treading water: head bobbing, hands sculling.
// The head is the one he has on land (actors/Islander.qml, head only: the same face, beard,
// hat and moods), cut off at the surface with a ring of water round it.
// Origin on the surface under the body; `k` pixels per puppet unit; `time` drives the stroke.
Item {
    id: swimmer

    property string facing: "right"
    property bool moving: true
    property real k: 1
    property real time: 0
    property string gender: "man"
    property real beardGrowth: 0
    // Clean-shaven (0) or stubbled shows no beard here; the water hides that much.
    property real beardFill: 1
    property real hairGrowth: 0
    property string mood: "content"
    property real blinkTime: 0
    property string hatStyle: "straw"
    property bool shades: false
    // The ink round his head (actors/Islander.qml).
    property color ink: "#2a2018"
    property real inkWidth: 1
    property color skin: "#e8b48a"
    property color skinShade: "#c98e63"
    property color hair: "#5a3d28"
    property color beard: "#6b4a32"
    property color hat: "#e9a23b"
    property color hatShade: "#c47f22"
    property color shirt: "#f4f1e8"
    property color stripe: "#2f4f8f"
    property color shorts: "#3f7fb0"
    property color water: "#2f8fb8"
    property color foam: "white"

    readonly property bool side: facing === "left" || facing === "right"
    readonly property bool woman: gender === "woman"
    readonly property real stroke: time / (moving ? 1.4 : 2.2)
    readonly property real phase: stroke - Math.floor(stroke)
    // Under the surface things take on the water's colour.
    function sunk(c, f) { return Qt.alpha(Qt.tint(c, Qt.alpha(water, Math.min(0.85, f + 0.2))), 0.55) }
    function f(n) { return n.toFixed(2) }
    function circle(x, y, r) { return `M ${f(x - r)} ${f(y)} A ${f(r)} ${f(r)} 0 1 0 ${f(x + r)} ${f(y)} A ${f(r)} ${f(r)} 0 1 0 ${f(x - r)} ${f(y)} Z` }
    function limb(a, b, c) { return `M ${f(a.x)} ${f(a.y)} L ${f(b.x)} ${f(b.y)} L ${f(c.x)} ${f(c.y)}` }

    // The head, its neck at (`at`, puppet units) under the surface; turned (`turn`, degrees) to
    // breathe. Drawn twice: above the surface (`under` false), and dim below it, the chin and
    // beard seen through the water.
    component Head: Item {
        id: head
        property string view: "front"
        property point at: Qt.point(0, 4)
        property real turn: 0
        property bool under: false
        readonly property real cut: 0.3
        x: (at.x - 22) * swimmer.k
        y: (under ? cut : at.y - 44) * swimmer.k
        width: 44 * swimmer.k
        height: (under ? 30 : 44 - at.y + cut) * swimmer.k
        clip: true
        opacity: under ? 0.38 : 1
        Islander {
            x: 22 * swimmer.k
            y: (under ? head.at.y - head.cut + 77 : 44 + 77) * swimmer.k
            scale: swimmer.k
            transformOrigin: Item.TopLeft
            headOnly: true
            facing: head.view
            pose: ({ head: head.turn })
            gender: swimmer.gender
            skin: swimmer.skin
            skinShade: swimmer.skinShade
            hair: swimmer.hair
            beard: swimmer.beard
            beardFill: swimmer.beardFill
            beardGrowth: swimmer.beardGrowth
            hairGrowth: swimmer.hairGrowth
            hatStyle: swimmer.hatStyle
            shades: swimmer.shades
            mood: swimmer.mood
            blinkTime: swimmer.blinkTime
            ink: swimmer.ink
            inkWidth: swimmer.inkWidth
            hat: swimmer.hat
            hatShade: swimmer.hatShade
            wet: 1
        }
    }
    // The water lapping round the head where it comes out: a little darker just under it, and
    // a ring of foam.
    component Ring: Shape {
        id: ring
        property point at: Qt.point(0, 0)
        property real w: 11
        scale: swimmer.k
        transformOrigin: Item.TopLeft
        preferredRendererType: Shape.CurveRenderer
        readonly property string ellipse: `M ${swimmer.f(at.x - w)} ${swimmer.f(at.y)} A ${swimmer.f(w)} ${swimmer.f(w * 0.22)} 0 1 0 ${swimmer.f(at.x + w)} ${swimmer.f(at.y)} A ${swimmer.f(w)} ${swimmer.f(w * 0.22)} 0 1 0 ${swimmer.f(at.x - w)} ${swimmer.f(at.y)} Z`
        ShapePath {
            strokeColor: "transparent"
            fillColor: Qt.alpha(Qt.darker(swimmer.water, 1.2), 0.3)
            PathSvg { path: ring.ellipse }
        }
        ShapePath {
            strokeColor: Qt.alpha(swimmer.foam, 0.8)
            strokeWidth: 1.1
            fillColor: "transparent"
            PathSvg { path: ring.ellipse }
        }
    }

    // ---- side view: the arms of a front crawl ------------------------------------------------
    readonly property point shoulder: Qt.point(16, -1)
    // One arm's elbow and hand at stroke phase p: over the water from behind to ahead in the
    // first half (recovery), back under the body in the second (the pull).
    function arm(p) {
        const S = shoulder
        if (p < 0.5) {
            const th = Math.PI * (1 - p / 0.5)
            return { up: true, elbow: Qt.point(S.x + 13 * Math.cos(th + 0.3), S.y - 15 * Math.sin(th + 0.3) - 2),
                     hand: Qt.point(S.x + 26 * Math.cos(th), S.y - 16 * Math.sin(th) + (p > 0.42 ? (p - 0.42) * 30 : 0)) }
        }
        const q = (p - 0.5) / 0.5
        return { up: false, elbow: Qt.point(S.x + 10 - 18 * q, 7), hand: Qt.point(S.x + 26 - 46 * q, 5 + 6 * Math.sin(Math.PI * q)) }
    }
    readonly property var near: arm(phase)
    readonly property var far: arm((phase + 0.5) % 1)
    readonly property string nearLimb: limb(shoulder, near.elbow, near.hand)
    readonly property string farLimb: limb(shoulder, far.elbow, far.hand)
    // The head turns up to breathe every other stroke.
    readonly property real breath: moving ? Math.max(0, Math.sin(Math.PI * 2 * (stroke / 2 % 1))) : 0

    // ---- head-on: an arm's hand over the water, from the side to in front ----------------------
    // Ahead is down the screen coming in, up it going out.
    readonly property real ahead: facing === "back" ? -7 : 5
    function overArm(p, out) {
        const S = Qt.point(out * 10, -1)
        if (p < 0.5) {
            const q = p / 0.5
            const hand = Qt.point(out * (17 - 11 * q), -12 * Math.sin(Math.PI * q) + ahead * q)
            return { up: true, elbow: Qt.point(S.x + (hand.x - S.x) * 0.5 + out * 5, S.y + (hand.y - S.y) * 0.5 - 5 * Math.sin(Math.PI * q)), hand: hand, shoulder: S }
        }
        const q = (p - 0.5) / 0.5
        return { up: false, elbow: Qt.point(out * (8 + 4 * q), 4), hand: Qt.point(out * (6 + 11 * q), ahead - (ahead - 2) * q), shoulder: S }
    }
    readonly property var leftArm: moving ? overArm(phase, -1) : ({ up: false, shoulder: Qt.point(-10, -1), elbow: Qt.point(-14, 2), hand: Qt.point(-18 + 2 * Math.sin(time * 3), 1) })
    readonly property var rightArm: moving ? overArm((phase + 0.5) % 1, 1) : ({ up: false, shoulder: Qt.point(10, -1), elbow: Qt.point(14, 2), hand: Qt.point(18 - 2 * Math.sin(time * 3), 1) })
    readonly property string leftLimb: limb(leftArm.shoulder, leftArm.elbow, leftArm.hand)
    readonly property string rightLimb: limb(rightArm.shoulder, rightArm.elbow, rightArm.hand)
    readonly property real bob: moving ? 0.8 * Math.sin(time * 4.5) : 1.6 * Math.sin(time * 2)

    // Ripples spreading round them on the surface.
    Repeater {
        model: 2
        delegate: Rectangle {
            required property int index
            readonly property real life: (swimmer.time / 2.4 + index * 0.5) % 1
            readonly property real w: (swimmer.side ? 34 : 26) * (0.6 + 0.9 * life) * swimmer.k
            x: (swimmer.side && swimmer.moving ? (swimmer.facing === "left" ? -24 : 24) * swimmer.k : 0) - w / 2
            y: -w * 0.1
            width: w
            height: w * 0.2
            radius: height / 2
            color: "transparent"
            border.color: Qt.alpha(swimmer.foam, 0.65 * (1 - life))
            border.width: Math.max(1, 1.1 * swimmer.k)
        }
    }

    // ---- side view -----------------------------------------------------------------------------
    Item {
        visible: swimmer.side
        transform: Scale { xScale: swimmer.facing === "left" ? -1 : 1 }

        // A trail of foam behind, drifting away and fading.
        Repeater {
            model: swimmer.moving ? 5 : 0
            delegate: Rectangle {
                required property int index
                readonly property real d: ((swimmer.time * 9) % 9 + index * 9)
                x: (-34 - d) * swimmer.k
                y: -0.8 * swimmer.k
                width: (7 - index) * swimmer.k
                height: Math.max(1, 1.4 * swimmer.k)
                radius: height / 2
                color: swimmer.foam
                opacity: 0.75 * (1 - index / 5)
            }
        }

        Shape {
            scale: swimmer.k
            transformOrigin: Item.TopLeft
            preferredRendererType: Shape.CurveRenderer
            // Under the surface: legs kicking, shorts, the body, the far arm pulling.
            ShapePath {
                strokeColor: swimmer.sunk(swimmer.skinShade, 0.6)
                strokeWidth: 4.6
                fillColor: "transparent"
                capStyle: ShapePath.RoundCap
                PathSvg {
                    path: {
                        const kick = swimmer.moving ? Math.sin(swimmer.time * 9) * 4 : Math.sin(swimmer.time * 3) * 3
                        return `M -6 5 L -32 ${swimmer.f(5 + kick)} M -6 6 L -31 ${swimmer.f(7 - kick)}`
                    }
                }
            }
            ShapePath {
                strokeColor: "transparent"
                fillColor: swimmer.sunk(swimmer.shorts, 0.55)
                PathSvg { path: "M -10 2.5 Q -10 9 -4 9 L 2 9 L 2 2.5 Z" }
            }
            ShapePath {
                strokeColor: "transparent"
                fillColor: swimmer.sunk(swimmer.stripe, 0.5)
                PathSvg { path: "M 0 1.5 Q 0 10 6 10 L 18 9 Q 23 7 22 1 Z" }
            }
            ShapePath {
                strokeColor: !swimmer.far.up ? swimmer.sunk(swimmer.skinShade, 0.6) : "transparent"
                strokeWidth: 4.4
                fillColor: "transparent"
                capStyle: ShapePath.RoundCap
                joinStyle: ShapePath.RoundJoin
                PathSvg { path: swimmer.farLimb }
            }
            ShapePath {
                strokeColor: !swimmer.near.up ? swimmer.sunk(swimmer.skin, 0.55) : "transparent"
                strokeWidth: 4.8
                fillColor: "transparent"
                capStyle: ShapePath.RoundCap
                joinStyle: ShapePath.RoundJoin
                PathSvg { path: swimmer.nearLimb }
            }
            // The back just breaking the surface, wet and shining.
            ShapePath {
                strokeColor: "transparent"
                fillColor: Qt.tint(swimmer.stripe, Qt.alpha(swimmer.water, 0.2))
                PathSvg { path: "M 2 0.6 Q 10 -3.2 20 -1.4 L 21 0.8 Z" }
            }
            ShapePath {
                strokeColor: Qt.alpha(swimmer.foam, 0.7)
                strokeWidth: 0.9
                fillColor: "transparent"
                PathSvg { path: "M 4 0.4 Q 11 -2.6 19 -1.2" }
            }
            // The far arm over the water.
            ShapePath {
                strokeColor: swimmer.far.up ? swimmer.skinShade : "transparent"
                strokeWidth: 4.4
                fillColor: "transparent"
                capStyle: ShapePath.RoundCap
                joinStyle: ShapePath.RoundJoin
                PathSvg { path: swimmer.farLimb }
            }
        }

        // The head, low in the water, turning up to breathe.
        Head {
            view: "right"
            at: Qt.point(25, 3 + swimmer.bob * 0.5)
            turn: -16 * swimmer.breath
            under: true
        }
        Ring { at: Qt.point(27, 0.3); w: 9 }
        Head {
            view: "right"
            at: Qt.point(25, 3 + swimmer.bob * 0.5)
            turn: -16 * swimmer.breath
        }

        Shape {
            scale: swimmer.k
            transformOrigin: Item.TopLeft
            preferredRendererType: Shape.CurveRenderer
            // The near arm over the water, in front of the head as it comes round.
            ShapePath {
                strokeColor: swimmer.near.up ? swimmer.skin : "transparent"
                strokeWidth: 4.8
                fillColor: "transparent"
                capStyle: ShapePath.RoundCap
                joinStyle: ShapePath.RoundJoin
                PathSvg { path: swimmer.nearLimb }
            }
            ShapePath {
                strokeColor: "transparent"
                fillColor: swimmer.near.up ? swimmer.stripe : "transparent"
                PathSvg { path: swimmer.circle(swimmer.shoulder.x, swimmer.shoulder.y, 3.2) }
            }
        }

        // Splashes: where a hand goes in ahead, and the kicks behind.
        Repeater {
            model: 10
            delegate: Rectangle {
                required property int index
                readonly property bool kick: index >= 5
                readonly property real p: kick ? (swimmer.time * 3 + index * 0.37) % 1 : ((swimmer.phase + (index % 2) * 0.5) % 1)
                readonly property real g: kick ? p : (p - 0.44) / 0.22
                readonly property real a: Math.PI * (0.2 + 0.6 * (index % 5) / 4)
                readonly property real r: (0.9 + 0.5 * (index % 2)) * swimmer.k
                visible: swimmer.moving && g >= 0 && g <= 1
                x: ((kick ? -34 : 42) + Math.cos(a) * g * (kick ? 7 : 9)) * swimmer.k - r
                y: -(Math.sin(a) * g * (kick ? 9 : 11) - g * g * 7) * swimmer.k - r
                width: 2 * r
                height: 2 * r
                radius: r
                color: swimmer.foam
                opacity: 1 - g
            }
        }
    }

    // ---- head-on, from in front or behind --------------------------------------------------------
    Item {
        id: headOn
        visible: !swimmer.side
        readonly property bool behind: swimmer.facing === "back"

        // A V of wake opening behind (towards the horizon if coming in, towards us if going out).
        Shape {
            visible: swimmer.moving
            scale: swimmer.k
            transformOrigin: Item.TopLeft
            preferredRendererType: Shape.CurveRenderer
            ShapePath {
                strokeColor: Qt.alpha(swimmer.foam, 0.55)
                strokeWidth: 1.2
                fillColor: "transparent"
                capStyle: ShapePath.RoundCap
                PathSvg { path: headOn.behind ? "M -7 2 Q -16 6 -30 11 M 7 2 Q 16 6 30 11" : "M -7 -1 Q -16 -4 -30 -7 M 7 -1 Q 16 -4 30 -7" }
            }
        }

        Shape {
            scale: swimmer.k
            transformOrigin: Item.TopLeft
            preferredRendererType: Shape.CurveRenderer
            // Under the surface: the body, and an arm pulling.
            ShapePath {
                strokeColor: "transparent"
                fillColor: swimmer.sunk(swimmer.stripe, 0.5)
                PathSvg { path: "M -11 1 L 11 1 L 9 12 L -9 12 Z" }
            }
            ShapePath {
                strokeColor: !swimmer.leftArm.up ? swimmer.sunk(swimmer.skin, 0.55) : "transparent"
                strokeWidth: 4.4
                fillColor: "transparent"
                capStyle: ShapePath.RoundCap
                PathSvg { path: swimmer.leftLimb }
            }
            ShapePath {
                strokeColor: !swimmer.rightArm.up ? swimmer.sunk(swimmer.skin, 0.55) : "transparent"
                strokeWidth: 4.4
                fillColor: "transparent"
                capStyle: ShapePath.RoundCap
                PathSvg { path: swimmer.rightLimb }
            }
            // Shoulders just breaking the surface.
            ShapePath {
                strokeColor: "transparent"
                fillColor: Qt.tint(swimmer.shirt, Qt.alpha(swimmer.water, 0.15))
                PathSvg { path: `M -12 1 Q -11 ${swimmer.f(-2.5 + swimmer.bob * 0.4)} 0 ${swimmer.f(-3 + swimmer.bob * 0.4)} Q 11 ${swimmer.f(-2.5 + swimmer.bob * 0.4)} 12 1 Z` }
            }
            ShapePath {
                strokeColor: "transparent"
                fillColor: swimmer.stripe
                PathSvg { path: `M -11.6 0 Q 0 ${swimmer.f(-2.6 + swimmer.bob * 0.4)} 11.6 0 L 11.8 1 Q 0 ${swimmer.f(-1.6 + swimmer.bob * 0.4)} -11.8 1 Z` }
            }
        }

        // Head: a face coming in, the back of the head going out.
        Head {
            view: headOn.behind ? "back" : "front"
            at: Qt.point(0, 3 + swimmer.bob * 0.6)
            under: true
        }
        Ring { at: Qt.point(0, 0.3); w: 10 }
        Head {
            view: headOn.behind ? "back" : "front"
            at: Qt.point(0, 3 + swimmer.bob * 0.6)
        }

        Shape {
            scale: swimmer.k
            transformOrigin: Item.TopLeft
            preferredRendererType: Shape.CurveRenderer
            // Arms over the water.
            ShapePath {
                strokeColor: swimmer.leftArm.up ? swimmer.skin : "transparent"
                strokeWidth: 4.4
                fillColor: "transparent"
                capStyle: ShapePath.RoundCap
                joinStyle: ShapePath.RoundJoin
                PathSvg { path: swimmer.leftLimb }
            }
            ShapePath {
                strokeColor: swimmer.rightArm.up ? swimmer.skin : "transparent"
                strokeWidth: 4.4
                fillColor: "transparent"
                capStyle: ShapePath.RoundCap
                joinStyle: ShapePath.RoundJoin
                PathSvg { path: swimmer.rightLimb }
            }
        }

        // Splashes where the hands go in, and kicks churning behind.
        Repeater {
            model: 8
            delegate: Rectangle {
                id: drop
                required property int index
                readonly property bool kick: index >= 4
                readonly property real out: index % 2 ? 1 : -1
                readonly property real p: kick ? (swimmer.time * 3 + index * 0.41) % 1 : ((swimmer.phase + (index % 2 ? 0.5 : 0)) % 1)
                readonly property real g: kick ? p : (p - 0.44) / 0.22
                readonly property real a: Math.PI * (0.25 + 0.5 * (Math.floor(index / 2) % 2))
                readonly property real r: 1.1 * swimmer.k
                visible: swimmer.moving && g >= 0 && g <= 1
                x: (drop.kick ? out * 5 : out * 6) * swimmer.k + Math.cos(a) * g * 8 * swimmer.k * out - r
                y: ((drop.kick ? (headOn.behind ? 5 : -3) : (headOn.behind ? -3 : 5)) - Math.sin(a) * g * 10 + g * g * 6) * swimmer.k - r
                width: 2 * r
                height: 2 * r
                radius: r
                color: swimmer.foam
                opacity: 1 - g
            }
        }
    }
}
