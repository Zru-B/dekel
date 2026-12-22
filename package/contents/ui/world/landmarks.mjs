// What stands on each island besides its palm (islands.mjs): a little volcano, old ruins, a
// bamboo grove, an old lighthouse. Each is painted once, by plain daylight, onto a 2D canvas
// (world/Landmark.qml), and the scene's light falls on the painting; nothing here is redrawn
// as the light changes or things move.
//
// A painter is given E: { ctx, h, iw, P }: the canvas's context, with the island's origin at
// its own; `h`, the unit everything is measured in (the screen's height times the island's
// size); how wide a line of ink is; and P(u, v), a point on the island (the look's
// islandPoint) as [x, y]. A landmark has
//   area    where its painting and its glow lie, [left, top, right, bottom] in h
//   reach   how far in from its edges its form turns from light to shade, in h
//   body    the painter of the thing itself
//   fire    ... of what burns, day and night (the lava)
//   lamps   ... of what is lit only after dark, and its glow on what is round it
//   fireBox, lampsBox   the room either of those takes up, given the same E (but for its
//           canvas): [left, top, right, bottom] in pixels from the island's origin. They lie in
//           a corner of the landmark's area, and are laid over the scene in every frame: a
//           painting no bigger than they are costs that much less
//   feet    where it meets the sand, for the shade there: [u, v, half its width in h]
//   pulse   how far its lamps dim and brighten again
//   faces   its outline from the front, for its shadow: polygons of { u, v, up } in island
//           units (world/shadow.mjs)

import { hash } from "./shapes.mjs";

export { hash };

const TAU = Math.PI * 2, INK = "#3b3533";
// How many h an island unit (a step of 1 in u) is.
const UNIT = 0.52 * 0.42;

// Colour `c` ("#rrggbb"), `k` times as light (above 1, towards a warm white).
function shade(c, k = 1, alpha = 1) {
    const v = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
    const out = v.map((x, i) => Math.round(Math.max(0, Math.min(255, k > 1 ? x + ([255, 250, 235][i] - x) * Math.min(1, k - 1) : x * k))));
    return `rgba(${out.join(",")},${alpha})`;
}

// ---- brushes ------------------------------------------------------------------------------------

function trace(ctx, pts, closed) {
    const n = pts.length, at = i => closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))];
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 0; i < (closed ? n : n - 1); i++) {
        const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
        ctx.bezierCurveTo(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1]);
    }
    if (closed) ctx.closePath();
}
// Fills the path with `fill`, if given, and draws round it in ink, `line` lines wide.
function paint(E, fill, line = 1) {
    const { ctx } = E;
    if (fill) {
        ctx.fillStyle = fill;
        ctx.fill();
    }
    if (line) {
        ctx.strokeStyle = INK;
        ctx.lineWidth = E.iw * line;
        ctx.lineJoin = "round";
        ctx.lineCap = "round";
        ctx.stroke();
    }
}
function smooth(E, pts, fill, line) {
    E.ctx.beginPath();
    trace(E.ctx, pts, true);
    paint(E, fill, line);
}
function poly(E, pts, fill, line) {
    E.ctx.beginPath();
    pts.forEach((p, i) => i ? E.ctx.lineTo(p[0], p[1]) : E.ctx.moveTo(p[0], p[1]));
    E.ctx.closePath();
    paint(E, fill, line);
}
function oval(E, x, y, rx, ry, turn, fill, line) {
    const pts = [], c = Math.cos(turn), s = Math.sin(turn);
    for (let i = 0; i < 12; i++) {
        const px = Math.cos(i / 12 * TAU) * rx, py = Math.sin(i / 12 * TAU) * ry;
        pts.push([x + px * c - py * s, y + px * s + py * c]);
    }
    smooth(E, pts, fill, line);
}
function stroke(E, pts, width, style) {
    E.ctx.beginPath();
    trace(E.ctx, pts, false);
    E.ctx.strokeStyle = style;
    E.ctx.lineWidth = width;
    E.ctx.lineCap = "round";
    E.ctx.lineJoin = "round";
    E.ctx.stroke();
}
// Points along a bend from a to b, pulled towards c.
function bend(a, c, b, n = 12) {
    const out = [];
    for (let i = 0; i <= n; i++) {
        const t = i / n, q = 1 - t;
        out.push([q * q * a[0] + 2 * q * t * c[0] + t * t * b[0], q * q * a[1] + 2 * q * t * c[1] + t * t * b[1]]);
    }
    return out;
}
// The line through `pts` moved `k` to its left.
function beside(pts, k) {
    return pts.map((p, i) => {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], n = Math.hypot(dx, dy) || 1;
        return [p[0] - dy / n * k, p[1] + dx / n * k];
    });
}
// What is painted by `inside` only where the shape drawn by `outline` is.
function within(E, outline, inside) {
    E.ctx.save();
    E.ctx.beginPath();
    outline();
    E.ctx.clip();
    inside();
    E.ctx.restore();
}
// A soft round glow.
function glow(E, x, y, r, c, strength) {
    const g = E.ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, shade(c, 1, strength));
    g.addColorStop(0.35, shade(c, 1, strength * 0.42));
    g.addColorStop(0.7, shade(c, 1, strength * 0.1));
    g.addColorStop(1, shade(c, 1, 0));
    E.ctx.beginPath();
    E.ctx.rect(x - r, y - r, 2 * r, 2 * r);
    E.ctx.fillStyle = g;
    E.ctx.fill();
}
// A mass of rounded tufts, [x, y, r] each, inked round as one and lit from above.
function puffs(E, blobs, c) {
    const dots = (k, up, grow, fill) => {
        for (const [x, y, r] of blobs) {
            E.ctx.beginPath();
            E.ctx.arc(x, y - up * r, r * k + grow, 0, TAU);
            E.ctx.fillStyle = fill;
            E.ctx.fill();
        }
    };
    dots(1, 0, E.iw, INK);
    dots(1, 0, 0, shade(c, 0.74));
    dots(0.84, 0.17, 0, shade(c));
    dots(0.46, 0.44, 0, shade(c, 1.28));
}
// A pointed leaf from (x, y), `len` long, turned to `angle`.
function leaf(E, x, y, angle, len, c, width = 0.24, line = 0.6) {
    const ux = Math.cos(angle), uy = Math.sin(angle), at = (s, o) => [x + ux * len * s - uy * len * o, y + uy * len * s + ux * len * o];
    poly(E, bend([x, y], at(0.4, width * 2), at(1, 0), 6).concat(bend(at(1, 0), at(0.4, -width * 2), [x, y], 6)), c, line);
}
// A tuft of blades of grass.
function tuft(E, [x, y], size, c, seed) {
    for (const i of [0, 8, 1, 7, 2, 6, 3, 5, 4]) {
        const a = (i - 4) * 0.28 + 0.14 * (hash(seed + i) - 0.5), len = size * (0.72 + 0.32 * hash(seed * 2 + i));
        leaf(E, x + (i - 4) * size * 0.03, y, a - Math.PI / 2, len, shade(c, 0.82 + 0.3 * hash(seed * 3 + i)), 0.07, 0.7);
    }
}
// A fern: arching fronds of leaflets.
function fern(E, [x, y], size, c, seed) {
    const lines = [];
    for (let i = 0; i < 9; i++) {
        const k = (i - 4) / 4, a = k * 1.25, len = size * (1 - 0.18 * Math.abs(k)) * (0.85 + 0.25 * hash(seed * 3 + i));
        const at = t => [x + Math.sin(a) * len * t, y - Math.cos(a) * len * t * (1 - 0.3 * t) + Math.abs(k) * len * 0.42 * t * t];
        lines.push([0, 0.25, 0.5, 0.75, 1].map(at));
        for (let j = 2; j <= 8; j++) {
            const t = j / 9, p = at(t), q = at(t + 0.06), dx = q[0] - p[0], dy = q[1] - p[1], n = Math.hypot(dx, dy) || 1;
            const w = len * 0.15 * Math.sin(Math.PI * (0.15 + 0.8 * t));
            for (const e of [-1, 1])
                lines.push([p, [p[0] + (dx * 0.55 - e * dy * 0.85) / n * w, p[1] + (dy * 0.55 + e * dx * 0.85) / n * w]]);
        }
    }
    for (const l of lines) stroke(E, l, size * 0.045 + 2 * E.iw, INK);
    for (const l of lines) stroke(E, l, size * 0.045, shade(c));
    for (const l of lines) stroke(E, l.map(p => [p[0], p[1] - size * 0.008]), size * 0.015, shade(c, 1.3));
}
// Moss along the top of something `w` wide, its middle at (x, y), spilling over its edges.
function moss(E, x, y, w, seed) {
    const blobs = [], n = Math.max(4, Math.round(w / (0.0034 * E.h)));
    for (let i = 0; i < n; i++) {
        const k = i / (n - 1) * 2 - 1, r = E.h * (0.0017 + 0.0027 * hash(seed + i * 1.7) * (1 - 0.4 * k * k));
        blobs.push([x + k * w / 2 + E.h * 0.0012 * (hash(seed + i * 3.1) - 0.5), y + E.h * 0.0012 * k * k - r * 0.25, r]);
        if (hash(seed + i * 5.3) > 0.62)
            blobs.push([x + k * w / 2, y + r * (0.9 + hash(seed + i * 7.9)), r * 0.72]);
    }
    puffs(E, blobs, "#6f9c48");
}
// A creeper hanging from (x, y), in leaf.
function hanging(E, x, y, len, seed) {
    const pts = [];
    for (let i = 0; i <= 9; i++) pts.push([x + E.h * 0.0035 * Math.sin(i * 0.9 + seed), y + len * i / 9]);
    stroke(E, pts, E.iw * 1.5, shade("#3c5f34"));
    for (let i = 1; i <= 9; i++)
        leaf(E, pts[i][0], pts[i][1], (i % 2 ? 0.5 : Math.PI - 0.5) + 0.5 * (hash(seed + i) - 0.5), E.h * (0.0075 - 0.0003 * i), shade(i % 3 ? "#5f9a46" : "#86bb58"), 0.3);
}
// A block of stone, `w` by `t`, from its top left corner.
function block(E, x, y, w, t, seed, c = "#cbbd9d") {
    const j = k => (hash(seed * 9 + k) - 0.5) * Math.min(w, t) * 0.14, k = 0.9 + 0.16 * hash(seed);
    poly(E, [[x + j(1), y + j(2)], [x + w + j(3), y + j(4)], [x + w + j(5), y + t], [x + j(6), y + t]], shade(c, k));
    stroke(E, [[x + w * 0.1, y + t * 0.16], [x + w * 0.9, y + t * 0.16]], t * 0.1, shade(c, k + 0.22, 0.8));
    stroke(E, [[x + w * 0.08, y + t * 0.88], [x + w * 0.92, y + t * 0.88]], t * 0.12, shade(c, 0.72, 0.6));
    if (hash(seed * 4) > 0.55)
        stroke(E, [[x + w * 0.3, y + t * 0.1], [x + w * 0.42, y + t * 0.45], [x + w * 0.36, y + t * 0.75]], E.iw * 0.7, shade("#5d524c"));
}

