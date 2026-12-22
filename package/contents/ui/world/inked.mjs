// Shapes for the anime style, drawn as an animator draws them: an outline in ink round each
// thing, and ink lines within it where its parts meet (each leaflet of a palm frond, the veins
// of a leaf). All as SVG path strings; positions in pixels.

import { hash } from "./shapes.mjs";

const f = n => n.toFixed(1);
const path = list => "M " + list.map(q => `${f(q.x)} ${f(q.y)}`).join(" L ");

// A palm frond from its base (0, 0) at the crown, `L` long, its rachis arching up and over to
// a tip that droops by `droop` (a share of L), as the anime style draws one: a broad blade
// tapering to a long thin tip, a narrow strip of it above the rachis (`top`, the lit side) and
// the rest hanging below, its lower edge torn into teeth, each hanging deeper towards the tip
// and then stepping back (with the top strip, `full`; `low`, the lower part of it, turned from
// the light). `cuts` are the fine lines of its leaflets, slanting from the rachis out towards
// the tip, and `stripes` the light between them; `rachis` the stem itself.
export function frond(L, droop, seed) {
    const c = { x: L * 0.5, y: -L * 0.22 }, e = { x: L, y: droop * L };
    const at = t => ({ x: 2 * (1 - t) * t * c.x + t * t * e.x, y: 2 * (1 - t) * t * c.y + t * t * e.y });
    const normal = t => {
        const dx = 2 * (1 - t) * c.x + 2 * t * (e.x - c.x), dy = 2 * (1 - t) * c.y + 2 * t * (e.y - c.y);
        const l = Math.hypot(dx, dy) || 1;
        return { x: -dy / l, y: dx / l };
    };
    // How deep the blade hangs below the rachis along the frond.
    // (Broad for most of its length, then drawing in to the tip.)
    const width = t => L * 0.3 * (t < 0.14 ? 0.4 + 0.6 * t / 0.14 : (t < 0.62 ? 1 - 0.28 * (t - 0.14) / 0.48 : 0.72 * Math.pow(1 - (t - 0.62) / 0.38, 1.25)));
    const off = (t, o) => { const p = at(t), m = normal(t); return { x: p.x + m.x * o, y: p.y + m.y * o }; };
    const t0 = 0.03, upper = [], spine = [];
    for (let i = 0; i <= 14; i++) {
        const t = t0 + (1 - t0) * i / 14;
        spine.push(at(t));
        upper.push(off(t, -width(t) * 0.26));
    }
    // The teeth: uneven lengths of the blade, each starting shallow and ending deep.
    const lower = [off(t0, width(t0) * 0.5)], teeth = [];
    let t = 0.07;
    const count = 6, end = 0.9;
    for (let j = 0; j < count; j++) {
        const len = (end - 0.07) / count * (0.75 + 0.5 * hash(seed + j * 2.3)), tb = j === count - 1 ? end : Math.min(end, t + len);
        const shallow = 0.42 + 0.2 * hash(seed + j * 3.9);
        for (const k of [0, 0.5, 1]) {
            const tk = t + (tb - t) * k;
            lower.push(off(tk, width(tk) * (shallow + (1 - shallow) * k)));
        }
        teeth.push({ from: t, to: tb, shallow });
        t = tb;
    }
    lower.push(off(0.95, width(0.95) * 0.9));
    // How deep the blade hangs at t (a share of its width there), by its teeth.
    const depthAt = at0 => {
        const tooth = teeth.find(q => at0 >= q.from && at0 <= q.to);
        return tooth ? tooth.shallow + (1 - tooth.shallow) * (at0 - tooth.from) / Math.max(1e-6, tooth.to - tooth.from) : 0.6;
    };
    // Its leaflets: fine dark lines slanting from the rachis out to the edge, all along it, and
    // between each two a stripe of light, shorter (where a leaflet's back catches the sun).
    let cuts = "", stripes = "";
    const lines = 19;
    for (let i = 0; i < lines; i++) {
        const tk = 0.1 + 0.8 * (i + 0.5 * hash(seed + i * 1.3)) / lines, w = width(tk), deep = depthAt(Math.min(end, tk + 0.02));
        const from = off(tk - 0.01, w * 0.06), to = off(tk + 0.024, w * deep * 0.94);
        cuts += ` M ${f(from.x)} ${f(from.y)} L ${f(to.x)} ${f(to.y)}`;
        const tm = tk + 0.4 / lines * 0.8;
        if (tm < 0.9) {
            const wm = width(tm), dm = depthAt(Math.min(end, tm + 0.015));
            const a = off(tm - 0.006, wm * 0.1), b = off(tm + 0.014, wm * dm * (0.5 + 0.25 * hash(seed + i * 4.7)));
            stripes += ` M ${f(a.x)} ${f(a.y)} L ${f(b.x)} ${f(b.y)}`;
        }
    }
    const tip = at(1);
    // The lower part of the blade, turned from the light: from halfway down it to the teeth.
    const inner = [];
    for (let i = 0; i <= 12; i++) {
        const ti = 0.07 + 0.88 * i / 12;
        inner.push(off(ti, width(ti) * (0.42 + 0.1 * Math.sin(i * 2.4 + seed))));
    }
    return {
        low: path(inner.concat(lower.slice(1).reverse())) + " Z",
        full: path([{ x: 0, y: 0 }].concat(upper, [tip], lower.slice().reverse())) + " Z",
        top: path([{ x: 0, y: 0 }].concat(upper, [tip], spine.slice().reverse())) + " Z",
        cuts: cuts.trim(),
        stripes: stripes.trim(),
        rachis: `M 0 0 Q ${f(c.x)} ${f(c.y)} ${f(e.x)} ${f(e.y)}`,
    };
}

