import QtQuick
import QtQuick.Shapes
import QtQuick.Effects

// A shadow on the sand: polygons in island coordinates (world/shadow.mjs) laid onto the look's
// dune with `islandPoint`, drawn as one shape (overlaps don't darken) and softened with a blur.
// `area` is the rect, in the look's island coordinates, that the shadow may cover, with room
// for the soft edge.
Item {
    id: shade

    required property var look
    property var polys: []
    property color color: "black"
    property real strength: 1
    property rect area: Qt.rect(0, 0, 0, 0)

    x: area.x
    y: area.y
    width: area.width
    height: area.height
    visible: strength > 0.01 && polys.length > 0
    opacity: strength
    layer.enabled: visible
    layer.effect: soft

    Component {
        id: soft
        MultiEffect {
            blurEnabled: true
            blur: 0.5
            blurMax: 6
        }
    }

    Repeater {
        model: shade.polys
        delegate: Shape {
            required property var modelData
            preferredRendererType: Shape.GeometryRenderer
            ShapePath {
                strokeColor: "transparent"
                fillColor: shade.color
                PathPolyline {
                    path: modelData.map(p => {
                        const s = shade.look.islandPoint(p.u, p.v)
                        return Qt.point(s.x - shade.x, s.y - shade.y)
                    })
                }
            }
        }
    }
}
