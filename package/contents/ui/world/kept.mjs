// Where a kept picture lies (world/Kept.qml): the box of whole pixels, in the layer it is drawn
// into, that holds `bounds`.

// `bounds` { x, y, width, height } in the measure of an item whose origin lies at `from` { x, y }
// in the layer (logical pixels both); the layer has `grid` { width, height } pixels to a logical
// pixel, and is `pixels` { width, height } of them in size. Gives { x0, y0, x1, y1 }: the box's
// first pixel and the one past its last, widened out to whole pixels and cut to the layer (so
// nothing of it is painted where it cannot show); x1 <= x0 or y1 <= y0 when none of it lies in
// the layer. (Half a thousandth of a pixel of slack: a box on a pixel's edge to within rounding
// stays on it.)
//
// At the layer's far edges it is let run PAST pixels on: at a scale where the layer's size in
// logical pixels is not a whole number of real ones (1670 at 115% is 1920 and a half), Qt lays
// a picture that ends exactly on the edge down a pixel short of it, its last column missing.
export const PAST = 2;

export function box(bounds, from, grid, pixels) {
    const slack = 0.0005;
    return {
        x0: Math.max(0, Math.floor((from.x + bounds.x) * grid.width + slack)),
        y0: Math.max(0, Math.floor((from.y + bounds.y) * grid.height + slack)),
        x1: Math.min(pixels.width + PAST, Math.ceil((from.x + bounds.x + bounds.width) * grid.width - slack)),
        y1: Math.min(pixels.height + PAST, Math.ceil((from.y + bounds.y + bounds.height) * grid.height - slack)),
    };
}
