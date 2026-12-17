// The camp's shelter at each stage and step, as flat vector parts in puppet units (he is about 106
// tall), origin at the middle of its footprint on the ground, y up negative. The camp draws these
// as smooth vector shapes. A part is { fill, stroke, width, d } with colour roles that the look
// maps to its palette: wood, woodDark, leaf, leafDark, straw, strawDark, canvas, canvasDark,
// stripe, shade, rope, flag; wallSide and roofSide, the hut's right-hand wall and roof, lit or in
// shade as the light falls; and eave, the shade an overhang casts, which a part with
// `fade: [y0, y1]` lays on from y0 and lets fade out by y1.
//
// Parts are listed back to front. A stage replaces the one before where it stands, except the
// lodge, which is the stilt hut with a second room and a lookout tower added.

import { drop } from "./ground.mjs";
import { hash } from "./shapes.mjs";
import { remembered } from "./steady.mjs";
import { SITE, PRIVY } from "../actors/camp.mjs";

const f = n => (Math.round(n * 10) / 10).toString();

function rect(x0, y0, x1, y1) {
    return `M ${f(x0)} ${f(y0)} L ${f(x1)} ${f(y0)} L ${f(x1)} ${f(y1)} L ${f(x0)} ${f(y1)} Z`;
}

function poly(points) {
    return "M " + points.map(p => f(p[0]) + " " + f(p[1])).join(" L ") + " Z";
}

function line(points) {
    return "M " + points.map(p => f(p[0]) + " " + f(p[1])).join(" L ");
}

const fill = (role, d) => ({ fill: role, d });
const eave = (y0, y1, d) => ({ fill: "eave", fade: [y0, y1], d });
const stroke = (role, width, d) => ({ stroke: role, width, d });

// ---- standing on the slope: the island is a dune that falls away towards its ends, and what he
// builds stands level on it. Where the sand falls away beneath it, longer posts, a canvas or a
// roof carried on down, or a footing of stacked stones take it down to the ground, so that
// nothing hangs out over the sea behind the island or floats over the sand.
// `siteFall(x, back)`: how far the sand lies below a point of the shelter's foot x across and
// `back` units back (world/ground.mjs drop); the privy's likewise.
const siteFall = (x, back = 0) => drop(SITE.u, SITE.v, x, back);
const privyFall = (x, back = 0) => drop(PRIVY.u, PRIVY.v, x, back);

// Where the line from p through q, carried on past q, comes down to the sand (`tuck` units into
// it) `back` units back: the low end of something leaning on the slope. (q itself where the sand
// is as high there.)
function toSand(fall, p, q, tuck = 0, back = 0) {
    const dx = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dx, dy);
    for (let t = 1; t < 4; t += 0.5 / len) {
        const x = p[0] + dx * t, y = p[1] + dy * t;
        if (y >= fall(x, back) - back + tuck) return [x, y];
    }
    return [p[0] + dx * 4, p[1] + dy * 4];
}

// A footing of stones laid in courses under a wall that stands level: its front from x0 to xs,
// then its side going `depth` units back to x1, down to the sand wherever that lies lower.
function footing(fall, x0, xs, x1, depth) {
    const top = x => x <= xs ? 0 : -depth * (x - xs) / Math.max(1e-6, x1 - xs);
    const pts = [];
    for (let x = x0; x <= x1 + 1e-6; x += 2) pts.push([x, top(x), top(x) + Math.max(0, fall(x, -top(x)))]);
    const deep = p => p[2] - p[1] > 0.4;
    let a = pts.findIndex(deep), b = pts.length - 1 - pts.slice().reverse().findIndex(deep);
    if (a < 0) return [];
    const run = pts.slice(Math.max(0, a - 1), Math.min(pts.length, b + 2));
    const face = list => list.length < 2 ? null : poly(list.map(p => [p[0], p[1]]).concat(list.slice().reverse().map(p => [p[0], p[2]])));
    const front = run.filter(p => p[0] <= xs + 1e-6), side = run.filter(p => p[0] >= xs - 1e-6);
    const parts = [];
    if (face(front)) parts.push(fill("stone", face(front)));
    if (face(side)) parts.push(fill("stoneSide", face(side)));
    // The courses and the joints between the stones, staggered course by course.
    let joints = "";
    const C = 5.5;
    for (let c = C, row = 0; ; c += C, row++) {
        const inside = run.filter(p => p[2] - p[1] > c + 0.8);
        const inFront = inside.filter(p => p[0] <= xs + 1e-6);
        if (!inside.length) break;
        if (inFront.length > 1) joints += line([[inFront[0][0], c], [inFront[inFront.length - 1][0], c]]) + " ";
        const onSide = inside.filter(p => p[0] >= xs - 1e-6);
        if (onSide.length > 1) joints += line(onSide.map(p => [p[0], p[1] + c])) + " ";
        // Upright joints in the course above this line, every eleven units or so.
        for (let x = x0 + (row % 2 ? 5.5 : 0) + 3 * hash(row * 3.1); x < xs; x += 10 + 3 * hash(x * 0.7 + row)) {
            const p = run.find(q => q[0] >= x);
            if (p && p[2] - p[1] > c + 0.8) joints += line([[x, c - C + 0.6], [x, c - 0.6]]) + " ";
        }
    }
    for (let x = x0 + 4; x < xs; x += 11) {
        const p = run.find(q => q[0] >= x), below = p ? p[2] - p[1] : 0, c0 = Math.floor(below / C) * C;
        if (below - c0 > 2.5 && c0 >= 0) joints += line([[x + ((c0 / C) % 2 ? 5.5 : 0), c0 + 0.6], [x + ((c0 / C) % 2 ? 5.5 : 0), Math.min(below, c0 + C) - 0.6]]) + " ";
    }
    if (joints) parts.push(stroke("stoneDark", 1.1, joints.trim()));
    return parts;
}

// A row of little triangles hanging below the edge from a to b: thatch or leaf fringe.
function fringe(a, b, n, depth) {
    const pts = [a];
    for (let i = 0; i < n; i++) {
        const t0 = i / n, t1 = (i + 0.5) / n, t2 = (i + 1) / n;
        const at = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
        const m = at(t1);
        pts.push(at(t0), [m[0], m[1] + depth], at(t2));
    }
    pts.push(b);
    return poly(pts);
}

