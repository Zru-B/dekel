// Visitors from the sea (choreography.mjs asks them before his routine): pirates who now and
// then anchor off the island, row ashore and make off with his materials, and, very rarely, a
// real rescue that takes him away for a few hours, until he swims back.
//
// Each island has its own visitors (its own dice). Both are pure functions of the clock and the
// place. `ships` and `boats` are drawn by the looks: a ship at sea (u across, d out to sea, as for
// drifting bottles) and a rowboat between the ship and the beach (`f` 0 at the ship, 1 on the
// beach). `crew` are people ashore, in island points like his state, with a `costume`.

import { hash } from "../world/shapes.mjs";
import { sunPosition } from "../calendar/sun.mjs";
import { SPEED, RUN, sideOf, mix, ease, wading, walkDuration, walk, still, bubble, wade, depart, rejoin, ashore, SWIM_DEPTH } from "./moves.mjs";
import * as Camp from "./camp.mjs";

const SLOT = 90;

function solarHour(t, ctx) {
    // Visitors keep to the real clock, as his routine does, even under a fixed sky.
    return ((12 + sunPosition(t * 1000, ctx.lat ?? 31.78, ctx.lon ?? 35.22).hourAngle / 15) + 24) % 24;
}

// ---- when ---------------------------------------------------------------------------------------
// Pirates: in each week, seven times in ten, on a day the dice pick, between 9 and 3 by the sun,
// and not before he has been on the island a week (they come for his materials). The rescue: in
// each 120 days, one time in two. `force` (the preview's) starts one every 16 slots (or, for
// the rescue, every three and a half hours).
const KINDS = {
    pirates: { window: 7 * 86400, chance: 0.7, salt: 41.3, after: 7 * 86400 },
    rescue: { window: 120 * 86400, chance: 0.5, salt: 53.9, after: 30 * 86400 },
    // A delivery at lunchtime, about one month in two (see docs/SPOILERS.md).
    pizza: { window: 30 * 86400, chance: 0.6, salt: 61.7, after: 10 * 86400, hours: [12, 13.5] },
};

const starts = new Map();

function startOf(kind, w, ctx) {
    const key = [kind, w, ctx.lat, ctx.lon, ctx.seed, ctx.arrival].join("|");
    if (starts.has(key)) return starts.get(key);
    const K = KINDS[kind], r = w + (ctx.seed || 0) * 3.37;
    let T = null;
    if (hash(r * K.salt) < K.chance) {
        let k = Math.floor((w * K.window + hash(r * K.salt * 1.9 + 0.4) * (K.window - 86400)) / SLOT);
        const [from, to] = K.hours || [9, 15];
        for (let guard = 0; guard < 2000; guard++, k++) {
            const h = solarHour(k * SLOT, ctx);
            if (h > from && h < to) break;
        }
        T = k * SLOT;
        if (!(ctx.arrival > 0) || T < ctx.arrival + K.after) T = null;
    }
    if (starts.size > 64) starts.delete(starts.keys().next().value);
    starts.set(key, T);
    return T;
}

function forced(kind, t, ctx, length) {
    if (ctx.force !== kind) return null;
    const span = Math.max(16, Math.ceil((length + 600) / SLOT)) * SLOT, T = Math.floor(t / span) * span;
    const h = solarHour(T, ctx);
    return h > 7 && h < 17 ? T : null;
}

// The visit of this kind under way at t: { T, side, ...timeline }, or null.
function visitAt(kind, t, ctx, length) {
    const f = forced(kind, t, ctx, length);
    if (f !== null) return t >= f && t < f + length ? f : null;
    const W = KINDS[kind].window, w = Math.floor(t / W);
    for (const i of [w - 1, w]) {
        const T = startOf(kind, i, ctx);
        if (T !== null && t >= T && t < T + length) return T;
    }
    return null;
}

// ---- the pirate raid ------------------------------------------------------------------------------
const PIRATE_SPEED = SPEED * 0.9;