// How far back the camp's ground goes (actors/camp.mjs SITE and the depth its things are drawn
// with): what a landmark has on the sand within the camp's reach stands behind this, or past the
// camp's end, so that nothing of it comes up under or through what he builds.
const CAMP_BACK = -0.93;

// ---- a little volcano ---------------------------------------------------------------------------

const CONE = { u: 0.26, from: -0.42, to: 0.9, tall: 0.232, rim: 0.03 };
// Its crater: the middle of its mouth and half how wide it is.
function crater(E) {
    const p = E.P(CONE.u, -1);
    return { x: p[0], y: p[1] - CONE.tall * E.h, r: CONE.rim * E.h };
}
function coneOutline(E) {
    const { ctx, h, P } = E, { x, y, r } = crater(E), left = P(CONE.from, -0.94), right = P(CONE.to, CAMP_BACK);
    ctx.moveTo(left[0], left[1]);
    ctx.bezierCurveTo(x - 0.088 * h, left[1] - 0.014 * h, x - 0.056 * h, y + 0.1 * h, x - r, y);
    ctx.lineTo(x - r * 0.62, y + 0.0035 * h);
    ctx.lineTo(x - r * 0.18, y + 0.0095 * h);
    ctx.lineTo(x + r * 0.2, y + 0.006 * h);
    ctx.lineTo(x + r * 0.6, y + 0.0055 * h);
    ctx.lineTo(x + r, y - 0.002 * h);
    ctx.bezierCurveTo(x + 0.056 * h, y + 0.1 * h, x + 0.086 * h, right[1] - 0.03 * h, right[0], right[1]);
    for (let i = 0; i <= 14; i++) {
        const p = P(CONE.to + (CONE.from - CONE.to) * i / 14, CAMP_BACK - 0.01 * Math.min(1, i / 6) + 0.012 * Math.sin(i * 1.9) - 0.012);
        ctx.lineTo(p[0], p[1]);
    }
    ctx.closePath();
}
const LAVA = [
    { width: 0.0115, from: -0.006, through: [[-0.004, 0.034], [-0.018, 0.064], [-0.013, 0.098], [-0.03, 0.14]] },
    { width: 0.0082, from: 0.011, through: [[0.018, 0.034], [0.015, 0.056], [0.028, 0.088]] },
    { width: 0.0074, from: -0.018, through: [[-0.027, 0.026], [-0.031, 0.05]] },
];
function lavaPath(E, stream) {
    const { x, y } = crater(E);
    return [[x + stream.from * E.h, y + 0.004 * E.h]].concat(stream.through.map(p => [x + p[0] * E.h, y + p[1] * E.h]));
}
function volcanoBody(E) {
    const { ctx, h, P } = E, { x, y, r } = crater(E), foot = P(CONE.u, -1)[1];
    oval(E, x, y, r, r * 0.3, 0, shade("#4c3634"));
    ctx.beginPath();
    coneOutline(E);
    const g = ctx.createLinearGradient(0, y, 0, foot);
    g.addColorStop(0, shade("#624644"));
    g.addColorStop(0.3, shade("#8b6558"));
    g.addColorStop(0.75, shade("#ab8468"));
    g.addColorStop(1, shade("#b8926e"));
    paint(E, g);
    within(E, () => coneOutline(E), () => {
        // Bands of ash and old flows.
        for (const [at, deep, c, alpha] of [[0.045, 0.016, "#4f3a3a", 0.55], [0.1, 0.014, "#c39a7c", 0.4], [0.15, 0.012, "#6f4f48", 0.35]]) {
            const top = [], low = [];
            for (let i = 0; i <= 22; i++) {
                const px = x + (i / 11 - 1) * 0.16 * h, sag = 0.012 * h * Math.pow(i / 11 - 1, 2);
                top.push([px, y + at * h + sag + 0.005 * h * (hash(at * 90 + i) - 0.5)]);
                low.unshift([px, y + (at + deep) * h + sag + (i % 2 ? 0.007 : -0.002) * h * (0.4 + hash(at * 50 + i * 3))]);
            }
            poly(E, top.concat(low), shade(c, 1, alpha), 0);
        }
        // Gullies running down from the rim.
        for (let i = 0; i < 11; i++) {
            const k = (i - 5) / 5, px = x + k * r * 0.92, from = y + h * (0.012 + 0.012 * hash(i)), len = h * (0.035 + 0.07 * hash(i * 5));
            stroke(E, bend([px, from], [px + k * 0.008 * h, from + len * 0.6], [px + k * 0.03 * len / 0.06, from + len]), E.iw * 0.8, shade("#4a3436", 1, 0.75));
        }
        // Boulders that came down with them.
        for (let i = 0; i < 9; i++) {
            const k = hash(i * 3.7) * 2 - 1, down = 0.1 + 0.07 * hash(i * 1.9), s = h * (0.003 + 0.0035 * hash(i * 8.3)), px = x + k * (0.02 + down * 0.42) * h, py = y + down * h;
            smooth(E, [[px - s, py], [px - s * 0.7, py - s * 0.9], [px + s * 0.2, py - s * 1.1], [px + s, py - s * 0.3], [px + s * 0.9, py + s * 0.2]], shade("#7d6058", 0.85 + 0.3 * hash(i)), 0.8);
        }
        // Its lower slopes have gone green.
        const left = P(CONE.from, -0.94)[0] - 0.02 * h, right = P(CONE.to, CAMP_BACK)[0] + 0.02 * h;
        for (const [lift, c] of [[0.013, "#5d9446"], [0, "#79ac52"]]) {
            // (Along its top, the rounded heads of bushes, some higher up than others.)
            ctx.beginPath();
            ctx.moveTo(left, foot);
            const n = 17, at = i => [left + (right - left) * (i + 0.5 * hash(i * 2.9 + lift * 70)) / n,
                                     foot - h * (0.002 + (0.034 + lift) * Math.sin(Math.PI * Math.min(1, i / n)) + 0.009 * hash(i * 5.7 + lift * 90))];
            for (let i = 0; i < n; i++) {
                const a = at(i), b = at(i + 1), swell = Math.abs(b[0] - a[0]) * 0.75;
                if (i === 0) ctx.lineTo(a[0], a[1]);
                ctx.bezierCurveTo(a[0], a[1] - swell, b[0], b[1] - swell, b[0], b[1]);
            }
            ctx.lineTo(right, foot + 0.2 * h);
            ctx.lineTo(left, foot + 0.2 * h);
            ctx.closePath();
            paint(E, shade(c), 0.8);
        }
    });
    ctx.beginPath();
    coneOutline(E);
    paint(E, null);
    // Round little trees at its foot.
    for (const [u, v, s] of [[-0.36, -0.95, 0.011], [-0.3, -0.92, 0.0145], [-0.06, -0.95, 0.012], [0.03, -0.93, 0.0155], [0.1, -0.95, 0.011], [0.4, -0.94, 0.013], [0.5, -0.94, 0.015], [0.72, -0.95, 0.013], [0.82, -0.94, 0.0165], [0.91, -0.95, 0.012]]) {
        const p = P(u, v), q = s * h;
        stroke(E, [[p[0], p[1]], [p[0], p[1] - q * 0.6]], q * 0.3, shade("#6b4d3c"));
        puffs(E, [[p[0] - q * 0.55, p[1] - q * 0.75, q * 0.6], [p[0] + q * 0.55, p[1] - q * 0.75, q * 0.6], [p[0], p[1] - q * 1.35, q * 0.75], [p[0], p[1] - q * 0.6, q * 0.5]], u * 10 % 2 > 0.6 ? "#69a24a" : "#4d8a48");
    }
    for (const [u, s] of [[-0.5, 0.026], [0.2, 0.022], [1.08, 0.026]]) tuft(E, P(u, u > 0.9 ? -0.62 : -0.94), s * h, "#8fae4c", u * 40 + 31);
}
function volcanoFire(E) {
    const { h } = E, { x, y, r } = crater(E);
    // (The lake in its mouth, as far as its lip lets it be seen.)
    smooth(E, [[x - r * 0.74, y - 0.0008 * h], [x - r * 0.3, y - 0.0052 * h], [x + r * 0.4, y - 0.005 * h], [x + r * 0.76, y - 0.0012 * h], [x + r * 0.2, y + 0.0048 * h], [x - r * 0.2, y + 0.0078 * h]], "#ff9a36", 0);
    for (const stream of LAVA) {
        const p = lavaPath(E, stream), w = stream.width * h;
        stroke(E, p, w + 2 * E.iw, INK);
        stroke(E, p, w, "#df4a26");
        stroke(E, p, w * 0.64, "#ff8c2c");
        // (A bright core, where it is wide enough to show.)
        if (stream.width > 0.0078) stroke(E, p, w * 0.24, "#ffe07a");
    }
}
// The room the lava takes up, and its glow after dark, round the mouth and down the cone.
function volcanoFireBox(E) {
    const { x, y } = crater(E), h = E.h;
    return [x - 0.05 * h, y - 0.018 * h, x + 0.05 * h, y + 0.16 * h];
}
function volcanoLampsBox(E) {
    const { x, y } = crater(E), h = E.h;
    return [x - 0.105 * h, y - 0.11 * h, x + 0.105 * h, y + 0.185 * h];
}
function volcanoLamps(E) {
    const { h } = E, { x, y } = crater(E);
    glow(E, x, y - 0.004 * h, 0.1 * h, "#ff8a3a", 0.75);
    for (const stream of LAVA)
        for (const [px, py] of lavaPath(E, stream).slice(1)) glow(E, px, py, stream.width * h * 3.4, "#ff7a30", 0.34);
}