// A roof of leaves along a slope from a to b, `thick` deep: a layer of big leaves laid along it
// (`strip`, darker, its underside a ragged fringe of leaf tips hanging down) and on top of that
// clumps of leaves heaped at uneven intervals (`clumps`, each an outline of a few rounded lobes),
// with the darker layer showing between them, and the light on each clump's top (`lights`).
function leafRoof(a, b, thick, seed) {
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), nx = dy / L, ny = -dx / L;
    const at = (t, o, down = 0) => [a[0] + dx * t + nx * o, a[1] + dy * t + ny * o + down];
    const p = q => f(q[0]) + " " + f(q[1]);
    // The layer of leaves: straight along its top, ragged underneath.
    const tips = Math.round(L / (thick * 1.1));
    let strip = "M " + p(at(0, 0)) + " L " + p(at(1, 0)) + " L " + p(at(1, -thick));
    for (let i = tips - 1; i >= 0; i--) {
        const t0 = i / tips, tm = (i + 0.3 + 0.4 * hash(seed + i * 3.1)) / tips;
        const hang = thick * (0.1 + 0.45 * Math.pow(hash(seed + i * 4.3), 1.5));
        strip += ` L ${p(at(tm, -thick, hang))} L ${p(at(t0, -thick * (0.92 + 0.1 * hash(seed + i * 5.3))))}`;
    }
    // The clumps: from a little before the top, each as long as it happens to be, with gaps.
    const clumps = [];
    let lights = "", t = -0.035, i = 0;
    while (t < 0.97) {
        const w = Math.min(1.02 - t, thick * (2.2 + 3.4 * hash(seed + i * 1.7)) / L), t1 = t + w;
        const lobes = Math.max(2, Math.round(w * L / (thick * 0.95)));
        const foot = -thick * (0.3 + 0.2 * hash(seed + i * 2.3));
        let d = "M " + p(at(t, foot));
        for (let j = 0; j < lobes; j++) {
            const u0 = t + w * j / lobes, u1 = t + w * (j + 1) / lobes, um = u0 + (u1 - u0) * (0.35 + 0.3 * hash(seed + i * 5.1 + j));
            const h = thick * (0.24 + 0.3 * hash(seed + i * 3.7 + j * 2.9));
            const dip = j === lobes - 1 ? foot : thick * (0.06 + 0.16 * hash(seed + i + j * 1.3));
            d += ` Q ${p(at(um, h * 2))} ${p(at(u1, dip))}`;
            lights += ` M ${p(at(u0 + 0.16 * (u1 - u0), h * 0.42))} Q ${p(at(um, h * 1.8))} ${p(at(u1 - 0.18 * (u1 - u0), h * 0.42))} Q ${p(at(um, h * 0.75))} ${p(at(u0 + 0.16 * (u1 - u0), h * 0.42))} Z`;
        }
        // (Its lower edge, lying over the layer beneath: a shallow belly.)
        d += ` Q ${p(at(t + w * 0.5, -thick * (0.75 + 0.2 * hash(seed + i * 6.1))))} ${p(at(t, foot))} Z`;
        clumps.push(d);
        t = t1 + thick * (0.2 + 0.9 * hash(seed + i * 8.3)) / L;
        i++;
    }
    return { strip: strip + " Z", clumps, lights: lights.trim() };
}

// ---- stage 1: lean-to, seen side-on: two posts with a short beam across their tops, and
// a roof of leaves sloping from there to the ground; under it its dark green inside (the
// leaves' undersides, their ribs running down) and, along the foot, a low wall of driftwood
// planks.
function leanTo() {
    // (Its low end rests on the sand, wherever the slope takes that.)
    const a = [-60, -103], b = toSand(siteFall, a, [96, 5], 5), thick = 14;
    const slope = (b[1] - a[1]) / (b[0] - a[0]), drop = thick * Math.hypot(1, slope);
    // The roof's underside at x, and where it meets a height y.
    const under = x => a[1] + drop + slope * (x - a[0]), reach = y => a[0] + (y - a[1] - drop) / slope;
    const roof = leafRoof(a, b, thick, 5);
    const wall = -25;
    const parts = [
        [3, fill("leafDeep", poly([[-45, under(-45) - 2], [-45, wall], [reach(wall), wall]]))],
        [3, stroke("leafDark", 1.3, line([[-42, under(-42) + 3], [-30, wall]]) + " " + line([[-38, under(-38) + 2], [-4, wall]])
                                    + " " + line([[-30, under(-30) + 2], [24, wall]]))],
    ];
    // The planks: two, each cut off where the roof comes down over it, the upper one's end
    // sticking up a little.
    // (What stands in front of him as he lies asleep inside, on his bed behind the planks, is
    // marked `front`: the planks, the near post and the beam, and the roof that comes down over
    // his feet. The looks draw those over him again.)
    const front = part => Object.assign(part, { front: true });
    parts.push([3, front(fill("wood", poly([[-45, wall - 1.5], [reach(wall - 1.5), wall - 1.5], [reach(-12), -12], [-45, -12.5]])))]);
    parts.push([3, front(fill("woodDark", poly([[-45, -12.5], [reach(-12), -12], [reach(0), 0], [-45, 0]])))]);
    parts.push([3, eave(under(-45), wall + 14, poly([[-45, wall - 1.5], [reach(wall - 1.5), wall - 1.5], [reach(wall + 14), wall + 14], [-45, wall + 14]]))]);
    // (A leaf fallen at its foot.)
    parts.push([3, front(fill("leafDark", "M 6 0 Q 14 -9 26 -8 Q 22 -2 30 0 Z"))]);
    parts.push(
        [1, fill("woodDark", rect(-55, -91, -49.5, 0))],
        [1, front(fill("wood", rect(-46.5, -96, -39.5, 0)))],
        [1, front(fill("wood", poly([[-66, -99.5], [-34, -96], [-34, -90], [-66, -93.5]])))],
        // (The poles the leaves lie on, just under the roof's top edge.)
        [2, front(stroke("wood", 4, line([[-52, -93], [88, 3]])))],
        [2, front(stroke("woodDark", 3, line([[-46, -84], [80, 3]])))],
        [2, front(stroke("woodDark", 2.5, line([[-18, -66], [-12, -74]])))],
        [2, front(stroke("woodDark", 2.5, line([[20, -40], [26, -48]])))],
        [2, front(stroke("woodDark", 2.5, line([[56, -15], [62, -23]])))],
        [3, front(fill("leafDark", roof.strip))],
    );
    for (const d of roof.clumps) parts.push([3, front(fill("leaf", d))]);
    parts.push([3, front(Object.assign(fill("leafLit", roof.lights), { plain: true }))]);
    return parts;
}

