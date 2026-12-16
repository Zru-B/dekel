// More ways he tries to get off the island (choreography.mjs runs them; they always fail):
// a signal fire, a lookout from the top of the palm, swimming for it, and digging a tunnel.
// Scripts are pure functions of the plan and the seconds since he got to its spot; `props`
// tell the looks what to draw (world/Props.qml).

import { hash } from "../world/shapes.mjs";
import { SPEED, RUN, sideOf, heading, mix, ease, wading, walkDuration, walk, still, bubble, wade, ashore, SWIM_DEPTH } from "./moves.mjs";

// ---- the signal fire ----------------------------------------------------------------------------
// He stacks driftwood into a tall pile on the beach, lights it, and sends up a column of smoke,
// waving at the horizon. Nothing comes; he sits and watches it burn. Sometimes the wind turns
// and blows the whole lot into his face.
export function beaconSpot(k) {
    const side = hash(k * 4.7) < 0.5 ? -1 : 1;
    return { u: side * (0.36 + 0.12 * hash(k * 2.2)), v: 0.58 };
}

function beaconAt(p) { const side = sideOf(p.spot.u); return { u: p.spot.u + side * 0.2, v: p.spot.v + 0.05 }; }

export function beaconEnd(p) {
    return p.roll >= 0.55 ? { u: p.spot.u - sideOf(p.spot.u) * 0.24, v: p.spot.v - 0.04 } : p.spot;
}

// Some days a whale comes up beside the island just as it is burning well, and blows: its
// spout comes down on the fire, and on him (`props.whale`, as the looks draw one: wildlife.mjs;
// `props.spray`, the water on its way).
const WHALE_UP = 23, WHALE_BLOWS = 28.2, DOUSED = 29.7;
function whaleBy(side, t) {
    if (t < WHALE_UP || t > 39) return null;
    const roll = t < 28 ? 0.15 * (t - WHALE_UP) / 5 : t < 30 ? 0.15 + 0.35 * (t - 28) / 2 : t < 33 ? 0.5 : Math.min(1, 0.5 + 0.5 * (t - 33) / 6);
    return { u: side * 1.5, d: 0.03, dir: -side, roll, spout: t >= WHALE_BLOWS && t < WHALE_BLOWS + 1.6 ? (t - WHALE_BLOWS) / 1.6 : -1, near: true };
}