// ---- old ruins ----------------------------------------------------------------------------------

const ARCH = { u: -0.46, v: -1.02, inner: 0.034, outer: 0.0605, legs: 0.084 };
const COLUMNS = [
    { u: 0.1, v: -1.06, tall: 0.118, w: 0.0235, seed: 41 },
    { u: 0.4, v: -1.04, tall: 0.052, w: 0.022, broken: true, seed: 31 },
    { u: 0.84, v: -0.94, tall: 0.142, w: 0.025, seed: 57 },
    { u: 1.0, v: -0.5, tall: 0.02, w: 0.019, broken: true, seed: 63 },
];
// The carvings on the arch, [x, y, r, which way it winds].
function carvings(E) {
    const [x, y] = E.P(ARCH.u, ARCH.v), h = E.h, spring = y - ARCH.legs * h, mid = (ARCH.inner + ARCH.outer) / 2 * h;
    return [[x, spring - (ARCH.inner + ARCH.outer * 1.1) / 2 * h, 0.0082 * h, 1], [x - mid, y - ARCH.legs * 0.62 * h, 0.0068 * h, -1], [x + mid, y - ARCH.legs * 0.62 * h, 0.0068 * h, 1]];
}
function spiral(E, x, y, r, way, width, style) {
    const pts = [];
    for (let i = 0; i <= 28; i++) {
        const a = i * 0.45 * way, q = r * (1 - i / 32);
        pts.push([x + Math.cos(a) * q, y + Math.sin(a) * q]);
    }
    stroke(E, pts, width, style);
}
function column(E, { u, v, tall, w: wide, broken, seed }) {
    const [x, y] = E.P(u, v), w = wide * E.h, c = "#d6c9aa";
    block(E, x - w * 0.8, y - w * 0.3, w * 1.6, w * 0.34, seed + 1);
    block(E, x - w * 0.66, y - w * 0.56, w * 1.32, w * 0.28, seed + 2);
    const foot = y - w * 0.56, top = foot - tall * E.h;
    const crown = broken ? [[-0.5, 0], [-0.24, -0.26], [0.02, 0.06], [0.24, -0.12], [0.5, 0.3]] : [[-0.46, 0], [0.46, 0]];
    const body = () => {
        E.ctx.moveTo(x - w * 0.5, foot);
        for (const p of crown) E.ctx.lineTo(x + p[0] * w, top + p[1] * w);
        E.ctx.lineTo(x + w * 0.5, foot);
        E.ctx.closePath();
    };
    E.ctx.beginPath();
    body();
    paint(E, shade(c));
    within(E, body, () => {
        // Its flutes, and the joints between its drums.
        for (const k of [-0.36, -0.18, 0, 0.18, 0.36]) {
            stroke(E, [[x + k * w, foot], [x + k * w, top + w * 0.1]], w * 0.065, shade(c, 0.76));
            stroke(E, [[x + (k + 0.07) * w, foot], [x + (k + 0.07) * w, top + w * 0.1]], w * 0.035, shade(c, 1.5));
        }
        const drums = Math.max(1, Math.round(tall / 0.034));
        for (let i = 1; i < drums; i++) {
            const at = foot - tall * E.h * i / drums + w * 0.06 * (hash(seed + i) - 0.5);
            stroke(E, [[x - w * 0.5, at], [x, at + w * 0.05], [x + w * 0.5, at]], E.iw, INK);
        }
        poly(E, [[x - w, foot], [x - w, foot - w * 0.5], [x + w, foot - w * 0.25], [x + w, foot]], shade("#8f9a62", 1, 0.35), 0);
    });
    E.ctx.beginPath();
    body();
    paint(E, null);
    if (!broken) {
        block(E, x - w * 0.6, top - w * 0.24, w * 1.2, w * 0.26, seed + 5);
        block(E, x - w * 0.82, top - w * 0.54, w * 1.64, w * 0.31, seed + 6);
        moss(E, x - w * 0.15, top - w * 0.56, w * 1.2, seed);
    }
    moss(E, x + w * 0.25, y, w * 1.2, seed + 3);
}
function ruinsBody(E) {
    const { h, P } = E, [x, y] = P(ARCH.u, ARCH.v), ri = ARCH.inner * h, ro = ARCH.outer * h, up = ARCH.legs * h, spring = y - up, wide = ro - ri;
    for (const c of COLUMNS) column(E, c);
    const at = k => COLUMNS[k], top = k => [P(at(k).u, at(k).v)[0], P(at(k).u, at(k).v)[1] - (at(k).tall + at(k).w * 0.95) * h];
    hanging(E, top(2)[0] + at(2).w * 0.62 * h, top(2)[1], 0.062 * h, 5);
    hanging(E, top(0)[0] - at(0).w * 0.6 * h, top(0)[1], 0.046 * h, 2);
    // A drum fallen from the broken one, lying in the sand.
    const d = P(0.28, -0.95), q = 0.0115 * h;
    poly(E, [[d[0], d[1] - q * 1.7], [d[0] + q * 2.6, d[1] - q * 1.5], [d[0] + q * 2.6, d[1] + q * 0.1], [d[0], d[1] + q * 0.1]], shade("#cabc9b"));
    for (const k of [0.25, 0.6, 0.95]) stroke(E, [[d[0] + q * 0.3, d[1] - q * 1.7 * k], [d[0] + q * 2.5, d[1] - q * 1.6 * k]], E.iw * 0.8, shade("#8f8068"));
    oval(E, d[0], d[1] - q * 0.8, q * 0.55, q * 0.92, 0, shade("#e0d4b6"));
    oval(E, d[0], d[1] - q * 0.8, q * 0.2, q * 0.34, 0, shade("#b5a685"), 0.6);
    // The arch: its two legs, then its wedges, the keystone standing a little proud.
    for (const side of [-1, 1]) {
        const left = side < 0 ? x - ro : x + ri, n = 5;
        for (let i = 0; i < n; i++) {
            const cap = i === n - 1 ? 0.003 * h : 0;
            block(E, left - cap, y - up * (i + 1) / n, wide + 2 * cap, up / n, 7 * i + side * 3 + 20);
        }
        block(E, left - 0.005 * h, y - 0.006 * h, wide + 0.01 * h, 0.012 * h, 60 + side);
    }
    const n = 9, ring = (a, r) => [x + Math.cos(a) * r, spring + Math.sin(a) * r];
    for (let i = 0; i < n; i++) {
        const a = Math.PI * (1 + i / n), b = Math.PI * (1 + (i + 1) / n), m = (a + b) / 2, key = i === 4;
        const out = ro * (key ? 1.15 : 1 + 0.035 * (hash(i) - 0.5)), k = 0.9 + 0.16 * hash(i * 5 + 2);
        poly(E, [ring(a, ri), ring(a, out), ring(m, out * 1.005), ring(b, out), ring(b, ri), ring(m, ri * 1.01)], shade("#cbbd9d", k));
        stroke(E, [ring(a + 0.05, out * 0.955), ring(m, out * 0.96), ring(b - 0.05, out * 0.955)], wide * 0.07, shade("#cbbd9d", k + 0.22, 0.8));
        stroke(E, [ring(a + 0.06, ri * 1.06), ring(m, ri * 1.065), ring(b - 0.06, ri * 1.06)], wide * 0.08, shade("#cbbd9d", 0.7, 0.6));
    }
    for (const [cx, cy, r, way] of carvings(E)) {
        spiral(E, cx, cy + E.iw * 0.8, r, way, E.iw * 1.5, shade("#efe4c8"));
        spiral(E, cx, cy, r, way, E.iw * 1.4, shade("#75675a"));
    }
    moss(E, x - 0.032 * h, spring - ro * 0.83, 0.026 * h, 3);
    moss(E, x + 0.035 * h, spring - ro * 0.8, 0.024 * h, 8);
    moss(E, x + (ri + ro) / 2, y - 0.002 * h, 0.042 * h, 14);
    hanging(E, x - 0.014 * h, spring - ri * 0.9, 0.036 * h, 1);
    hanging(E, x + 0.021 * h, spring - ri * 0.76, 0.028 * h, 4);
    hanging(E, x + 0.0565 * h, spring - ro * 0.28, 0.05 * h, 2);
    hanging(E, x - 0.0565 * h, spring - ro * 0.3, 0.036 * h, 6);
    for (const [u, v, s, seed] of [[-0.72, -0.94, 0.034, 1], [-0.22, -0.94, 0.03, 3], [0.0, -0.95, 0.034, 4], [0.22, -0.96, 0.026, 5], [0.72, -0.95, 0.03, 6]]) fern(E, P(u, v), s * h, "#5c9447", seed);
}
// The room the carvings' light takes up: each one's glow reaches 4.2 of its radius.
function ruinsLampsBox(E) {
    const all = carvings(E), reach = Math.max(...all.map(c => c[2])) * 4.4;
    return [Math.min(...all.map(c => c[0])) - reach, Math.min(...all.map(c => c[1])) - reach,
            Math.max(...all.map(c => c[0])) + reach, Math.max(...all.map(c => c[1])) + reach];
}
function ruinsLamps(E) {
    for (const [x, y, r, way] of carvings(E)) {
        glow(E, x, y, r * 4.2, "#5cf2d2", 0.5);
        spiral(E, x, y, r, way, E.iw * 2.6, "rgba(92,242,210,0.45)");
        spiral(E, x, y, r, way, E.iw * 1.3, "#d4fff2");
    }
}

