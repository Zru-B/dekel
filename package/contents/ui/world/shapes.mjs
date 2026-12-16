// SVG path builders for the look's vector shapes. Each returns a path string in local
// coordinates.

export function hash(n) {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
}

function f(v) {
    return Math.round(v * 100) / 100;
}

// The lit part of a moon of radius r centred on the origin; phase 0 new, 0.5 full. A waxing moon
// is lit on the right seen from the north (facing south) and on the left seen from the south.
export function moonPath(r, phase, south = false) {
    const k = Math.cos(2 * Math.PI * phase);
    const rx = Math.abs(k) * r;
    const waxing = (phase < 0.5) !== south;
    const outerSweep = waxing ? 1 : 0;
    const innerSweep = (waxing ? k > 0 : k < 0) ? 0 : 1;
    return `M 0 ${f(-r)} A ${f(r)} ${f(r)} 0 0 ${outerSweep} 0 ${f(r)} A ${f(rx)} ${f(r)} 0 0 ${innerSweep} 0 ${f(-r)} Z`;
}

// A circle as four cubic curves.
export function circlePath(cx, cy, r) {
    const k = 0.5523 * r;
    return `M ${f(cx + r)} ${f(cy)} C ${f(cx + r)} ${f(cy + k)} ${f(cx + k)} ${f(cy + r)} ${f(cx)} ${f(cy + r)} `
         + `C ${f(cx - k)} ${f(cy + r)} ${f(cx - r)} ${f(cy + k)} ${f(cx - r)} ${f(cy)} `
         + `C ${f(cx - r)} ${f(cy - k)} ${f(cx - k)} ${f(cy - r)} ${f(cx)} ${f(cy - r)} `
         + `C ${f(cx + k)} ${f(cy - r)} ${f(cx + r)} ${f(cy - k)} ${f(cx + r)} ${f(cy)} Z`;
}

// A flat-bottomed cumulus of width w and height h, as separate pieces: a pill-shaped base and
// overlapping round puffs, each puff inside the base's width. Draw every piece as its own
// opaque shape in the same colour; the stack reads as one cloud. (Putting them in one path and
// relying on the fill rule to merge overlaps leaves holes with Qt's curve renderer.) The caller
// clips at y = 0 to flatten the bottom.
export function cloudParts(w, h, seed) {
    const baseR = h * 0.32;
    const parts = [
        `M ${f(baseR)} 0 L ${f(w - baseR)} 0 `
        + `C ${f(w - baseR + 0.5523 * baseR)} 0 ${f(w)} ${f(-baseR + 0.5523 * baseR)} ${f(w)} ${f(-baseR)} `
        + `C ${f(w)} ${f(-baseR - 0.5523 * baseR)} ${f(w - baseR + 0.5523 * baseR)} ${f(-2 * baseR)} ${f(w - baseR)} ${f(-2 * baseR)} `
        + `L ${f(baseR)} ${f(-2 * baseR)} `
        + `C ${f(baseR - 0.5523 * baseR)} ${f(-2 * baseR)} 0 ${f(-baseR - 0.5523 * baseR)} 0 ${f(-baseR)} `
        + `C 0 ${f(-baseR + 0.5523 * baseR)} ${f(baseR - 0.5523 * baseR)} 0 ${f(baseR)} 0 Z`,
    ];
    const puffs = 3 + Math.floor(hash(seed) * 2);
    for (let i = 0; i < puffs; i++) {
        const u = (i + 0.5) / puffs;
        const centre = 1 - Math.abs(u - 0.45) * 1.5;
        const r = Math.min(w * 0.24, h * (0.34 + 0.34 * centre) * (0.85 + 0.3 * hash(seed + i * 5.3)));
        const lo = baseR + r * 0.55, hi = w - baseR - r * 0.55;
        const cx = Math.max(lo, Math.min(hi, w * (0.12 + 0.76 * u) + (hash(seed + i * 2.9) - 0.5) * w * 0.06));
        parts.push(circlePath(cx, -r * 0.82, r));
    }
    return parts;
}

// The island's sand: an asymmetric mound of width w and height h, peak left of centre,
// base on y = 0.
export function islandPath(w, h) {
    const l = -w / 2, r = w / 2;
    return `M ${f(l)} 0 C ${f(l + w * 0.08)} ${f(-h * 0.55)} ${f(l + w * 0.25)} ${f(-h)} ${f(l + w * 0.45)} ${f(-h)} `
         + `C ${f(l + w * 0.62)} ${f(-h)} ${f(l + w * 0.7)} ${f(-h * 0.62)} ${f(l + w * 0.8)} ${f(-h * 0.5)} `
         + `C ${f(l + w * 0.9)} ${f(-h * 0.4)} ${f(r - w * 0.02)} ${f(-h * 0.2)} ${f(r)} 0 Z`;
}

// The same mound seen from a little above, as it is drawn: its foot not a straight line but
// the front shore, an arc `a` island heights deep (the lower half of an ellipse).
export function islandRoundPath(w, h, a) {
    return islandPath(w, h).replace(/ Z$/, "") + ` A ${f(w / 2)} ${f(a * h)} 0 0 1 ${f(-w / 2)} 0 Z`;
}

// A four-point sparkle of radius r.
export function sparklePath(r) {
    const s = r * 0.18;
    return `M 0 ${f(-r)} Q ${f(s)} ${f(-s)} ${f(r)} 0 Q ${f(s)} ${f(s)} 0 ${f(r)} Q ${f(-s)} ${f(s)} ${f(-r)} 0 Q ${f(-s)} ${f(-s)} 0 ${f(-r)} Z`;
}

// Height of islandPath's top edge at x (negative is up), so things can stand on the sand.
// (Asked for hundreds of times a frame: the edge is worked out once per size, as a line of
// points across it, and looked up.)
const islandEdges = new Map();
function islandEdge(w, h) {
    const key = w + "|" + h;
    let edge = islandEdges.get(key);
    if (edge)
        return edge;
    const l = -w / 2, r = w / 2;
    const segments = [
        [[l, 0], [l + w * 0.08, -h * 0.55], [l + w * 0.25, -h], [l + w * 0.45, -h]],
        [[l + w * 0.45, -h], [l + w * 0.62, -h], [l + w * 0.7, -h * 0.62], [l + w * 0.8, -h * 0.5]],
        [[l + w * 0.8, -h * 0.5], [l + w * 0.9, -h * 0.4], [r - w * 0.02, -h * 0.2], [r, 0]],
    ];
    const xs = [], ys = [];
    for (const [p0, p1, p2, p3] of segments) {
        for (let i = 0; i <= 24; i++) {
            const t = i / 24, u = 1 - t;
            xs.push(u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0]);
            ys.push(u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]);
        }
    }
    edge = { xs, ys };
    if (islandEdges.size >= 8)
        islandEdges.delete(islandEdges.keys().next().value);
    islandEdges.set(key, edge);
    return edge;
}

export function islandTop(w, h, x) {
    const { xs, ys } = islandEdge(w, h), n = xs.length;
    if (!(x >= xs[0] && x <= xs[n - 1]))
        return 0;
    // The first point at or past x (the edge runs left to right).
    let lo = 1, hi = n - 1;
    while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (xs[mid] >= x) hi = mid; else lo = mid + 1;
    }
    return ys[lo - 1] + (ys[lo] - ys[lo - 1]) * (x - xs[lo - 1]) / Math.max(1e-6, xs[lo] - xs[lo - 1]);
}
