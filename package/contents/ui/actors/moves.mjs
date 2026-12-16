// How the islander moves, shared by every script: standing, walking (eased, the walk cycle
// following the distance covered so the feet never slide; round something in the way),
// wading, following a path, and thought bubbles. States are as described in choreography.mjs.

import * as Sos from "../world/sos.mjs";

export const SPEED = 0.2;
export const RUN = 2.0;
const TURN = 0.35;
// He sleeps on his back facing right, so lying back puts his head towards the palm.
export const SLEEP_HEADING = 90;

export function sideOf(u) { return u < 0 ? -1 : 1; }

export function lerpAngle(a, b, t) {
    const d = ((b - a + 540) % 360) - 180;
    return a + d * t;
}

export function heading(du, dv) { return Math.atan2(du, dv) * 180 / Math.PI; }

export function mix(a, b, f) { return { u: a.u + (b.u - a.u) * f, v: a.v + (b.v - a.v) * f }; }
export function ease(x) { const c = Math.max(0, Math.min(1, x)); return 0.5 - 0.5 * Math.cos(Math.PI * c); }
// How deep he stands in the water at v (puppet units of him under the surface).
export function wading(v) { return Math.max(0, Math.min(1, (v - 1) / 0.35)) * 55; }

export function walkDuration(from, to, speed) {
    return Math.hypot(to.u - from.u, to.v - from.v) / speed * 1.25 + 0.3;
}

// A walk from `from` to `to` starting at t0: eased in and out; the walk cycle follows the
// distance covered, so the feet never slide.
export function walk(from, to, t0, t, speed, startHeading, endHeading) {
    const d = Math.hypot(to.u - from.u, to.v - from.v);
    const duration = walkDuration(from, to, speed);
    const x = Math.max(0, Math.min(1, (t - t0) / duration));
    const s = 0.5 - 0.5 * Math.cos(Math.PI * x);
    const travel = Math.atan2(to.u - from.u, to.v - from.v) * 180 / Math.PI;
    // (Clamped at 0 too: asked before the walk starts, he still faces where he did.)
    const turnIn = Math.max(0, Math.min(1, (t - t0) / TURN));
    const turnOut = Math.min(1, Math.max(0, (t0 + duration - t) / TURN));
    let h = d < 1e-6 ? endHeading : lerpAngle(startHeading, travel, turnIn);
    if (turnOut < 1) h = lerpAngle(endHeading, h, turnOut);
    const v = from.v + (to.v - from.v) * s;
    return {
        u: from.u + (to.u - from.u) * s, v, heading: h, sink: v > 1 ? wading(v) : 0,
        clip: "walk", clipTime: d * s / SPEED, rate: 1, duration,
        walked: d * s, dirU: d > 1e-6 ? (to.u - from.u) / d : 0, dirV: d > 1e-6 ? (to.v - from.v) / d : 0,
        bubble: null, props: {},
    };
}

// A walk along a route of points (from, round something, to), as `walk` is along one line:
// eased in and out over the whole length, turning at the corners as he gets to them.
export function routeDuration(points, speed) { return pathLength(points) / speed * 1.25 + 0.3; }