// ---- a bamboo grove -----------------------------------------------------------------------------

// The canes, [u, how tall, its lean]: those behind, then those in front.
const CANES = [
    [[-0.66, 0.15, -0.16], [-0.56, 0.2, -0.08], [-0.46, 0.235, 0], [-0.37, 0.19, 0.05], [-0.28, 0.15, 0.1], [0.1, 0.15, 0.06], [0.19, 0.175, 0.1], [0.29, 0.135, 0.16], [0.72, 0.17, 0.04], [0.8, 0.195, 0.1], [0.9, 0.14, 0.2]],
    [[-0.61, 0.175, -0.18], [-0.51, 0.215, -0.04], [-0.42, 0.165, 0.06], [0.14, 0.13, 0.02], [0.23, 0.15, 0.12], [0.76, 0.15, 0], [0.85, 0.165, 0.16]],
];
const STONE_LAMP = { u: -0.33, v: -0.9, size: 0.068 };
function cane(E, [u, tall, lean], v, width, c, seed, behind) {
    const { h } = E, [x, y] = E.P(u, v), t = tall * h, w = width * h, n = Math.round(tall / 0.021), steps = 30;
    const line = bend([x, y], [x + lean * t * 0.15, y - t * 0.6], [x + lean * t, y - t], steps), wide = i => w * (1 - 0.4 * i / steps);
    const edge = side => line.map((p, i) => beside(line.slice(Math.max(0, i - 1), i + 2), side * wide(i) / 2)[Math.min(i, 1)]);
    poly(E, edge(1).concat(edge(-1).reverse()), shade(c));
    stroke(E, beside(line, w * 0.14), w * 0.17, shade(c, 1.42));
    stroke(E, beside(line, -w * 0.2), w * 0.14, shade(c, 0.78));
    const joint = i => line[Math.min(steps, Math.round(i / n * steps))];
    for (let i = 1; i < n; i++) {
        const p = joint(i), k = w * (1 - 0.4 * i / n) * 0.6;
        stroke(E, [[p[0] - k, p[1]], [p[0] + k, p[1]]], E.iw * 2.3, INK);
        stroke(E, [[p[0] - k * 0.8, p[1] - E.iw * 1.3], [p[0] + k * 0.8, p[1] - E.iw * 1.3]], E.iw, shade(c, 1.5));
    }
    // Sprays of leaves, from its upper joints and its tip, nodding.
    for (let i = Math.round(n * 0.42); i <= n; i++) {
        const p = joint(i), side = (i + seed) % 2 ? 1 : -1, r = h * (0.016 + 0.012 * hash(seed + i));
        const from = i === n ? p : [p[0] + side * r, p[1] - r * 0.4];
        if (i < n) stroke(E, bend(p, [p[0] + side * r * 0.5, p[1] - r * 0.5], from, 4), E.iw * 1.4, shade("#51683a"));
        for (const j of [4, 0, 3, 1, 2]) {
            const out = i === n ? -Math.PI / 2 + (j - 2) * 0.62 : (side > 0 ? 0 : Math.PI) + side * (-0.55 + j * 0.44);
            leaf(E, from[0], from[1], out, h * (0.02 + 0.011 * hash(seed * 3 + i + j)), shade(behind ? "#467a48" : j % 2 ? "#6dab4c" : "#8ec45a", 0.94 + 0.12 * hash(seed + j)), 0.13);
        }
    }
}
// The stone lantern's foot, and the middle of its window.
function lantern(E) {
    const [x, y] = E.P(STONE_LAMP.u, STONE_LAMP.v), s = STONE_LAMP.size * E.h;
    return { x, y, s, window: [x, y - s * 0.63], w: s * 0.11, t: s * 0.085 };
}
function bambooBody(E) {
    const { h, P } = E;
    CANES[0].forEach((c, i) => cane(E, c, -1.12, 0.0082, "#5f8c48", i * 3 + 1, true));
    CANES[1].forEach((c, i) => cane(E, c, -0.99, 0.0105, i % 2 ? "#abc050" : "#8fb552", i * 5 + 2, false));
    // New shoots coming up, and stones in the moss.
    for (const [u, v, s] of [[-0.69, -0.9, 0.018], [0.06, -0.95, 0.022], [0.34, -0.95, 0.016], [0.67, -0.94, 0.02], [1.07, -0.6, 0.016]]) {
        const [x, y] = P(u, v), q = s * h;
        poly(E, bend([x - q * 0.22, y], [x - q * 0.2, y - q * 0.6], [x, y - q], 6).concat(bend([x, y - q], [x + q * 0.2, y - q * 0.6], [x + q * 0.22, y], 6)), shade("#a98a55"));
        for (const k of [0.25, 0.5]) stroke(E, [[x - q * 0.2 * (1 - k * 0.5), y - q * k], [x, y - q * (k + 0.16)], [x + q * 0.2 * (1 - k * 0.5), y - q * k]], E.iw * 0.8, shade("#6b5233"));
    }
    for (const [u, v, s, seed] of [[-0.1, -0.94, 0.02, 2], [-0.03, -0.93, 0.013, 5], [0.44, -0.93, 0.018, 8]]) {
        const [x, y] = P(u, v), q = s * h;
        smooth(E, [[x - q, y], [x - q * 0.85, y - q * 0.6], [x - q * 0.1, y - q * 0.95], [x + q * 0.7, y - q * 0.75], [x + q, y], [x, y + q * 0.14]], shade("#a3a59a"));
        moss(E, x - q * 0.1, y - q * 0.72, q * 1.2, seed);
    }
    for (const [u, s, seed] of [[0.02, 0.028, 4], [0.5, 0.028, 7], [1.1, 0.026, 9]]) fern(E, P(u, u > 0.9 ? -0.5 : -0.93), s * h, "#5f9b4c", seed);
    // The lantern: a foot, a post, a shelf, the light's house and its spreading roof.
    const { x, y, s, window, w, t } = lantern(E), c = "#adaea5";
    const slab = (low, wide, deep, seed) => block(E, x - wide * s / 2, y - (low + deep) * s, wide * s, deep * s, seed, c);
    slab(-0.02, 0.58, 0.12, 1);
    slab(0.1, 0.2, 0.32, 2);
    slab(0.42, 0.52, 0.09, 3);
    slab(0.51, 0.38, 0.24, 5);
    poly(E, [[window[0] - w, window[1] - t], [window[0] + w, window[1] - t], [window[0] + w, window[1] + t], [window[0] - w, window[1] + t]], shade("#574f47"), 0.8);
    poly(E, bend([x - s * 0.46, y - s * 0.7], [x - s * 0.2, y - s * 0.78], [x - s * 0.08, y - s * 0.95]).concat(bend([x + s * 0.08, y - s * 0.95], [x + s * 0.2, y - s * 0.78], [x + s * 0.46, y - s * 0.7])), shade(c, 0.94));
    stroke(E, [[x - s * 0.34, y - s * 0.725], [x, y - s * 0.735], [x + s * 0.34, y - s * 0.725]], s * 0.022, shade(c, 0.66));
    oval(E, x, y - s * 1.0, s * 0.07, s * 0.095, 0, shade(c));
    moss(E, x + s * 0.2, y - s * 0.8, s * 0.26, 3);
    moss(E, x - s * 0.1, y + s * 0.01, s * 0.5, 6);
}
// The room the stone lantern's light takes up: its glow reaches 2.1 of the lantern's size.
function bambooLampsBox(E) {
    const { window: [x, y], s } = lantern(E);
    return [x - 2.2 * s, y - 2.2 * s, x + 2.2 * s, y + 2.2 * s];
}
function bambooLamps(E) {
    const { window: [x, y], s, w, t } = lantern(E);
    glow(E, x, y, s * 2.1, "#ffc05a", 0.62);
    poly(E, [[x - w, y - t], [x + w, y - t], [x + w, y + t], [x - w, y + t]], "#ffdc86", 0.8);
    stroke(E, [[x, y - t], [x, y + t]], E.iw, INK);
}

