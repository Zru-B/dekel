import QtQuick
import QtQuick.Shapes

// The soft shade on the sand where something stands on it (a palm's foot, a stilt, a rock): the
// sky's light can't get in under it, so it shows in any weather, by day or night. Darkest right
// at the foot and fading out all round, a little warm, spread a touch away from the sun.
// Origin: the middle of where it touches; `w` and `d` its half width and half depth, in pixels.
Shape {
    id: contact

    required property var look
    property real w: 10
    property real d: w * 0.28
    property real amount: 1

    readonly property var away: look.shadowDir
    readonly property real cx: away ? away.su * w * 0.3 * look.shadowStrength : 0
    readonly property color tone: Qt.tint(Qt.darker(look.pal.sandShade, 2.1), Qt.rgba(0.3, 0.12, 0.02, 0.25 * (1 - look.night)))

    visible: opacity > 0.01 && w > 0.5
    opacity: amount * (0.55 + 0.15 * look.shadowStrength) * (1 - 0.35 * look.night)
    transform: Scale { origin.x: contact.cx; yScale: contact.d / contact.w }
    preferredRendererType: Shape.CurveRenderer
    ShapePath {
        strokeColor: "transparent"
        fillGradient: RadialGradient {
            centerX: contact.cx; centerY: 0; centerRadius: contact.w
            focalX: contact.cx * 0.4; focalY: 0
            GradientStop { position: 0; color: Qt.alpha(contact.tone, 0.95) }
            GradientStop { position: 0.3; color: Qt.alpha(contact.tone, 0.7) }
            GradientStop { position: 0.6; color: Qt.alpha(contact.tone, 0.28) }
            GradientStop { position: 1; color: Qt.alpha(contact.tone, 0) }
        }
        PathAngleArc { centerX: contact.cx; radiusX: contact.w; radiusY: contact.w; startAngle: 0; sweepAngle: 360 }
    }
}