export function walkRoute(points, t0, t, speed, startHeading, endHeading) {
    if (points.length < 3) return walk(points[0], points[points.length - 1], t0, t, speed, startHeading, endHeading);
    const total = pathLength(points), duration = routeDuration(points, speed);
    const x = Math.max(0, Math.min(1, (t - t0) / duration));
    let left = total * (0.5 - 0.5 * Math.cos(Math.PI * x)), i = 1;
    const legOf = j => Math.hypot(points[j].u - points[j - 1].u, points[j].v - points[j - 1].v);
    while (i < points.length - 1 && left > legOf(i)) { left -= legOf(i); i++; }
    const a = points[i - 1], b = points[i], leg = legOf(i) || 1e-9, f = Math.min(1, left / leg);
    const at = { u: a.u + (b.u - a.u) * f, v: a.v + (b.v - a.v) * f };
    // Round each corner, his heading swings from one leg's way to the next's.
    const way = j => heading(points[j].u - points[j - 1].u, points[j].v - points[j - 1].v);
    const CORNER = 0.05;
    let travel = way(i);
    if (i > 1 && left < CORNER) travel = lerpAngle(way(i - 1), way(i), 0.5 + 0.5 * left / CORNER);
    else if (i < points.length - 1 && leg - left < CORNER) travel = lerpAngle(way(i), way(i + 1), 0.5 - 0.5 * (leg - left) / CORNER);
    const turnIn = Math.max(0, Math.min(1, (t - t0) / TURN)), turnOut = Math.min(1, Math.max(0, (t0 + duration - t) / TURN));
    let h = lerpAngle(startHeading, travel, turnIn);
    if (turnOut < 1) h = lerpAngle(endHeading, h, turnOut);
    const walked = total * (0.5 - 0.5 * Math.cos(Math.PI * x));
    // His steps follow the distance as it looks on screen, leg by leg (`walkedU`), as the way
    // he goes changes at the corners.
    let seen = Sos.seen(a, at);
    for (let j = 1; j < i; j++) seen += Sos.seen(points[j - 1], points[j]);
    return {
        u: at.u, v: at.v, heading: h, sink: at.v > 1 ? wading(at.v) : 0,
        clip: "walk", clipTime: walked / SPEED, rate: 1, duration, walked, walkedU: seen,
        dirU: (b.u - a.u) / leg, dirV: (b.v - a.v) / leg, bubble: null, props: {},
    };
}

// The way from `from` to `to` round the things in `keepClear` ({ u, v } with the room to give
// them, `ru` across and `rv` in depth): if the straight line would cross one, a corner beside
// it, on the side the line passes (dead on, the side behind it, up the beach, or across it
// towards the middle of the island), out far enough that neither leg cuts in. Going to or from
// somewhere close by it, he gives it what room he can (`least`, a share of the room, at the
// very least).
export function route(from, to, keepClear, least = 0.65) {
    for (const c of keepClear || []) {
        const n = p => ({ x: (p.u - c.u) / c.ru, y: (p.v - c.v) / c.rv });
        const a = n(from), b = n(to);
        const room = Math.min(1, Math.hypot(a.x, a.y) - 0.02, Math.hypot(b.x, b.y) - 0.02);
        if (room < least) continue;
        const near = (p, q) => {
            const dx = q.x - p.x, dy = q.y - p.y, len2 = dx * dx + dy * dy;
            const f = len2 < 1e-12 ? 0 : Math.max(0, Math.min(1, -(p.x * dx + p.y * dy) / len2));
            return { x: p.x + dx * f, y: p.y + dy * f };
        };
        const p = near(a, b), d = Math.hypot(p.x, p.y);
        if (d >= room) continue;
        let ox, oy;
        if (d > 1e-3) { ox = p.x / d; oy = p.y / d; }
        else {
            const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
            [ox, oy] = [-dy / len, dx / len];
            if (oy > 1e-6 || (Math.abs(oy) <= 1e-6 && ox * c.u > 0)) [ox, oy] = [-ox, -oy];
        }
        for (const out of [1.1, 1.3, 1.55, 1.9, 2.4]) {
            const via = { x: ox * out * room, y: oy * out * room };
            const p1 = near(a, via), p2 = near(via, b);
            if (Math.min(Math.hypot(p1.x, p1.y), Math.hypot(p2.x, p2.y)) >= Math.min(room, Math.max(least, 0.92 * room)) || out === 2.4)
                return [from, { u: c.u + via.x * c.ru, v: c.v + via.y * c.rv }, to];
        }
    }
    return [from, to];
}

export function still(spot, h, clip, clipTime, extra = {}) {
    return Object.assign({ u: spot.u, v: spot.v, heading: h, clip, clipTime, rate: 1, bubble: null, props: {} }, extra);
}

export function bubble(icon, local, from, to) {
    return local >= from && local < to ? { icon, age: local - from } : null;
}