// ---- an old lighthouse --------------------------------------------------------------------------

const TOWER = { u: -0.5, v: -1.0, tall: 0.212, foot: 0.031, head: 0.0195, tilt: -0.035, lamp: 0.026, floor: 0.006 };
// The middle of its lamp.
function lampAt(E) {
    const [x, y] = E.P(TOWER.u, TOWER.v), up = (TOWER.tall + TOWER.floor + TOWER.lamp * 0.5) * E.h;
    return { x: x + Math.sin(TOWER.tilt) * up, y: y - Math.cos(TOWER.tilt) * up };
}
// Draws with its foot at the origin and its own (crooked) upright upright.
function onTower(E, draw) {
    const [x, y] = E.P(TOWER.u, TOWER.v);
    E.ctx.save();
    E.ctx.translate(x, y);
    E.ctx.rotate(TOWER.tilt);
    draw(f => (TOWER.foot + (TOWER.head - TOWER.foot) * Math.pow(f, 0.8)) * E.h, f => -TOWER.tall * E.h * f);
    E.ctx.restore();
}
// Its windows, as paths: [how far up, how far across].
const WINDOWS = [[0.43, -0.12], [0.77, 0.1]];
function windowPath(E, [f, dx], up) {
    const w = TOWER.foot * E.h, x = dx * w, y = up(f), r = w * 0.16;
    E.ctx.beginPath();
    E.ctx.moveTo(x - r, y + r * 1.5);
    E.ctx.lineTo(x - r, y);
    E.ctx.quadraticCurveTo(x, y - r * 1.7, x + r, y);
    E.ctx.lineTo(x + r, y + r * 1.5);
    E.ctx.closePath();
}
function lighthouseBody(E) {
    const { ctx, h, P } = E, w = TOWER.foot * h, head = TOWER.head * h;
    onTower(E, (wide, up) => {
        const body = () => {
            ctx.moveTo(-w * 1.06, 0);
            for (let i = 0; i <= 12; i++) ctx.lineTo(-wide(i / 12), up(i / 12));
            for (let i = 12; i >= 0; i--) ctx.lineTo(wide(i / 12), up(i / 12));
            ctx.lineTo(w * 1.06, 0);
            ctx.quadraticCurveTo(0, w * 0.28, -w * 1.06, 0);
            ctx.closePath();
        };
        ctx.beginPath();
        body();
        paint(E, shade("#f1e7d0"));
        within(E, body, () => {
            for (const [a, b] of [[0.14, 0.34], [0.52, 0.7], [0.88, 1.02]]) {
                const low = wide(a) * 1.1, top = wide(b) * 1.1, sag = w * 0.22;
                ctx.beginPath();
                ctx.moveTo(-low, up(a));
                ctx.quadraticCurveTo(0, up(a) + sag, low, up(a));
                ctx.lineTo(top, up(b));
                ctx.quadraticCurveTo(0, up(b) + sag, -top, up(b));
                ctx.closePath();
                paint(E, shade("#2f8d93"), 0.7);
            }
            // Streaks of rust and rain down its paint.
            for (let i = 0; i < 16; i++) {
                const f = 0.12 + 0.86 * hash(i * 2.3), x = (hash(i * 4.1) * 2 - 1) * wide(f) * 0.9, len = h * (0.006 + 0.018 * hash(i * 6.7));
                stroke(E, [[x, up(f)], [x + E.iw * 0.4, up(f) + len]], E.iw * (0.7 + hash(i)), i % 3 ? shade("#4a5a5c", 1, 0.2) : shade("#a3663e", 1, 0.4));
            }
            // Plaster gone, with the bricks showing.
            for (const [x, f, r, seed] of [[0.42, 0.42, 0.34, 1], [-0.42, 0.8, 0.24, 2], [-0.6, 0.1, 0.36, 3], [0.3, 0.94, 0.16, 4]]) {
                const cx = x * w, cy = up(f), q = r * w, patch = [];
                for (let i = 0; i < 9; i++) {
                    const a = i / 9 * TAU, k = q * (0.75 + 0.5 * hash(seed * 5 + i));
                    patch.push([cx + Math.cos(a) * k, cy + Math.sin(a) * k * 1.1]);
                }
                smooth(E, patch, shade("#b7714f"), 0.8);
                within(E, () => trace(ctx, patch, true), () => {
                    for (let k = -3; k <= 3; k++) {
                        const row = cy + k * w * 0.085;
                        stroke(E, [[cx - q * 1.4, row], [cx + q * 1.4, row]], E.iw * 0.6, shade("#6e4030"));
                        for (let j = -3; j <= 3; j++) {
                            const at = cx + (j + (k % 2 ? 0.5 : 0)) * w * 0.17;
                            stroke(E, [[at, row], [at, row + w * 0.085]], E.iw * 0.6, shade("#6e4030"));
                        }
                    }
                });
            }
        });
        ctx.beginPath();
        body();
        paint(E, null);
        stroke(E, [[w * 0.12, up(0.66)], [w * 0.22, up(0.62)], [w * 0.1, up(0.58)], [w * 0.2, up(0.53)]], E.iw * 0.8, INK);
        for (const at of WINDOWS) {
            windowPath(E, at, up);
            paint(E, shade("#35506a"));
        }
        // Its door, long shut, and an old life ring hung by it.
        const r = w * 0.3;
        ctx.beginPath();
        ctx.moveTo(-r, w * 0.12);
        ctx.lineTo(-r, -r * 1.9);
        ctx.quadraticCurveTo(0, -r * 3.3, r, -r * 1.9);
        ctx.lineTo(r, w * 0.12);
        ctx.closePath();
        paint(E, shade("#7c543a"));
        for (const k of [-0.4, 0, 0.4]) stroke(E, [[k * r, -r * 2.2], [k * r, w * 0.1]], E.iw * 0.7, shade("#4d3325"));
        stroke(E, [[-r * 1.1, -r * 1.5], [r * 1.1, -r * 0.5]], w * 0.09 + 2 * E.iw, INK);
        stroke(E, [[-r * 1.1, -r * 1.5], [r * 1.1, -r * 0.5]], w * 0.09, shade("#a27a52"));
        const ring = [w * 0.66, up(0.12)], q = w * 0.17;
        oval(E, ring[0], ring[1], q, q * 1.1, 0, shade("#ea7a45"));
        for (const a of [0.8, 2.37, 3.94, 5.5]) stroke(E, [[ring[0] + Math.cos(a) * q * 0.5, ring[1] + Math.sin(a) * q * 0.55], [ring[0] + Math.cos(a) * q * 0.95, ring[1] + Math.sin(a) * q * 1.05]], q * 0.3, shade("#f6eddb"));
        oval(E, ring[0], ring[1], q * 0.45, q * 0.5, 0, shade("#e4dac2"), 0.8);
        // The gallery round its lamp, with a rail; the lamp room; its roof and lightning rod.
        const top = up(1), floor = top - TOWER.floor * h, out = head * 1.55, rail = 0.013 * h, half = head * 0.78, room = TOWER.lamp * h, eaves = floor - room;
        poly(E, [[-head, top], [-out, floor], [out, floor], [head, top]], shade("#566676"));
        poly(E, [[-half, floor], [-half, eaves], [half, eaves], [half, floor]], shade("#c5e4e4"));
        oval(E, 0, floor - room * 0.5, half * 0.36, room * 0.32, 0, shade("#f2d488"), 0.8);
        poly(E, [[-half * 0.9, floor - room * 0.15], [-half * 0.9, eaves + room * 0.1], [-half * 0.62, eaves + room * 0.1], [-half * 0.8, floor - room * 0.15]], shade("#ffffff", 1, 0.7), 0);
        for (const k of [-0.5, 0.5]) stroke(E, [[k * half, floor], [k * half, eaves]], E.iw, INK);
        for (let i = 0; i <= 6; i++) stroke(E, [[out * (i / 3 - 1), floor], [out * (i / 3 - 1), floor - rail * (i === 4 ? 0.8 : 1)]], E.iw, INK);
        stroke(E, [[-out, floor - rail], [out * 0.28, floor - rail], [out * 0.36, floor - rail * 0.8], [out, floor - rail]], E.iw * 1.5, INK);
        stroke(E, [[-out, floor - rail * 0.5], [out, floor - rail * 0.5]], E.iw * 0.8, INK);
        ctx.beginPath();
        ctx.moveTo(-half * 1.3, eaves);
        ctx.quadraticCurveTo(-half, eaves - 0.02 * h, 0, eaves - 0.027 * h);
        ctx.quadraticCurveTo(half, eaves - 0.02 * h, half * 1.3, eaves);
        ctx.closePath();
        paint(E, shade("#d4653f"));
        for (const k of [-0.55, 0, 0.55]) stroke(E, bend([k * half * 1.3, eaves], [k * half * 1.1, eaves - 0.016 * h], [0, eaves - 0.027 * h], 6), E.iw * 0.7, shade("#8e3f2a"));
        stroke(E, [[0, eaves - 0.027 * h], [0.0015 * h, eaves - 0.047 * h]], E.iw * 1.6, INK);
        oval(E, 0, eaves - 0.0285 * h, 0.0035 * h, 0.0035 * h, 0, shade("#e3bd5c"));
    });
    // Ivy climbing it, and what it is built on.
    const [x, y] = P(TOWER.u, TOWER.v), stem = [];
    for (let i = 0; i <= 12; i++) stem.push([x + w * (0.98 - 0.052 * i + 0.1 * Math.sin(i * 0.9)), y - 0.0075 * h * i]);
    stroke(E, stem, E.iw * 1.8, shade("#4d4a32"));
    for (let i = 0; i < 46; i++) {
        const f = Math.pow(hash(i * 1.7), 1.25), p = stem[Math.round(f * 12)], spread = h * 0.0075 * (1 - 0.5 * f);
        leaf(E, p[0] + (hash(i * 3.3) * 2 - 1.1) * spread, p[1] + (hash(i * 5.9) - 0.5) * 0.009 * h, hash(i * 7.1) * TAU, h * (0.0052 + 0.0022 * hash(i * 2.9)), shade(["#4e8a42", "#62a04a", "#82b858"][i % 3]), 0.34);
    }
    for (const [u, v, s, seed] of [[-0.64, -0.95, 0.018, 1], [-0.33, -0.95, 0.021, 2], [-0.27, -0.9, 0.013, 3], [-0.4, -0.9, 0.012, 4]]) {
        const p = P(u, v), q = s * h;
        smooth(E, [[p[0] - q * 0.6, p[1]], [p[0] - q * 0.5, p[1] - q * 0.42], [p[0] - q * 0.05, p[1] - q * 0.62], [p[0] + q * 0.45, p[1] - q * 0.46], [p[0] + q * 0.6, p[1]], [p[0], p[1] + q * 0.1]], shade("#aaa79d", 0.92 + 0.12 * hash(seed)));
        stroke(E, [[p[0] - q * 0.3, p[1] - q * 0.4], [p[0] + q * 0.2, p[1] - q * 0.46]], q * 0.07, shade("#d3d0c5"));
    }
    for (const [u, v, s] of [[-0.57, -0.88, 0.028], [-0.12, -0.96, 0.026], [0.0, -0.97, 0.034], [0.09, -0.96, 0.026], [0.2, -0.97, 0.03], [0.52, -0.95, 0.026], [1.07, -0.62, 0.022], [1.11, -0.5, 0.018]]) tuft(E, P(u, v), s * h, "#8fb160", u * 40 + 3);
}
// The room the lamp's glow and the lit windows down the tower take up.
function lighthouseLampsBox(E) {
    const lamp = lampAt(E), foot = E.P(TOWER.u, TOWER.v), h = E.h;
    return [lamp.x - 0.09 * h, lamp.y - 0.09 * h, lamp.x + 0.09 * h, foot[1] - 0.05 * h];
}
function lighthouseLamps(E) {
    const { ctx, h } = E, lamp = lampAt(E), head = TOWER.head * h, half = head * 0.78, room = TOWER.lamp * h;
    glow(E, lamp.x, lamp.y, 0.085 * h, "#ffe08a", 0.7);
    onTower(E, (wide, up) => {
        const floor = up(1) - TOWER.floor * h, eaves = floor - room;
        poly(E, [[-half, floor], [-half, eaves], [half, eaves], [half, floor]], "#ffe9a0");
        oval(E, 0, floor - room * 0.5, half * 0.42, room * 0.36, 0, "#fffbe0", 0.7);
        for (const k of [-0.5, 0.5]) stroke(E, [[k * half, floor], [k * half, eaves]], E.iw, INK);
        // (Its rail, dark against the light.)
        for (let i = 2; i <= 4; i++) stroke(E, [[head * 1.55 * (i / 3 - 1), floor], [head * 1.55 * (i / 3 - 1), floor - 0.0115 * h]], E.iw, INK);
        stroke(E, [[-half, floor - 0.013 * h], [head * 0.43, floor - 0.013 * h], [half, floor - 0.0118 * h]], E.iw * 1.5, INK);
        for (const at of WINDOWS) {
            windowPath(E, at, up);
            paint(E, "#ffce70");
            glow(E, at[1] * TOWER.foot * h, up(at[0]), 0.02 * h, "#ffce70", 0.4);
        }
    });
    ctx.globalAlpha = 1;
}