export function signalFire(p, t) {
    const side = sideOf(p.spot.u), fire = beaconAt(p), toFire = side * 90, smokeBack = p.roll >= 0.55, whale = p.roll >= 0.3 && !smokeBack;
    const doused = whale && t >= DOUSED;
    const flame = doused ? Math.max(0, 1 - (t - DOUSED) / 0.4) : t < 16 ? 0 : (t < 20 ? ease((t - 16) / 4) : Math.max(0.4, 1 - Math.max(0, t - 60) / 25));
    const gust = smokeBack ? Math.max(0, Math.min(1, (t - 34) / 2.5)) : 0;
    const beast = whale ? whaleBy(side, t) : null, from = { u: side * 1.32, v: 1.38 };
    const water = !whale || t < WHALE_BLOWS + 0.2 || t >= DOUSED + 0.8 ? null
        : t < DOUSED ? { from, to: fire, f: (t - WHALE_BLOWS - 0.2) / (DOUSED - WHALE_BLOWS - 0.2) } : { from, to: fire, f: 1, burst: (t - DOUSED) / 0.8 };
    const beacon = extra => Object.assign({ beacon: Object.assign({ at: fire, built: Math.min(1, t / 14), flame, gust, side }, extra) },
                                          beast ? { whale: beast } : {}, water ? { spray: water } : {});
    if (doused) {
        const s = t - DOUSED, wet = { props: beacon(), soaked: true };
        if (s < 1.6) return still(p.spot, 0, "startle", s, Object.assign({ bubble: bubble("exclaim", s, 0, 1.6) }, wet));
        if (s < 5) return still(p.spot, toFire, "fist", s - 1.6, Object.assign({ anger: 1, bubble: bubble("grawlix", s, 1.6, 4.8) }, wet));
        if (s < 9) return still(p.spot, 0, "facepalm", s - 5, wet);
        return still(p.spot, 0, "sit", t, { props: beacon(), soaked: s < 16 });
    }
    if (t < 14) return still(p.spot, toFire, "crouch", t, { props: Object.assign(beacon(), Math.floor(t / 3.5) % 2 ? { held: "log" } : {}) });
    if (t < 16) return still(p.spot, toFire, "crouch", t, { props: beacon() });
    if (t < 19) return still(p.spot, 0, "celebrate", t - 16, { props: beacon(), bubble: bubble("heart", t, 16.5, 19) });
    if (t < 33) return still(p.spot, 0, "signal", t - 19, { props: beacon(), bubble: bubble("ship", t, 20, 23.5) });
    if (!smokeBack) {
        if (t < 40) return still(p.spot, toFire, "lookOut", t - 33, { props: beacon() });
        if (t < 41.6) return still(p.spot, 0, "shrug", t - 40, { props: beacon(), bubble: bubble("sigh", t, 40, 42.5) });
        return still(p.spot, 0, "sit", t, { props: beacon() });
    }
    if (t < 35) return still(p.spot, toFire, "lookOut", t - 33, { props: beacon() });
    if (t < 37) return still(p.spot, 0, "startle", t - 35, { props: beacon(), bubble: bubble("exclaim", t, 35, 37) });
    const away = beaconEnd(p), run = walkDuration(p.spot, away, SPEED * RUN);
    if (t < 37 + run) return Object.assign(walk(p.spot, away, 37, t, SPEED * RUN, 0, 0), { props: beacon() });
    const after = t - 37 - run;
    if (after < 3) return still(away, 0, "bonk", after, { props: beacon(), bubble: bubble("grawlix", after, 0, 3) });
    if (after < 7) return still(away, 0, "facepalm", after - 3, { props: beacon() });
    return still(away, 0, "idle", t, { props: beacon() });
}

// ---- lookout from the palm ----------------------------------------------------------------------
// He shins up the palm and shades his eyes at the horizon. Usually nothing, and he climbs down;
// sometimes a coconut drops on his head and he slides down dazed; sometimes he just slips.
// `climb` (0 at the foot to 1 at the crown) tells the looks to draw him up their own palm's
// trunk; his (u, v) stay at the foot.
export const PALM_FOOT = { u: -0.25, v: -0.9 };
const TOP = 0.78;

export function lookout(p, t) {
    const up = 90, outcome = p.roll < 0.5 ? "nothing" : (p.roll < 0.8 ? "coconut" : "slip");
    if (t < 1) return still(p.spot, up, "crouch", t);
    if (t < 9) return still(p.spot, up, "climb", t, { climb: TOP * ease((t - 1) / 8) });
    if (outcome === "nothing" || t < 14) {
        if (t < 20) return still(p.spot, up, "lookOut", t - 9, { climb: TOP, bubble: bubble("ship", t, 10.5, 13.5) || bubble("sigh", t, 15, 18) });
        if (t < 26) return still(p.spot, up, "climb", t, { climb: TOP * (1 - ease((t - 20) / 6)) });
        if (t < 27.6) return still(p.spot, 0, "shrug", t - 26);
        return still(p.spot, 0, "idle", t);
    }
    if (outcome === "coconut") {
        if (t < 15) return still(p.spot, up, "lookOut", t - 9, { climb: TOP, props: { falling: (t - 14) } });
        if (t < 17) return still(p.spot, 0, "bonk", t - 15, { climb: TOP, bubble: bubble("stars", t, 15, 17.5) });
    } else if (t < 16) return still(p.spot, up, "lookOut", t - 9, { climb: TOP });
    // Down the trunk in a rush.
    const from = outcome === "coconut" ? 17 : 16;
    if (t < from + 0.8) return still(p.spot, 0, "startle", t - from, { climb: TOP * (1 - ease((t - from) / 0.8)), bubble: bubble("exclaim", t, from, from + 1.5) });
    const down = t - from - 0.8;
    if (down < 4) return still(p.spot, 0, "sit", down, { bubble: bubble("stars", down, 0, 3.5) });
    return still(p.spot, 0, "idle", t);
}

