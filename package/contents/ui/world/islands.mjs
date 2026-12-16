// The islands there are to choose from (the Look setting, stored by these names), and each
// one's own palm. They share the sea, the sky, the dune and all that happens on it; what
// stands on each besides its palm is in landmarks.mjs.
//
// A palm: `size` its height (in island heights of the screen, `h`), `lean` how far its crown
// stands to the right of its foot (in its own heights, as the rest), `low` and `high` the
// points that bend its trunk, `foot` and `head` half the trunk's width at either end, `rings`
// the segments of its bark, `bark` and `green` tints over the look's wood and leaves by day
// ([r, g, b, how much]), `shade` how far its crown's shadow reaches, `room` how far its fronds
// reach to the left and right of its crown, and its fronds: each on a `side` (-1 left, 1
// right), rising by `angle` degrees, so long, drooping so far (a share of its length), the
// `back` ones behind the trunk; a fan's `stalk` is so long (inked.mjs). `leaf` is the kind of
// frond: a "feather" or a "fan". `skirt`: its dead leaves hang round the trunk under the crown;
// `shaft`: the top of the trunk is smooth and green. Every palm stands in the same place: he
// climbs it.

const f = (side, angle, length, droop, back = false, stalk = undefined) => ({ side, angle, length, droop, back, stalk });

export const ISLANDS = {
    // A lone palm.
    flat: {
        size: 0.21, lean: 0.26, low: [0.02, -0.45], high: [0.143, -0.85], foot: 0.055, head: 0.032, rings: 11,
        leaf: "feather", bark: [0.58, 0.45, 0.3, 0.7], green: [0, 0, 0, 0], shade: 0.42, room: [0.72, 0.76],
        fronds: [f(-1, 78, 0.62, 0.30, true), f(1, 72, 0.66, 0.32, true), f(-1, 38, 0.92, 0.42), f(1, 34, 0.98, 0.45),
                 f(-1, 6, 0.96, 0.55), f(1, 2, 1.02, 0.58), f(-1, -24, 0.84, 0.6), f(1, -28, 0.86, 0.62)],
    },
    // A little volcano; its palm has grown out low over the sand, away from it, and then up.
    volcano: {
        turned: true,
        size: 0.195, lean: -0.36, low: [-0.2, -0.2], high: [-0.4, -0.56], foot: 0.07, head: 0.036, rings: 9,
        leaf: "feather", bark: [0.5, 0.33, 0.24, 0.75], green: [0.52, 0.6, 0.2, 0.5], shade: 0.38, room: [0.6, 0.62],
        fronds: [f(-1, 84, 0.56, 0.16, true), f(1, 80, 0.58, 0.16, true), f(-1, 58, 0.72, 0.24, true), f(1, 56, 0.74, 0.24, true),
                 f(-1, 36, 0.8, 0.3), f(1, 34, 0.82, 0.3), f(-1, 14, 0.84, 0.36), f(1, 12, 0.86, 0.36), f(-1, -10, 0.7, 0.42), f(1, -12, 0.72, 0.42)],
    },
    // Old ruins; a fan palm, slim and all but straight, its dead leaves still hanging on it.
    ruins: {
        turned: true,
        size: 0.222, lean: 0.13, low: [0.0, -0.4], high: [0.1, -0.75], foot: 0.042, head: 0.027, rings: 19,
        leaf: "fan", bark: [0.55, 0.5, 0.44, 0.8], green: [0.42, 0.56, 0.3, 0.35], shade: 0.3, room: [0.52, 0.54], skirt: true,
        fronds: [f(-1, 84, 0.65, 0.1, true), f(1, 78, 0.67, 0.1, true), f(-1, 56, 0.78, 0.14, true), f(1, 50, 0.8, 0.14, true),
                 f(-1, 28, 0.8, 0.18, true), f(1, 24, 0.82, 0.18, true), f(-1, -22, 0.68, 0.24, true), f(1, -26, 0.68, 0.24, true),
                 f(1, 66, 0.5, 0.12), f(-1, 60, 0.5, 0.12), f(-1, 4, 0.76, 0.2), f(1, 0, 0.78, 0.2), f(-1, 34, 0.54, 0.16), f(1, 36, 0.56, 0.16),
                 f(-1, 74, 0.46, 0.1, false, 0.05), f(1, 52, 0.48, 0.1, false, 0.05), f(-1, 12, 0.42, 0.16, false, 0.1), f(1, 8, 0.44, 0.16, false, 0.1)],
    },
    // A bamboo grove; a slender palm bowed right over, with a smooth green neck and long
    // fronds that weep.
    bamboo: {
        turned: true,
        size: 0.215, lean: 0.44, low: [0.04, -0.55], high: [0.2, -1.0], foot: 0.04, head: 0.026, rings: 15,
        leaf: "feather", bark: [0.62, 0.56, 0.44, 0.8], green: [0.16, 0.4, 0.36, 0.55], shade: 0.46, room: [0.88, 0.9], shaft: true,
        fronds: [f(-1, 70, 0.7, 0.62, true), f(1, 66, 0.72, 0.62, true), f(-1, 48, 0.98, 0.86), f(1, 46, 1.0, 0.86),
                 f(-1, 22, 0.92, 0.9), f(1, 20, 0.94, 0.9)],
    },
    // An old lighthouse; its palm is bent by the sea wind, all its fronds streaming one way.
    lighthouse: {
        turned: true,
        size: 0.205, lean: 0.4, low: [0.1, -0.42], high: [0.24, -0.8], foot: 0.052, head: 0.032, rings: 12,
        leaf: "feather", bark: [0.6, 0.5, 0.38, 0.75], green: [0.4, 0.5, 0.26, 0.4], shade: 0.4, room: [0.4, 0.76],
        fronds: [f(1, 74, 0.6, 0.12, true), f(-1, 66, 0.4, 0.55, true), f(1, 52, 0.84, 0.16, true), f(-1, 22, 0.42, 0.75),
                 f(1, 32, 1.0, 0.2), f(1, 12, 1.08, 0.22), f(1, -8, 1.02, 0.24), f(1, -30, 0.84, 0.28)],
    },
};

// The island by a saved name (one not offered is the lone palm).
export function islandNamed(name) { return Object.prototype.hasOwnProperty.call(ISLANDS, name) ? name : "flat"; }