// ---- their outlines, for their shadows ----------------------------------------------------------

// A face from its outline's corners [across, up] in h, standing at (u, v).
const face = (u, v, corners) => corners.map(([x, up]) => ({ u: u + x / UNIT, v, up: up / UNIT }));
// Something upright that narrows from `foot` to `head` (half widths) and leans.
const upright = (u, v, tall, foot, head, lean = 0) => face(u, v, [[-foot, 0], [lean * tall - head, tall], [lean * tall + head, tall], [foot, 0]]);

function archFaces() {
    const { u, v, inner, outer, legs } = ARCH, mid = (inner + outer) / 2, half = (outer - inner) / 2, out = [];
    for (const side of [-1, 1]) out.push(face(u, v, [[side * mid - half, 0], [side * mid - half, legs], [side * mid + half, legs], [side * mid + half, 0]]));
    for (let i = 0; i < 6; i++) {
        const at = (k, r) => [Math.cos(Math.PI * k / 6) * r, legs + Math.sin(Math.PI * k / 6) * r];
        out.push(face(u, v, [at(i, inner), at(i, outer), at(i + 1, outer), at(i + 1, inner)]));
    }
    return out;
}
function caneFaces() {
    const out = [];
    CANES[1].forEach(([u, tall, lean], i) => {
        out.push(upright(u, -0.99, tall, 0.0055, 0.0035, lean));
        // (Its leaves, as a few ragged patches.)
        for (let j = 0; j < 4; j++) {
            const up = tall * (0.5 + 0.15 * j), x = lean * up * 0.8 + (j % 2 ? 1 : -1) * 0.012, r = 0.013 + 0.006 * hash(i * 5 + j);
            out.push(face(u, -0.99, [[x - r, up], [x, up + r * 0.6], [x + r, up + r * 0.1], [x + r * 0.2, up - r * 0.7]]));
        }
    });
    return out;
}

