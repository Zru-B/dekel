import QtQuick
import QtQuick.Shapes
import QtQuick.Effects
import "rain.mjs" as Rain
import "weather.mjs" as Wx

// The weather drawn over a look, from the scene's `weather` and `lightning` (world/weather.mjs).
// Each look places two of these: part "sky" behind the clouds and island (the overcast deck and
// lightning bolts), part "front" over everything (rain, the storm's gloom and the flash). Fog
// is the look's own: it lies between things, not over them all.
Item {
    id: wx

    required property Item scene
    property string part: "sky"
    property real horizonY: height / 2
    property var toLocalX: f => f * width
    // The pixels of the layer this is drawn into, at whose corner it lies: how many to a logical
    // pixel, and its size in them (for the cloud deck, kept as a picture: world/Kept.qml).
    property size grid: Qt.size(1, 1)
    property size pixels: Qt.size(0, 0)
    // Rain streak scale (pixels per unit at 1080 lines) and the shader's resolution.
    property real unit: 1
    property size resolution: Qt.size(width, height)

    readonly property var w: scene.weather
    readonly property var strike: scene.lightning
    readonly property real day: scene.daylight
    readonly property color grey: Qt.tint(Qt.rgba(0.11, 0.13, 0.19, 1), Qt.rgba(0.56, 0.6, 0.66, day))
    readonly property color stormGrey: Qt.darker(grey, 1 + 0.6 * w.storm)

    // ---- sky ------------------------------------------------------------------------------
    // The cloud deck: a paler, higher layer behind and a lower, darker one in front, each a row
    // of billows shading darker underneath, drifting with the world (so it lines up across
    // monitors), the near layer a little faster. Softly blurred, as cloud is.
    component DeckLayer: Shape {
        id: layerShape
        property real bumpOf: 0.14
        property real depthOf: 0.3
        property real speed: 0.004
        property real salt: 0
        property color colour
        readonly property real bump: Math.max(6, wx.horizonY * bumpOf)
        readonly property real depth: wx.horizonY * depthOf
        readonly property real pattern: bump * Wx.DECK_BUMPS
        readonly property int repeats: Math.ceil(wx.width / pattern) + 1
        readonly property real drift: wx.toLocalX(0) + wx.scene.animationTime * wx.horizonY * speed
        // (In whole pixels: the deck is blurred soft, and so drifts a pixel at a time unseen;
        // between two steps it is the same picture, and is not painted or blurred again.)
        x: Math.round((((drift % pattern) + pattern) % pattern - pattern) * wx.grid.width) / wx.grid.width
        preferredRendererType: Shape.CurveRenderer
        ShapePath {
            strokeColor: "transparent"
            fillGradient: LinearGradient {
                x1: 0; y1: 0; x2: 0; y2: layerShape.depth * 1.3
                GradientStop { position: 0; color: Qt.lighter(layerShape.colour, 1.06) }
                GradientStop { position: 0.55; color: layerShape.colour }
                GradientStop { position: 1; color: Qt.darker(layerShape.colour, 1.16) }
            }
            PathSvg { path: Wx.deckPath(layerShape.bump, layerShape.depth, layerShape.repeats, layerShape.salt, 40) }
        }
    }
    // (Kept as a picture, blur and all, with the grey the cover lays over the sky: with room
    // round it for the blur's reach.)
    Kept {
        visible: wx.part === "sky" && wx.w.cover > 0.01
        grid: wx.grid
        pixels: wx.pixels
        bounds: Qt.rect(-64, -64, wx.width + 128, wx.horizonY + 128)

        Item {
            id: deck
            visible: wx.part === "sky" && wx.w.cover > 0.01
            width: wx.width
            height: wx.horizonY * 0.75
            opacity: Math.min(1, 1.1 * wx.w.cover)
            layer.enabled: visible
            layer.effect: MultiEffect {
                blurEnabled: true
                blur: 0.75
                blurMax: 40
            }
            DeckLayer {
                bumpOf: 0.24
                depthOf: 0.46
                speed: 0.0028
                salt: 4.2
                colour: Qt.tint(wx.stormGrey, Qt.rgba(1, 1, 1, 0.18))
                opacity: 0.7
            }
            DeckLayer {
                bumpOf: 0.15
                depthOf: 0.32
                speed: 0.0045
                salt: 0
                colour: Qt.tint(wx.stormGrey, Qt.rgba(1, 1, 1, 0.06))
            }
        }
        // The grey the cover lays over the whole sky, deck and all.
        Rectangle {
            width: wx.width
            height: wx.horizonY
            gradient: Gradient {
                GradientStop { position: 0.0; color: Qt.alpha(wx.stormGrey, 0.5 * wx.w.cover) }
                GradientStop { position: 0.6; color: Qt.alpha(wx.stormGrey, 0.45 * wx.w.cover) }
                GradientStop { position: 1.0; color: Qt.alpha(wx.grey, 0.5 * wx.w.cover) }
            }
        }
    }


    Shape {
        id: bolt
        visible: wx.part === "sky" && wx.strike !== null && wx.strike.bolt
        readonly property real boxH: wx.horizonY * 0.88
        readonly property real boxW: boxH * 0.35
        x: wx.strike ? wx.toLocalX(wx.strike.x) - boxW / 2 : 0
        y: wx.horizonY * 0.1
        preferredRendererType: Shape.CurveRenderer
        ShapePath {
            strokeColor: Qt.rgba(0.85, 0.9, 1, 0.35)
            strokeWidth: 10
            fillColor: "transparent"
            joinStyle: ShapePath.MiterJoin
            PathSvg { path: wx.strike ? bolt.scaled(Wx.boltPath(wx.strike.seed)) : "" }
        }
        ShapePath {
            strokeColor: "white"
            strokeWidth: 3.2
            fillColor: "transparent"
            joinStyle: ShapePath.MiterJoin
            PathSvg { path: wx.strike ? bolt.scaled(Wx.boltPath(wx.strike.seed)) : "" }
        }

        // The bolt's path is in a 0..1 box; scale its numbers rather than the item, so the
        // stroke keeps its width.
        function scaled(d) {
            let i = 0
            return d.replace(/-?\d+(\.\d+)?/g, n => {
                const v = parseFloat(n) * (i++ % 2 === 0 ? boxW : boxH)
                return v.toFixed(1)
            })
        }
    }

    // ---- front ----------------------------------------------------------------------------
    // Overcast light is flat and grey: wash the colours out, and darken for a storm. (A grey
    // wash, 0.22 of it under full cover, with a dark one over it, 0.06 and up to 0.24 more in a
    // storm: laid on as the one wash the two make, since each would be a blend over the whole
    // screen in every frame.)
    Rectangle {
        readonly property real grey: wx.w.cover > 0.01 ? 0.22 * wx.w.cover : 0
        readonly property real dark: wx.w.cover > 0.01 || wx.w.storm > 0.01 ? 0.06 * wx.w.cover + 0.24 * wx.w.storm : 0
        readonly property real both: 1 - (1 - grey) * (1 - dark)
        visible: wx.part === "front" && both > 0
        anchors.fill: parent
        color: Wx.washOver(wx.grey, grey, "#0b1020", dark)
        opacity: both
    }

    ShaderEffect {
        id: rain
        visible: wx.part === "front" && wx.w.rain > 0.01
        anchors.fill: parent
        // A thin quad down each column of streaks, and nothing painted between them
        // (shaders/rain.vert): four rows of the mesh to a column.
        readonly property var columns: Rain.columns(wx.resolution.width, wx.resolution.height, wx.unit)
        mesh: GridMesh { resolution: Qt.size(1, Math.max(1, 4 * (rain.columns[0] + rain.columns[1] + rain.columns[2]))) }
        vertexShader: "../shaders/rain.vert.qsb"
        fragmentShader: "../shaders/rain.frag.qsb"
        property vector3d counts: Qt.vector3d(columns[0], columns[1], columns[2])
        property size span: Qt.size(width, height)
        property size resolution: wx.resolution
        // (Wrapped every ten minutes: the shader multiplies it by the streaks' speed, and at a
        // day's worth of seconds a 32-bit float would move them in steps of several pixels.)
        property real time: wx.scene.animationTime % 600
        property real amount: wx.w.rain * (0.65 + 0.35 * wx.w.storm)
        property real wind: wx.w.wind
        property real unit: wx.unit
        property color color: Qt.rgba(0.86, 0.91, 1, 0.45 + 0.4 * wx.day)
    }

    Rectangle {
        visible: wx.part === "front" && wx.strike !== null
        anchors.fill: parent
        color: "#eef2ff"
        opacity: wx.strike ? 0.32 * wx.strike.flash : 0
    }
}
