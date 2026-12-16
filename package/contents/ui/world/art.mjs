// Shape builders: smooth outlines and boulders, as SVG path strings.

import { hash } from "./shapes.mjs";

export { hash };

const f = n => (Math.round(n * 10) / 10).toString();

// A smooth closed curve through points (Catmull-Rom as cubic Béziers).
export function smoothClosed(points) {
    const n = points.length;
    let d = `M ${f(points[0][0])} ${f(points[0][1])}`;
    for (let i = 0; i < n; i++) {
        const p0 = points[(i - 1 + n) % n], p1 = points[i], p2 = points[(i + 1) % n], p3 = points[(i + 2) % n];
        const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
        const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
        d += ` C ${f(c1[0])} ${f(c1[1])} ${f(c2[0])} ${f(c2[1])} ${f(p2[0])} ${f(p2[1])}`;
    }
    return d + " Z";
}

// A smooth open curve through the points (Catmull-Rom, as smoothClosed).
export function smoothOpen(points) {
    const n = points.length, at = i => points[Math.max(0, Math.min(n - 1, i))];
    let d = `M ${f(points[0][0])} ${f(points[0][1])}`;
    for (let i = 0; i < n - 1; i++) {
        const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
        const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
        const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
        d += ` C ${f(c1[0])} ${f(c1[1])} ${f(c2[0])} ${f(c2[1])} ${f(p2[0])} ${f(p2[1])}`;
    }
    return d;
}

export function circle(x, y, r) {
    return `M ${f(x - r)} ${f(y)} A ${f(r)} ${f(r)} 0 1 0 ${f(x + r)} ${f(y)} A ${f(r)} ${f(r)} 0 1 0 ${f(x - r)} ${f(y)} Z`;
}

export function ellipse(x, y, rx, ry) {
    return `M ${f(x - rx)} ${f(y)} A ${f(rx)} ${f(ry)} 0 1 0 ${f(x + rx)} ${f(y)} A ${f(rx)} ${f(ry)} 0 1 0 ${f(x - rx)} ${f(y)} Z`;
}

// A boulder resting in sand, as seen from the beach: a rounded, irregular top (`w` wide, `h`
// tall), tilted to one shoulder, standing on its footprint. The beach is seen from above, so
// the footprint is a flattened ellipse (FOOT * h deep) whose front, nearer us, is lower on
// screen than its sides at y = 0; sand drifts over its edge (sandHeap). Centred on x = 0.
// { body, crack, rimLeft, rimRight } (the rims: where light catches its edge from that side).
const FOOT = 0.22;
export function boulder(w, h, seed) {
    const n = 14, top = [];
    for (let i = 0; i <= n; i++) {
        const a = Math.PI * (1 - i / n);
        // Flatter on top than a half-ellipse, lumpy, leaning a little one way.
        const bulge = 1 + 0.07 * Math.sin(a * 2 + seed * 1.9) + 0.05 * Math.sin(a * 3 + seed * 3.7) + 0.04 * (hash(seed * 3.1 + i * 1.3) - 0.5);
        const lean = 0.08 * (hash(seed * 7.7) - 0.5) * Math.sin(a);
        const tilt = 1 + 0.4 * (hash(seed * 2.9) - 0.5) * Math.cos(a);
        top.push([Math.cos(a) * w / 2 * bulge + lean * w, -Math.pow(Math.sin(a), 0.6) * h * bulge * tilt]);
    }
    const foot = [];
    for (let i = 1; i < 8; i++) foot.push([Math.cos(Math.PI * i / 8) * w * 0.49, Math.sin(Math.PI * i / 8) * h * FOOT]);
    const pts = top.concat(foot);
    const c = (k, d) => (hash(seed * 5.3 + k) - 0.5) * d;
    const crack = `M ${f(-w * 0.1 + c(1, w * 0.2))} ${f(-h * 0.78)} Q ${f(c(2, w * 0.15))} ${f(-h * 0.5)} ${f(w * 0.08 + c(3, w * 0.2))} ${f(-h * 0.22)}`
                + ` M ${f(w * 0.18 + c(4, w * 0.1))} ${f(-h * 0.6)} L ${f(w * 0.3 + c(5, w * 0.1))} ${f(-h * 0.42)}`;
    const rim = ps => smoothOpen(ps.map(p => [p[0] * 0.93, p[1] * 0.93 + h * 0.02]));
    return { body: smoothClosed(pts), crack, rimLeft: rim(top.slice(1, Math.round(n * 0.55))), rimRight: rim(top.slice(Math.round(n * 0.45), n)) };
}

// Sand drifted over the footprint of a rock `w` wide and `h` tall (as boulder()), unevenly:
// higher up the stone in some places than others. { heap } to fill; { edge } its top line
// along the stone, where the stone darkens; { crest }, where the sand catches the light.
export function sandHeap(w, h, seed) {
    const lump = k => h * (0.04 + 0.1 * hash(seed * 4.3 + k * 2.1));
    const along = x => h * FOOT * Math.sqrt(Math.max(0, 1 - x * x / 0.25));
    const edge = [[-w * 0.8, h * 0.12], [-w * 0.62, h * 0.03]];
    [-0.47, -0.32, -0.15, 0.03, 0.2, 0.35, 0.47].forEach((x, k) => edge.push([w * x, along(x) - lump(k) - (Math.abs(x) > 0.4 ? h * 0.05 : 0)]));
    edge.push([w * 0.62, h * 0.03], [w * 0.8, h * 0.12]);
    const below = [[w * 0.6, h * 0.32], [0, h * 0.42], [-w * 0.6, h * 0.32]];
    return { heap: smoothClosed(edge.concat(below)), edge: smoothOpen(edge.slice(2, 9)), crest: smoothOpen(edge.slice(1, 10)) };
}