// A roof seen from the front, thatched with leaves: rows of them across it from the eave (x0b to
// x1b at yb) up to the ridge (x0t to x1t at yt), each row's lower edge a fringe of leaf tips lying
// over the row below, and clumps heaped along the ridge.
function leafRows(x0t, x1t, yt, x0b, x1b, yb, rows, seed) {
    const parts = [];
    const xl = y => x0t + (x0b - x0t) * (y - yt) / (yb - yt), xr = y => x1t + (x1b - x1t) * (y - yt) / (yb - yt);
    for (let k = rows - 1; k >= 0; k--) {
        const y0 = yt + (yb - yt) * k / rows, y1 = yt + (yb - yt) * (k + 1) / rows + (k === rows - 1 ? 0 : 2);
        const l = xl(y1) - (k === rows - 1 ? 2 : 0), r = xr(y1) + (k === rows - 1 ? 2 : 0);
        const n = Math.max(4, Math.round((r - l) / 15));
        let d = `M ${f(xl(y0))} ${f(y0)} L ${f(xr(y0))} ${f(y0)} L ${f(r)} ${f(y1)}`;
        // (Each leaf's end a rounded lobe hanging over the row below, of its own length.)
        let x1 = r;
        for (let i = n - 1; i >= 0; i--) {
            const x0 = i === 0 ? l : l + (r - l) * (i + (hash(seed + k * 5 + i * 3.3) - 0.5) * 0.35) / n;
            const xm = x0 + (x1 - x0) * (0.35 + 0.3 * hash(seed + k * 7 + i * 1.9));
            d += ` Q ${f(xm)} ${f(y1 + 6 + 7 * hash(seed + k * 3 + i * 2.7))} ${f(x0)} ${f(y1)}`;
            x1 = x0;
        }
        parts.push(fill(k % 2 ? "leaf" : "leafMid", d + " Z"));
    }
    const ridge = leafRoof([x0t - 5, yt + 2], [x1t + 5, yt + 2], 8, seed + 11);
    for (const d of ridge.clumps) parts.push(fill("leaf", d));
    parts.push(Object.assign(fill("leafLit", ridge.lights), { plain: true }));
    return parts;
}

// The hut's walls and roof: walls of driftwood planks laid across, of uneven tones, a door and a
// window framed in darker wood; the roof thatched with leaves.
function hutWalls(lift) {
    const y = v => v - lift;
    const parts = [fill("wallSide", poly([[62, y(0)], [80, y(-8)], [80, y(-82)], [62, y(-74)]]))];
    const rows = 6, h = 74 / rows;
    for (let i = 0; i < rows; i++)
        parts.push(fill(["wood", "woodMid", "wood", "woodDark", "woodMid", "wood"][i], rect(-64, y(-74 + i * h), 64, y(-74 + (i + 1) * h))));
    parts.push(fill("shade", rect(-14, y(-50), 14, y(0))));
    parts.push(fill("woodDark", rect(-18, y(-54), -14, y(0))), fill("woodDark", rect(14, y(-54), 18, y(0))), fill("woodDark", rect(-18, y(-54), 18, y(-50))));
    parts.push(fill("shade", rect(-50, y(-58), -30, y(-40))));
    parts.push(stroke("woodDark", 2.2, line([[-51, y(-59)], [-29, y(-59)], [-29, y(-39)], [-51, y(-39)], [-51, y(-59)]])));
    parts.push(stroke("woodDark", 1.6, line([[-40, y(-58)], [-40, y(-40)]])));
    parts.push(stroke("woodDark", 1.6, line([[-50, y(-49)], [-30, y(-49)]])));
    return parts;
}

// The inside of the walls (the back wall's and the left-hand one's), seen over the front wall
// until the roof hides them: behind the frame, so its beam along the front wall's top stays in
// front of them.
function hutInside(lift) {
    const y = v => v - lift;
    return [
        fill("woodDark", poly([[-46, y(-84)], [80, y(-84)], [62, y(-74)], [-46, y(-74)]])),
        fill("woodMid", poly([[-64, y(-74)], [-46, y(-84)], [-46, y(-74)]])),
        stroke("wood", 3, line([[-64, y(-76)], [-46, y(-84)], [80, y(-84)]])),
    ];
}

function hutRoof(lift) {
    const y = v => v - lift;
    return [
        eave(y(-64), y(-42), rect(-64, y(-74), 64, y(-42))),
        eave(y(-82), y(-56), poly([[62, y(-74)], [80, y(-82)], [80, y(-62)], [62, y(-54)]])),
        fill("leafSide", poly([[82, y(-66)], [30, y(-116)], [46, y(-124)], [98, y(-74)]])),
        ...leafRows(-30, 30, y(-116), -82, 82, y(-66), 4, 7),
    ];
}

// A part with its straw turned to leaves (the roofs are thatched with leaves).
function greened(part) {
    const to = { straw: "leaf", strawDark: "leafDark", roofSide: "leafSide" };
    return part.fill in to ? Object.assign({}, part, { fill: to[part.fill] }) : part;
}

