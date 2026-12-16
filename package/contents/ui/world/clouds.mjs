// The clouds of the sky: where each is at a moment, the shape of its mass, and how much of a
// point in the sky it hides, so the look can paint them (shaders/cumulus.frag is given the same
// shape) and know when one stands in front of the sun or the moon.
//
// Positions are in world pixels (across the whole row of monitors, so clouds drift from one to
// the next) and sky pixels down from the top. `sky` is the sky's measure:
// { height (the screen's), skyTop, horizonY, worldWidth }.

import { hash } from "./shapes.mjs";

// The heaps, in two layers: far ones smaller and lower down behind, slower; near ones big,
// rising from low over the sea. Those of a layer move together, `count` of them spaced evenly
// round the sky (`slot` is its place among them); `y`, `w` and `h` set its height in the sky
// and its size.
export const HEAPS = [
    { layer: 0, slot: 0, count: 4, y: 0.05, w: 0.15, h: 0.038, speed: 2.2 },
    { layer: 0, slot: 1, count: 4, y: 0.09, w: 0.11, h: 0.032, speed: 2.2 },
    { layer: 0, slot: 2, count: 4, y: 0.03, w: 0.17, h: 0.04, speed: 2.2 },
    { layer: 0, slot: 3, count: 4, y: 0.08, w: 0.12, h: 0.034, speed: 2.2 },
    { layer: 1, slot: 0, count: 3, y: 0.24, w: 0.22, h: 0.06, speed: 4.5 },
    { layer: 1, slot: 1, count: 3, y: 0.3, w: 0.17, h: 0.05, speed: 4.5 },
    { layer: 1, slot: 2, count: 3, y: 0.26, w: 0.2, h: 0.056, speed: 4.5 },
];
// A low bank of them far off all along the horizon.
export const BANK = 7;

// Round the sky they go: in from beyond the left edge and out past the right. (`LEAD`, in
// screen heights: more than the widest of them, so one comes in from wholly out of sight. With
// less, a wide one would begin with part of it already on the screen: a cloud from nowhere.)
const LEAD = 1.12, TAIL = 0.14;

function across(share, speed, clock, sky) {
    const span = sky.worldWidth + (LEAD + TAIL) * sky.height;
    return ((share * span + clock * speed) % span + span) % span - LEAD * sky.height;
}

// Heap c as it is painted: its box (`y`, `w` and `h` in pixels; where it is across the world
// is `heapX`, which alone changes from frame to frame), and what shapes it.
export function heapBox(c, sky) {
    const tall = c.layer > 0;
    const cw = c.w * sky.height * 1.8 * (tall ? 2.2 : 1.1), ch = c.h * sky.height * 1.8;
    const h = cw * (tall ? 0.95 : 0.42);
    const foot = sky.skyTop + (tall ? 0.62 + 0.4 * c.y : 0.36 + 1.8 * c.y) * (sky.horizonY - sky.skyTop) + ch;
    return { y: foot - h * 0.9, w: cw + 2 * ch, h, tall, seed: c.slot * 3.7 + c.layer * 11.3 + 1.7,
             heap: tall ? 0.85 : 0.4, haze: tall ? 0.02 : 0.3 };
}
export function heapX(c, clock, sky) { return across(c.slot / c.count, c.speed, clock, sky); }

// The same for the i-th of the bank along the horizon.
export function bankBox(i, sky) {
    const w = sky.height * (0.5 + 0.3 * hash(i * 3.1 + 0.4)), h = w * (0.3 + 0.12 * hash(i * 5.7));
    return { y: sky.horizonY - sky.height * 0.03 - h * 0.9, w, h, tall: false, seed: 40 + i * 7.3, heap: 0.22, haze: 0.32 };
}
export function bankX(i, clock, sky) { return across(i / BANK, 1.2, clock, sky); }

// A heap's mass: a few big lobes run together on a flat base, a long low one, humps along it,
// and off to one side a tower of them rising to a crown, so no two have the same outline. Each
// lobe an oval [x, y, rx, ry] in the box's own measure (its height 1, so x runs to `aspect`);
// `hgt` is how high the heap stands above its base and `wide` its base's half width. `heap`
// heaps it higher (0 a low bank, 1 a towering one); `seed` makes each its own.
const BASE = 0.9;
const layouts = new Map();

