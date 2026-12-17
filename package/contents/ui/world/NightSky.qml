import QtQuick
import QtQuick.Shapes
import "nightsky.mjs" as Night
import "shapes.mjs" as Shapes

// The real night sky: catalogue stars for the actual time and place, and the occasional
// shooting star.
//
// The caller gives its own units: `horizonY`, `worldWidth` (the whole row of monitors) and
// `toLocalX(fraction)`, which maps a fraction across all monitors to this item's x.
Item {
    id: sky

    required property Item scene
    property real horizonY: height
    property real worldWidth: width
    property var toLocalX: f => f * width
    property real amount: 1

    readonly property real starScale: Night.skyScale(horizonY, worldWidth)
    readonly property real centreX: toLocalX(0.5)
    readonly property var places: amount > 0 ? Night.starPlaces(scene.skyNow, scene.latitude, scene.longitude) : []
    readonly property var meteor: amount > 0.5 ? Night.meteorAt(scene.clock) : null

    function localX(across) { return centreX + across * starScale }
    function localY(alt) { return horizonY - alt * starScale }
    // A meteor's head on this screen (or its tail, which trails it by up to its length).
    readonly property bool meteorHere: {
        if (!meteor) return false
        const x = localX(meteor.across + meteor.dx * meteor.length * meteor.progress), tail = meteor.length * starScale
        return x > -tail && x < width + tail
    }

    visible: amount > 0
    opacity: amount
    clip: true

    // A star (`which`, its number in the catalogue), placed where it is now.
    component Star: Item {
        id: star
        property int which: 0
        readonly property var place: sky.places[which] || [0, -90]
        readonly property real mag: Night.starMagnitude(which)
        readonly property real size: Night.starSize(which) * Math.max(0.75, sky.horizonY / 497)
        readonly property real px: sky.localX(place[0])
        readonly property real py: sky.localY(place[1])
        visible: place[1] > 0.5 && px > -4 && px < sky.width + 4
        x: px
        y: py
        opacity: Night.starAlpha(star.which) * (1 - Math.max(0, 1 - place[1] / 6) * 0.7)
                 * (mag < sky.twinkling ? 0.8 + 0.2 * Math.sin(sky.scene.animationTime * (1.3 + star.which % 5 * 0.3) + star.which) : 1)

        Rectangle {
            x: -star.size / 2
            y: -star.size / 2
            width: star.size
            height: star.size
            radius: star.size / 2
            antialiasing: true
            color: Night.starColor(star.which)
        }

        Shape {
            visible: star.mag < 0.6
            // (Only the brightest few sparkle: the rest keep still, rather than work out a
            // sparkle every frame that never shows.)
            scale: visible ? 0.85 + 0.15 * Math.sin(sky.scene.animationTime * 1.7 + star.which) : 1
            preferredRendererType: Shape.CurveRenderer
            ShapePath {
                strokeColor: "transparent"
                fillColor: Qt.alpha(Night.starColor(star.which), 0.55)
                PathSvg { path: Shapes.sparklePath(star.size * 2.6) }
            }
        }
    }
    // Stars brighter than this twinkle; the rest hold steady.
    readonly property real twinkling: 1.8
    readonly property var steady: {
        const out = []
        for (let i = 0; i < Night.STAR_COUNT; i++)
            if (Night.starMagnitude(i) >= twinkling)
                out.push(i)
        return out
    }
    readonly property var bright: {
        const out = []
        for (let i = 0; i < Night.STAR_COUNT; i++)
            if (Night.starMagnitude(i) < twinkling)
                out.push(i)
        return out
    }

    // The stars that hold steady are drawn into a layer of their own: they move only as the sky
    // turns, every few seconds, so it is redrawn only then, and the scene has one picture to
    // place each frame instead of a thousand stars.
    Item {
        anchors.fill: parent
        layer.enabled: sky.visible && sky.width > 0 && sky.height > 0
        layer.textureSize: sky.scene.layerSize(width, height)

        Repeater {
            model: sky.places.length ? sky.steady.length : 0
            delegate: Star {
                required property int index
                which: sky.steady[index]
            }
        }
    }
    // The bright ones twinkle, drawn live over it.
    Repeater {
        model: sky.places.length ? sky.bright.length : 0
        delegate: Star {
            required property int index
            which: sky.bright[index]
        }
    }

    Item {
        visible: sky.meteor !== null
        readonly property var m: sky.meteor || { progress: 0, across: 0, alt: 0, dx: 0, dy: 0, length: 0 }
        readonly property real headAcross: m.across + m.dx * m.length * m.progress
        readonly property real headAlt: m.alt - m.dy * m.length * m.progress
        x: sky.localX(headAcross)
        y: sky.localY(headAlt)
        opacity: Math.sin(Math.PI * m.progress)

        Rectangle {
            readonly property real len: parent.m.length * sky.starScale * 0.45
            x: -len
            y: -0.9
            width: len
            height: 1.8
            radius: 0.9
            transformOrigin: Item.Right
            rotation: Math.atan2(parent.m.dy, parent.m.dx) * 180 / Math.PI
            gradient: Gradient {
                orientation: Gradient.Horizontal
                GradientStop { position: 0.0; color: "transparent" }
                GradientStop { position: 1.0; color: "#ffffff" }
            }
        }
    }
}