// ---- stage 2: tent, front-on: an A-frame, a canvas made from a salvaged sail with a striped
// hem and a door flap, then guy ropes and a flag.
function tent() {
    // (Its sides, poles and guy ropes come down to the sand where it lies.)
    const backPole = toSand(siteFall, [18, -94], [68, -10], 0, 10), sideFoot = toSand(siteFall, [18, -94], [70, -10], 0, 10);
    const right = toSand(siteFall, [0, -86], [60, 2], 2), left = toSand(siteFall, [0, -86], [-60, 2], 2), pole = toSand(siteFall, [0, -86], [50, 0]);
    const hem = t => [left[0] + (right[0] - left[0]) * t, left[1] + (right[1] - left[1]) * t];
    const lift = (x, y) => [x, y + (hem((x + 60) / 120)[1] - 2)];
    const peg = Math.max(0, siteFall(85));
    return [
        [1, stroke("woodDark", 3, line([[-32, -10], [18, -94], backPole]))],
        [1, stroke("woodDark", 3, line([[0, -84], [18, -94]]))],
        [2, fill("canvasDark", poly([[0, -84], [18, -94], sideFoot, right]))],
        [2, fill("canvas", poly([left, [0, -86], right]))],
        [2, fill("stripe", poly([lift(-53, -9), lift(53, -9), lift(57, -3), lift(-57, -3)]))],
        [2, fill("shade", poly([[-16, 2], [0, -44], [16, 2]]))],
        [2, fill("canvasDark", poly([[0, -44], [16, 2], [25, 2]]))],
        [1, stroke("wood", 4, line([[-50, 0], [0, -86], pole]))],
        [3, stroke("rope", 1.5, line([[-30, -44], [-84, 3]]))],
        [3, stroke("rope", 1.5, line([[30, -44], [84, 3 + peg]]))],
        [3, fill("woodDark", rect(-87, -4, -83, 2))],
        [3, fill("woodDark", rect(83, -4 + peg, 87, 2 + peg))],
        [3, stroke("woodDark", 2, line([[0, -86], [0, -114]]))],
        [3, fill("flag", poly([[0, -114], [22, -108], [0, -101]]))],
    ];
}

// ---- stages 3 to 5: a hut of planks with a roof of leaves, `lift` units off the ground: its
// frame (its walls and roof are above).
function hutFrame(lift) {
    const y = v => v - lift;
    return [
        fill("woodDark", rect(76, y(-82), 80, y(-8))),
        stroke("woodDark", 4, line([[64, y(-76)], [80, y(-84)]])),
        fill("wood", rect(-64, y(-74), -58, y(0))),
        fill("wood", rect(58, y(-74), 64, y(0))),
        fill("wood", rect(-16, y(-52), -12, y(0))),
        fill("wood", rect(12, y(-52), 16, y(0))),
        fill("wood", rect(-66, y(-79), 66, y(-73))),
    ];
}

function stilts(lift) {
    // (Each post goes down to the sand where it stands: the back ones 8 units back.)
    const foot = (x, back = 0) => Math.max(0, siteFall(x, back)) - back;
    const parts = [
        fill("woodDark", rect(-44, -lift - 6, -39, foot(-41.5, 8))),
        fill("woodDark", rect(72, -lift - 6, 77, foot(74.5, 8))),
        fill("woodDark", poly([[-72, -lift], [72, -lift], [88, -lift - 8], [-56, -lift - 8]])),
    ];
    for (const x of [-62, -22, 18, 56]) parts.push(fill("wood", rect(x, -lift, x + 6, foot(x + 3))));
    // In the shade under the floor at their tops.
    for (const x of [-62, -22, 18, 56]) parts.push(eave(-lift, -lift + 16, rect(x, -lift, x + 6, -lift + 16)));
    parts.push(stroke("woodDark", 2, line([[-59, -8], [-19, -lift + 6]])));
    parts.push(stroke("woodDark", 2, line([[21, -lift + 6], [59, -8]])));
    parts.push(fill("wood", rect(-72, -lift - 1, 72, -lift + 5)));
    // The ladder, its feet on the sand: as many more rungs as it is longer.
    const low = Math.max(toSand(siteFall, [74, -lift - 2], [68, 2], 2)[1], toSand(siteFall, [88, -lift - 2], [82, 2], 2)[1]);
    const lean = 6 / (lift + 4), rung = (lift + 4) / 5, at = (x, y) => [x - lean * (y + lift + 2), y];
    parts.push(stroke("wood", 3, line([[74, -lift - 2], at(74, low)])));
    parts.push(stroke("wood", 3, line([[88, -lift - 2], at(88, low)])));
    for (let y = -lift - 2 + rung; y < low - 3; y += rung)
        parts.push(stroke("woodDark", 2, line([at(74, y), at(88, y)])));
    return parts;
}

const LIFT = 46;

// Where each stage stands on the sand, for the soft shade at its feet: [step, x, y, w, d, amount]
// in puppet units (w and d its half width and depth), from the step it stands there.
const FEET = {
    1: [[1, -49, 0, 11, 3, 1], [2, 64, 1, 12, 3, 0.8], [3, 6, 2, 64, 9, 0.45]],
    // (The tent's back pole leans on down the slope to the sand: its foot where it gets there.)
    2: [[1, -32, -10, 5, 1.5, 0.6], [1, toSand(siteFall, [18, -94], [68, -10], 0, 10)[0], -10, 5, 1.5, 0.6], [2, 0, 3, 66, 7, 0.55], [3, -85, 2, 5, 1.6, 0.8], [3, 85, 2, 5, 1.6, 0.8]],
    3: [[1, -61, 0, 8, 2.4, 1], [1, 61, 0, 8, 2.4, 1], [1, -14, 0, 5, 1.6, 0.7], [1, 14, 0, 5, 1.6, 0.7], [1, 78, -8, 5, 1.5, 0.7],
        [2, 8, 1, 80, 8, 0.5]],
    4: [[1, 4, -4, 80, 10, 0.4], [1, -59, 0, 7, 2.2, 1], [1, -19, 0, 7, 2.2, 1], [1, 21, 0, 7, 2.2, 1], [1, 59, 0, 7, 2.2, 1],
        [1, -41.5, -8, 6, 1.8, 0.8], [1, 74.5, -8, 6, 1.8, 0.8], [1, 68, 2, 5, 1.6, 0.9], [1, 82, 2, 5, 1.6, 0.9]],
    5: [[1, -100, -3, 34, 7, 0.4], [1, -125, 0, 7, 2.2, 1], [2, 100, 0, 6, 2, 1], [2, 126, 0, 6, 2, 1]],
};