function raidTimes(side) {
    const beach = { u: side * 0.62, v: 1.0 };
    const ashore = [{ u: beach.u - side * 0.07, v: 0.95 }, { u: beach.u + side * 0.05, v: 0.98 }];
    const loot = [Camp.PILE_STAND, { u: Camp.PILE_STAND.u + 0.1, v: Camp.PILE_STAND.v + 0.07 }];
    const walkFor = Math.max(...[0, 1].map(i => walkDuration(ashore[i], loot[i], PIRATE_SPEED)));
    const t = { anchored: 80, rowOut: 100, ashore: 160, landed: 162 };
    t.walk = t.landed + 2.5;
    t.atPile = t.walk + walkFor + 0.8;
    t.looted = t.atPile + 4;
    t.back = t.looted + walkFor + 0.8;
    t.rowBack = t.back + 2.5;
    t.aboard = t.rowBack + 60;
    t.sail = t.aboard + 8;
    t.gone = t.sail + 110;
    return { t, beach, ashore, loot, boatAt: { u: beach.u, v: 1.08 } };
}

const RAID_LENGTH = 520;

function sideOfRaid(T, ctx) { return hash(T * 0.0137 + (ctx.seed || 0)) < 0.5 ? -1 : 1; }

export function raidAt(t, ctx) {
    const T = visitAt("pirates", t, ctx, RAID_LENGTH);
    if (T === null) return null;
    const side = sideOfRaid(T, ctx), R = raidTimes(side), s = t - T;
    if (s >= R.t.gone) return null;
    return Object.assign({ T, side, s }, R);
}

// How many times pirates came between two moments.
export function raidsBetween(from, to, ctx) {
    const W = KINDS.pirates.window;
    let n = 0;
    for (let w = Math.floor(from / W); w <= Math.floor(to / W); w++) {
        const T = startOf("pirates", w, ctx);
        if (T !== null && T >= from && T < to) n++;
    }
    return n;
}

// When pirates last took his materials before t (for the pile), or -Infinity.
export function lastLoot(t, ctx) {
    let best = -Infinity;
    const W = KINDS.pirates.window, w = Math.floor(t / W);
    for (const i of [w - 1, w]) {
        const T = startOf("pirates", i, ctx);
        if (T === null) continue;
        const at = T + raidTimes(sideOfRaid(T, ctx)).t.looted;
        if (at <= t && at > best) best = at;
    }
    return best;
}

// The pirates' ship and rowboat, and the pirates ashore.
function raidScene(R) {
    const { t, side, s } = R;
    const anchor = { u: side * 1.55, d: 0.34 }, far = { u: side * 3, d: 0.36 };
    let ship;
    if (s < t.anchored) ship = Object.assign({ phase: "sailing" }, mixSea(far, anchor, ease(s / t.anchored)));
    else if (s < t.sail) ship = Object.assign({ phase: "anchored" }, anchor);
    else ship = Object.assign({ phase: "sailing" }, mixSea(anchor, far, ease((s - t.sail) / (t.gone - t.sail))));
    ship.kind = "pirate";
    ship.dir = s < t.sail ? -side : side;
    let boat = null;
    const sea = { u: anchor.u - side * 0.15, d: anchor.d - 0.04 };
    if (s >= t.rowOut && s < t.ashore) boat = { sea, beach: R.boatAt, f: ease((s - t.rowOut) / (t.ashore - t.rowOut)), seated: ["pirate", "pirate"], rowing: true };
    else if (s >= t.ashore && s < t.rowBack) boat = { sea, beach: R.boatAt, f: 1, seated: s < t.landed ? ["pirate", "pirate"] : [], rowing: false };
    else if (s >= t.rowBack && s < t.aboard) boat = { sea, beach: R.boatAt, f: 1 - ease((s - t.rowBack) / (t.aboard - t.rowBack)), seated: ["pirate", "pirate"], cargo: true, rowing: true };
    const crew = [];
    if (s >= t.landed && s < t.rowBack) {
        for (const i of [0, 1]) {
            const from = R.ashore[i], to = R.loot[i], lag = i * 0.8;
            let st;
            if (s < t.walk) st = wade(R.boatAt, from, t.landed, s);
            else if (s < t.atPile) st = walk(from, to, t.walk + lag, s, PIRATE_SPEED, 0, 0);
            else if (s < t.looted) st = still(to, 0, "crouchFront", s - t.atPile, { props: s - t.atPile > 2 ? { held: "plank" } : {} });
            else if (s < t.back) st = Object.assign(walk(to, from, t.looted + lag, s, PIRATE_SPEED, 0, 0), { props: { held: "plank" } });
            else st = Object.assign(wade(from, R.boatAt, t.back, s), { props: { held: "plank" } });
            st.props = st.props || {};
            crew.push(Object.assign(st, { costume: "pirate", who: "pirate" + i, bubble: i === 0 && s > t.atPile && s < t.atPile + 3 ? { icon: "grawlix", age: s - t.atPile } : null }));
        }
    }
    return { ships: [ship], boats: boat ? [boat] : [], crew };
}

