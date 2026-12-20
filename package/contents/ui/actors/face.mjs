// The shapes of his beard, as SVG paths in his head's own frame (actors/Islander.qml: the neck
// at the origin, y down; seen from the front his face is a round 23 across about (0, -13), eyes
// at (+-4.6, -14.6); seen from the side it looks right, about (1, -13), the eye at (7.9, -14.6)).
//
// One shape from stubble to a beard down his chest. `fill` (0 to 1) is how far it has come in:
// to 0.4 it is stubble, lying on the skin inside the line of his jaw; from there it stands out
// from the jaw, at 1 a full short beard. `growth` (0 and up) is how far it hangs below that.
// `wet` (0 to 1) draws it together to a point. `swing` and `drop` move its tip across and down
// (puppet units, scaled by its length). Each gives `fill` (the closed shape, to fill), `edge`
// (its outside only, for the ink: the line where it meets his cheeks is left soft) and
// `strands` (lines brushed into it).

const n = v => v.toFixed(2);
const mix = (a, b, t) => a + (b - a) * t;
const between = (a, b, t) => ({ x: mix(a.x, b.x, t), y: mix(a.y, b.y, t) });
const clamp01 = v => Math.max(0, Math.min(1, v));
const at = p => `${n(p.x)} ${n(p.y)}`;

// How far the beard stands out from his jaw: 0 while it is stubble, 1 full.
export function beardOut(fill) { return clamp01((fill - 0.4) / 0.6); }

// An edge of locks through `points`, begun elsewhere: from each to the next a curve bulging
// `bump` out, to the left of the way it goes.
function locks(points, bump) {
    let d = "";
    for (let i = 1; i < points.length; i++) {
        const a = points[i - 1], b = points[i], len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        d += ` Q ${n((a.x + b.x) / 2 - (b.y - a.y) / len * bump)} ${n((a.y + b.y) / 2 + (b.x - a.x) / len * bump)} ${at(b)}`;
    }
    return d;
}
// A point `t` along the curve from a to b that bends towards k.
function along(a, k, b, t) {
    const u = 1 - t;
    return { x: u * u * a.x + 2 * u * t * k.x + t * t * b.x, y: u * u * a.y + 2 * u * t * k.y + t * t * b.y };
}

const FRONT_LOCKS = 4;

// Seen from the front: sideburns down the edge of his face in front of the ears, in under the
// cheeks to the corners of his mouth, and round the jaw; widest below the ears, then in locks
// down to its tip.
export function beardFront(fill, growth, wet, swing, drop) {
    if (fill <= 0) return { fill: "", edge: "", strands: "" };
    const out = beardOut(fill), g = Math.max(0, growth) * out, w = wet * out;
    // The outside: down from the sideburn's top (`top`) to its widest (`wide` across, at
    // `widest`), then a quarter of a rounded shape, more pointed as it grows and when wet, to
    // the tip.
    const top = { x: mix(10.9, 11.3, out), y: -15.5 };
    const widest = mix(-13.1, -7.5, out), wide = mix(11, 12.4, out) * (1 - 0.22 * w);
    const tip = { x: swing * g, y: mix(-1.4, 4.4, out) + 16 * g + 3 * w + drop * g };
    const power = 2 / (2 - 0.6 * Math.min(1, g) - 0.4 * w);
    const side = [];
    for (let i = 0; i <= FRONT_LOCKS; i++) {
        const a = i / FRONT_LOCKS * Math.PI / 2, down = Math.pow(Math.sin(a), power);
        side.push({ x: wide * Math.pow(Math.cos(a), power), y: widest + (tip.y - widest) * down, lean: tip.x * Math.pow(down, 1.5) });
    }
    const left = side.map(p => ({ x: -p.x + p.lean, y: p.y })), right = side.map(p => ({ x: p.x + p.lean, y: p.y })).reverse();
    const bump = out * (0.9 + 0.5 * Math.min(1, g)) * (1 - 0.7 * w);
    const outside = `M ${n(-top.x)} ${n(top.y)} Q ${n(-(top.x + wide) / 2 - 0.3 * out)} ${n((top.y + widest) / 2)} ${at(left[0])}`
        + locks(left, bump) + locks(right, bump)
        + ` Q ${n((top.x + wide) / 2 + 0.3 * out)} ${n((top.y + widest) / 2)} ${n(top.x)} ${n(top.y)}`;
    // The inside, back across his face: under each cheek and over his lip, under his nose.
    const inside = ` Q ${n(top.x - 0.9)} -11 8.3 -8.3 Q 5.5 -7.8 3 -9.2 L -3 -9.2 Q -5.5 -7.8 -8.3 -8.3 Q ${n(-top.x + 0.9)} -11 ${n(-top.x)} ${n(top.y)} Z`;
    // The strands, each a share of the way out from its middle to its edge, all the way down.
    const edgeAt = y => {
        const down = clamp01((y - widest) / (tip.y - widest));
        return { half: wide * Math.pow(Math.cos(Math.asin(Math.pow(down, 1 / power))), power), lean: tip.x * Math.pow(down, 1.5) };
    };
    let strands = "";
    if (fill > 0.2) {
        for (const s of [-1, 1]) {
            for (const q of [0.45, 0.78]) {
                const from = { x: s * q * (wide - 1), y: Math.max(widest + 1.5, -6.5) }, end = tip.y - 1.2 - (3.4 + 4 * g) * q;
                const bend = mix(from.y, end, 0.55), b = edgeAt(bend), e = edgeAt(end);
                strands += ` M ${at(from)} Q ${n(s * q * 0.9 * b.half + b.lean)} ${n(bend)} ${n(s * q * 0.6 * e.half + e.lean)} ${n(end)}`;
            }
        }
    }
    return { fill: outside + inside, edge: outside, strands: strands.trim() };
}