// A fan palm's leaf, as frond() gives one: a stalk from its base (0, 0) at the crown, arching
// out to a fan of long pointed fingers, joined for the first part of their length, the lowest
// of them in shade; seen a little edge on, its tips nodding by `droop`. `stalkLong`: how long
// its stalk looks (a share of L; short, for one that comes towards us).
export function fan(L, droop, seed, stalkLong = 0.3) {
    const hub = { x: L * stalkLong, y: (droop - 0.16) * L * stalkLong }, dir = 0.1 + droop * 0.6, n = 14, spread = 3.1;
    const at = (a, r) => ({ x: hub.x + Math.cos(a) * r, y: hub.y + Math.sin(a) * r * 0.74 + 0.16 * r * r / L * Math.max(0, Math.cos(a)) });
    const angle = i => dir - spread / 2 + spread * i / n;
    const notch = i => at(angle(i), L * (i === 0 || i === n ? 0.14 : 0.33 + 0.09 * Math.cos(angle(i) - dir) + 0.03 * hash(seed + i * 1.7)));
    const tip = i => at(angle(i + 0.5), L * (0.44 + 0.26 * Math.cos(angle(i + 0.5) - dir)) * (0.93 + 0.12 * hash(seed + i * 3.1)));
    const edge = (from, to) => {
        const out = [notch(from)];
        for (let i = from; i < to; i++) out.push(tip(i), notch(i + 1));
        return out;
    };
    const bend = { x: hub.x * 0.53, y: hub.y * 0.3 - hub.x * 0.17 }, w = L * 0.016;
    let cuts = "", stripes = "";
    for (let i = 1; i < n; i++) {
        const a = at(angle(i), L * 0.06), b = notch(i);
        cuts += ` M ${f(a.x)} ${f(a.y)} L ${f(b.x)} ${f(b.y)}`;
    }
    for (let i = 1; i < n - 1; i++) {
        const a = at(angle(i + 0.5), L * (0.14 + 0.05 * hash(seed + i))), t = tip(i), k = 0.5 + 0.2 * hash(seed + i * 2.3);
        stripes += ` M ${f(a.x)} ${f(a.y)} L ${f(a.x + (t.x - a.x) * k)} ${f(a.y + (t.y - a.y) * k)}`;
    }
    const stalk = `M 0 ${f(-w)} Q ${f(bend.x)} ${f(bend.y - w)} ${f(hub.x)} ${f(hub.y - w)}`;
    return {
        full: stalk + " L " + edge(0, n).map(q => `${f(q.x)} ${f(q.y)}`).join(" L ") + ` L ${f(hub.x)} ${f(hub.y + w)} Q ${f(bend.x)} ${f(bend.y + w)} 0 ${f(w)} Z`,
        low: path([hub].concat(edge(Math.round(n * 0.62), n))) + " Z",
        top: path([hub].concat(edge(0, Math.round(n * 0.34)))) + " Z",
        cuts: cuts.trim(),
        stripes: stripes.trim(),
        rachis: stalk,
    };
}