// Wading in or out over 2.5 seconds.
export function wade(from, to, t0, t, extra = {}) {
    const f = ease((t - t0) / 2.5), at = mix(from, to, f), d = Math.hypot(to.u - from.u, to.v - from.v) || 1;
    return Object.assign(still(at, Math.atan2(to.u - from.u, to.v - from.v) * 180 / Math.PI, "walk", d * f / SPEED),
                         { walked: d * f, dirU: (to.u - from.u) / d, dirV: (to.v - from.v) / d, sink: wading(at.v) }, extra);
}

// Swimming, he is this far down in the water (pixels at full size).
export const SWIM_DEPTH = 62;

// Wading ashore from a swim: he comes up out of swimming depth over the first second, rather
// than popping up to wading depth the moment his feet touch.
export function ashore(from, to, t0, t, extra = {}) {
    const w = wade(from, to, t0, t, extra);
    w.sink += Math.max(0, SWIM_DEPTH - wading(from.v)) * (1 - ease(Math.min(1, (t - t0) / 1.1)));
    return w;
}

// Swimming depth eased in over the first second of a swim started `since` seconds ago from
// wading at v.
export function swimDepth(since, v) {
    return wading(v) + (SWIM_DEPTH - wading(v)) * ease(Math.min(1, Math.max(0, since) / 1.1));
}

// Where along a path of points (at a steady `speed`, t seconds in) something is: { u, v,
// du, dv (the leg's direction), s (distance so far), seen (that distance as it looks on
// screen, in u units), done }.
export function alongPath(points, t, speed) {
    let s = Math.max(0, t * speed), seen = 0;
    for (let i = 0; i < points.length - 1; i++) {
        const a = points[i], b = points[i + 1], len = Math.hypot(b.u - a.u, b.v - a.v);
        if (s <= len || i === points.length - 2) {
            const f = len > 0 ? Math.min(1, s / len) : 1, at = mix(a, b, f);
            return { u: at.u, v: at.v, du: (b.u - a.u) / (len || 1), dv: (b.v - a.v) / (len || 1),
                     s: Math.min(s, len), seen: seen + Sos.seen(a, at), done: s >= len && i === points.length - 2 };
        }
        s -= len;
        seen += Sos.seen(a, b);
    }
    const last = points[points.length - 1];
    return { u: last.u, v: last.v, du: 0, dv: 1, s: 0, seen, done: true };
}

export function pathLength(points) {
    return points.slice(1).reduce((sum, q, i) => sum + Math.hypot(q.u - points[i].u, q.v - points[i].v), 0);
}

// Walking (or running) a path at a steady speed, facing the way he goes; his steps follow the
// distance as it looks on screen (`walkedU`), since the direction keeps changing.
export function walkPath(points, t, speed, extra = {}) {
    const at = alongPath(points, t, speed);
    return Object.assign(still(at, heading(at.du, at.dv), "walk", 0, { walkedU: at.seen, sink: at.v > 1 ? wading(at.v) : 0 }), extra);
}

// ---- getting into and out of where his routine has him --------------------------------------
// Some states he can't simply walk into or out of: up the palm, in the hammock (or on a deck),
// in the water or round the back of the island, down a hole, lying or sitting down, indoors in
// his shelter. Walking back into his routine, he goes to the state's footing and gets in over
// its last GET_IN seconds (rejoin; `getIn` for a state that takes its own time); leaving it,
// he gets out first (depart). Without this he would pop: stand at the palm's foot and be two
// thirds of the way up the next moment.
export const GET_IN = 1.6;

export function awkward(s) {
    return !!s && (s.climb !== undefined || (s.lift || 0) > 0.5 || s.clip === "swim" || !!s.behind || !!s.inHole || !!s.buried
        || (s.sink || 0) > wading(s.v) + 2 || s.clip === "sleep" || s.clip === "sit" || !!s.indoors);
}

// How long getting into (or out of) state s takes: nothing, if he can simply walk into it.
// (A swimmer far out, or round the side of the island, is further from his footing than a
// stride and a splash cover: that takes as long as it takes, at REACH a second.)
const REACH = 0.6;
export function getIn(s) {
    if (!awkward(s)) return 0;
    if (s.indoors) return s.indoors.takes;
    if (s.clip !== "swim" && !s.behind && !(s.v > 1.02)) return GET_IN;
    const at = footing(s);
    return Math.max(GET_IN, Math.hypot(s.u - at.u, s.v - at.v) / REACH);
}