// ---- stage 5: the lodge: the stilt hut with a lean-roofed room on the left and a lookout
// tower on the right, flying a flag.
function lodge() {
    const y = v => v - LIFT;
    const room = [
        fill("woodDark", rect(-128, y(0), -122, 0)),
        fill("wood", rect(-132, y(-1), -70, y(5))),
        fill("wood", rect(-128, y(-50), -70, y(-1))),
        stroke("woodDark", 1.2, line([[-116, y(-49)], [-116, y(-2)]])),
        stroke("woodDark", 1.2, line([[-104, y(-49)], [-104, y(-2)]])),
        stroke("woodDark", 1.2, line([[-82, y(-49)], [-82, y(-2)]])),
        fill("shade", rect(-100, y(-40), -86, y(-26))),
        fill("straw", poly([[-140, y(-44)], [-66, y(-70)], [-66, y(-58)], [-140, y(-34)]])),
        fill("strawDark", fringe([-140, y(-35)], [-66, y(-59)], 9, 5)),
    ];
    // (Its legs go down to the sand, falling away fast out here near the end of the island.)
    const legL = toSand(siteFall, [104, -176], [100, 0]), legR = toSand(siteFall, [122, -176], [126, 0]);
    const tower = [
        stroke("wood", 4, line([legL, [104, -176]])),
        stroke("wood", 4, line([legR, [122, -176]])),
    ];
    if (Math.min(legL[1], legR[1]) > 14)
        tower.push(stroke("woodDark", 2, line([[legL[0] + 1, legL[1] - 3], [125, -8]])), stroke("woodDark", 2, line([[legR[0] - 1, legR[1] - 3], [101, -8]])));
    for (let i = 0; i < 4; i++) {
        const y0 = -10 - i * 42, y1 = y0 - 40;
        tower.push(stroke("woodDark", 2, line([[101, y0], [124, y1]])));
        tower.push(stroke("woodDark", 2, line([[125, y0], [102, y1]])));
    }
    const top = [
        fill("wood", rect(94, -182, 132, -176)),
        stroke("wood", 2, line([[95, -182], [95, -196], [131, -196], [131, -182]])),
        stroke("woodDark", 1.5, line([[113, -182], [113, -196]])),
        stroke("woodDark", 2, line([[113, -196], [113, -224]])),
        fill("flag", poly([[113, -224], [142, -216], [113, -208]])),
    ];
    return [
        ...room.map(p => [1, p]),
        ...tower.map(p => [2, p]),
        ...top.map(p => [3, p]),
    ];
}

// The hut, `lift` off the ground: its stilts (if any), frame, walls (and the inside of them) and
// roof going up at the steps given.
function hut(lift, [stiltsAt, frameAt, wallsAt, roofAt]) {
    return [
        ...(lift ? stilts(lift).map(p => [stiltsAt, p]) : []),
        ...hutInside(lift).map(p => [wallsAt, p]),
        ...hutFrame(lift).map(p => [frameAt, p]),
        ...hutWalls(lift).map(p => [wallsAt, p]),
        ...hutRoof(lift).map(p => [roofAt, p]),
    ];
}

const STAGE_PARTS = {
    1: leanTo,
    2: tent,
    // (The hut on a footing of stones, laid with its frame.)
    3: () => [...footing(siteFall, -66, 62, 80, 8).map(p => [1, p]), ...hut(0, [0, 1, 2, 3])],
    4: () => hut(LIFT, [1, 2, 2, 3]),
    5: () => [...hut(LIFT, [0, 0, 0, 0]), ...lodge().map(([step, p]) => [step, greened(p)])],
};

const built = new Map();

// The parts standing at a stage after `step` of its three steps (step 0: nothing of it yet).
function shelterPartsFresh(stage, step) {
    const key = stage + "/" + step;
    let parts = built.get(key);
    if (parts) return parts;
    const make = STAGE_PARTS[stage];
    parts = make ? make().filter(([s]) => s <= step).map(([, p]) => p) : [];
    built.set(key, parts);
    return parts;
}

// The blocks each stage stands as, for its shadow on the sand: [step, x0, x1, lift, top] in
// puppet units, from the step it is up to (a sloping roof as two, a tower as its legs and top).
const BLOCKS = {
    1: [[2, -60, 0, 0, 78], [2, 0, 70, 0, 36]],
    2: [[2, -58, -24, 0, 42], [2, -24, 24, 0, 86], [2, 24, 58, 0, 42]],
    3: [[2, -64, 80, 0, 80], [3, -84, 98, 0, 124]],
    4: [[1, -72, 88, 40, 50], [1, -62, -56, 0, 46], [1, -22, -16, 0, 46], [1, 18, 24, 0, 46], [1, 56, 62, 0, 46],
        [2, -64, 80, 46, 128], [3, -84, 98, 46, 170]],
    5: [[1, -140, -66, 46, 116], [2, 99, 105, 0, 178], [2, 121, 127, 0, 178], [3, 94, 132, 176, 196]],
};

// What of the shelter stands at a stage and step, as blocks: [{ x0, x1, lift, top }] (the lodge
// is the stilt hut and more).
const blocksMade = new Map();
export function shelterBlocks(stage, step) {
    const key = stage + "/" + step;
    if (!blocksMade.has(key)) {
        const own = (BLOCKS[stage] || []).filter(([s]) => s <= step);
        blocksMade.set(key, (stage === 5 ? BLOCKS[4].concat(own) : own).map(([, x0, x1, lift, top]) => ({ x0, x1, lift, top })));
    }
    return blocksMade.get(key);
}

// Whether a part of the shelter is in the way across x0..x1 (in its units, from its middle) of
// something `tall` on the sand: any part standing on the sand, and a raised one lower than that.
export function shelterAcross(stage, step, x0, x1, tall = 0) {
    return shelterBlocks(stage, step).some(b => (b.lift <= 0 || b.lift < tall) && b.x1 > x0 && b.x0 < x1);
}