// The dead leaves hanging round a fan palm's trunk, from its crown at (0, 0), for a palm
// `size` tall: [{ d, rib, back }], the ones behind first.
export function skirt(size, seed) {
    const out = [];
    for (const [back, n] of [[true, 6], [false, 5]])
        for (let i = 0; i < n; i++) {
            const k = n === 1 ? 0 : i / (n - 1) * 2 - 1, r = v => hash(seed + i * v + (back ? 9 : 0));
            const x0 = k * 0.03 * size, x1 = k * (back ? 0.09 : 0.06) * size + (r(1.3) - 0.5) * 0.02 * size;
            const y0 = 0.015 * size, y1 = (back ? 0.24 : 0.28 - 0.04 * Math.abs(k)) * size * (0.85 + 0.3 * r(2.9)), w = size * 0.017;
            const mx = (x0 + x1) / 2 + k * 0.016 * size, my = y0 + (y1 - y0) * 0.55;
            out.push({ back, rib: `M ${f(x0)} ${f(y0)} Q ${f(mx)} ${f(my)} ${f(x1)} ${f(y1)}`,
                       d: `M ${f(x0 - w * 0.5)} ${f(y0)} Q ${f(mx - w * 1.5)} ${f(my)} ${f(x1)} ${f(y1)} Q ${f(mx + w * 1.5)} ${f(my)} ${f(x0 + w * 0.5)} ${f(y0)} Z` });
        }
    return out;
}

// The smooth neck at the top of a palm's trunk, swelling a little over the bark below it.
export function neck(spine, halfWidth, frame) {
    const left = [], right = [], from = 0.7;
    for (let i = 0; i <= 10; i++) {
        const t = from + (1 - from) * i / 10, p = spine(t), a = frame(t), w = halfWidth(t) * (1.12 + 0.28 * Math.sin(Math.PI * Math.min(1, i / 10 + 0.15)));
        left.push({ x: p.x - a.x * w, y: p.y - a.y * w });
        right.unshift({ x: p.x + a.x * w, y: p.y + a.y * w });
    }
    return path(left.concat(right)) + " Z";
}

