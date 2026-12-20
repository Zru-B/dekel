import QtQuick
import QtQuick.Shapes
import "animation.mjs" as Animation
import "face.mjs" as Face

// The islander as a cut-out puppet: body parts hang from joints, and a pose is nothing but a
// set of joint angles. `facing` picks the drawing: the front rig (also mirrored for the back,
// with no face), or the side rig, which uses the forward-swinging joints (animation.mjs) and is
// drawn facing right, mirrored for left.
//
// Origin: between the feet. One unit = one logical pixel at scale 1; he is ~106 units tall to the
// crown of his hat. The joints are animation.mjs BODY's. The head is drawn at a larger size in
// its own frame (neck at its origin) and scaled down, as one piece, by HEAD_SCALE.
Item {
    id: rig

    property var pose: ({})
    property string facing: "front"
    property color skin: "#e8b48a"
    property color skinShade: "#c98e63"
    // Red in the face with rage (0 to 1): his head, neck and ears, not the rest of him.
    property real flush: 0
    readonly property color faceSkin: flush > 0.01 ? Qt.tint(skin, Qt.rgba(0.88, 0.13, 0.09, 0.52 * flush)) : skin
    readonly property color faceShade: flush > 0.01 ? Qt.tint(skinShade, Qt.rgba(0.76, 0.1, 0.07, 0.52 * flush)) : skinShade
    property color hair: "#5a3d28"
    property color beard: "#6b4a32"
    property color hat: "#e9a23b"
    property color hatShade: "#c47f22"
    property color shirt: "#f4f1e8"
    property color stripe: "#2f4f8f"
    property color shorts: "#3f7fb0"
    property color shortsShade: "#2f6290"
    property color eye: "#2a1d14"
    // His growth (camp.mjs growthLook): `beardFill` the beard over his jaw (0 clean-shaven,
    // about 0.4 stubble, 1 full); `beardGrowth` how far it hangs below his chin (1 after about
    // six weeks; for a woman, how far her hair has grown past her shoulders); `hairGrowth` how
    // far his hair falls below his hat.
    property real beardFill: 1
    property real beardGrowth: 0
    property real hairGrowth: 0
    // "man" or "woman": a woman has long hair instead of a beard, lips and a flower on her hat.
    property string gender: "man"
    property color lips: "#c8505a"
    property color flower: "#ff6fa1"
    readonly property bool woman: gender === "woman"
    // (Or "none": bareheaded, his hair a mop with a tuft sticking up, while his hat is elsewhere.)
    // What's on the head: "straw" (every day), "santa", "crown" (Purim) or "party" (anniversary);
    // and on visitors, a pirate's "tricorn" or a sailor's "cap".
    property string hatStyle: "straw"
    // Cool shades, now and then (docs/SPOILERS.md).
    property bool shades: false
    // Cel shading: every rounded part in two flat tones, lit and shaded, split at `celAt`.
    readonly property real celAt: 0.5
    // The ink round each part, in his own units.
    property color ink: "#2a2018"
    property real inkWidth: 1
    // Asleep: the hat tipped forward over the face (the side view, which lying down uses).
    property bool hatOver: false
    // How he feels (animation.mjs moodOf): his brows, eyes and mouth follow it. An open mouth
    // (a grin, a gasp, a shout) shows dark, its top under his moustache; the quieter ones (a
    // smile, a frown) are a line, on his skin or dark in his beard, and on her in her lips' colour.
    property string mood: "content"
    readonly property string face: blinking && !["asleep", "grumpy", "joy", "pained", "sleepy"].includes(mood) ? "blink" : mood
    // How open the eyes are (0 shut, 1 open), and whether shut eyes smile (overjoyed).
    readonly property real eyeOpen: ({ asleep: 0, grumpy: 0, pained: 0, blink: 0, joy: 0, sleepy: 0.45, surprised: 1.2, angry: 0.62, sad: 0.8 })[face] ?? 1
    // The figure is drawn near a person's build: a small head, a narrow body in a sleeveless
    // top, slim arms and legs (thinner below the elbow and the knee), and a face with small
    // dark eyes, as a figure this size is drawn.
    readonly property real headScale: 0.7
    readonly property real shoulderX: Animation.BODY.shoulderX - 1.2
    readonly property real armT: 4.7
    readonly property real foreT: 4
    readonly property real handW: 4.7
    readonly property real handH: 5.3
    readonly property real thighT: 6.3
    readonly property real shinT: 5
    readonly property real footW: 8.6
    readonly property real footH: 3.7
    readonly property real sideSlim: 0.9
    // Only the head (and hat): a swimmer's, above the water, drawn by world/Swimmer.qml.
    property bool headOnly: false
    // Wet from the sea (0 dry to 1 soaked): his beard clumps together and hangs to a point.
    // (The colours, dark and clinging, are the look's to give.)
    property real wet: 0
    function wf(v) { return v.toFixed(2) }

    // Secondary motion. `motion` (from the look; null when he is still): how his head moves,
    // `vx`, `vy` in puppet units a second (screen directions) and `ax`, `ay` a second squared,
    // how fast it turns (`spin`, degrees a second), and the body's `bob` with its `bobV` and
    // `bobA`, and whether he has just come down from the air (`landing`). The hat lags behind
    // the head and settles, the beard swings, and through a jump he stretches in the air and
    // squashes as he lands. `breeze` (seconds) and `wind` (-1 to 1 across the screen) stir the
    // beard.
    property var motion: null
    property real breeze: 0
    property real wind: 0
    function clampTo(v, m) { return Math.max(-m, Math.min(m, v)) }
    readonly property var mo: motion || { vx: 0, vy: 0, ax: 0, ay: 0, spin: 0, bob: 0, bobV: 0, bobA: 0, landing: false }
    // How far off the ground he is, 0 to 1 (`bob` is negative up). A walking step dips him
    // (positive, and sharply): his hat and beard barely bob with it, and he neither stretches
    // nor squashes; only a jump does that.
    readonly property real air: Math.max(0, Math.min(1, (-mo.bob - 0.5) / 2))
    readonly property real heave: 0.25 + 0.75 * air
    readonly property real mirror: facing === "left" || facing === "back" ? -1 : 1
    readonly property real stir: Math.sin(breeze * 1.7) * 0.6 + Math.sin(breeze * 2.9 + 1) * 0.3
    readonly property real hatDX: mirror * clampTo(-0.04 * mo.vx, 2)
    readonly property real hatDY: clampTo((-0.06 * mo.vy - 0.004 * mo.ay) * heave, 3)
    readonly property real hatTilt: mirror * clampTo(-0.25 * mo.vx, 10) - clampTo(0.08 * mo.spin, 6)
    // The beard's tip, across (in the drawing's own direction) and down.
    readonly property real beardSwing: mirror * clampTo((-0.1 * mo.vx - 0.006 * mo.ax) * (1 - 0.5 * wet)
                                                        + (0.35 + 0.5 * Math.abs(wind)) * (stir + wind) * (1 - 0.7 * wet), 4)
    readonly property real beardDrop: clampTo(-0.06 * mo.vy * heave, 3)
    readonly property real stretch: 0.12 * air * Math.max(0, Math.min(1, (Math.abs(mo.bobV) - 8) / 40))
    readonly property real squash: mo.landing ? 0.12 * Math.max(0, Math.min(1, (-mo.bobA - 80) / 400)) : 0
    transform: Scale { xScale: 1 - 0.5 * rig.stretch + 0.6 * rig.squash; yScale: 1 + rig.stretch - rig.squash }
    // Each brow from its inner end (by the nose) to its outer; `browRaise` how high, `browTilt`
    // how far the inner end drops (angry) or rises (sad).
    readonly property real browRaise: ({ surprised: 1.2, puzzled: 0.2, sad: 0.3, pained: 0.3, asleep: -0.3, sleepy: -0.3 })[mood] ?? 0
    readonly property real browTilt: ({ angry: 1.9, grumpy: 1.6, sad: -2, pained: -2.2, puzzled: 0 })[mood] ?? 0
    function browPath(xc, out) {
        const y = -19 - browRaise, inner = xc - out * 1.9, outer = xc + out * 1.9
        return `M ${inner} ${y + browTilt * 0.6} Q ${xc} ${y - 0.7 - browTilt * 0.1} ${outer} ${y - browTilt * 0.4}`
    }
    readonly property string frontBrows: isBack ? "" : browPath(-4.5, -1) + " " + (mood === "puzzled" ? `M 2.6 -20 Q 4.5 -21.4 6.4 -20.2` : browPath(4.5, 1))
    readonly property string sideBrow: `M 9.8 ${(-19 - browRaise + browTilt * 0.6).toFixed(2)} Q 7.9 ${(-19.7 - browRaise - browTilt * 0.1).toFixed(2)} 6 ${(-19 - browRaise - browTilt * 0.4).toFixed(2)}`
    readonly property bool openMouth: ["joy", "surprised", "angry"].includes(mood)
    readonly property string frontMouth: ({
        happy: "M -4 -7.9 Q 0 -4 4 -7.9", sad: "M -3.4 -5.6 Q 0 -8 3.4 -5.6", pained: "M -3.4 -6 Q -1.7 -7.2 0 -6 Q 1.7 -4.8 3.4 -6",
        grumpy: "M -3.4 -5.8 Q 0 -7.6 3.4 -5.8", puzzled: "M -3.2 -6.4 Q -1 -7.6 1 -6.6 Q 2.6 -5.8 3.6 -7",
        sleepy: "M -2 -6.6 Q 0 -5.8 2 -6.6", asleep: "M -2 -6.6 Q 0 -5.8 2 -6.6",
    })[mood] ?? "M -3.6 -7.6 Q 0 -4.8 3.6 -7.6"
    readonly property string frontOpen: ({
        joy: "M -4.2 -8.2 Q 0 -8.9 4.2 -8.2 Q 3 -3.4 0 -3.2 Q -3 -3.4 -4.2 -8.2 Z",
        surprised: "M -1.7 -6.2 A 1.7 2.1 0 1 0 1.7 -6.2 A 1.7 2.1 0 1 0 -1.7 -6.2 Z",
        angry: "M -3.4 -7.4 L 3.4 -7.4 L 2.8 -5 L -2.8 -5 Z",
    })[mood] ?? ""
    readonly property string sideMouth: ({
        happy: "M 8 -6.8 Q 10.2 -5 12 -7.4", sad: "M 8.2 -6 Q 10 -7.2 11.8 -6.2", pained: "M 8.2 -6.2 Q 9.4 -7 10.4 -6.2 Q 11.2 -5.6 11.8 -6.4",
        grumpy: "M 8.2 -6 Q 10 -7 11.8 -6.4", puzzled: "M 8.2 -6.2 Q 10 -7 11.8 -6", sleepy: "M 9 -6.4 Q 10.2 -6 11.4 -6.6",
        asleep: "M 9 -6.4 Q 10.2 -6 11.4 -6.6",
    })[mood] ?? "M 8.2 -6.6 Q 10.2 -5.6 11.8 -7"
    readonly property string sideOpen: ({
        joy: "M 8 -7.4 Q 10.5 -7.8 12.2 -7.6 Q 11.6 -4.6 9.6 -4.6 Q 8.4 -5.2 8 -7.4 Z",
        surprised: "M 9.4 -6.2 A 1.2 1.8 0 1 0 11.8 -6.2 A 1.2 1.8 0 1 0 9.4 -6.2 Z",
        angry: "M 8.4 -7.2 L 12 -7.4 L 11.4 -5.2 L 8.8 -5.2 Z",
    })[mood] ?? ""
    readonly property color mouthInside: "#5b2a24"
    readonly property color brow: Qt.darker(hair, 1.25)
    // Seconds on his own clock, for blinking: a quick blink every few seconds, now and then a
    // double one, never in step with anyone else's (each look offsets it per person).
    property real blinkTime: 0
    readonly property bool blinking: {
        const n = Math.floor(blinkTime / 3.7), c = blinkTime - n * 3.7, gap = 0.6 + 2.4 * ((n * 0.618) % 1)
        return (c > gap && c < gap + 0.12) || ((n % 4) === 1 && c > gap + 0.26 && c < gap + 0.36)
    }
    readonly property bool straw: hatStyle === "straw"
    readonly property bool bare: hatStyle === "none"
    readonly property real hairEnd: 8 + 12 * beardGrowth
    readonly property real hisHairEnd: -8 + 16 * hairGrowth
    readonly property color mouth: Qt.darker(skinShade, 1.3)
    // His beard (face.mjs): how far it stands out from his jaw (0 while stubble), the mouth's
    // line where it shows dark in a beard, and how much of a moustache he has.
    readonly property real beardOut: Face.beardOut(beardFill)
    readonly property color beardMouth: Qt.darker(beard, 1.6)
    readonly property real whiskers: Math.max(0, Math.min(1, (beardFill - 0.3) / 0.4))

    readonly property bool isSide: facing === "left" || facing === "right"
    readonly property bool isBack: facing === "back"
    readonly property int shapeRenderer: Shape.CurveRenderer

    function angle(name) { return pose[name] !== undefined ? pose[name] : 0 }

    // Shading: everything is lit from the upper left, in shade on the right and underneath;
    // `lit` and `shade` give a colour's two sides.
    function lit(c, f) { return Qt.lighter(c, f || 1.1) }
    function shade(c, f) { return Qt.darker(c, f || 1.18) }

    // A holiday hat in place of the straw one: Santa's, a paper crown, a party cone (or a
    // visitor's tricorn or cap).
    component HolidayHat: Shape {
        id: holidayHat
        property string style: "straw"
        visible: style !== "straw" && style !== "none"
        preferredRendererType: rig.shapeRenderer
        ShapePath {
            strokeColor: "transparent"
            fillColor: ({ santa: "#d8352d", crown: "#f2c14e", tricorn: "#1d1d22", cap: "#f7f7f2" })[holidayHat.style] || "transparent"
            PathSvg {
                path: ({
                    santa: "M -12 -21 Q -7 -40 9 -37 Q 16 -35 18 -28 L 13 -26 Q 9 -32 6 -23 Q 0 -24.5 -12 -21 Z",
                    crown: "M -11 -22 L -12.5 -35 L -7 -29 L -3 -37 L 0 -29 L 3 -37 L 7 -29 L 12.5 -35 L 11 -22 Z",
                    tricorn: "M -18 -21 Q -15 -33 -8 -30 Q 0 -39 8 -30 Q 15 -33 18 -21 Q 0 -26 -18 -21 Z",
                    cap: "M -11 -22 Q -11 -31 0 -31 Q 11 -31 11 -22 Q 0 -24.5 -11 -22 Z",
                })[holidayHat.style] || ""
            }
        }
        ShapePath {
            strokeColor: "transparent"
            fillColor: ({ santa: "#f7f7f2", crown: "#e2493b", tricorn: "#d9b44a", cap: "#2f4f8f" })[holidayHat.style] || "#4a90d9"
            PathSvg {
                path: ({
                    santa: "M -14 -21 Q 0 -24.5 14 -21 L 14 -17.5 Q 0 -21 -14 -17.5 Z M 16 -29.5 Q 20 -29.5 20 -26.5 Q 20 -23.5 17 -23.5 Q 14 -23.5 14 -26.5 Q 14 -29.5 16 -29.5 Z",
                    crown: "M -1.6 -27.5 L 1.6 -27.5 L 1.6 -24.5 L -1.6 -24.5 Z",
                    tricorn: "M -18 -21 Q 0 -26 18 -21 L 17.4 -19.6 Q 0 -24.4 -17.4 -19.6 Z M -1.8 -31 L 1.8 -31 L 1.8 -28 L -1.8 -28 Z",
                    cap: "M -11.5 -22 Q 0 -24.5 11.5 -22 L 11.5 -19.8 Q 0 -22.3 -11.5 -19.8 Z",
                })[holidayHat.style] || "M -8 -22 L 0 -46 L 8 -22 Z"
            }
        }
        ShapePath {
            strokeColor: "transparent"
            fillColor: holidayHat.style === "party" ? "#f2c14e" : "transparent"
            PathSvg { path: holidayHat.style === "party" ? "M -5.3 -30 L 5.3 -30 L 4 -34 L -4 -34 Z M -2.6 -38 L 2.6 -38 L 1.6 -41 L -1.6 -41 Z M -1.5 -47.5 Q 1.5 -47.5 1.5 -45 Q 1.5 -43 -1.5 -43 Q -1.5 -45 -1.5 -47.5 Z" : "" }
        }
    }

    // An arm or a leg: round, so lit down one side and shaded down the other.
    component Limb: Rectangle {
        id: limb
        property real length: 15
        property real thickness: 7
        width: thickness
        height: length + thickness / 2
        radius: thickness / 2
        antialiasing: true
        transformOrigin: Item.Top
        // (The ink round it is a darker shape just behind it, and the part below each joint is
        // drawn under the one above, so where two meet, neither's line shows.)
        Rectangle {
            z: -2
            x: -rig.inkWidth
            y: -rig.inkWidth
            width: parent.width + 2 * rig.inkWidth
            height: parent.height + 2 * rig.inkWidth
            radius: parent.radius + rig.inkWidth
            antialiasing: true
            color: rig.ink
        }
        gradient: Gradient {
            orientation: Gradient.Horizontal
            GradientStop { position: 0; color: limb.color }
            GradientStop { position: rig.celAt; color: limb.color }
            GradientStop { position: rig.celAt + 0.001; color: rig.shade(limb.color, 1.16) }
            GradientStop { position: 1; color: rig.shade(limb.color, 1.16) }
        }
    }

    // A round part (a hand, a head): lit on top, shaded underneath.
    component Ball: Gradient {
        id: ball
        property color tone: "white"
        GradientStop { position: 0; color: ball.tone }
        GradientStop { position: rig.celAt; color: ball.tone }
        GradientStop { position: rig.celAt + 0.001; color: rig.shade(ball.tone, 1.14) }
        GradientStop { position: 1; color: rig.shade(ball.tone, 1.14) }
    }

    // An eye, at its centre: a small dark eye with a glint, no white, as a figure this size is
    // drawn, opened as far as his mood has it (`eyeOpen`); shut, a curved lid line (smiling,
    // for joy). `across`: how wide the lid; `looking`: how far the eye sits towards his front
    // (the side view looks ahead).
    component Eye: Item {
        id: eye
        property real across: 5
        property real looking: 0
        readonly property real open: rig.eyeOpen
        readonly property real h: 3.8 * open
        Rectangle {
            readonly property real tall: 3.4 * Math.min(1, eye.open)
            visible: eye.open > 0.15
            x: -1 + eye.looking * 0.5; y: -tall / 2; width: 2; height: tall; radius: Math.min(width, height) / 2
            antialiasing: true
            color: rig.eye
            Rectangle { visible: eye.open > 0.4; x: 1; y: 0.4; width: 0.8; height: 0.9; radius: 0.4; antialiasing: true; color: Qt.rgba(1, 1, 1, 0.9) }
        }
        Shape {
            preferredRendererType: rig.shapeRenderer
            ShapePath {
                strokeColor: eye.open > 0.15 ? "transparent" : rig.eye
                strokeWidth: eye.open > 0.15 ? 1 : 1.3
                fillColor: "transparent"
                capStyle: ShapePath.RoundCap
                PathSvg {
                    path: {
                        const w = eye.across / 2 + 0.3
                        if (eye.open > 0.15)
                            return `M ${-w} ${(0.2 - eye.h / 2).toFixed(2)} Q 0 ${(-eye.h / 2 - 1).toFixed(2)} ${w} ${(0.2 - eye.h / 2).toFixed(2)}`
                        return rig.face === "joy" ? `M ${-w} 0.6 Q 0 -1.6 ${w} 0.6` : `M ${-w} -0.3 Q 0 0.9 ${w} -0.3`
                    }
                }
            }
        }
    }

    // Front rig. The whole body bobs and leans about the feet.
    Item {
        visible: !rig.isSide
        transform: Scale { xScale: rig.isBack ? -1 : 1 }
        x: rig.angle("sway")
        y: rig.angle("bob")
        rotation: rig.angle("lean")
        transformOrigin: Item.TopLeft

        // ---- back arm (behind the body) --------------------------------------------------------
        Limb {
            visible: !rig.headOnly
            x: rig.shoulderX - thickness / 2
            y: Animation.BODY.shoulderY
            length: Animation.BODY.upperArm
            thickness: rig.armT
            color: rig.skinShade
            rotation: -rig.angle("leftShoulder")
            Limb {
                z: -1
                x: (rig.armT - rig.foreT) / 2
                y: parent.length
                length: Animation.BODY.forearm
                thickness: rig.foreT
                color: rig.skinShade
                rotation: -rig.angle("leftElbow")
                Rectangle {
                    x: (rig.foreT - rig.handW) / 2; y: parent.length - 1.5; width: rig.handW; height: rig.handH; radius: rig.handW / 2
                    antialiasing: true
                    border.width: rig.inkWidth
                    border.color: rig.ink
                    gradient: Ball { tone: rig.skinShade }
                }
            }
        }

        // ---- legs ------------------------------------------------------------------------------
        Repeater {
            model: rig.headOnly ? [] : [{ side: -1, name: "right" }, { side: 1, name: "left" }]
            delegate: Limb {
                required property var modelData
                // The body dips by `bob`, so a standing leg shortens to keep its foot on the
                // ground; a leg lifting towards the viewer foreshortens further. Rising more
                // than a little, he jumps: the feet leave the sand.
                transform: Scale {
                    // (A posed seated leg keeps its length: the pose places the feet.)
                    yScale: (fore > 0.3 ? 1 : 1 + Math.max(rig.angle("bob"), -3) / Animation.BODY.hipY) * (1 - 0.22 * rig.angle(modelData.name + "Lift"))
                }
                // Seated with his knees up, the thighs come towards us: shorter, and in front of
                // his body.
                readonly property real fore: rig.angle(modelData.name + "Fore")
                z: fore > 0.3 ? 3.5 : 1
                x: modelData.side * Animation.BODY.hipX - thickness / 2
                y: Animation.BODY.hipY
                length: Animation.BODY.thigh * (1 - 0.6 * fore)
                thickness: rig.thighT
                color: rig.skin
                rotation: -modelData.side * rig.angle(modelData.name + "Hip")
                Limb {
                    z: -1
                    x: (rig.thighT - rig.shinT) / 2
                    y: parent.length
                    length: Animation.BODY.shin
                    thickness: rig.shinT
                    color: rig.skin
                    rotation: -modelData.side * rig.angle(modelData.name + "Knee")
                    Rectangle {
                        x: (rig.shinT - rig.footW) / 2 + modelData.side * 1.2
                        y: parent.length - 0.5
                        width: rig.footW
                        height: rig.footH
                        radius: rig.footH / 2
                        antialiasing: true
                        color: rig.skinShade
                        border.width: rig.inkWidth
                        border.color: rig.ink
                    }
                }
            }
        }

        // ---- shorts ----------------------------------------------------------------------------
        Shape {
            visible: !rig.headOnly
            z: 2
            transform: Scale { xScale: 0.86 }
            preferredRendererType: rig.shapeRenderer
            ShapePath {
                strokeColor: rig.ink
                    strokeWidth: rig.inkWidth
                    joinStyle: ShapePath.RoundJoin
                fillGradient: LinearGradient {
                    x1: -14; y1: 0; x2: 14; y2: 0
                    GradientStop { position: 0; color: rig.shorts }
                    GradientStop { position: rig.celAt; color: rig.shorts }
                    GradientStop { position: rig.celAt + 0.001; color: rig.shade(rig.shorts) }
                    GradientStop { position: 1; color: rig.shade(rig.shorts) }
                }
                PathSvg { path: "M -11 -49.5 L 11 -49.5 L 12.4 -33.5 L 1.8 -32.5 L 0 -38.5 L -1.8 -32.5 L -12.4 -33.5 Z" }
            }
            ShapePath {
                strokeColor: "transparent"
                fillColor: rig.shortsShade
                PathSvg { path: "M -12.4 -35 L -9.5 -34 L -7.5 -35.8 L -4.8 -33.2 L -1.8 -32.5 L -12.4 -33.5 Z M 12.4 -35 L 9.5 -34 L 7.5 -35.8 L 4.8 -33.2 L 1.8 -32.5 L 12.4 -33.5 Z" }
            }
            // Creases where the shorts bunch at the crotch and hips.
            ShapePath {
                strokeColor: Qt.alpha(rig.shortsShade, 0.8)
                strokeWidth: 0.9
                fillColor: "transparent"
                capStyle: ShapePath.RoundCap
                PathSvg { path: "M -0.3 -46 L 0 -39.5 M -6 -46.5 Q -5 -42 -6.5 -38 M 6.5 -46.5 Q 5.5 -42 7 -38" }
            }
        }

        // ---- torso: striped shirt with a torn hem ----------------------------------------------
        // His shirt, from the shoulders (y 0 here) to a torn hem over his shorts: broad at the
        // shoulders, in at the waist; the stripes curve round him, and it creases at the waist.
        Item {
            visible: !rig.headOnly
            z: 3
            y: -77
            transform: Scale { xScale: 0.86 }
            Shape {
                preferredRendererType: rig.shapeRenderer
                ShapePath {
                    strokeColor: rig.ink
                    strokeWidth: rig.inkWidth
                    joinStyle: ShapePath.RoundJoin
                    fillGradient: LinearGradient {
                        x1: -13; y1: 0; x2: 13; y2: 0
                        GradientStop { position: 0; color: rig.shirt }
                        GradientStop { position: rig.celAt; color: rig.shirt }
                        GradientStop { position: rig.celAt + 0.001; color: rig.shade(rig.shirt, 1.15) }
                        GradientStop { position: 1; color: rig.shade(rig.shirt, 1.15) }
                    }
                    PathSvg { path: "M -9 0.2 Q 0 -1.4 9 0.2 Q 12.9 0.7 12.6 4.5 L 11.2 21 Q 10.6 27 11.3 33 L 11.6 36 L 8.2 38 L 5 35.4 L 1.6 37.6 L -2 35.4 L -5.6 38 L -9 35.8 L -11.6 36.6 L -11.3 33 Q -10.6 27 -11.2 21 L -12.6 4.5 Q -12.9 0.7 -9 0.2 Z" }
                }
                // The stripes, bowed round the body.
                ShapePath {
                    strokeColor: "transparent"
                    fillGradient: LinearGradient {
                        x1: -13; y1: 0; x2: 13; y2: 0
                        GradientStop { position: 0; color: rig.stripe }
                        GradientStop { position: rig.celAt; color: rig.stripe }
                        GradientStop { position: rig.celAt + 0.001; color: rig.shade(rig.stripe, 1.2) }
                        GradientStop { position: 1; color: rig.shade(rig.stripe, 1.2) }
                    }
                    PathSvg {
                        path: {
                            const half = y => y < 21 ? 12.6 - 1.6 * (y - 4.5) / 16.5 : (y < 27 ? 11.2 - 0.6 * (y - 21) / 6 : 10.6 + 0.7 * (y - 27) / 6)
                            let d = ""
                            // (Broad bands, as wide as the white between.)
                            const sw = 3.4
                            for (const y of [7, 13.5, 20, 26.5]) {
                                const a = half(y), b = half(y + sw)
                                d += ` M ${-a} ${y} Q 0 ${y + 1.3} ${a} ${y} L ${b} ${y + sw} Q 0 ${y + sw + 1.3} ${-b} ${y + sw} Z`
                            }
                            return d
                        }
                    }
                }
                // The neckline, and creases at the waist.
                ShapePath {
                    strokeColor: Qt.alpha(rig.shade(rig.shirt, 1.35), 0.6)
                    strokeWidth: 0.9
                    fillColor: "transparent"
                    capStyle: ShapePath.RoundCap
                    PathSvg { path: "M -4.6 -0.2 Q 0 3.4 4.6 -0.2 M -7 26 Q -4.5 29 -5.5 33.5 M 7.5 25 Q 5.6 28.5 6.6 33" }
                }
                // The top is sleeveless: cut low at the neck and away at the
                // shoulders, his skin showing there.
                ShapePath {
                    strokeColor: rig.ink
                    strokeWidth: rig.inkWidth * 0.8
                    joinStyle: ShapePath.RoundJoin
                    fillColor: rig.skin
                    PathSvg { path: "M -5.4 -0.6 Q 0 7.4 5.4 -0.6 Q 0 -1.8 -5.4 -0.6 Z M -7.6 -0.1 L -9 0.2 Q -12.9 0.7 -12.6 4.5 L -12.1 11 Q -9.6 6 -7.6 -0.1 Z" }
                }
                ShapePath {
                    strokeColor: rig.ink
                    strokeWidth: rig.inkWidth * 0.8
                    joinStyle: ShapePath.RoundJoin
                    fillColor: rig.skinShade
                    PathSvg { path: "M 7.6 -0.1 L 9 0.2 Q 12.9 0.7 12.6 4.5 L 12.1 11 Q 9.6 6 7.6 -0.1 Z" }
                }
            }
        }

        // ---- head ------------------------------------------------------------------------------
        Item {
            z: 4
            y: Animation.BODY.neckY
            rotation: rig.angle("head")
            scale: rig.headScale
            transformOrigin: Item.TopLeft

            // Her long hair, behind her head and down over her shoulders.
            Shape {
                visible: rig.woman && !rig.isBack
                preferredRendererType: rig.shapeRenderer
                ShapePath {
                    strokeColor: "transparent"
                    fillColor: rig.hair
                    PathSvg {
                        path: "M -13 -20 Q -16 -4 -14.5 " + rig.hairEnd.toFixed(1) + " Q -11 " + (rig.hairEnd + 2).toFixed(1) + " -7.5 " + (rig.hairEnd - 1).toFixed(1)
                              + " L -7.5 -10 L 7.5 -10 L 7.5 " + (rig.hairEnd - 1).toFixed(1) + " Q 11 " + (rig.hairEnd + 2).toFixed(1) + " 14.5 " + rig.hairEnd.toFixed(1)
                              + " Q 16 -4 13 -20 Z"
                    }
                }
            }

            // His hair, grown long: locks falling from under the hat beside his face (from behind,
            // down the back of his neck).
            Shape {
                visible: !rig.woman && rig.hairGrowth > 0
                preferredRendererType: rig.shapeRenderer
                ShapePath {
                    strokeColor: rig.ink
                    strokeWidth: rig.inkWidth
                    joinStyle: ShapePath.RoundJoin
                    fillGradient: LinearGradient {
                        x1: -14; y1: 0; x2: 14; y2: 0
                        GradientStop { position: 0; color: rig.lit(rig.hair, 1.15) }
                        GradientStop { position: rig.celAt; color: rig.lit(rig.hair, 1.15) }
                        GradientStop { position: rig.celAt + 0.001; color: rig.shade(rig.hair, 1.2) }
                        GradientStop { position: 1; color: rig.shade(rig.hair, 1.2) }
                    }
                    PathSvg {
                        path: {
                            const e = rig.hisHairEnd, f = v => v.toFixed(1)
                            if (rig.isBack)
                                return `M -12.5 -16 Q -14.5 -4 -11.5 ${f(e)} L -7 ${f(e + 3)} L -3 ${f(e + 1)} L 0 ${f(e + 3.5)} L 3 ${f(e + 1)} L 7 ${f(e + 3)} L 11.5 ${f(e)} Q 14.5 -4 12.5 -16 Z`
                            return `M -12.5 -20 Q -15 -10 -14 ${f(e)} L -12.5 ${f(e + 2.5)} L -11 ${f(e + 0.5)} L -9.5 ${f(e + 2)} Q -10.5 -8 -8.5 -12`
                                 + ` L 8.5 -12 Q 10.5 -8 9.5 ${f(e + 2)} L 11 ${f(e + 0.5)} L 12.5 ${f(e + 2.5)} L 14 ${f(e)} Q 15 -10 12.5 -20 Z`
                        }
                    }
                }
            }

            Rectangle {
                x: -4
                y: -4
                width: 8
                height: 6
                antialiasing: true
                color: rig.faceShade
            }
            // Ears, peeping out either side.
            Repeater {
                model: rig.isBack ? [] : [-1, 1]
                delegate: Rectangle {
                    required property var modelData
                    x: modelData * 11.6 - 2.6
                    y: -17.5
                    width: 5.2
                    height: 8
                    radius: 2.6
                    antialiasing: true
                    border.width: rig.inkWidth
                    border.color: rig.ink
                    gradient: Ball { tone: rig.faceShade }
                    Rectangle { x: 1.6; y: 2; width: 2; height: 4; radius: 1; antialiasing: true; color: Qt.darker(rig.faceShade, 1.12) }
                }
            }
            Rectangle {
                x: -11.6
                y: -25.4
                width: 23.2
                height: 24.6
                radius: 11.6
                antialiasing: true
                border.width: rig.inkWidth
                border.color: rig.ink
                // In shade down its right side and under the chin: the lit part is laid over
                // it, up and to the left.
                color: rig.shade(rig.faceSkin, 1.14)
                Rectangle {
                    x: rig.inkWidth
                    y: rig.inkWidth
                    width: 19.4
                    height: 20.8
                    radius: 9.7
                    antialiasing: true
                    color: rig.faceSkin
                }
            }
            // A warm glow on the cheeks.
            Repeater {
                model: rig.isBack ? [] : [-7.5, 7.5]
                delegate: Rectangle {
                    required property var modelData
                    x: modelData - 3
                    y: -11.2
                    width: 6
                    height: 3.6
                    radius: 1.8
                    antialiasing: true
                    color: Qt.rgba(0.92, 0.42, 0.38, 0.28)
                }
            }
            // Her lips, in the mood's shape.
            Shape {
                visible: rig.woman && !rig.isBack && !rig.openMouth
                preferredRendererType: rig.shapeRenderer
                ShapePath {
                    strokeColor: rig.lips
                    strokeWidth: 2
                    fillColor: "transparent"
                    capStyle: ShapePath.RoundCap
                    PathSvg { path: rig.frontMouth }
                }
            }
            Shape {
                id: frontBeard
                visible: !rig.isBack && !rig.woman
                preferredRendererType: rig.shapeRenderer
                readonly property var shape: Face.beardFront(rig.beardFill, rig.beardGrowth, rig.wet, rig.beardSwing, rig.beardDrop)
                // His beard: stubble, faint on the skin, then standing out from his jaw and
                // down in locks, lit on one side.
                ShapePath {
                    strokeColor: "transparent"
                    fillGradient: LinearGradient {
                        x1: -11; y1: 0; x2: 23; y2: 0
                        GradientStop { position: 0; color: Qt.alpha(rig.lit(rig.beard, 1.12), rig.beardFill) }
                        GradientStop { position: rig.celAt; color: Qt.alpha(rig.lit(rig.beard, 1.12), rig.beardFill) }
                        GradientStop { position: rig.celAt + 0.001; color: Qt.alpha(rig.shade(rig.beard, 1.25), rig.beardFill) }
                        GradientStop { position: 1; color: Qt.alpha(rig.shade(rig.beard, 1.25), rig.beardFill) }
                    }
                    PathSvg { path: frontBeard.shape.fill }
                }
                // The ink round the outside of it.
                ShapePath {
                    strokeColor: Qt.alpha(rig.ink, rig.beardOut)
                    strokeWidth: rig.inkWidth
                    fillColor: "transparent"
                    joinStyle: ShapePath.RoundJoin
                    capStyle: ShapePath.RoundCap
                    PathSvg { path: frontBeard.shape.edge }
                }
                // Strands brushed into it.
                ShapePath {
                    strokeColor: Qt.alpha(rig.shade(rig.beard, 1.4), 0.45 * rig.beardFill)
                    strokeWidth: 0.8
                    fillColor: "transparent"
                    capStyle: ShapePath.RoundCap
                    PathSvg { path: frontBeard.shape.strands }
                }
                // His mouth: on his skin, then dark in his beard, under the moustache.
                ShapePath {
                    strokeColor: rig.openMouth ? "transparent" : rig.beardFill < 0.5 ? rig.mouth : rig.beardMouth
                    strokeWidth: rig.beardFill < 0.5 ? 1.3 : 1
                    fillColor: "transparent"
                    capStyle: ShapePath.RoundCap
                    PathSvg { path: rig.frontMouth }
                }
                // Open, it shows dark, its top under the moustache.
                ShapePath {
                    strokeColor: "transparent"
                    fillColor: rig.mouthInside
                    PathSvg { path: rig.frontOpen }
                }
                // His moustache, lighter than the beard under it.
                ShapePath {
                    strokeColor: Qt.alpha(rig.ink, 0.35 * rig.whiskers)
                    strokeWidth: rig.inkWidth * 0.6
                    joinStyle: ShapePath.RoundJoin
                    fillColor: Qt.alpha(rig.lit(rig.beard, 1.22), rig.whiskers)
                    PathSvg { path: Face.MOUSTACHE_FRONT }
                }
                // The nose: a shadow down one side and under its tip.
                ShapePath {
                    strokeColor: "transparent"
                    fillColor: Qt.alpha(rig.faceShade, 0.85)
                    PathSvg { path: "M 0.4 -13.6 Q 2.4 -9.8 1.1 -9 Q -0.2 -8.5 -1.7 -9.2 Q -0.1 -9.8 0.4 -13.6 Z" }
                }
            }
            // Her open mouth, and the brows.
            Shape {
                visible: !rig.isBack
                preferredRendererType: rig.shapeRenderer
                ShapePath {
                    strokeColor: rig.woman ? rig.lips : "transparent"
                    strokeWidth: 1.2
                    fillColor: rig.woman ? rig.mouthInside : "transparent"
                    PathSvg { path: rig.frontOpen }
                }
                ShapePath {
                    strokeColor: rig.brow
                    strokeWidth: 1.1
                    fillColor: "transparent"
                    capStyle: ShapePath.RoundCap
                    PathSvg { path: rig.frontBrows }
                }
            }
            Repeater {
                model: [-4.6, 4.6]
                delegate: Eye {
                    required property var modelData
                    visible: !rig.isBack
                    x: modelData
                    y: -14.6
                    across: 5
                }
            }
            // Sunglasses: two dark lenses and a bridge.
            Repeater {
                model: rig.shades && !rig.isBack ? [-4.5, 4.5] : []
                delegate: Rectangle {
                    required property var modelData
                    x: modelData - 3.6
                    y: -19
                    width: 7.2
                    height: 5
                    radius: 2
                    antialiasing: true
                    color: "#1b1d22"
                }
            }
            Rectangle {
                visible: rig.shades && !rig.isBack
                x: -1.2
                y: -18
                width: 2.4
                height: 1
                antialiasing: true
                color: "#1b1d22"
            }
            Rectangle {
                visible: rig.isBack
                x: -12.5
                y: -25.5
                width: 25
                height: 25
                radius: 12.5
                antialiasing: true
                color: rig.hair
            }
            // From behind, her hair falls down her back.
            Shape {
                visible: rig.woman && rig.isBack
                preferredRendererType: rig.shapeRenderer
                ShapePath {
                    strokeColor: "transparent"
                    fillColor: rig.hair
                    PathSvg {
                        path: "M -13 -16 Q -15.5 0 -12 " + (rig.hairEnd + 4).toFixed(1) + " Q 0 " + (rig.hairEnd + 8).toFixed(1) + " 12 " + (rig.hairEnd + 4).toFixed(1)
                              + " Q 15.5 0 13 -16 Z"
                    }
                }
            }
            Shape {
                preferredRendererType: rig.shapeRenderer
                transform: [
                    Rotation { origin.x: 0; origin.y: -23; angle: rig.hatTilt },
                    Translate { x: rig.hatDX; y: rig.hatDY }
                ]
                ShapePath {
                    strokeColor: "transparent"
                    fillColor: rig.hair
                    PathSvg { path: "M -12.5 -17 Q -13 -23 -8 -24 L 8 -24 Q 13 -23 12.5 -17 L 11 -19.5 L 9 -17.5 L 7 -20 L -7 -20 L -9 -17.5 L -11 -19.5 Z" }
                }
                ShapePath {
                    strokeColor: rig.straw ? rig.ink : "transparent"
                    strokeWidth: rig.inkWidth
                    joinStyle: ShapePath.RoundJoin
                    fillGradient: LinearGradient {
                        x1: -17; y1: 0; x2: 18; y2: 0
                        GradientStop { position: 0; color: rig.straw ? rig.hatShade : "transparent" }
                        GradientStop { position: rig.celAt; color: rig.straw ? rig.hatShade : "transparent" }
                        GradientStop { position: rig.celAt + 0.001; color: rig.straw ? rig.shade(rig.hatShade, 1.12) : "transparent" }
                        GradientStop { position: 1; color: rig.straw ? rig.shade(rig.hatShade, 1.12) : "transparent" }
                    }
                    PathSvg { path: "M -17 -22.5 Q 0 -27 17 -22.5 Q 18 -20 15 -20 Q 0 -23.5 -15 -20 Q -18 -20 -17 -22.5 Z" }
                }
                ShapePath {
                    strokeColor: rig.straw ? rig.ink : "transparent"
                    strokeWidth: rig.inkWidth
                    joinStyle: ShapePath.RoundJoin
                    fillGradient: LinearGradient {
                        x1: 0; y1: -34; x2: 0; y2: -23
                        GradientStop { position: 0; color: rig.straw ? rig.lit(rig.hat, 1.12) : "transparent" }
                        GradientStop { position: rig.celAt; color: rig.straw ? rig.lit(rig.hat, 1.12) : "transparent" }
                        GradientStop { position: rig.celAt + 0.001; color: rig.straw ? rig.shade(rig.hat, 1.08) : "transparent" }
                        GradientStop { position: 1; color: rig.straw ? rig.shade(rig.hat, 1.08) : "transparent" }
                    }
                    PathSvg { path: "M -11 -23 Q -11.5 -33 -6 -34 L 6 -34 Q 11.5 -33 11 -23 Q 0 -25.5 -11 -23 Z" }
                }
                ShapePath {
                    strokeColor: "transparent"
                    fillColor: rig.straw ? "#8b4a2b" : "transparent"
                    PathSvg { path: "M -11 -25.4 Q 0 -28 11 -25.4 L 11 -23 Q 0 -25.5 -11 -23 Z" }
                }
            }
            HolidayHat {
                style: rig.hatStyle
                transform: [
                    Rotation { origin.x: 0; origin.y: -23; angle: rig.hatTilt },
                    Translate { x: rig.hatDX; y: rig.hatDY }
                ]
            }
            // Bareheaded: a mop of hair, and a tuft that won't lie down.
            Shape {
                visible: rig.bare
                preferredRendererType: rig.shapeRenderer
                ShapePath {
                    strokeColor: rig.ink
                    strokeWidth: rig.inkWidth
                    joinStyle: ShapePath.RoundJoin
                    fillColor: rig.hair
                    PathSvg { path: "M -12.5 -17 Q -14.5 -30.5 0 -31 Q 14.5 -30.5 12.5 -17 L 11 -19.5 L 9 -17.5 L 7 -20 L -7 -20 L -9 -17.5 L -11 -19.5 Z M -1 -30.5 Q 0 -37 5 -35 Q 2 -34 3 -30.5 Z" }
                }
            }
            // The flower on her hat.
            Rectangle {
                visible: rig.woman && !rig.bare
                x: 4.5; y: -29; width: 6; height: 6; radius: 3
                antialiasing: true
                color: rig.flower
            }
            Rectangle {
                visible: rig.woman && !rig.bare
                x: 6.5; y: -27; width: 2; height: 2; radius: 1
                antialiasing: true
                color: "#ffd75e"
            }
        }

        // ---- front arm ---------------------------------------------------------------------------
        Limb {
            visible: !rig.headOnly
            z: 5
            x: -rig.shoulderX - thickness / 2
            y: Animation.BODY.shoulderY
            length: Animation.BODY.upperArm
            thickness: rig.armT
            color: rig.skin
            rotation: rig.angle("rightShoulder")
            Limb {
                z: -1
                x: (rig.armT - rig.foreT) / 2
                y: parent.length
                length: Animation.BODY.forearm
                thickness: rig.foreT
                color: rig.skin
                rotation: rig.angle("rightElbow")
                Rectangle {
                    x: (rig.foreT - rig.handW) / 2
                    y: parent.length - 1.5
                    width: rig.handW
                    height: rig.handH
                    radius: rig.handW / 2
                    antialiasing: true
                    border.width: rig.inkWidth
                    border.color: rig.ink
                    color: rig.skin
                    gradient: Ball { tone: rig.skin }
                }
            }
        }
    }

    // Side rig, drawn facing right; mirrored when facing left. Far limbs are shaded.
    component SideLeg: Limb {
        id: sideLeg
        required property string side
        required property color tone
        // The shorts' colour on this leg (shaded on the far one).
        required property color cloth
        x: -thickness / 2
        y: Animation.BODY.hipY
        length: Animation.BODY.thigh
        thickness: rig.thighT
        color: tone
        rotation: -rig.angle(side + "HipSwing")
        // The leg of the shorts: down the thigh from the hip, moving with it. Its top lies under
        // the seat, which is drawn over both legs.
        Rectangle {
            z: 1
            x: -1.3
            y: -4
            width: rig.thighT + 2.6
            height: 16
            radius: 1.6
            antialiasing: true
            border.width: rig.inkWidth
            border.color: rig.ink
            gradient: Gradient {
                orientation: Gradient.Horizontal
                GradientStop { position: 0; color: sideLeg.cloth }
                GradientStop { position: rig.celAt; color: sideLeg.cloth }
                GradientStop { position: rig.celAt + 0.001; color: rig.shade(sideLeg.cloth) }
                GradientStop { position: 1; color: rig.shade(sideLeg.cloth) }
            }
        }
        Limb {
            z: -1
            x: (rig.thighT - rig.shinT) / 2
            y: parent.length
            length: Animation.BODY.shin
            thickness: rig.shinT
            color: parent.tone
            rotation: rig.angle(parent.side + "KneeBend")
            Rectangle {
                y: parent.length - 1
                width: rig.footW
                height: rig.footH
                radius: rig.footH / 2
                antialiasing: true
                border.width: rig.inkWidth
                border.color: rig.ink
                color: Qt.darker(parent.color, 1.12)
                // The foot keeps its own pitch to the ground (heel strike, roll, toe-off),
                // whatever the leg does above it.
                transform: Rotation {
                    origin.x: 3.5
                    origin.y: 2.5
                    angle: -rig.angle(side + "Ankle") + rig.angle(side + "HipSwing") - rig.angle(side + "KneeBend")
                }
            }
        }
    }

    component SideArm: Limb {
        required property string side
        required property color tone
        x: 1 - thickness / 2
        y: Animation.BODY.shoulderY
        length: Animation.BODY.upperArm
        thickness: rig.armT
        color: tone
        rotation: -rig.angle(side + "ShoulderSwing")
        Limb {
            z: -1
            x: (rig.armT - rig.foreT) / 2
            y: parent.length
            length: Animation.BODY.forearm
            thickness: rig.foreT
            color: parent.tone
            rotation: -rig.angle(parent.side + "ElbowBend")
            Rectangle {
                id: sideHand
                x: (rig.foreT - rig.handW) / 2
                y: parent.length - 1.5
                width: rig.handW
                height: rig.handH
                radius: rig.handW / 2
                antialiasing: true
                border.width: rig.inkWidth
                border.color: rig.ink
                color: parent.color
                gradient: Ball { tone: sideHand.color }
            }
        }
    }

    Item {
        visible: rig.isSide
        transform: Scale { xScale: rig.facing === "left" ? -1 : 1 }

        Item {
            y: rig.angle("bob")
            rotation: rig.angle("lean")
            transformOrigin: Item.TopLeft

            SideArm { side: "left"; tone: rig.skinShade; visible: !rig.headOnly }
            SideLeg { side: "left"; tone: rig.skinShade; cloth: rig.shade(rig.shorts); visible: !rig.headOnly }

            Shape {
                visible: !rig.headOnly
                transform: Scale { xScale: 0.92 }
                preferredRendererType: rig.shapeRenderer
                ShapePath {
                    strokeColor: rig.ink
                    strokeWidth: rig.inkWidth
                    joinStyle: ShapePath.RoundJoin
                    fillGradient: LinearGradient {
                        x1: -14; y1: 0; x2: 14; y2: 0
                        GradientStop { position: 0; color: rig.shorts }
                        GradientStop { position: rig.celAt; color: rig.shorts }
                        GradientStop { position: rig.celAt + 0.001; color: rig.shade(rig.shorts) }
                        GradientStop { position: 1; color: rig.shade(rig.shorts) }
                    }
                    PathSvg { path: "M -7.8 -50 L 8.4 -50 L 9.6 -33.5 Q 0 -32 -9 -33.5 Z" }
                }
            }

            SideLeg { side: "right"; tone: rig.skin; cloth: rig.shorts; visible: !rig.headOnly }

            // The seat again, inside its outline and without it, over the near thigh and the
            // tops of the shorts' legs, so the shorts read as one piece.
            Shape {
                visible: !rig.headOnly
                transform: Scale { xScale: 0.92 }
                preferredRendererType: rig.shapeRenderer
                ShapePath {
                    strokeColor: "transparent"
                    fillGradient: LinearGradient {
                        x1: -14; y1: 0; x2: 14; y2: 0
                        GradientStop { position: 0; color: rig.shorts }
                        GradientStop { position: rig.celAt; color: rig.shorts }
                        GradientStop { position: rig.celAt + 0.001; color: rig.shade(rig.shorts) }
                        GradientStop { position: 1; color: rig.shade(rig.shorts) }
                    }
                    PathSvg { path: "M -7.2 -49.4 L 7.8 -49.4 L 8.9 -34.2 Q 0 -32.8 -8.3 -34.2 Z" }
                }
            }

            Shape {
                visible: !rig.headOnly
                transform: Scale { xScale: rig.sideSlim }
                preferredRendererType: rig.shapeRenderer
                ShapePath {
                    strokeColor: rig.ink
                    strokeWidth: rig.inkWidth
                    joinStyle: ShapePath.RoundJoin
                    fillGradient: LinearGradient {
                        x1: -14; y1: 0; x2: 14; y2: 0
                        GradientStop { position: 0; color: rig.shirt }
                        GradientStop { position: rig.celAt; color: rig.shirt }
                        GradientStop { position: rig.celAt + 0.001; color: rig.shade(rig.shirt, 1.14) }
                        GradientStop { position: 1; color: rig.shade(rig.shirt, 1.14) }
                    }
                    PathSvg { path: "M -6.6 -76.6 Q -8.9 -74.6 -8.6 -68 L -8.5 -44 L -6 -40.6 L -2 -43 L 2 -40.6 L 6 -43 L 9.2 -41 L 8.8 -58 Q 9.6 -70 6.3 -76.2 Q 0 -78.6 -6.6 -76.6 Z" }
                }
            }
            Repeater {
                model: rig.headOnly ? [] : [-70, -63.5, -57, -50.5]
                delegate: Rectangle {
                    required property var modelData
                    // (Narrow, and broad bands as on his front.)
                    x: -8.2 * rig.sideSlim
                    y: modelData
                    width: 16.9 * rig.sideSlim
                    height: 3.4
                    antialiasing: true
                    color: rig.stripe
                    gradient: Gradient {
                        orientation: Gradient.Horizontal
                        GradientStop { position: 0; color: rig.stripe }
                        GradientStop { position: rig.celAt; color: rig.stripe }
                        GradientStop { position: rig.celAt + 0.001; color: rig.shade(rig.stripe, 1.2) }
                        GradientStop { position: 1; color: rig.shade(rig.stripe, 1.2) }
                    }
                }
            }

            Item {
                y: Animation.BODY.neckY
                rotation: rig.angle("head")
                scale: rig.headScale
                transformOrigin: Item.TopLeft

                // Her hair, down her back; or his, grown long, down the back of his neck.
                Shape {
                    visible: rig.woman || rig.hairGrowth > 0
                    preferredRendererType: rig.shapeRenderer
                    ShapePath {
                        strokeColor: rig.woman ? "transparent" : rig.ink
                        strokeWidth: rig.inkWidth
                        joinStyle: ShapePath.RoundJoin
                        fillColor: rig.hair
                        PathSvg {
                            path: {
                                const e = rig.woman ? rig.hairEnd : rig.hisHairEnd + 2
                                return "M -10 -20 Q -15 -6 -13 " + (e + 2).toFixed(1) + " Q -8 " + (e + 4).toFixed(1) + " -4 " + e.toFixed(1)
                                       + " Q -6 -4 -2 -14 Z"
                            }
                        }
                    }
                }
                Rectangle { x: -4; y: -4; width: 8; height: 6; antialiasing: true; color: rig.faceShade }
                // (The ink round his nose, behind his head: the nose itself is drawn over the head's line.)
                Rectangle { x: 10.5 - rig.inkWidth; y: -15 - rig.inkWidth; width: 5 + 2 * rig.inkWidth; height: 5 + 2 * rig.inkWidth; radius: width / 2; antialiasing: true; color: rig.ink }
                // (In shade underneath: the lit part is laid over it, higher.)
                Rectangle { x: -11; y: -25.4; width: 24; height: 24.6; radius: 12; antialiasing: true; color: rig.shade(rig.faceSkin, 1.14)
                            border.width: rig.inkWidth; border.color: rig.ink
                            Rectangle { x: rig.inkWidth + 0.6; y: rig.inkWidth; width: 22.8 - 2 * rig.inkWidth; height: 20.6; radius: width / 2; antialiasing: true; color: rig.faceSkin } }
                // His ear (plain: at this size a hollow drawn in it reads as an eye).
                Rectangle {
                    x: -3.4; y: -17.6; width: 5; height: 7.6; radius: 2.5; antialiasing: true
                    border.width: rig.inkWidth * 0.8; border.color: rig.ink
                    color: rig.faceShade
                }
                Rectangle { x: 5; y: -11.2; width: 6; height: 3.6; radius: 1.8; antialiasing: true; color: Qt.rgba(0.92, 0.42, 0.38, 0.28) }
                Rectangle { x: 10.5; y: -15; width: 5; height: 5; radius: 2.5; antialiasing: true; color: rig.faceSkin }
                Shape {
                    visible: rig.woman && !rig.openMouth
                    preferredRendererType: rig.shapeRenderer
                    ShapePath {
                        strokeColor: rig.lips
                        strokeWidth: 1.8
                        fillColor: "transparent"
                        capStyle: ShapePath.RoundCap
                        PathSvg { path: rig.sideMouth }
                    }
                }
                Shape {
                    id: sideBeard
                    preferredRendererType: rig.shapeRenderer
                    readonly property var shape: rig.woman ? ({ fill: "", edge: "", strands: "" })
                                                           : Face.beardSide(rig.beardFill, rig.beardGrowth, rig.wet, rig.beardSwing, rig.beardDrop)
                    // His beard, as from the front: lit in front, in shade at the back of it.
                    ShapePath {
                        strokeColor: "transparent"
                        fillGradient: LinearGradient {
                            x1: 15; y1: 0; x2: -7; y2: 0
                            GradientStop { position: 0; color: Qt.alpha(rig.lit(rig.beard, 1.12), rig.beardFill) }
                            GradientStop { position: rig.celAt; color: Qt.alpha(rig.lit(rig.beard, 1.12), rig.beardFill) }
                            GradientStop { position: rig.celAt + 0.001; color: Qt.alpha(rig.shade(rig.beard, 1.25), rig.beardFill) }
                            GradientStop { position: 1; color: Qt.alpha(rig.shade(rig.beard, 1.25), rig.beardFill) }
                        }
                        PathSvg { path: sideBeard.shape.fill }
                    }
                    ShapePath {
                        strokeColor: Qt.alpha(rig.ink, rig.beardOut)
                        strokeWidth: rig.inkWidth
                        fillColor: "transparent"
                        joinStyle: ShapePath.RoundJoin
                        capStyle: ShapePath.RoundCap
                        PathSvg { path: sideBeard.shape.edge }
                    }
                    ShapePath {
                        strokeColor: Qt.alpha(rig.shade(rig.beard, 1.4), 0.45 * rig.beardFill)
                        strokeWidth: 0.8
                        fillColor: "transparent"
                        capStyle: ShapePath.RoundCap
                        PathSvg { path: sideBeard.shape.strands }
                    }
                    ShapePath {
                        strokeColor: rig.woman || rig.openMouth ? "transparent" : rig.beardFill < 0.5 ? rig.mouth : rig.beardMouth
                        strokeWidth: 1.2
                        fillColor: "transparent"
                        capStyle: ShapePath.RoundCap
                        PathSvg { path: rig.sideMouth }
                    }
                    ShapePath {
                        strokeColor: "transparent"
                        fillColor: rig.woman ? "transparent" : rig.mouthInside
                        PathSvg { path: rig.sideOpen }
                    }
                    ShapePath {
                        strokeColor: rig.woman ? "transparent" : Qt.alpha(rig.ink, 0.35 * rig.whiskers)
                        strokeWidth: rig.inkWidth * 0.6
                        joinStyle: ShapePath.RoundJoin
                        fillColor: rig.woman ? "transparent" : Qt.alpha(rig.lit(rig.beard, 1.22), rig.whiskers)
                        PathSvg { path: Face.MOUSTACHE_SIDE }
                    }
                    // The hair on the back of his head; grown, it comes down over the nape too,
                    // to meet his beard under the ear.
                    ShapePath {
                        strokeColor: "transparent"
                        fillColor: rig.hair
                        // (The two overlap: filled as one.)
                        fillRule: ShapePath.WindingFill
                        PathSvg {
                            path: {
                                const cap = "M -11 -12 Q -12.5 -20 -7 -24 Q 0 -26.5 6 -24 L 2 -21 Q -4 -20 -6 -12 Q -8 -9 -11 -12 Z"
                                if (rig.woman || rig.hairGrowth <= 0)
                                    return cap
                                const low = -13 + 6.4 * Math.min(1, rig.hairGrowth / 0.3), f = rig.wf
                                return cap + ` M -11.2 -13 L -5.5 -13 L -4.6 ${f(low)} Q -7 ${f(low + 3)} -8.6 ${f(low + 1.5)} Q -10.8 ${f((low - 13) / 2)} -11.2 -13 Z`
                            }
                        }
                    }
                }
                // The eye (shut asleep, and the hat over it anyway), her open mouth, and the brow.
                Eye { visible: !rig.hatOver; x: 7.9; y: -14.6; across: 3.6; looking: 0.7 }
                Rectangle { visible: rig.hatOver; x: 6; y: -16; width: 3.4; height: 1; antialiasing: true; color: rig.eye }
                Shape {
                    visible: !rig.hatOver
                    preferredRendererType: rig.shapeRenderer
                    ShapePath {
                        strokeColor: rig.woman ? rig.lips : "transparent"
                        strokeWidth: 1.1
                        fillColor: rig.woman ? rig.mouthInside : "transparent"
                        PathSvg { path: rig.sideOpen }
                    }
                    ShapePath {
                        strokeColor: rig.brow
                        strokeWidth: 1.1
                        fillColor: "transparent"
                        capStyle: ShapePath.RoundCap
                        PathSvg { path: rig.sideBrow }
                    }
                }
                Rectangle { visible: rig.shades && !rig.hatOver; x: 4.5; y: -19; width: 8; height: 5; radius: 2; antialiasing: true; color: "#1b1d22" }
                // The hat (and her flower): on his head, or, asleep, tipped forward over his face.
                Item {
                    transform: [
                        Rotation { origin.x: 1; origin.y: -23; angle: rig.hatOver ? 0 : rig.hatTilt },
                        Translate { x: rig.hatOver ? 0 : rig.hatDX; y: rig.hatOver ? 0 : rig.hatDY },
                        Rotation { origin.x: 1; origin.y: -13; angle: rig.hatOver ? 92 : 0 }
                    ]
                    Shape {
                        preferredRendererType: rig.shapeRenderer
                        ShapePath {
                            strokeColor: rig.straw ? rig.ink : "transparent"
                            strokeWidth: rig.inkWidth
                            joinStyle: ShapePath.RoundJoin
                            fillGradient: LinearGradient {
                                x1: -17; y1: 0; x2: 18; y2: 0
                                GradientStop { position: 0; color: rig.straw ? rig.hatShade : "transparent" }
                                GradientStop { position: rig.celAt; color: rig.straw ? rig.hatShade : "transparent" }
                                GradientStop { position: rig.celAt + 0.001; color: rig.straw ? rig.shade(rig.hatShade, 1.12) : "transparent" }
                                GradientStop { position: 1; color: rig.straw ? rig.shade(rig.hatShade, 1.12) : "transparent" }
                            }
                            PathSvg { path: "M -16 -22.5 Q 1 -27 18 -22.5 Q 19 -20 16 -20 Q 1 -23.5 -14 -20 Q -17 -20 -16 -22.5 Z" }
                        }
                        ShapePath {
                            strokeColor: rig.straw ? rig.ink : "transparent"
                            strokeWidth: rig.inkWidth
                            joinStyle: ShapePath.RoundJoin
                            fillGradient: LinearGradient {
                                x1: 0; y1: -34; x2: 0; y2: -23
                                GradientStop { position: 0; color: rig.straw ? rig.lit(rig.hat, 1.12) : "transparent" }
                                GradientStop { position: rig.celAt; color: rig.straw ? rig.lit(rig.hat, 1.12) : "transparent" }
                                GradientStop { position: rig.celAt + 0.001; color: rig.straw ? rig.shade(rig.hat, 1.08) : "transparent" }
                                GradientStop { position: 1; color: rig.straw ? rig.shade(rig.hat, 1.08) : "transparent" }
                            }
                            PathSvg { path: "M -10 -23 Q -10.5 -33 -5 -34 L 7 -34 Q 12.5 -33 12 -23 Q 1 -25.5 -10 -23 Z" }
                        }
                        ShapePath {
                            strokeColor: "transparent"
                            fillColor: rig.straw ? "#8b4a2b" : "transparent"
                            PathSvg { path: "M -10 -25.4 Q 1 -28 12 -25.4 L 12 -23 Q 1 -25.5 -10 -23 Z" }
                        }
                    }
                    HolidayHat { style: rig.hatStyle; x: 1 }
                    Shape {
                        visible: rig.bare
                        preferredRendererType: rig.shapeRenderer
                        ShapePath {
                            strokeColor: rig.ink
                            strokeWidth: rig.inkWidth
                            joinStyle: ShapePath.RoundJoin
                            fillColor: rig.hair
                            PathSvg { path: "M -11 -17 Q -13 -30.5 1 -31 Q 13.5 -30.5 12.5 -22.5 Q 8 -24.5 4 -22 L -3 -22 Q -8.5 -21.5 -11 -17 Z M 0 -30.5 Q 1 -37 6 -35 Q 3 -34 4 -30.5 Z" }
                        }
                    }
                    Rectangle { visible: rig.woman && !rig.bare; x: 4; y: -29; width: 6; height: 6; radius: 3; antialiasing: true; color: rig.flower }
                    Rectangle { visible: rig.woman && !rig.bare; x: 6; y: -27; width: 2; height: 2; radius: 1; antialiasing: true; color: "#ffd75e" }
                }
            }

            SideArm { side: "right"; tone: rig.skin; visible: !rig.headOnly }
        }
    }
}
