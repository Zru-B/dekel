// The falling rain's columns (shaders/rain.vert lays a thin quad down each, shaders/rain.frag
// paints the streaks along it): how many of them there are to lay out.

// A column's width in each of the three layers, in units (a unit is a pixel at 1080 lines), as
// the shader has them; and how far the wind slants the columns at its strongest: this share of
// the screen's height across, either way.
export const WIDTHS = [10, 7.5, 5];
export const SLANT = 0.3;
// The most columns one mesh holds: its vertices are counted in sixteen bits, two to a row,
// four rows to a column.
export const MOST = 8000;

// How many columns each layer needs on a screen `w` by `h` pixels with `unit` pixels to a
// unit: every one that can have a pixel on the screen, however the wind slants them. (On a
// screen so wide that they come to more than a mesh holds, each layer gets its share of what
// there is, and its rain stops short of the far edge.)
export function columns(w, h, unit) {
    if (!(w > 0 && h > 0 && unit > 0)) return [0, 0, 0];
    const need = WIDTHS.map(c => Math.floor((w + SLANT * h) / (c * unit)) + 2);
    const all = need[0] + need[1] + need[2];
    return all <= MOST ? need : need.map(n => Math.floor(n * MOST / all));
}