// Indoors (`s.indoors`, camp.mjs bedOf: his shelter, `s` asleep inside it): part way (f, 0 to 1)
// in from standing at its door. He steps in through it (stooping under a low roof), fading
// from sight as he goes; into a hut on stilts he climbs the ladder first and goes along its
// front to the door. Then he is seen lying inside (`s` itself, fading in).
// A room whose door shuts behind him (`shut`: the privy) he is not seen in at all: the door
// opens (`props.door`, 0 shut to 1 wide open, for the looks to draw), he steps in out of sight,
// and it closes. `out`: he is on his way out of it, so facing the way he comes.
function goingIndoors(s, f, t, out) {
    const bed = s.indoors, props = s.props || {}, settle = 0.8;
    if (bed.shut) {
        const opens = 0.24, closes = 0.78;
        const door = ease(Math.min(1, f / opens)) * (1 - ease(Math.max(0, (f - closes) / (1 - closes))));
        const ajar = Object.assign({}, props, { door });
        if (f < opens) return still(bed.door, out ? 0 : 180, "idle", t, { props: ajar, private: true });
        if (f >= closes) return Object.assign({}, s, { fade: 0, bubble: null, props: ajar });
        const g = (f - opens) / (closes - opens), e = ease(g), d = Math.hypot(s.u - bed.door.u, s.v - bed.door.v) || 1e-6;
        return Object.assign(still(mix(bed.door, s, e), out ? 0 : 180, "walk", d * (out ? 1 - e : e) / SPEED),
                             { walked: d * (out ? 1 - e : e), dirU: (out ? -1 : 1) * (s.u - bed.door.u) / d, dirV: (out ? -1 : 1) * (s.v - bed.door.v) / d,
                               fade: 1 - ease(Math.max(0, Math.min(1, (g - 0.35) / 0.55))), props: ajar, private: true });
    }
    if (f >= settle) return Object.assign({}, s, { fade: ease((f - settle) / (1 - settle)), bubble: null });
    const g = f / settle, gone = x => 1 - ease(Math.max(0, Math.min(1, x)));
    const stride = (a, b, e, extra) => {
        const d = Math.hypot(b.u - a.u, b.v - a.v) || 1e-6;
        return Object.assign(still(mix(a, b, e), heading(b.u - a.u, b.v - a.v), "walk", d * e / SPEED),
                             { walked: d * e, dirU: (b.u - a.u) / d, dirV: (b.v - a.v) / d }, extra);
    };
    if (bed.ladder) {
        const up = 0.4, along = 0.88;
        if (g < up) {
            const e = ease(g / up);
            return still(mix(bed.ladder.foot, bed.ladder.top, e), 90, "climb", t, { lift: (bed.ladder.lift || bed.lift) * e, props });
        }
        // (Along the floor, level: as high above the sand as it lies below.)
        if (g < along) {
            const e = ease((g - up) / (along - up)), top = bed.ladder.lift || bed.lift;
            return stride(bed.ladder.top, s, e, { lift: top + (bed.lift - top) * e, props });
        }
        return still(s, 180, "idle", t, { lift: bed.lift, fade: gone((g - along) / (1 - along)), props });
    }
    if (bed.stoop) return still(mix(bed.door, s, ease(g)), 180, "crouchFront", 1.5 * ease(Math.min(1, g * 1.6)), { fade: gone((g - 0.45) / 0.55), props });
    return stride(bed.door, s, ease(g), { fade: gone((g - 0.45) / 0.55), props });
}

// Where he stands to get into (or out of) state s.
export function footing(s) {
    if (s.indoors) return s.indoors.door;
    if (s.clip === "swim" || s.behind || s.v > 1.02) return { u: Math.max(-0.95, Math.min(0.95, s.u)), v: 0.94 };
    if ((s.lift || 0) > 0.5) return { u: s.u, v: Math.min(0.95, s.v + 0.06) };
    return { u: s.u, v: Math.min(1, s.v) };
}