export function layOut(aspect, heap, seed) {
    const key = aspect.toFixed(4) + "|" + heap + "|" + seed;
    let lay = layouts.get(key);
    if (lay) return lay;
    const hp = Math.max(0, Math.min(1, heap)), hgt = 0.26 + 0.26 * hp, small = 0.62 + 0.38 * hp;
    const wide = 0.3 * aspect * (0.9 + 0.2 * hash(seed * 3.3));
    const cx = 0.5 * aspect;
    // The tower stands off to one side.
    const sd = hash(seed * 1.7) < 0.5 ? -1 : 1, tx = cx + sd * wide * (0.08 + 0.3 * hash(seed * 2.3));
    const l = [];
    for (let i = 0; i < 10; i++) {
        const h1 = hash(seed + i * 3.1), h2 = hash(seed + i * 5.7 + 1), h3 = hash(seed + i * 7.3 + 2);
        if (i === 0) {
            // The long low one along its foot.
            l.push([cx, BASE - 0.04, wide, 0.075]);
        } else if (i < 5) {
            // Humps along it, of uneven sizes.
            const k = (i - 2.5) / 1.5, r = (0.065 + 0.06 * h1) * small;
            l.push([cx + wide * (0.7 * k + 0.16 * (h2 - 0.5)), BASE - 0.05 - 0.8 * r, Math.max(wide * 0.27, 0.1) * (0.8 + 0.5 * h3), r]);
        } else if (i < 7) {
            // The tower's body: two, side by side, one higher.
            const k = i === 5 ? -1 : 1, r = (0.09 + 0.04 * h1) * small;
            l.push([tx + k * wide * (0.2 + 0.14 * h2), BASE - hgt * (0.34 + 0.16 * h3), Math.max(wide * 0.24, 0.09) * (0.85 + 0.35 * h1), r]);
        } else if (i === 7) {
            // A shoulder on its other side, lower.
            l.push([tx - sd * wide * (0.5 + 0.2 * h1), BASE - hgt * (0.24 + 0.12 * h2), Math.max(wide * 0.2, 0.08), 0.075 * small]);
        } else if (i === 8) {
            l.push([tx + sd * wide * 0.1 * h1, BASE - hgt * (0.62 + 0.06 * h2), Math.max(wide * 0.2, 0.085) * (0.85 + 0.3 * h3), 0.095 * small]);
        } else {
            // Its crown. (Broad or narrow, to one side or the other: no two heaps topped alike.)
            l.push([tx + (h1 - 0.5) * wide * 0.55, BASE - hgt * (0.8 + 0.1 * h2), Math.max(wide * 0.2, 0.08) * (0.7 + 0.6 * h3), (0.06 + 0.03 * h1) * small]);
        }
    }
    lay = { l, hgt, wide };
    if (layouts.size > 64) layouts.delete(layouts.keys().next().value);
    layouts.set(key, lay);
    return lay;
}

// How much of the point (qx, qy), in the box's own measure, the mass covers: 1 well inside it,
// 0 clear of it, in between along its billowing edge (as the shader draws it: the lobes run
// together, and the billows push the edge out here and notch it there).
export function covers(lay, qx, qy) {
    if (qy > BASE) return 0;
    let s = 0;
    for (const [x, y, rx, ry] of lay.l) s += Math.exp(-10 * Math.hypot((qx - x) / rx, (qy - y) / ry));
    const e = -Math.log(Math.max(s, 1e-9)) / 10;
    return Math.max(0, Math.min(1, (1 - e) / 0.3));
}

// How much of a disc of radius r at (x, y) (world pixels across, sky pixels down) the clouds
// hide at `clock`: 0 in the clear, 1 behind one. (Asked every frame, for the sun and the moon,
// so nothing is made anew in it: the clouds' boxes and layouts are kept for the skies last
// asked about, one per screen. Not in a WeakMap: one keyed on an object that comes from QML
// can bring the QML engine down.)
const skies = [];
function boxesOf(sky) {
    for (const s of skies) if (s.sky === sky) return s;
    const made = { sky, boxes: HEAPS.map(c => heapBox(c, sky)).concat(Array.from({ length: BANK }, (_, i) => bankBox(i, sky))) };
    for (const b of made.boxes) b.lay = layOut(b.w / b.h, b.heap, b.seed);
    if (skies.length >= 6) skies.shift();
    skies.push(made);
    return made;
}

export function hidden(clock, sky, x, y, r) {
    const all = boxesOf(sky).boxes, d = 0.7 * r;
    let most = 0;
    for (let i = 0; i < all.length; i++) {
        const box = all[i];
        if (y + r < box.y || y - r > box.y + box.h) continue;
        const left = i < HEAPS.length ? heapX(HEAPS[i], clock, sky) : bankX(i - HEAPS.length, clock, sky);
        if (x + r < left || x - r > left + box.w) continue;
        const qx = (x - left) / box.h, qy = (y - box.y) / box.h, q = d / box.h;
        const part = (2 * covers(box.lay, qx, qy) + covers(box.lay, qx + q, qy) + covers(box.lay, qx - q, qy)
                      + covers(box.lay, qx, qy + q) + covers(box.lay, qx, qy - q)) / 6;
        if (part > most) most = part;
    }
    return most;
}
