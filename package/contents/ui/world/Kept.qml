import QtQuick
import "kept.mjs" as Box

// Holds scenery that stays as it is from one frame to the next (the sand and what lies on it, the
// bushes, a rock once it is lit) as one picture: its layer is painted again only when something
// in it changes, and in every other frame the picture is only laid down, in place of the hundreds
// of shapes it is made of.
//
// It lies over `bounds` (in its parent's measure), widened to whole pixels of the layer it is
// drawn into and cut to that layer (world/kept.mjs), so every pixel of the picture lands
// on the very pixel it would have been painted on, unsmoothed: `grid` is that layer's pixels to
// a logical pixel, across and down, `pixels` its size in them, and `from` where this item's
// parent's origin lies in it (logical pixels). What it holds is drawn in the parent's measure,
// as if it were not here.
Item {
    id: kept

    property rect bounds: Qt.rect(0, 0, 0, 0)
    property size grid: Qt.size(1, 1)
    property size pixels: Qt.size(0, 0)
    property point from: Qt.point(0, 0)
    // Off, it holds what it holds and no more: for what is not lit at all (and so is drawn as it
    // is), or moves, which kept would only be painted twice.
    property bool on: true
    // What is done to the picture as it is laid down, if anything (a ShaderEffect with a `source`):
    // then it is read between its pixels too, smoothed.
    property Component effect: null
    default property alias content: origin.data

    readonly property var box: Box.box(bounds, from, grid, pixels)
    readonly property bool any: on && box.x1 > box.x0 && box.y1 > box.y0

    x: box.x0 / grid.width - from.x
    y: box.y0 / grid.height - from.y

    // (The layer is this item within, at no offset of its own: Qt lays a layer down half a pixel
    // off when its item's own x or y is not a whole number, whatever its parents' add up to.)
    Item {
        width: kept.any ? (kept.box.x1 - kept.box.x0) / kept.grid.width : 0
        height: kept.any ? (kept.box.y1 - kept.box.y0) / kept.grid.height : 0
        layer.enabled: kept.visible && kept.any
        layer.textureSize: Qt.size(Math.max(1, kept.box.x1 - kept.box.x0), Math.max(1, kept.box.y1 - kept.box.y0))
        layer.smooth: kept.effect !== null
        layer.effect: kept.effect

        Item {
            id: origin
            x: -kept.x
            y: -kept.y
        }
    }
}