// Part way (f, 0 to 1) from standing at its footing into state s; run backwards, getting out
// (`out`, where it matters which way he is going).
export function gettingIn(s, f, t, out = false) {
    if (s.indoors) return goingIndoors(s, f, t, out);
    const at = footing(s), e = ease(f), h = s.heading || 0, props = s.props || {};
    if (s.climb !== undefined) return still(at, h, "climb", t, { climb: s.climb * e, props });
    if (s.clip === "swim" || s.behind || s.v > 1.02) {
        const pos = mix(at, s, e);
        return still(pos, h, e < 0.6 ? "walk" : "swim", t, { sink: Math.max(wading(pos.v), (s.sink || 0) * e), behind: !!s.behind && e > 0.7 });
    }
    if ((s.lift || 0) > 0.5) return e < 0.5 ? still(at, h, "crouchFront", 1.5 * e * 2, { props })
                                            : still(s, h, s.clip, t, { lift: s.lift * (e - 0.5) * 2, centred: s.centred, props });
    if (s.inHole || s.buried || (s.sink || 0) > 2) return still(at, h, "crouchFront", 1.5 * e, { sink: (s.sink || 0) * e, props });
    if (s.clip === "sleep") return still(s, h, "crouch", 1.5 * e, { props });
    if (s.clip === "sit") return still(s, h, "crouchFront", 1.5 * e, { props });
    return still(s, h, s.clip === "walk" ? "idle" : s.clip, t, { props });
}

// Walking from `from` (setting off at t0) back into his routine, which has him in `dest` at
// `end`: quickly enough to make it, getting into it at the end if it is awkward. `props`: what
// he carries on the way.
export function rejoin(from, dest, t0, t, end, speed, props) {
    const hard = awkward(dest), target = hard ? footing(dest) : dest, lead = getIn(dest);
    const fast = Math.max(speed, Math.hypot(target.u - from.u, target.v - from.v) * 1.25 / Math.max(0.5, end - lead - t0 - 0.35));
    const w = walk(from, target, t0, t, fast, from.heading || 0, dest.heading || 0);
    const there = t0 + w.duration;
    if (t < there) return props ? Object.assign(w, { props }) : w;
    // (How he feels there comes back with him: `mood`, where the state says it outright.)
    const feels = dest.mood ? { mood: dest.mood } : {};
    if (!hard) return still(dest, dest.heading || 0, dest.clip === "walk" ? "idle" : dest.clip, t,
                            Object.assign({ props: dest.props || {}, sink: dest.sink || 0, centred: dest.centred }, feels));
    // Where he stays put (lying, sitting, in the hammock, down a hole) he settles in as soon as
    // he gets there; into something that moves (the water, up the palm) only at the end, so he
    // meets it where it is then.
    const settles = dest.clip === "sleep" || dest.clip === "sit" || (dest.lift || 0) > 0.5 || !!dest.inHole || !!dest.buried || !!dest.indoors;
    const from2 = settles ? there : end - lead;
    if (t >= from2 && t < from2 + lead) return gettingIn(dest, (t - from2) / lead, t);
    if (settles && t >= from2 + lead)
        return still(dest, dest.heading || 0, dest.clip, t, Object.assign({ lift: dest.lift, sink: dest.sink, centred: dest.centred, inHole: dest.inHole,
                                                                            buried: dest.buried, indoors: dest.indoors, props: dest.props || {} }, feels));
    return still(target, dest.heading || 0, "idle", t, { props: props || {} });
}

// Leaving state `here` at t0 to go somewhere: while still getting out, { state }; then
// { from, start }: where and when he sets off walking.
export function depart(here, t0, t) {
    if (!awkward(here)) return { from: here, start: t0 };
    const takes = getIn(here);
    if (t < t0 + takes) return { state: gettingIn(here, 1 - (t - t0) / takes, t, true) };
    return { from: footing(here), start: t0 + takes };
}