function mixSea(a, b, f) { return { u: a.u + (b.u - a.u) * f, d: a.d + (b.d - a.d) * f }; }

// He sees them SEEN seconds into the visit that began at T and runs from where his day had him
// (`here`) to `to`: { state } on the way, then { there }, the second of the visit he got there.
function hurryTo(here, to, T, s, SEEN, pace) {
    // Out of whatever he was in first (up the palm, the hammock, the water).
    const leave = depart(here, T + SEEN, T + s);
    if (leave.state) return { state: Object.assign(leave.state, { bubble: bubble("exclaim", s, SEEN, SEEN + 2) }) };
    const up = leave.start - T;
    if (s < up + 1.5) return { state: still(leave.from, 0, "startle", s - up, { bubble: bubble("exclaim", s, SEEN, SEEN + 2) }) };
    const run = walk(leave.from, to, T + up + 1.5, T + s, SPEED * RUN * pace, leave.from.heading || 0, 0);
    const there = up + 1.5 + run.duration;
    return s < there ? { state: run } : { there };
}

// Him, while the pirates are about: he spots the sail, runs off to the far side and buries
// himself in the sand up to the neck, watching; when they have gone he climbs out, runs to his
// empty pile, and lets them have it. `routine(t)` is what he would otherwise be doing.
export function hideFromPirates(R, ctx, routine) {
    const { t, side, s, T } = R;
    const SEEN = 25;
    if (s < SEEN) return null;
    const here = routine(T + SEEN), hide = { u: -side * 0.55, v: -0.3 };
    const pace = Math.max(0.75, Math.min(2, ctx.pace ?? 1));
    const go = hurryTo(here, hide, T, s, SEEN, pace);
    if (go.state) return go.state;
    const there = go.there;
    const hole = { props: { dig: { at: hide, depth: 1, fly: s < there + 2 } } };
    if (s < there + 2) return still(hide, 0, "crouchFront", s - there, Object.assign({ sink: 85 * ease((s - there) / 2), inHole: true }, hole));
    const out = t.rowBack + 25;
    if (s < out) {
        const peek = (s - there) % 14;
        return still(hide, 0, "idle", s, Object.assign({ sink: 85, inHole: true }, hole,
            { bubble: peek > 4 && peek < 6.5 ? { icon: peek < 5.2 ? "exclaim" : "question", age: peek - 4 } : null }));
    }
    if (s < out + 2) return still(hide, 0, "crouchFront", 1.5 - (s - out) * 0.75, Object.assign({ sink: 85 * (1 - ease((s - out) / 2)), inHole: true }, hole));
    const pile = Camp.PILE_STAND, dash = walk(hide, pile, T + out + 2, T + s, SPEED * RUN * pace, 0, 0);
    const atPile = out + 2 + dash.duration;
    if (s < atPile) return dash;
    if (s < atPile + 4) return still(pile, 0, "facepalm", s - atPile, { bubble: bubble("sigh", s - atPile, 0.2, 3.5) });
    if (s < atPile + 7) return still(pile, 0, "fist", s - atPile - 4, { bubble: bubble("grawlix", s - atPile - 4, 0, 3) });
    // Back to his day, arriving as the raid's time runs out.
    return rejoin(pile, routine(T + t.gone), T + atPile + 7, T + s, T + t.gone, SPEED * pace);
}