// The feet of the shelter at a stage and step: [{ x, y, w, d, a }] (the lodge stands on the stilt
// hut's).
const feetMade = new Map();
export function shelterFeet(stage, step) {
    const key = stage + "/" + step;
    if (!feetMade.has(key)) {
        const own = (FEET[stage] || []).filter(([s]) => s <= step);
        // (Each where the sand is, under it: lower down the slope.)
        feetMade.set(key, (stage === 5 ? FEET[4].concat(own) : own).map(([, x, y, w, d, a]) => ({ x, y: y + Math.max(0, siteFall(x, Math.max(0, -y))), w, d, a })));
    }
    return feetMade.get(key);
}

// ---- small camp things -------------------------------------------------------------------

// The pile of materials: up to six planks and logs, stacked.
function pilePartsFresh(n) {
    const parts = [];
    for (let i = 0; i < Math.min(6, n); i++) {
        const row = Math.floor(i / 3), col = i % 3;
        const x0 = -26 + col * 6 + row * 8 - (col === 1 ? 10 : 0), yb = -row * 6 - (col === 2 ? 4 : 0) - (col === 1 ? 2 : 0);
        parts.push(fill(i % 2 ? "woodDark" : "wood", rect(x0, yb - 5, x0 + 40, yb)));
        parts.push(fill("woodDark", rect(x0 + 38, yb - 5, x0 + 40, yb)));
    }
    return parts;
}

// A washed-up log lying on the sand.
export const LOG_PARTS = [
    fill("woodDark", "M -18 -2 L 16 -4 Q 20 -4 20 0 Q 20 4 16 4 L -18 2 Z"),
    fill("wood", "M -18 -2 L 16 -4 L 16 -1 L -18 0 Z"),
    fill("strawDark", "M 16 -4 Q 20 -4 20 0 Q 20 4 16 4 Q 13 4 13 0 Q 13 -4 16 -4 Z"),
];

// The tally board: a post and a board, and one scratch per day in fives (four strokes and one
// across), two rows of four fives; after forty days the board is simply full.
function tallyPartsFresh(days) {
    const parts = [
        fill("woodDark", rect(-3, -44, 3, 0)),
        fill("wood", rect(-26, -58, 26, -28)),
        stroke("woodDark", 1, line([[-26, -58], [26, -58], [26, -28], [-26, -28], [-26, -58]])),
    ];
    const n = Math.min(40, days);
    let d = "";
    for (let i = 0; i < n; i++) {
        const g = Math.floor(i / 5), j = i % 5;
        const x0 = -22 + (g % 4) * 12, y0 = -55 + Math.floor(g / 4) * 13;
        d += j < 4 ? ` M ${f(x0 + j * 2.4)} ${f(y0)} L ${f(x0 + j * 2.4)} ${f(y0 + 10)}`
                   : ` M ${f(x0 - 1.5)} ${f(y0 + 8)} L ${f(x0 + 9)} ${f(y0 + 2)}`;
    }
    if (d) parts.push(stroke("shade", 1.3, d.trim()));
    return parts;
}

// A sandcastle: a mound, then walls and two towers with a door, then a flag (built 1 to 3);
// trodden flat (4): a squashed mound with his footprint in it, the stump of one tower, lumps
// knocked off, the flag lying in the sand; or what a wave leaves (5): a wet, rounded lump.
function castlePartsFresh(built) {
    if (built === 4) return [
        fill("sandLit", "M -25 0 Q -23 -6 -13 -7.5 Q -5 -5.5 1 -6.5 Q 9 -8 15 -6 Q 23 -5 26 0 Z"),
        fill("sandShade", "M 8 -7.4 Q 20 -5.8 26 0 L 10 0 Z"),
        fill("sandShade", "M -9 -3.6 Q -8 -6.6 -1 -6.8 Q 7 -6.8 8 -3.8 Q 6 -1.8 -1 -1.8 Q -8 -1.8 -9 -3.6 Z"),
        fill("sandLit", "M -20 -6 L -20 -14 L -18 -14 L -18 -16 L -16.5 -16 L -16.5 -14 L -15 -14 L -15 -6 Z"),
        fill("sandShade", "M -16.6 -6 L -16.6 -14 L -15 -14 L -15 -6 Z"),
        fill("sandLit", "M 26 0 Q 27 -4 30 -4 Q 33 -4 33 0 Z"),
        fill("sandLit", "M -33 0 Q -32 -3 -30 -3 Q -27 -3 -27 0 Z"),
        fill("sandShade", "M 18 0 Q 19 -2.5 21 -2.5 Q 23 -2.5 23 0 Z"),
        stroke("woodDark", 1, "M 11 -1 L 22 -3.5"),
        fill("flag", "M 22 -3.5 L 29 -6.5 L 27.5 -1.8 Z"),
    ];
    if (built === 5) return [
        fill("sandShade", "M -21 0 Q -19 -8 -7 -9.5 Q 0 -10.5 7 -9 Q 19 -7 21 0 Z"),
        fill("sandLit", "M -13 -7.6 Q -4 -10 4 -9.4 Q -3 -8.4 -13 -7.6 Z"),
    ];
    const parts = [
        fill("sandLit", "M -22 0 Q -21 -9 -11 -11 L 11 -11 Q 21 -9 22 0 Z"),
        fill("sandShade", "M 7 -11 Q 19 -9 22 0 L 9 0 Z"),
    ];
    if (built >= 2) {
        parts.push(fill("sandLit", "M -8 -11 L -8 -18 L 8 -18 L 8 -11 Z"));
        for (const x of [-16, 8]) {
            parts.push(fill("sandLit", `M ${x} -10 L ${x} -26 L ${x + 2} -26 L ${x + 2} -28 L ${x + 3.5} -28 L ${x + 3.5} -26 L ${x + 4.5} -26 L ${x + 4.5} -28 L ${x + 6} -28 L ${x + 6} -26 L ${x + 8} -26 L ${x + 8} -10 Z`));
            parts.push(fill("sandShade", `M ${x + 5.5} -10 L ${x + 5.5} -26 L ${x + 8} -26 L ${x + 8} -10 Z`));
        }
        parts.push(fill("sandShade", "M -3 -11 L -3 -15 Q 0 -18 3 -15 L 3 -11 Z"));
    }
    if (built >= 3) {
        parts.push(stroke("woodDark", 1, "M 12 -28 L 12 -40"));
        parts.push(fill("flag", "M 12 -40 L 20 -37.5 L 12 -35 Z"));
    }
    return parts;
}