// ---- the lot ------------------------------------------------------------------------------------

export const LANDMARKS = {
    volcano: {
        area: [-0.16, -0.43, 0.27, 0.03], reach: 0.034, body: volcanoBody, fire: volcanoFire, lamps: volcanoLamps, crater, pulse: 0.25, feet: [],
        fireBox: volcanoFireBox, lampsBox: volcanoLampsBox,
        // (Half its height: in full, its shadow would cover the whole camp.)
        faces: [upright(CONE.u, -1, CONE.tall * 0.5, (CONE.to - CONE.from) / 2 * UNIT * 0.86, CONE.rim * 1.4)],
    },
    ruins: {
        area: [-0.21, -0.32, 0.27, 0.03], reach: 0.0075, body: ruinsBody, lamps: ruinsLamps, lampsBox: ruinsLampsBox, pulse: 0.45,
        feet: COLUMNS.map(c => [c.u, c.v, c.w]).concat([-1, 1].map(k => [ARCH.u + k * (ARCH.inner + ARCH.outer) / 2 / UNIT, ARCH.v, 0.02])),
        faces: archFaces().concat(COLUMNS.map(c => upright(c.u, c.v, c.tall + c.w * 0.9, c.w * 0.55, c.w * 0.5))),
    },
    bamboo: {
        area: [-0.27, -0.42, 0.31, 0.05], reach: 0.004, sway: 0.005, body: bambooBody, lamps: bambooLamps, lampsBox: bambooLampsBox, pulse: 0.15,
        feet: [[STONE_LAMP.u, STONE_LAMP.v, 0.02]],
        faces: caneFaces().concat([upright(STONE_LAMP.u, STONE_LAMP.v, STONE_LAMP.size, STONE_LAMP.size * 0.16, STONE_LAMP.size * 0.2)]),
    },
    lighthouse: {
        area: [-0.25, -0.47, 0.26, 0.03], reach: 0.012, body: lighthouseBody, lamps: lighthouseLamps, lampsBox: lighthouseLampsBox, lamp: lampAt,
        feet: [[TOWER.u, TOWER.v, 0.034]],
        faces: [upright(TOWER.u, TOWER.v, TOWER.tall + 0.04, TOWER.foot, TOWER.head, TOWER.tilt)],
    },
};
