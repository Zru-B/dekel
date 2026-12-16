// Drawing in the sand with a stick: SOS in three big letters, or for fun a heart, a star or a
// fish, lying on the front beach, as paths in island coordinates (choreography.mjs). Shared by
// the brain (he walks each stroke dragging a stick) and the looks (which draw the groove the
// stick leaves). The figures are deep as well as wide, so seen across the beach they come out
// squashed, as drawing on the ground does.

export const LETTER_W = 0.2;
export const LETTER_D = 0.72;
export const GAP = 0.07;
export const TOP = 0.18;
// Screen height of a step in v compared with one in u (the look is close to this); used to
// measure distance along a path as it looks, so his feet keep pace with the ground.
export const VU = 0.14;

function arc(cx, cy, rx, ry, from, to, n) {
    const pts = [];
    for (let i = 0; i <= n; i++) {
        const a = (from + (to - from) * i / n) * Math.PI / 180;
        pts.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]);
    }
    return pts;
}

// Unit-box shapes: x across 0..1, y from the back row (0) to the front row (1).
const S = [...arc(0.5, 0.27, 0.4, 0.23, -25, -270, 16), ...arc(0.5, 0.73, 0.4, 0.23, -90, 155, 16).slice(1)];
const O = arc(0.5, 0.5, 0.44, 0.48, -90, -455, 28);
const HEART = [...arc(0.27, 0.27, 0.23, 0.22, 0, -215, 14), [0.5, 0.95],
               ...arc(0.73, 0.27, 0.23, 0.22, 35, -180, 14)];
const STAR = Array.from({ length: 6 }, (_, i) => {
    const a = (-90 + i * 144) * Math.PI / 180;
    return [0.5 + 0.48 * Math.cos(a), 0.55 + 0.45 * Math.sin(a)];
});
const FISH = [...arc(0.62, 0.5, 0.33, 0.32, 0, -180, 14), [0.05, 0.2], [0.05, 0.8],
              ...arc(0.62, 0.5, 0.33, 0.32, 180, 0, 14)];
// What can be drawn: the strokes (in unit boxes) and how wide each is, in island units.
const FIGURES = {
    sos: { shapes: [S, O, S], width: LETTER_W },
    heart: { shapes: [HEART], width: 0.32 },
    star: { shapes: [STAR], width: 0.32 },
    fish: { shapes: [FISH], width: 0.36 },
};
export const DOODLES = ["heart", "star", "fish"];

// Distance between two island points as it looks (see VU).
export function seen(a, b) {
    return Math.hypot(b.u - a.u, (b.v - a.v) * VU);
}

const layouts = new Map();

// The strokes of a figure ("sos", or a doodle) starting at `left` (the u of its left edge):
// each { points: [{u, v}], at: [distance along the ground], seenAt: [distance as it looks],
// length }. He walks them at an even pace over the ground, so the foreshortened parts look
// slower.
export function figure(kind, left) {
    const key = kind + left.toFixed(5);
    let letters = layouts.get(key);
    if (letters) return letters;
    const fig = FIGURES[kind] || FIGURES.sos;
    letters = fig.shapes.map((shape, i) => {
        const x0 = left + i * (fig.width + GAP);
        const points = shape.map(([x, y]) => ({ u: x0 + x * fig.width, v: TOP + y * LETTER_D }));
        const at = [0], seenAt = [0];
        for (let j = 1; j < points.length; j++) {
            at.push(at[j - 1] + Math.hypot(points[j].u - points[j - 1].u, points[j].v - points[j - 1].v));
            seenAt.push(seenAt[j - 1] + seen(points[j - 1], points[j]));
        }
        return { points, at, seenAt, length: at[at.length - 1] };
    });
    if (layouts.size > 16) layouts.delete(layouts.keys().next().value);
    layouts.set(key, letters);
    return letters;
}

export function sosLetters(left) { return figure("sos", left); }

// The point `s` (ground distance) along a letter, the direction it runs there, and how far
// along it is as it looks (`seen`).
export function along(letter, s) {
    const { points, at, seenAt } = letter;
    const x = Math.max(0, Math.min(letter.length, s));
    let j = 1;
    while (j < at.length - 1 && at[j] < x) j++;
    const a = points[j - 1], b = points[j];
    const f = at[j] > at[j - 1] ? (x - at[j - 1]) / (at[j] - at[j - 1]) : 0;
    return { u: a.u + (b.u - a.u) * f, v: a.v + (b.v - a.v) * f, du: b.u - a.u, dv: b.v - a.v,
             seen: seenAt[j - 1] + (seenAt[j] - seenAt[j - 1]) * f };
}

// The groove so far: the points of a letter up to `s` (ground distance), ending exactly there.
export function trail(letter, s) {
    if (s <= 0) return [];
    const out = [];
    for (let j = 0; j < letter.points.length && letter.at[j] < s; j++) out.push(letter.points[j]);
    const end = along(letter, s);
    out.push({ u: end.u, v: end.v });
    return out;
}

// The big wave that washes SOS away: how far up the beach the water has run (0 at the
// waterline, 1 at full reach) at `w` seconds into the wave, and how wet the sand still is.
export const WAVE = { runUp: 1.5, turn: 0.5, back: 2.2, dry: 5 };

export function swash(w) {
    const { runUp, turn, back, dry } = WAVE;
    if (w < 0) return { reach: 0, wet: 0, foam: 0 };
    if (w < runUp) {
        const x = w / runUp;
        return { reach: 1 - (1 - x) * (1 - x), wet: 0, foam: 1 };
    }
    if (w < runUp + turn) return { reach: 1, wet: 0, foam: 1 - 0.3 * (w - runUp) / turn };
    if (w < runUp + turn + back) {
        const x = (w - runUp - turn) / back;
        return { reach: 1 - x * x, wet: 1, foam: 0.7 * (1 - x) };
    }
    const x = (w - runUp - turn - back) / dry;
    return { reach: 0, wet: Math.max(0, 1 - x), foam: 0 };
}