// ---- swimming for it ----------------------------------------------------------------------------
// He warms up and swims off the side of the island for the open sea... until a fin comes
// cutting through the water. Usually a shark: he races back, staggers ashore and sits down to
// get his breath. Sometimes it is a dolphin, which leaps past him, and he swims back happy.
export function swimSpot(k) {
    const side = hash(k * 4.7) < 0.5 ? -1 : 1;
    return { u: side * 0.66, v: 0.84 };
}

export function swimFor(p, t) {
    const side = sideOf(p.spot.u), shark = p.roll < 0.65;
    const shore = { u: side * 0.72, v: 1.24 }, out = { u: side * 1.36, v: 1.3 };
    const swimOut = Math.hypot(out.u - shore.u, out.v - shore.v) / 0.11, T0 = 5.5, T1 = T0 + swimOut;
    const finFrom = { u: side * 2.3, v: 1.42 }, finNear = { u: side * 1.62, v: 1.34 };
    const swimming = (at, extra) => still(at, side * 90, "swim", t, Object.assign({ sink: SWIM_DEPTH }, extra));
    const fin = f => ({ shark: { phase: "fin", at: mix(finFrom, finNear, ease(f)), toward: -side } });
    if (t < 3) return still(p.spot, 0, "jacks", t, { bubble: bubble("exclaim", t, 0.5, 2.5) });
    if (t < T0) return wade(p.spot, shore, 3, t);
    if (t < T1) {
        const at = mix(shore, out, (t - T0) / swimOut);
        return swimming(at, { sink: Math.max(wading(at.v), Math.min(SWIM_DEPTH, (t - T0) * 40)), heading: side * 90,
                              props: t > T1 - 4 ? fin((t - (T1 - 4)) / 6) : {}, bubble: bubble("heart", t, T0 + 1, T0 + 4) });
    }
    const seen = t - T1;
    if (shark) {
        if (seen < 2) return swimming(out, { props: fin((seen + 4) / 6), bubble: bubble("exclaim", seen, 0, 2) });
        const back = Math.hypot(out.u - shore.u, out.v - shore.v) / 0.24;
        const chase = { shark: { phase: "fin", at: mix(finNear, mix(out, shore, 0.5), Math.min(1, (seen - 2) / back)), toward: -side } };
        if (seen < 2 + back) return Object.assign(swimming(mix(out, shore, (seen - 2) / back), { props: chase }), { heading: -side * 90 });
        const landed = seen - 2 - back;
        const gone = { shark: { phase: "fin", at: mix(mix(out, shore, 0.5), finFrom, Math.min(1, landed / 8)), toward: side } };
        if (landed < 2.5) return ashore(shore, p.spot, 0, landed, { props: gone });
        if (landed < 4) return still(p.spot, 0, "startle", landed - 2.5, { props: gone, bubble: bubble("exclaim", landed, 2.5, 4) });
        if (landed < 12) return still(p.spot, 0, "sit", landed, { props: landed < 8 ? gone : {}, bubble: bubble("sigh", landed, 5, 8) });
        return still(p.spot, 0, "idle", t);
    }
    // A dolphin: it leaps past him twice; he watches, delighted, and swims back at his ease.
    const leap = (from, f) => ({ dolphin: { at: { u: from.u, v: from.v }, f, dir: -side } });
    if (seen < 1.5) return swimming(out, { props: fin(Math.min(1, (seen + 4) / 6)), bubble: bubble("exclaim", seen, 0, 1.5) });
    if (seen < 3) return swimming(out, { props: leap(finNear, (seen - 1.5) / 1.5), bubble: bubble("heart", seen, 1.6, 4.5) });
    if (seen < 4.5) return swimming(out, { bubble: bubble("heart", seen, 1.6, 4.5) });
    if (seen < 6) return swimming(out, { props: leap({ u: out.u - side * 0.12, v: 1.4 }, (seen - 4.5) / 1.5) });
    const back = Math.hypot(out.u - shore.u, out.v - shore.v) / 0.11;
    if (seen < 6 + back) return Object.assign(swimming(mix(out, shore, (seen - 6) / back)), { heading: -side * 90 });
    const landed = seen - 6 - back;
    if (landed < 2.5) return ashore(shore, p.spot, 0, landed);
    if (landed < 5) return still(p.spot, 0, "celebrate", landed - 2.5, { bubble: bubble("heart", landed, 2.5, 5) });
    return still(p.spot, 0, "idle", t);
}

