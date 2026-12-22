import QtQuick
import "landmarks.mjs" as Landmarks
import "flat.mjs" as Flat
import "smoke.mjs" as Smoke

// What stands on this island besides its palm (landmarks.mjs), if anything does. Its origin is
// the island's. It is painted once, by daylight, and stays as painted: the time of day's
// colours and the light's side are laid over the painting (SceneryLight), what burns or is lit
// after dark is a painting of its own that only fades, and what moves (the smoke, the lava,
// the bamboo in the breeze) is moved by shaders.
Item {
    id: mark

    required property var look

    readonly property var what: Landmarks.LANDMARKS[look.theme] || null
    readonly property real h: look.height * look.zoom
    readonly property rect area: what ? Qt.rect(what.area[0] * h, what.area[1] * h, (what.area[2] - what.area[0]) * h, (what.area[3] - what.area[1]) * h)
                                      : Qt.rect(0, 0, 0, 0)
    // What its painters are given, but for the canvas. (Anew when the island's size or the
    // dune's slope changes, and so painted again.)
    readonly property var plan: {
        const slope = [look.islandW, look.islandH, look.apron]
        return { h: h, iw: look.inkWidth, slope: slope, P: (u, v) => { const p = look.islandPoint(u, v); return [p.x, p.y] } }
    }
    // Where it stands, for the shade at its foot.
    readonly property real ground: look.islandPoint(0.9, -0.8).y
    // How far its lamps are lit.
    readonly property real dark: Math.max(0, Math.min(1, (look.night - 0.3) / 0.4))
    // The light's colour now: what it makes of white, going by how the palette's sand, clouds,
    // stone and wood have changed since noon. (Not all its warmth towards sunset: SceneryLight's low
    // sun brings its own, and the two together would turn greens and blues to mud.)
    readonly property var noon: Flat.flatPalette(60)
    readonly property vector4d light: {
        const of = c => Qt.lighter(c, 1)
        let r = 0, g = 0, b = 0
        for (const key of ["sandLit", "cloudLit", "rock", "trunk"]) {
            const now = of(look.pal[key]), then = of(noon[key])
            r += now.r / then.r / 4
            g += now.g / then.g / 4
            b += now.b / then.b / 4
        }
        const grey = 0.3 * r + 0.59 * g + 0.11 * b, k = 0.6 * look.lowSun * (1 - look.night)
        return Qt.vector4d(r + (grey - r) * k, g + (grey - g) * k, b + (grey - b) * k, 1)
    }
    readonly property var crater: what && what.crater ? what.crater(plan) : null

    // A part of it, painted and then shown as a plain picture. The painting is done on the CPU
    // by a hidden Canvas made for it and thrown away: a Canvas shown on screen can hang Intel
    // GPUs (an i915 "GPU HANG", the whole desktop frozen for up to a minute) once Plasma has
    // moved the wallpaper to a new window, as it does when a monitor comes back.
    component Painting: Item {
        id: painting
        required property string part
        readonly property var painter: mark.what ? mark.what[part] : undefined
        readonly property var plan: mark.plan
        property int turn: 0
        // The room it is given: the landmark's whole area, or what the part says it takes up
        // (landmarks.mjs: the lava and the lamps' glow lie in a corner of it), cut to the area
        // and set a whole number of pixels in from its corner, so that it is painted on the
        // very pixels the whole area's canvas would have.
        readonly property var own: mark.what && mark.what[part + "Box"] ? mark.what[part + "Box"](plan) : null
        readonly property real cornerX: own ? mark.area.x + Math.max(0, Math.floor(own[0] - mark.area.x)) : mark.area.x
        readonly property real cornerY: own ? mark.area.y + Math.max(0, Math.floor(own[1] - mark.area.y)) : mark.area.y
        x: cornerX
        y: cornerY
        width: !painter ? 0 : own ? Math.max(0, Math.ceil(Math.min(own[2], mark.area.x + mark.area.width) - cornerX)) : mark.area.width
        height: !painter ? 0 : own ? Math.max(0, Math.ceil(Math.min(own[3], mark.area.y + mark.area.height) - cornerY)) : mark.area.height
        onPlanChanged: soon.restart()
        onPainterChanged: soon.restart()
        onWidthChanged: soon.restart()
        onHeightChanged: soon.restart()
        Component.onCompleted: soon.restart()

        // (Changes come in bunches: one painting a bunch, the last one's.)
        Timer {
            id: soon
            interval: 0
            onTriggered: {
                painting.turn++
                if (!painting.painter || painting.width < 1 || painting.height < 1) {
                    shown.source = ""
                    return
                }
                canvasMaker.createObject(painting, { width: painting.width, height: painting.height, turn: painting.turn })
            }
        }
        Component {
            id: canvasMaker
            Canvas {
                id: canvas
                required property int turn
                visible: false
                onAvailableChanged: draw()
                Component.onCompleted: if (available) draw()
                function draw() {
                    if (!available)
                        return
                    if (turn === painting.turn && painting.painter) {
                        const ctx = getContext("2d")
                        ctx.reset()
                        ctx.translate(-painting.cornerX, -painting.cornerY)
                        painting.painter({ ctx: ctx, h: painting.plan.h, iw: painting.plan.iw, P: painting.plan.P })
                        // (Reads the CPU's copy, all drawn: no GPU and no frame needed.)
                        shown.source = toDataURL("image/png")
                    }
                    canvas.destroy()
                }
            }
        }
        Image {
            id: shown
            anchors.fill: parent
            cache: false
            smooth: true
        }
    }

    // (Once lit it is kept as a picture, the light on it turning only with the sun. What sways in
    // the breeze is bent as that picture is laid down: shaders/sway.frag.)
    Kept {
        id: litMark
        grid: mark.look.frontGrid
        pixels: mark.look.frontPixels
        from: Qt.point(mark.look.islandX, mark.look.islandBase)
        bounds: Qt.rect(mark.area.x - 2, mark.area.y - 2, mark.area.width + 4, mark.area.height + 4)
        effect: mark.what && mark.what.sway ? bent : null

        Lit {
            bounds: mark.area
            layer.effect: SceneryLight {
                look: mark.look
                atX: mark.look.islandX + mark.area.x + mark.area.width / 2
                reach: mark.what ? mark.what.reach * mark.h : 1
                ground: (mark.ground - mark.area.y) / Math.max(1, mark.area.height)
                lift: 0.02 * mark.h / Math.max(1, mark.area.height)
                occlusion: 0.2
                tone: mark.light
            }
            Painting { part: "body" }
        }
    }
    Component {
        id: bent
        ShaderEffect {
            fragmentShader: "../shaders/sway.frag.qsb"
            property var source
            // The landmark's own area within the kept picture, which is a little larger: its
            // left, top, width and height as shares of the picture's.
            readonly property real across: Math.max(1, litMark.box.x1 - litMark.box.x0)
            readonly property real down: Math.max(1, litMark.box.y1 - litMark.box.y0)
            property vector4d inner: Qt.vector4d(((litMark.from.x + mark.area.x) * litMark.grid.width - litMark.box.x0) / across,
                                                 ((litMark.from.y + mark.area.y) * litMark.grid.height - litMark.box.y0) / down,
                                                 mark.area.width * litMark.grid.width / across, mark.area.height * litMark.grid.height / down)
            property real ground: (mark.ground - mark.area.y) / Math.max(1, mark.area.height)
            property real sway: mark.what && mark.what.sway ? mark.what.sway * mark.h / mark.area.width : 0
            property real breeze: mark.look.islandT % (200 * Math.PI)
        }
    }

    Painting {
        id: fire
        part: "fire"
        visible: width > 0
        layer.enabled: visible
        layer.effect: ShaderEffect {
            fragmentShader: "../shaders/lava.frag.qsb"
            property size size: Qt.size(width, height)
            // (Where the painting's corner lies in the landmark's area: the lava flows by its
            // place in that.)
            property point origin: Qt.point(fire.cornerX - mark.area.x, fire.cornerY - mark.area.y)
            property real unit: mark.h
            property real time: mark.look.islandT % (200 * Math.PI)
        }
    }

    Painting {
        part: "lamps"
        readonly property real pulse: mark.what ? mark.what.pulse || 0 : 0
        visible: width > 0 && mark.dark > 0
        opacity: mark.dark * (1 - pulse * (0.5 + 0.5 * Math.sin(visible && pulse > 0 ? mark.look.islandT * 0.9 : 0)))
    }

    ShaderEffect {
        visible: !!mark.crater
        x: (mark.crater || mark).x - 0.05 * mark.h
        y: (mark.crater || mark).y - 0.14 * mark.h
        width: 0.18 * mark.h
        height: 0.15 * mark.h
        fragmentShader: "../shaders/smoke.frag.qsb"
        property size size: Qt.size(width, height)
        property point mouth: Qt.point(0.05 * mark.h, 0.14 * mark.h)
        property real rim: mark.crater ? mark.crater.r : 1
        property real unit: mark.h
        property real time: visible ? mark.look.islandClock % 86400 : 0
        // Where its puffs are now (world/smoke.mjs), four to a matrix: a puff to a column, its
        // middle across and down and its radius.
        readonly property var puffs: Smoke.puffs(time, mark.h)
        function four(k) {
            const p = puffs, i = k * 12
            return Qt.matrix4x4(p[i], p[i + 3], p[i + 6], p[i + 9], p[i + 1], p[i + 4], p[i + 7], p[i + 10], p[i + 2], p[i + 5], p[i + 8], p[i + 11], 0, 0, 0, 0)
        }
        property matrix4x4 puffsA: four(0)
        property matrix4x4 puffsB: four(1)
        property matrix4x4 puffsC: four(2)
        property real line: mark.look.inkWidth
        property real ember: mark.dark
        function lit(r, g, b) { return Qt.rgba(r * mark.light.x, g * mark.light.y, b * mark.light.z, 1) }
        property color tone: lit(0.86, 0.83, 0.84)
        property color dark: lit(0.67, 0.64, 0.68)
        property color pale: lit(0.97, 0.95, 0.93)
        property color ink: lit(0.23, 0.21, 0.2)
    }
}
