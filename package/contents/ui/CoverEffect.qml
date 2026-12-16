import QtQuick
import QtQuick.Effects

// How the wallpaper looks while windows cover the desktop. The caller freezes the scene;
// this only softens it. Modes follow the CoveredMode setting: 0 blur, 1 dim, 2 nothing.
Item {
    id: cover

    property Item source
    property int mode: 0
    property bool active: false

    MultiEffect {
        anchors.fill: parent
        source: cover.source
        opacity: cover.active && cover.mode === 0 ? 1 : 0
        visible: opacity > 0
        blurEnabled: true
        blur: 1
        blurMax: 48
        Behavior on opacity { NumberAnimation { duration: 250 } }
    }

    Rectangle {
        anchors.fill: parent
        color: "black"
        opacity: cover.active && cover.mode === 1 ? 0.35 : 0
        visible: opacity > 0
        Behavior on opacity { NumberAnimation { duration: 250 } }
    }
}