// Where the side view's edge runs while it is stubble, and full: the sideburn's top in front of
// the ear, the ear's lobe, the corner of the jaw under it, the point of the chin's beard, the
// front of the chin, and under the nose (`back` and `front`: what its two edges bend towards).
const SIDE_STUBBLE = { top: { x: 1.6, y: -15 }, lobe: { x: 1.6, y: -10.2 }, corner: { x: -2.4, y: -7.4 }, tip: { x: 6.3, y: -3.4 },
                       chin: { x: 10.6, y: -7 }, lip: { x: 11, y: -9.3 }, back: { x: 0.6, y: -3 }, front: { x: 9.6, y: -4.8 } };
const SIDE_FULL = { top: { x: 1.4, y: -15.2 }, lobe: { x: 1.2, y: -10 }, corner: { x: -4.4, y: -7.2 }, tip: { x: 7.5, y: 4.6 },
                    chin: { x: 13.4, y: -3.5 }, lip: { x: 12.9, y: -9.3 }, back: { x: -3.6, y: -0.8 }, front: { x: 13.6, y: 0.95 } };
const SIDE_LOCKS = 3;

// Seen from the side, looking right: a sideburn in front of the ear, back under its lobe to the
// corner of the jaw, in locks to the tip under his chin and up its front to under his lip.
export function beardSide(fill, growth, wet, swing, drop) {
    if (fill <= 0) return { fill: "", edge: "", strands: "" };
    const out = beardOut(fill), g = Math.max(0, growth) * out, w = wet * out;
    const p = {};
    for (const k in SIDE_FULL) p[k] = between(SIDE_STUBBLE[k], SIDE_FULL[k], out);
    const tip = { x: p.tip.x + swing * g - w * g, y: p.tip.y + 16 * g + 3 * w + drop * g };
    // (The back and the front bend out on the way down, less the longer it is, and when wet.)
    const long = Math.min(1, g);
    const back = { x: p.back.x + 2.6 * long + 0.2 * swing * g + 1.5 * w * g, y: mix(p.corner.y, tip.y, 0.55 - 0.15 * long) };
    const front = { x: p.front.x - 1.6 * long + 0.3 * swing * g - 2.5 * w * g, y: mix(tip.y, p.chin.y, 0.45 + 0.15 * long) };
    const down = [], up = [];
    for (let i = 0; i <= SIDE_LOCKS; i++) {
        down.push(along(p.corner, back, tip, i / SIDE_LOCKS));
        up.push(along(tip, front, p.chin, i / SIDE_LOCKS));
    }
    const bump = out * (0.8 + 0.5 * Math.min(1, g)) * (1 - 0.7 * w);
    const outside = `M ${at(p.top)} L ${at(p.lobe)} Q ${n(p.lobe.x - 0.2)} ${n(p.corner.y - 1.6)} ${at(p.corner)}`
        + locks(down, bump) + locks(up, bump) + ` Q ${n(p.lip.x + 0.5 * out)} ${n((p.chin.y + p.lip.y) / 2)} ${at(p.lip)}`;
    // Back across his face: over his lip and under his cheek, up to the sideburn.
    const inside = ` L 10 -9 Q 8 -7.6 6 -8.6 Q 3.4 -11 ${at(p.top)} Z`;
    // The strands: each a share of the way across from its back edge to its front, from near
    // the jaw to near the tip.
    let strands = "";
    if (fill > 0.2) {
        const t0 = 0.15, t1 = 0.8;
        for (const q of [0.3, 0.62]) {
            const a = between(p.corner, p.chin, q), k = between(back, front, q);
            const bend = { x: (1 - t0) * (1 - t1) * a.x + (t0 + t1 - 2 * t0 * t1) * k.x + t0 * t1 * tip.x,
                           y: (1 - t0) * (1 - t1) * a.y + (t0 + t1 - 2 * t0 * t1) * k.y + t0 * t1 * tip.y };
            strands += ` M ${at(along(a, k, tip, t0))} Q ${at(bend)} ${at(along(a, k, tip, t1))}`;
        }
    }
    return { fill: outside + inside, edge: outside, strands: strands.trim() };
}

// His moustache: from under his nose out over the corners of his mouth and down a little; from
// the side, one half of it, swept back.
export const MOUSTACHE_FRONT = "M 0 -9.3 Q -3.2 -10.5 -6.4 -8.3 Q -6.9 -6.9 -5.6 -6.6 Q -2.8 -6.8 0 -7.9 Q 2.8 -6.8 5.6 -6.6 Q 6.9 -6.9 6.4 -8.3 Q 3.2 -10.5 0 -9.3 Z";
export const MOUSTACHE_SIDE = "M 12.9 -9.5 Q 10.4 -10.6 7.6 -8.2 Q 7.3 -6.8 8.6 -6.6 Q 10.6 -7.3 13.1 -7.6 Q 13.5 -8.6 12.9 -9.5 Z";