// ---- the privy: a narrow outhouse of driftwood planks, front-on, under a roof of leaves; its
// door in the middle, a crescent moon cut out of it. `stage` 1 is its frame alone, 2 the whole
// of it (camp.mjs privyStage). Origin at the middle of its foot.
const PRIVY_DOOR = { x0: -13, x1: 13, top: -80, foot: -2 };

function privyFresh(stage) {
    if (stage <= 0) return [];
    // (On a footing of stones where the sand falls away towards the end of the island.)
    const parts = footing(privyFall, -25, 23, 31, 5);
    if (stage === 1) {
        // The frame: four posts, the beams round their tops, a brace, and planks waiting.
        parts.push(fill("woodDark", rect(-13, -99, -9, -5)), fill("woodDark", rect(25, -99, 29, -5)));
        parts.push(fill("woodDark", poly([[-22, -97], [-11, -102], [-11, -97], [-22, -92]])), fill("woodDark", poly([[19, -97], [29, -102], [29, -97], [19, -92]])));
        parts.push(fill("wood", rect(-23, -96, -18, 0)), fill("wood", rect(18, -96, 23, 0)));
        parts.push(fill("wood", rect(-25, -98, 25, -92)));
        parts.push(stroke("woodDark", 2.4, line([[-19, -6], [19, -90]])));
        parts.push(fill("woodMid", poly([[30, 0], [58, -3], [59, 1], [31, 4]])), fill("wood", poly([[34, -5], [62, -4], [62, 0], [34, -1]])));
        return parts;
    }
    // Its right-hand wall, then the front of upright planks with the doorway in it.
    parts.push(fill("wallSide", poly([[23, 0], [31, -5], [31, -101], [23, -96]])));
    const tones = ["wood", "woodMid", "wood", "woodMid"];
    for (let i = 0; i < 4; i++) parts.push(fill(tones[i], rect(-23 + i * 11.5, -96, -23 + (i + 1) * 11.5, 0)));
    const D = PRIVY_DOOR;
    parts.push(fill("shade", rect(D.x0, D.top, D.x1, D.foot)));
    parts.push(fill("woodDark", rect(D.x0 - 3, D.top - 3, D.x0, 0)), fill("woodDark", rect(D.x1, D.top - 3, D.x1 + 3, 0)),
               fill("woodDark", rect(D.x0 - 3, D.top - 3, D.x1 + 3, D.top)));
    return parts;
}

// Its door, `open` 0 (shut) to 1 (wide open, swung out towards us on its left-hand hinges): a
// leaf of planks with two battens across and a brace between them, and the moon cut out of it,
// dark (or, with a light inside, `lit`, glowing).
function privyDoorFresh(open, lit) {
    const D = PRIVY_DOOR, a = open * 80 * Math.PI / 180, c = Math.cos(a), sn = Math.sin(a), w = D.x1 - D.x0;
    // A point of the leaf: lx across it from the hinge, y up it.
    const at = (lx, y) => [D.x0 + lx * c, y + (lx / w) * 6 * sn];
    const leaf = (x0, y0, x1, y1) => poly([at(x0, y0), at(x1, y0), at(x1, y1), at(x0, y1)]);
    const parts = [fill("woodMid", leaf(0, D.top, w / 2, D.foot)), fill("wood", leaf(w / 2, D.top, w, D.foot))];
    parts.push(stroke("woodDark", 2.6, line([at(1, D.top + 12), at(w - 1, D.top + 12)]) + " " + line([at(1, D.foot - 12), at(w - 1, D.foot - 12)])
                                       + " " + line([at(1, D.foot - 12), at(w - 1, D.top + 12)])));
    // The moon: an outer arc and an inner one, their horns to the right.
    const moon = [], mx = w / 2 - 1, my = D.top + 27, R = 5.2;
    for (let i = 0; i <= 10; i++) { const t = (50 + 260 * i / 10) * Math.PI / 180; moon.push(at(mx + R * Math.cos(t), my - R * Math.sin(t))); }
    for (let i = 10; i >= 0; i--) { const t = (62 + 236 * i / 10) * Math.PI / 180; moon.push(at(mx + 2.4 + R * 0.82 * Math.cos(t), my - R * 0.82 * Math.sin(t))); }
    parts.push(Object.assign(fill(lit ? "lamp" : "shade", poly(moon)), { plain: true }));
    parts.push(Object.assign(fill("woodDark", poly([at(w - 5.5, -44), at(w - 2.5, -44), at(w - 2.5, -38), at(w - 5.5, -38)])), { plain: true }));
    return parts;
}

// Its roof of leaves, sloping a little, and the shade under its eave.
function privyRoofFresh() {
    const roof = leafRoof([-33, -110], [36, -99], 10, 23);
    const parts = [eave(-98, -82, rect(-23, -98, 23, -82)), fill("leafDark", roof.strip)];
    for (const d of roof.clumps) parts.push(fill("leaf", d));
    parts.push(Object.assign(fill("leafLit", roof.lights), { plain: true }));
    return parts;
}

const privyMade = new Map();
// The privy at `stage`, its door `open` so far (in tenths), `lit` from inside: its walls with
// the doorway, the door, then the roof over them.
export function privyParts(stage, open = 0, lit = false) {
    const tenths = Math.round(Math.max(0, Math.min(1, open)) * 10), key = stage + "|" + tenths + "|" + lit;
    if (!privyMade.has(key)) {
        if (privyMade.size > 64) privyMade.delete(privyMade.keys().next().value);
        privyMade.set(key, stage < 2 ? privyFresh(stage) : privyFresh(stage).concat(privyDoorFresh(tenths / 10, lit), privyRoofFresh()));
    }
    return privyMade.get(key);
}

