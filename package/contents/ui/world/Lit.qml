import QtQuick

// Holds a piece of scenery drawn round its origin (a palm, a rock, the hut) so that it can be
// lit as a whole, by a SceneryLight given as this item's `layer.effect`. A layer takes in only
// what lies inside its own item, and its `sourceRect` doesn't change that: so this item is laid
// over the drawing's `bounds` (relative to its origin), and what it holds is moved back so the
// origin lands on `at`.
Item {
    id: lit

    property point at: Qt.point(0, 0)
    property rect bounds: Qt.rect(0, 0, 0, 0)
    default property alias content: origin.data
    // (Its layer's texture size: 0 × 0, the default, for the item's own size in pixels.)
    property size textureSize: Qt.size(0, 0)

    x: at.x + bounds.x
    y: at.y + bounds.y
    width: bounds.width
    height: bounds.height
    layer.enabled: visible && width > 0 && height > 0
    layer.textureSize: textureSize
    layer.smooth: true

    Item {
        id: origin
        x: -lit.bounds.x
        y: -lit.bounds.y
    }
}