// ---- the rescue ----------------------------------------------------------------------------------
// A white ship anchors, a sailor rows to the beach; he dances on the sand, wades out, climbs in
// and is rowed away, and the ship sails off with him. The island stays empty (`away`) for three
// hours, until he swims back round the point and wades ashore, glad to be home.
const AWAY = 3 * 3600;

function rescueTimes(side) {
    const t = { anchored: 80, rowOut: 100, ashore: 160, aboardBoat: 170, rowBack: 172, aboard: 232, sail: 240, gone: 350 };
    t.back = AWAY;
    t.swimIn = t.back;
    t.end = t.back + 40;
    return { t, beach: { u: side * 0.62, v: 0.96 }, boatAt: { u: side * 0.62, v: 1.08 } };
}

export function rescueAt(t, ctx) {
    const T = visitAt("rescue", t, ctx, AWAY + 60);
    if (T === null) return null;
    const side = hash(T * 0.0173 + (ctx.seed || 0)) < 0.5 ? -1 : 1, R = rescueTimes(side), s = t - T;
    if (s >= R.t.end) return null;
    return Object.assign({ T, side, s }, R);
}

function rescueScene(R) {
    const { t, side, s } = R;
    const anchor = { u: side * 1.55, d: 0.34 }, far = { u: side * 3, d: 0.36 };
    const ships = [], boats = [];
    if (s < t.gone) {
        let ship;
        if (s < t.anchored) ship = mixSea(far, anchor, ease(s / t.anchored));
        else if (s < t.sail) ship = anchor;
        else ship = mixSea(anchor, far, ease((s - t.sail) / (t.gone - t.sail)));
        ships.push(Object.assign({ kind: "rescue", dir: s < t.sail ? -side : side }, ship));
    }
    const sea = { u: anchor.u - side * 0.15, d: anchor.d - 0.04 };
    if (s >= t.rowOut && s < t.ashore) boats.push({ sea, beach: R.boatAt, f: ease((s - t.rowOut) / (t.ashore - t.rowOut)), seated: ["sailor"], rowing: true });
    else if (s >= t.ashore && s < t.rowBack) boats.push({ sea, beach: R.boatAt, f: 1, seated: s < t.aboardBoat ? ["sailor"] : ["sailor", "islander"], rowing: false });
    else if (s >= t.rowBack && s < t.aboard) boats.push({ sea, beach: R.boatAt, f: 1 - ease((s - t.rowBack) / (t.aboard - t.rowBack)), seated: ["sailor", "islander"], rowing: true });
    return { ships, boats, crew: [] };
}

// Him during the rescue: he spots the ship, runs to the beach and dances while the boat comes,
// wades out and climbs in; then he is away; then he swims back in from the side.
export function rescued(R, ctx, routine) {
    const { t, side, s, T } = R;
    const SEEN = 25, pace = Math.max(0.75, Math.min(2, ctx.pace ?? 1));
    if (s < SEEN) return null;
    if (s < t.aboardBoat) {
        const here = routine(T + SEEN), beach = R.beach;
        const go = hurryTo(here, beach, T, s, SEEN, pace);
        if (go.state) return go.state;
        if (s < t.ashore + 3) return still(beach, 0, "celebrate", s, { bubble: bubble("heart", (s - SEEN) % 12, 1, 4) });
        return wade(beach, R.boatAt, t.ashore + 3, s, { bubble: bubble("heart", s - t.ashore, 3, 7) });
    }
    if (s < t.swimIn) return still(R.boatAt, 0, "idle", s, { away: true });
    // Swimming back in from the side, then ashore, glad to be home.
    const start = { u: side * 1.38, v: 1.3 }, shore = { u: side * 0.7, v: 1.22 }, dry = { u: side * 0.6, v: 0.86 };
    const swim = Math.hypot(shore.u - start.u, shore.v - start.v) / 0.1, w = s - t.swimIn;
    if (w < swim) return still(mix(start, shore, w / swim), 0, "swim", s, { sink: SWIM_DEPTH });
    if (w < swim + 2.5) return ashore(shore, dry, swim, w);
    if (w < swim + 6) return still(dry, 0, "celebrate", w - swim - 2.5, { bubble: bubble("heart", w - swim - 2.5, 0, 3.5) });
    return rejoin(dry, routine(T + t.end), T + t.swimIn + swim + 6, T + s, T + t.end, SPEED * pace);
}