// ---- digging a tunnel ---------------------------------------------------------------------------
// He digs a hole in the sand, deeper and deeper until he is down in it, and tunnels off out of
// sight... and comes up in the lagoon, spluttering, or somewhere else on the island. `inHole`
// marks him sunk in the sand rather than the sea; `buried` hides him altogether.
export function digSpot(k) {
    const side = hash(k * 4.7) < 0.5 ? -1 : 1;
    return { u: side * (0.3 + 0.25 * hash(k * 3.9)), v: 0.3 };
}

export function digExit(p) {
    const side = sideOf(p.spot.u);
    return p.roll < 0.6 ? { u: p.spot.u + side * 0.25, v: 1.3 } : { u: -side * 0.4, v: -0.45 };
}

export function digEnd(p) {
    const e = digExit(p);
    return p.roll < 0.6 ? { u: e.u, v: 0.92 } : e;
}

export function dig(p, t) {
    const exit = digExit(p), sea = p.roll < 0.6;
    const hole = (depth, extra) => ({ dig: Object.assign({ at: p.spot, depth, fly: false }, extra) });
    if (t < 6) return still(p.spot, 0, Math.floor(t / 1.5) % 2 ? "hit" : "crouchFront", t % 1.5, { props: hole(0.35 * t / 6, { fly: true }) });
    if (t < 18) {
        const f = (t - 6) / 12;
        return still(p.spot, 0, "hit", t, { sink: 72 * ease(f), inHole: true, props: hole(0.35 + 0.65 * f, { fly: true }) });
    }
    if (t < 19.5) return still(p.spot, 0, "crouchFront", t - 18, { sink: 72 + 53 * ease((t - 18) / 1.5), inHole: true, props: hole(1) });
    const tunnel = Math.hypot(exit.u - p.spot.u, exit.v - p.spot.v) / 0.12;
    if (t < 19.5 + tunnel) {
        const at = mix(p.spot, exit, (t - 19.5) / tunnel);
        return still(at, 0, "idle", t, { sink: 125, buried: true, inHole: true, props: hole(1, { puff: (t - 19.5) % 3 }) });
    }
    const up = t - 19.5 - tunnel, holes = hole(1, sea ? {} : { exit });
    if (sea) {
        if (up < 1) return still(exit, 0, "swim", t, { sink: 125 - 63 * ease(up), props: holes });
        if (up < 6) return still(exit, 0, "swim", t, { sink: SWIM_DEPTH, props: holes, bubble: bubble("question", up, 1, 3.2) || bubble("sigh", up, 3.4, 5.8) });
        const shore = { u: exit.u, v: 1.2 }, swim = Math.max(0.5, Math.hypot(shore.v - exit.v, 0) / 0.08);
        if (up < 6 + swim) return still(mix(exit, shore, (up - 6) / swim), 180, "swim", t, { sink: SWIM_DEPTH, props: holes });
        const out = up - 6 - swim, end = digEnd(p);
        if (out < 2.5) return ashore(shore, end, 0, out, { props: holes });
        if (out < 6.5) return still(end, 0, "facepalm", out - 2.5, { props: holes });
        return still(end, 0, "idle", t, { props: holes });
    }
    if (up < 2) return still(exit, 0, "crouchFront", 1.5 - up * 0.75, { sink: 125 * (1 - ease(up / 2)), inHole: true, props: holes });
    if (up < 4.5) return still(exit, 0, "celebrate", up - 2, { props: holes, bubble: bubble("heart", up, 2, 4.5) });
    if (up < 7) return still(exit, 90, "lookOut", up - 4.5, { props: holes, bubble: bubble("exclaim", up, 5.5, 7) });
    if (up < 11) return still(exit, 0, "facepalm", up - 7, { props: holes, bubble: bubble("sigh", up, 7.2, 10.5) });
    return still(exit, 0, "idle", t, { props: holes });
}