// The leaves of a tropical bush from its base (x, y), `size` tall, as the anime style draws
// them: a few broad blades fanned out and up, each coming to a point, with a notch or two cut
// into either edge; `d` its outline, `side` the half of it to one side of the midrib (drawn
// lighter: the half that takes the light), `rib` its midrib; `back` for the ones behind (drawn
// darker).
export function bush(x, y, size, count, seed) {
    const leaves = [];
    const behind = 2, all = count + behind;
    for (let i = 0; i < all; i++) {
        const back = i < behind;
        const k = back ? (i + 0.5) / behind : (i - behind + 0.5) / count;
        const a = (-90 + (k - 0.5) * (back ? 80 : 150) + (hash(seed + i * 2.3) - 0.5) * 12) * Math.PI / 180;
        const len = size * (back ? 1 : 0.72 + 0.4 * hash(seed + i)), wid = len * (0.2 + 0.05 * hash(seed + i * 5.1));
        const ux = Math.cos(a), uy = Math.sin(a), nx = -uy, ny = ux;
        const P = (s, o) => ({ x: x + ux * len * s + nx * o, y: y + uy * len * s + ny * o });
        const pt = q => `${f(q.x)} ${f(q.y)}`;
        // One side from the stem to the tip: it bellies out, is cut in by a notch, bellies out
        // again less, is cut again, and runs in to the point. (And the same back down.)
        const n1 = 0.4 + 0.08 * hash(seed + i * 7.7), n2 = 0.7 + 0.06 * hash(seed + i * 9.1);
        const edge = sign => {
            const o = v => sign * wid * v;
            return [P(0.1, o(0.95)), P(n1, o(1)), P(n1 + 0.035, o(0.62)), P((n1 + n2) / 2 + 0.03, o(0.88)), P(n2, o(0.7)), P(n2 + 0.03, o(0.4)), P(0.9, o(0.3))];
        };
        const start = P(0, 0), apex = P(1, 0);
        const out = e => ` Q ${pt(e[0])} ${pt(e[1])} L ${pt(e[2])} Q ${pt(e[3])} ${pt(e[4])} L ${pt(e[5])} Q ${pt(e[6])} ${pt(apex)}`;
        const home = e => ` Q ${pt(e[6])} ${pt(e[5])} L ${pt(e[4])} Q ${pt(e[3])} ${pt(e[2])} L ${pt(e[1])} Q ${pt(e[0])} ${pt(start)}`;
        const left = edge(-1), right = edge(1);
        const mid = P(0.55, wid * 0.1 * (hash(seed + i) - 0.5));
        leaves.push({
            d: `M ${pt(start)}` + out(left) + home(right) + " Z",
            side: `M ${pt(start)}` + out(left) + ` Q ${pt(mid)} ${pt(start)} Z`,
            rib: `M ${pt(start)} Q ${pt(mid)} ${pt(apex)}`, veins: "", back,
        });
    }
    return leaves;
}

// The grain in a plank or post drawn as a plain rectangle (`d` as shelter.mjs writes one):
// a few long wavy lines along its length, and here and there a knot; "" for other shapes.
const grains = new Map();
export function grain(d, seed) {
    const key = d + "|" + seed;
    if (grains.has(key)) return grains.get(key);
    let out = "";
    const m = /^M (-?[\d.]+) (-?[\d.]+) L (-?[\d.]+) (-?[\d.]+) L (-?[\d.]+) (-?[\d.]+) L (-?[\d.]+) (-?[\d.]+) Z$/.exec(d);
    if (m) {
        const x0 = Math.min(+m[1], +m[5]), x1 = Math.max(+m[1], +m[5]), y0 = Math.min(+m[2], +m[6]), y1 = Math.max(+m[2], +m[6]);
        // (Along its length; a board as big both ways is a wall of upright planks.)
        const w = x1 - x0, h = y1 - y0, along = h >= w || (w > 30 && h > 30);
        const len = along ? h : w, across = along ? w : h;
        const lines = across < 4 ? 0 : Math.min(6, Math.max(1, Math.round(across / 5)));
        for (let i = 0; i < lines; i++) {
            const c = (i + 0.5 + (hash(seed + i * 3.3) - 0.5) * 0.5) / lines * across;
            const from = len * (0.04 + 0.35 * hash(seed + i * 1.9)), to = len * (0.55 + 0.4 * hash(seed + i * 2.7));
            const wob = Math.min(1.2, across * 0.08) * (hash(seed + i * 4.1) - 0.5) * 2;
            const pt = (s, o) => along ? [x0 + c + o, y0 + s] : [x0 + s, y0 + c + o];
            const p0 = pt(from, 0), p1 = pt((from + to) / 2, wob), p2 = pt(to, 0);
            out += ` M ${f(p0[0])} ${f(p0[1])} Q ${f(p1[0])} ${f(p1[1])} ${f(p2[0])} ${f(p2[1])}`;
        }
        if (len > 30 && across > 8 && hash(seed * 7.1) < 0.6) {
            const s = len * (0.2 + 0.6 * hash(seed * 3.9)), o = across * (0.3 + 0.4 * hash(seed * 5.3));
            const p = along ? [x0 + o, y0 + s] : [x0 + s, y0 + o];
            out += ` M ${f(p[0] - 1.2)} ${f(p[1])} A 1.2 0.8 0 1 0 ${f(p[0] + 1.2)} ${f(p[1])} A 1.2 0.8 0 1 0 ${f(p[0] - 1.2)} ${f(p[1])} Z`;
        }
    }
    out = out.trim();
    if (grains.size > 400) grains.delete(grains.keys().next().value);
    grains.set(key, out);
    return out;
}

