// Shadows cast by the sun on the island's sand, as polygons in island coordinates (u across,
// v from the ridge towards the viewer; see choreography.mjs), so each look lays them onto its
// own dune with `islandPoint`.
//
// They follow the sun as it is drawn, not its true azimuth: the scene shows the sun in the sky
// beyond the island, so shadows always fall towards the viewer, slanting away from the side
// the sun is on (a real summer sunrise is behind a south-facing viewer, which would hide the
// shadow behind the dune and contradict the picture).

const RAD = Math.PI / 180;

// Which way, and how far per unit of height, a shadow falls: { su, sv, per }. `across` is how
// far the sun is drawn to the right of the island, in fractions of the whole row of monitors.
// Null when the sun is too low to cast one.
export function shadowDirection(across, elevation) {
    if (elevation < 2) return null;
    const x = Math.max(-2, Math.min(2, across * 3)), n = Math.hypot(x, 1);
    // Lengths are capped so a low sun still lays the crown's shadow on the sand, not off the island.
    return { su: -x / n, sv: 1 / n, per: Math.min(1.15, 1 / Math.tan(elevation * RAD)) };
}

// The sand stops at the ridge behind and the waterline in front; a shadow running beyond is
// pressed against them (behind the ridge it would be out of sight anyway).
function onSand(p) {
    return { u: Math.max(-1.15, Math.min(1.15, p.u)), v: Math.max(-1.3, Math.min(1.02, p.v)) };
}

// The island is seen at a low angle: a step in v looks this much shorter than one in u. Shadow
// widths and the star of fronds are shaped as they look (x = u, y = v * VU) and then laid back
// onto the ground, or the foreshortening would flatten them to hairlines.
const VU = 0.14;
const FROND_FLATTEN = 0.35;

function toGround(x, y) { return onSand({ u: x, v: y / VU }); }

// A palm's shadow: a tapering trunk from its foot to the shadow of its crown, and a star of
// fronds round that. `palm` is { u, v, height, lean, frond } in island units (lean: how far the
// crown sits to the right of the foot).
export function palmShadow(palm, dir) {
    if (!dir) return [];
    const L = palm.height * dir.per;
    const base = { x: palm.u, y: palm.v * VU };
    const crown = { x: palm.u + palm.lean + dir.su * L, y: (palm.v + dir.sv * L) * VU };
    const len = Math.hypot(crown.x - base.x, crown.y - base.y) || 1;
    const nx = -(crown.y - base.y) / len, ny = (crown.x - base.x) / len;
    const trunk = [], back = [];
    for (let i = 0; i <= 8; i++) {
        const t = i / 8, w = 0.026 * (1 - t) + 0.016 * t;
        const cx = base.x + (crown.x - base.x) * t, cy = base.y + (crown.y - base.y) * t;
        trunk.push(toGround(cx + nx * w, cy + ny * w));
        back.unshift(toGround(cx - nx * w, cy - ny * w));
    }
    const polys = [trunk.concat(back)];
    for (let j = 0; j < 8; j++) {
        const a = (j * 45 + 12) * RAD, reach = palm.frond * (0.75 + 0.25 * ((j * 0.618) % 1));
        // Fronds droop, so their shadows stretch a little along the way the light falls.
        const ex = Math.cos(a) + dir.su * 0.3, ey = (Math.sin(a) + dir.sv * 0.3) * FROND_FLATTEN;
        const e = Math.hypot(ex, ey) || 1;
        const px = -ey / e, py = ex / e;
        const side = [], other = [];
        for (let i = 0; i <= 6; i++) {
            const t = i / 6, w = 0.04 * Math.sin(Math.PI * Math.min(1, t * 1.15)) * (1 - 0.3 * t) + 0.006;
            const cx = crown.x + ex * reach * t, cy = crown.y + ey * reach * t;
            side.push(toGround(cx + px * w, cy + py * w));
            other.unshift(toGround(cx - px * w, cy - py * w));
        }
        polys.push(side.concat(other));
    }
    return polys;
}

// The shadows of things standing on the sand, from their outlines as seen from the front:
// each of `faces` a polygon of { u, v, up } (`up` in island units, as a palm's height is).
export function standingShadow(faces, dir) {
    if (!dir) return [];
    return faces.map(face => face.map(p => onSand({ u: p.u + dir.su * p.up * dir.per, v: p.v + dir.sv * p.up * dir.per })));
}

// The outline round a set of points { u, v } (the convex hull), going round.
function hull(points) {
    const p = points.slice().sort((a, b) => a.u - b.u || a.v - b.v);
    const cross = (o, a, b) => (a.u - o.u) * (b.v - o.v) - (a.v - o.v) * (b.u - o.u);
    const side = list => {
        const out = [];
        for (const q of list) {
            while (out.length >= 2 && cross(out[out.length - 2], out[out.length - 1], q) <= 0) out.pop();
            out.push(q);
        }
        return out.slice(0, -1);
    };
    return side(p).concat(side(p.slice().reverse()));
}

// The shadow of a block standing on the sand (a hut, a tent): `u0` to `u1` across and `v0` to
// `v1` deep, from `lift` up to `top` (in island units, as a palm's height is; a hut on stilts lets
// the light in under its floor). Each corner's shadow falls along the light; the shadow is the
// outline round them all.
export function blockShadow(block, dir) {
    if (!dir) return [];
    const corners = [];
    for (const h of [block.lift, block.top])
        for (const u of [block.u0, block.u1])
            for (const v of [block.v0, block.v1])
                corners.push({ u: u + dir.su * h * dir.per, v: v + dir.sv * h * dir.per });
    return [hull(corners).map(onSand)];
}
