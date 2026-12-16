import QtQuick

// A bottle out in the world (actors/choreography.mjs bottlesAt), or something off the cruise ship:
// drifting at sea, washing in, or lying at the waterline. Placed with the look's `seaPoint(u, d)`
// (open water, d from just off the beach to the horizon, smaller as it goes) and
// `islandPoint(u, v)` (on the beach). Each look puts two of these: part "behind" before the island
// (for a bottle beyond it, which the island then hides) and part "front" after it.
Item {
    id: sea

    required property var look
    property var info: null
    property string part: "front"
    property real k: 1
    property var pal: ({})
    property real time: 0

    readonly property var spot: {
        if (!info)
            return null
        if (info.phase === "sea")
            return look.seaPoint(info.u, info.d)
        if (info.phase === "land") {
            const a = look.seaPoint(info.from.u, info.from.d), b = look.islandPoint(info.to.u, info.to.v)
            return { x: a.x + (b.x - a.x) * info.f, y: a.y + (b.y - a.y) * info.f, scale: a.scale + (1 - a.scale) * info.f }
        }
        const b = look.islandPoint(info.at.u, info.at.v)
        return { x: b.x, y: b.y, scale: 1 }
    }
    // The island's base line in the look's coordinates: beyond it, a bottle is behind the island.
    property real baseY: 0
    readonly property bool behind: !!spot && info.phase === "sea" && spot.y < baseY
    readonly property bool afloat: !!info && info.phase !== "beached"
    readonly property real s: spot ? k * spot.scale : k

    visible: !!spot && (part === "behind") === behind
    x: spot ? spot.x : 0
    y: spot ? spot.y + (afloat ? Math.sin(time * 2.2) * 1.5 * s : 0) : 0

    // A soft patch of lighter water round it as it bobs (no outline), fading away as it washes
    // up the beach.
    Repeater {
        model: sea.afloat ? 3 : 0
        delegate: Rectangle {
            required property int index
            readonly property real w: (30 - 7 * index) * sea.s * (1 + 0.08 * Math.sin(sea.time * 2.2))
            x: -w / 2
            y: -w * 0.08
            width: w
            height: w * 0.22
            radius: height / 2
            color: sea.pal.foam || "white"
            opacity: 0.09 * (sea.info && sea.info.phase === "land" ? Math.max(0, 1 - 2 * sea.info.f) : 1)
        }
    }

    // Something the cruise ship's passengers dropped (`info.kind`), bobbing upright.
    Flotsam {
        visible: !!sea.info && !!sea.info.kind
        kind: sea.info && sea.info.kind ? sea.info.kind : "ball"
        k: sea.s
        rotation: sea.afloat ? 6 * Math.sin(sea.time * 1.3) : (kind === "chair" ? 80 : 0)
        open: false
    }

    // Lying on its side in the water or on the sand, tipping gently while afloat.
    Item {
        visible: !sea.info || !sea.info.kind
        rotation: sea.afloat ? 72 + 8 * Math.sin(sea.time * 1.7) : 84
        scale: sea.s
        Rectangle {
            x: -6; y: -16; width: 12; height: 22; radius: 3.5
            antialiasing: true
            color: "#6fb89b"
        }
        Rectangle { x: -2.4; y: -21; width: 4.8; height: 6; antialiasing: true; color: "#6fb89b" }
        Rectangle { x: -3; y: -8; width: 6; height: 11; antialiasing: true; color: "#efe2c2" }
        Rectangle { x: -4.6; y: -14; width: 1.4; height: 17; antialiasing: true; color: Qt.rgba(1, 1, 1, 0.45) }
        Rectangle { x: -2.2; y: -25; width: 4.4; height: 4.5; antialiasing: true; color: "#a0744a" }
    }
}