// The mottling of a palm's bark: an uneven darker patch in each of its `rings` segments, off
// to the side away from the light (`side`, -1 or 1), as closed rounded shapes.
const LEVEL = () => ({ x: 1, y: 0 });
export function barkPatches(spine, halfWidth, rings, side, seed, frame = LEVEL) {
    let d = "";
    for (let i = 0; i < rings; i++) {
        const t = (i + 0.5 + 0.2 * (hash(seed + i * 1.9) - 0.5)) / rings, p = spine(t), w = halfWidth(t);
        const below = spine(Math.min(1, t + 0.5 / rings)), above = spine(Math.max(0, t - 0.5 / rings));
        const across = frame(t), hgt = (across.y === 0 ? Math.abs(below.y - above.y) : Math.hypot(below.x - above.x, below.y - above.y)) * (0.5 + 0.3 * hash(seed + i * 3.3));
        const cx = side * w * (0.15 + 0.3 * hash(seed + i * 2.7)), rx = w * (0.4 + 0.3 * hash(seed + i * 4.1));
        const n = 7, pts = [];
        for (let k = 0; k < n; k++) {
            const a = 2 * Math.PI * k / n, m = 0.7 + 0.6 * hash(seed + i * 7.3 + k * 1.3);
            const o = cx + Math.cos(a) * rx * m, q = Math.sin(a) * hgt * 0.5 * m;
            pts.push([p.x + across.x * o - across.y * q, p.y + across.y * o + across.x * q]);
        }
        // (Through the middles of its sides, each corner a control point: a rounded blob.)
        const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        const m0 = mid(pts[n - 1], pts[0]);
        d += ` M ${f(m0[0])} ${f(m0[1])}`;
        for (let k = 0; k < n; k++) {
            const m1 = mid(pts[k], pts[(k + 1) % n]);
            d += ` Q ${f(pts[k][0])} ${f(pts[k][1])} ${f(m1[0])} ${f(m1[1])}`;
        }
        d += " Z";
    }
    return d.trim();
}

// The box that holds every point named in `paths`, `pad` wider all round: { x, y, width,
// height }. (For path strings as they are made here: every number one of a pair, x then y, of
// a point where the path goes or bends towards, none of them measured from the point before.
// A curve lies within the points that shape it.)
export function pathsBox(paths, pad = 0) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const d of paths) {
        const n = (d || "").match(/-?\d*\.?\d+(?:e-?\d+)?/g) || [];
        for (let i = 0; i + 1 < n.length; i += 2) {
            const x = +n[i], y = +n[i + 1];
            if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        }
    }
    if (!(x1 >= x0)) return { x: 0, y: 0, width: 0, height: 0 };
    return { x: x0 - pad, y: y0 - pad, width: x1 - x0 + 2 * pad, height: y1 - y0 + 2 * pad };
}

// Small dabs of texture on a palm trunk: little arcs along the bark, as an animator hatches it.
export function barkMarks(spine, halfWidth, count, seed, frame = LEVEL) {
    let d = "";
    for (let i = 0; i < count; i++) {
        const t = 0.05 + 0.9 * hash(seed + i * 1.3);
        const p = spine(t), w = halfWidth(t);
        const across = (hash(seed + i * 2.9) - 0.5) * 1.5 * w;
        const len = w * (0.25 + 0.3 * hash(seed + i * 4.7));
        const a = frame(t), at = (o, q) => `${f(p.x + a.x * o - a.y * q)} ${f(p.y + a.y * o + a.x * q)}`;
        d += ` M ${at(across - len / 2, 0)} Q ${at(across, len * 0.3)} ${at(across + len / 2, 0)}`;
    }
    return d.trim();
}