// ---- the flowers that come up round it over the weeks (that is where it all goes). One more
// every three days from his fourth, nine in all; each a shoot, then a stem with leaves, a bud,
// and after ten days a flower. Origin as the privy's; `days` he has been on the island.
const GARDEN = [[36, 3, 0], [-35, 5, 1], [47, 8, 2], [-43, 3, 3], [41, 12, 4], [-30, 10, 0], [55, 4, 1], [-48, 9, 2], [33, 15, 3]];
const PETALS = ["egg0", "egg2", "white", "flag", "egg1"];
const disc = (x, y, r) => `M ${f(x - r)} ${f(y)} A ${f(r)} ${f(r)} 0 1 0 ${f(x + r)} ${f(y)} A ${f(r)} ${f(r)} 0 1 0 ${f(x - r)} ${f(y)} Z`;

function gardenFresh(days) {
    const parts = [];
    GARDEN.forEach(([x, y, tone], i) => {
        const age = days - (4 + 3 * i);
        if (age < 0) return;
        const grown = Math.min(1, (age + 1) / 8), h = (5 + 13 * grown) * (0.85 + 0.3 * hash(i * 3.7)), lean = (hash(i * 5.3) - 0.5) * 5 * grown;
        const top = [x + lean, y - h];
        parts.push(stroke("leafDark", 1.5, `M ${f(x)} ${f(y)} Q ${f(x + lean * 0.2)} ${f(y - h * 0.6)} ${f(top[0])} ${f(top[1])}`));
        // Leaves off the stem, low down: two, then four.
        const blade = (side, up, size) => {
            const bx = x + lean * 0.3 * up, by = y - h * up;
            return `M ${f(bx)} ${f(by)} Q ${f(bx + side * size * 0.6)} ${f(by - size * 0.9)} ${f(bx + side * size)} ${f(by - size * 0.35)} Q ${f(bx + side * size * 0.5)} ${f(by + size * 0.15)} ${f(bx)} ${f(by)} Z`;
        };
        let leaves = blade(1, 0.2, 5 * grown + 2) + " " + blade(-1, 0.28, 4.5 * grown + 2);
        if (age >= 3) leaves += " " + blade(-1, 0.55, 4 * grown) + " " + blade(1, 0.6, 3.6 * grown);
        parts.push(Object.assign(fill("leaf", leaves), { plain: true }));
        if (age >= 7 && age < 10) parts.push(Object.assign(fill(PETALS[tone], disc(top[0], top[1], 1.6)), { plain: true }));
        if (age >= 10) {
            const r = 2.1 + 0.5 * hash(i * 2.1);
            let petals = "";
            for (let j = 0; j < 5; j++) { const t = (j * 72 - 90) * Math.PI / 180; petals += disc(top[0] + r * 1.05 * Math.cos(t), top[1] + r * 1.05 * Math.sin(t), r * 0.78) + " "; }
            parts.push(Object.assign(fill(PETALS[tone], petals.trim()), { plain: true }));
            parts.push(Object.assign(fill(tone === 1 ? "husk" : "egg2", disc(top[0], top[1], r * 0.5)), { plain: true }));
        }
    });
    return parts;
}

const gardenMade = new Map();
export function gardenParts(days) {
    const key = Math.max(0, Math.min(60, Math.floor(days)));
    if (!gardenMade.has(key)) gardenMade.set(key, gardenFresh(key));
    return gardenMade.get(key);
}

// The privy and the flowers at its foot together, for the camp to draw as one. (The same list
// for the same arguments.)
const privyAllMade = new Map();
export function privyAll(stage, open, lit, days) {
    const tenths = Math.round(Math.max(0, Math.min(1, open)) * 10), day = Math.max(0, Math.min(60, Math.floor(days)));
    const key = stage + "|" + tenths + "|" + lit + "|" + day;
    if (!privyAllMade.has(key)) {
        if (privyAllMade.size > 64) privyAllMade.delete(privyAllMade.keys().next().value);
        privyAllMade.set(key, privyParts(stage, open, lit).concat(gardenParts(day)));
    }
    return privyAllMade.get(key);
}

// Where the flowers in bloom stand (for what visits them), in the privy's units.
export function blooms(days) {
    return GARDEN.map(([x, y], i) => ({ x, y: y - 16, age: days - (4 + 3 * i) })).filter(b => b.age >= 10);
}

// The same parts for the same arguments: a Repeater given an identical list keeps its
// delegates, so the camp isn't rebuilt every frame.
const shelterPartsMade = new Map();
export function shelterParts(...args) {
    return remembered(shelterPartsMade, args, shelterPartsFresh);
}

// Those of them that stand in front of someone lying inside the shelter (`front`), for the looks
// to draw over him. (The same list for the same arguments, as above.)
const shelterFrontMade = new Map();
export function shelterFront(stage, step) {
    const key = stage + "|" + step;
    if (!shelterFrontMade.has(key)) {
        if (shelterFrontMade.size > 64) shelterFrontMade.delete(shelterFrontMade.keys().next().value);
        shelterFrontMade.set(key, shelterParts(stage, step).filter(p => p.front));
    }
    return shelterFrontMade.get(key);
}

// The same parts for the same arguments: a Repeater given an identical list keeps its
// delegates, so the camp isn't rebuilt every frame.
const pilePartsMade = new Map();
export function pileParts(...args) {
    return remembered(pilePartsMade, args, pilePartsFresh);
}

// The same parts for the same arguments: a Repeater given an identical list keeps its
// delegates, so the camp isn't rebuilt every frame.
const tallyPartsMade = new Map();
export function tallyParts(...args) {
    return remembered(tallyPartsMade, args, tallyPartsFresh);
}

// The same parts for the same arguments: a Repeater given an identical list keeps its
// delegates, so the camp isn't rebuilt every frame.
const castlePartsMade = new Map();
export function castleParts(...args) {
    return remembered(castlePartsMade, args, castlePartsFresh);
}