// ---- a delivery ----------------------------------------------------------------------------------
// A little boat comes straight in from the open sea with a courier at the oars and something
// flat and square; he can't believe it, wades out, takes it, and has the best lunch in months.
const DELIVERY = { arrive: 50, handed: 58, away: 110, end: 150 };

// The visit that has him busy at t, as { start, end }, or null (for pokes to wait for).
export function busyAt(t, ctx) {
    const raid = raidAt(t, ctx);
    if (raid) return { start: raid.T, end: raid.T + raid.t.gone };
    const rescue = rescueAt(t, ctx);
    if (rescue) return { start: rescue.T, end: rescue.T + rescue.t.end };
    const T = visitAt("pizza", t, ctx, DELIVERY.end);
    return T === null ? null : { start: T, end: T + DELIVERY.end };
}

export function deliveryAt(t, ctx) {
    const T = visitAt("pizza", t, ctx, DELIVERY.end);
    if (T === null) return null;
    return { T, s: t - T, side: hash(T * 0.0191 + (ctx.seed || 0)) < 0.5 ? -1 : 1 };
}

function deliveryScene(D) {
    const sea = { u: D.side * 2.6, d: 0.28 }, beach = { u: D.side * 0.62, v: 1.12 }, s = D.s;
    let f = -1;
    if (s < DELIVERY.arrive) f = s / DELIVERY.arrive;
    else if (s < DELIVERY.handed) f = 1;
    else if (s < DELIVERY.away) f = 1 - (s - DELIVERY.handed) / (DELIVERY.away - DELIVERY.handed);
    return { ships: [], crew: [], boats: f < 0 ? [] : [{ sea, beach, f: f * f * (3 - 2 * f), seated: ["courier"], rowing: s < DELIVERY.arrive || s >= DELIVERY.handed,
                                                         cargo: false, parcel: s < DELIVERY.handed - 2 }] };
}

export function delivered(D, ctx, routine) {
    const { s, T, side } = D, SEEN = 12, pace = Math.max(0.75, Math.min(2, ctx.pace ?? 1));
    if (s < SEEN) return null;
    const here = routine(T + SEEN), beach = { u: side * 0.6, v: 0.9 }, boat = { u: side * 0.62, v: 1.08 };
    const go = hurryTo(here, beach, T, s, SEEN, pace);
    if (go.state) return go.state;
    if (s < DELIVERY.arrive) return still(beach, 0, "celebrate", s, { bubble: bubble("question", (s - SEEN) % 10, 1, 4) });
    if (s < DELIVERY.arrive + 2.5) return wade(beach, boat, DELIVERY.arrive, s);
    const box = { props: { held: "pizza" } };
    if (s < DELIVERY.handed) return still(boat, 0, "idle", s, Object.assign({ sink: wading(boat.v) }, s > DELIVERY.handed - 2 ? box : {}));
    if (s < DELIVERY.handed + 2.5) return wade(boat, beach, DELIVERY.handed, s, box);
    if (s < DELIVERY.handed + 5) return still(beach, 0, "celebrate", s, Object.assign({ bubble: bubble("heart", s, DELIVERY.handed + 2.5, DELIVERY.handed + 5) }, box));
    if (s < DELIVERY.away + 10) return still(beach, 0, "sit", s, Object.assign({ bubble: bubble("pizza", (s - DELIVERY.handed) % 14, 8, 11) }, box));
    return rejoin(beach, routine(T + DELIVERY.end), T + DELIVERY.away + 10, T + s, T + DELIVERY.end, SPEED * pace);
}

// ---- for the looks -------------------------------------------------------------------------------
// Ships, rowboats and crew about this island at t.
export function visitorsAt(t, ctx) {
    const raid = raidAt(t, ctx);
    if (raid) return raidScene(raid);
    const rescue = rescueAt(t, ctx);
    if (rescue) return rescueScene(rescue);
    const delivery = deliveryAt(t, ctx);
    if (delivery) return deliveryScene(delivery);
    return { ships: [], boats: [], crew: [] };
}
