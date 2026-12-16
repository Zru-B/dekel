// The lie of the land on the island, for what stands on it. The look's islandPoint and kAt
// (looks/FlatLook.qml) worked out in screen heights (its island pixels over height × zoom):
// everything on the island scales with height × zoom, so in his puppet units the ground under
// anything is the same on every screen, and what is built on it can be shaped once.
// (Keep these with the look's: they are the same sums.)

import { islandTop } from "./shapes.mjs";

const W = 0.52, H = W * 0.16, APRON = 0.46;

// Island point (u, v), as the look's islandPoint, in screen heights.
export function point(u, v) {
    const x = u * W * 0.42, xc = Math.max(-W / 2, Math.min(W / 2, x));
    const ridge = islandTop(W, H, xc);
    const s = 1 - 4 * xc * xc / (W * W);
    const base = (s > 0 ? H * APRON * Math.sqrt(s) : 0) - H * 0.05;
    let y = ridge + (base - ridge) * (0.12 + 0.88 * (Math.min(v, 1) + 1) / 2);
    if (v > 1) y += (v - 1) * H * 1.4;
    return { x, y };
}

// The far edge of the sand (the dune's top, against the sea behind) and the front shore, at x
// screen heights across.
export function edges(x) {
    const xc = Math.max(-W / 2, Math.min(W / 2, x)), s = 1 - 4 * xc * xc / (W * W);
    return { top: islandTop(W, H, xc), shore: s > 0 ? H * APRON * Math.sqrt(s) : 0 };
}

// One of his puppet units at depth v, in screen heights (the look's kAt).
export function unit(v) {
    return 0.11 / 106 * (0.88 + 0.16 * (Math.min(v, 1) + 1) / 2);
}

// The island u that lies x of his units across from u at depth v.
export function across(u, v, x) {
    return u + x * unit(v) / (W * 0.42);
}

// How far the ground lies below the foot of something standing at (u, v), x of his units
// across from it and `back` units back into the picture (the way the camp's things draw their
// depth: straight up, a unit for a unit): positive where the sand falls away beneath it.
export function drop(u, v, x, back = 0) {
    const k = unit(v), here = point(u, v);
    // How deep `back` units go, in v, at the foot (the look draws v's depth evenly).
    const perV = (here.y - point(u, v - 0.1).y) / 0.1;
    const vb = v - back * k / perV;
    const there = point(across(u, v, x), vb);
    return (there.y - (here.y - back * k)) / k;
}
