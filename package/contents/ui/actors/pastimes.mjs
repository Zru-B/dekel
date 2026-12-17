// More everyday pastimes (choreography.mjs runs them): spear fishing, a crab that pinches and
// gets away, chess with the crab, cooking that burns, catching rain, a hammock that gives way,
// and sunbathing until he is red. Each script is a pure function of the plan and the seconds
// since he got to its spot, like the others; `props` tell the looks what to draw
// (world/Props.qml).
//
// Places are island points (u, v); see choreography.mjs.

import { hash } from "../world/shapes.mjs";
import { SPEED, RUN, SLEEP_HEADING, sideOf, heading, mix, ease, wading, walkDuration, walk, still, bubble, wade,
         alongPath, pathLength, walkPath } from "./moves.mjs";

// ---- spear fishing ----------------------------------------------------------------------------
// He wades in knee-deep with a sharpened stick, waits for the fish circling his legs and
// stabs, three times. Half the time the last stab comes up with a fish on it; sometimes all
// three miss; now and then it comes up with an old boot, which he flicks off back into the sea.
const KNEE_DEEP = 1.13;
const STABS = [7, 13, 19];
// The flick that sends a boot back: when it starts, when the boot leaves the tip, how long it flies.
const FLICK = 21.4, FLICK_OFF = 0.25, FLICK_FLIGHT = 1.1;

// The boot flicked off the spear's tip, out over the deeper water beyond him.
function flickedBoot(p, t) {
    const side = sideOf(p.spot.u), flown = t - FLICK - FLICK_OFF;
    return { kind: "boot", from: "spear", to: { u: p.spot.u + side * 0.5, v: 1.62 }, t: Math.min(1, flown / FLICK_FLIGHT),
             splash: flown >= FLICK_FLIGHT ? flown - FLICK_FLIGHT : -1, side };
}

export function spearSpot(k) {
    const side = hash(k * 4.7) < 0.5 ? -1 : 1;
    return { u: side * (0.3 + 0.35 * hash(k * 3.3)), v: 0.9 };
}

function spearCatch(p) { return p.roll < 0.5 ? "fish" : (p.roll < 0.82 ? "miss" : "boot"); }

export function spear(p, t) {
    const water = { u: p.spot.u, v: KNEE_DEEP }, sink = wading(KNEE_DEEP), got = spearCatch(p);
    const gear = extra => ({ spear: Object.assign({ stab: false, splash: -1, fish: 3, on: null }, extra) });
    if (t < 2.5) return wade(p.spot, water, 0, t, { props: gear({ fish: 0 }) });
    if (t < 23) {
        const i = STABS.findIndex(s => t >= s && t < s + 0.6);
        const last = STABS.filter(s => t >= s).pop();
        const splash = last !== undefined && t - last < 0.8 ? t - last : -1;
        const flung = got === "boot" && t >= FLICK + FLICK_OFF;
        const on = t >= STABS[2] + 0.5 && got !== "miss" && !flung ? got : null;
        const fish = on === "fish" ? 2 : 3;
        const after = t - STABS[2];
        const b = bubble("fish", t, 3, 5.5) || bubble("question", t, 8, 10.5) || bubble("grawlix", t, 14, 16.5)
            || (after > 0.6 ? bubble(on === "fish" ? "heart" : (got === "boot" ? "question" : "sigh"), after, 0.6, FLICK - STABS[2]) : null);
        if (i >= 0) return still(water, 0, "spearStab", t - STABS[i], { sink, props: gear({ stab: true, splash, fish }) });
        if (after > 0.6 && got === "miss") return still(water, 0, "shrug", after - 0.6, { sink, props: gear({ splash, fish }), bubble: b });
        if (got === "boot" && t >= FLICK) {
            const props = Object.assign(gear({ splash, fish, on }), flung ? { tossed: flickedBoot(p, t) } : {});
            return still(water, 0, "spearFlick", t - FLICK, { sink, props });
        }
        return still(water, 0, "spearReady", t, { sink, props: gear({ splash, fish, on }), bubble: b });
    }
    const on = got === "fish" ? got : null;
    if (t < 25.5) {
        const props = Object.assign(gear({ fish: 0, on }), got === "boot" && t < FLICK + FLICK_OFF + FLICK_FLIGHT + 0.8 ? { tossed: flickedBoot(p, t) } : {});
        return wade(water, p.spot, 23, t, { props });
    }
    const out = t - 25.5;
    if (got === "fish" && out < 3) return still(p.spot, 0, "celebrate", out, { props: gear({ fish: 0, on }), bubble: bubble("heart", out, 0, 2.6) });
    if (got === "boot" && out < 4) return still(p.spot, 0, "facepalm", out, { props: gear({ fish: 0 }), bubble: bubble("sigh", out, 0, 3) });
    return still(p.spot, 0, "idle", t, out < 9 ? { props: gear({ fish: 0, on }) } : {});
}

// ---- the crab -----------------------------------------------------------------------------------
// A crab pops out of its hole by his feet. He crouches for a closer look, it pinches him, he
// jumps, and it scuttles off along the beach with him running after it, zigzagging, until it
// dives into another hole just ahead of him.
export function crabSpot(k) {
    const side = hash(k * 4.7) < 0.5 ? -1 : 1;
    return { u: side * (0.2 + 0.4 * hash(k * 5.1)), v: 0.7 };
}

function crabRun(p) {
    const side = sideOf(p.spot.u), dir = -side, hole = { u: p.spot.u + side * 0.13, v: p.spot.v + 0.06 };
    const foot = { u: p.spot.u + side * 0.045, v: p.spot.v + 0.035 };
    const run = [foot, { u: foot.u + dir * 0.18, v: 0.88 }, { u: foot.u + dir * 0.36, v: 0.7 },
                 { u: foot.u + dir * 0.55, v: 0.9 }, { u: foot.u + dir * 0.74, v: 0.78 }];
    return { side, dir, hole, foot, run, den: run[run.length - 1] };
}

const CRAB_SPEED = 0.34, CHASE_SPEED = 0.3, CHASE_FROM = 8.4;

export function crabEnd(p) {
    const c = crabRun(p);
    return { u: c.den.u - c.dir * 0.09, v: c.den.v - 0.03 };
}

export function crab(p, t) {
    const c = crabRun(p), crabFor = pathLength(c.run) / CRAB_SPEED;
    const chase = [p.spot].concat(c.run.slice(1, -1), [crabEnd(p)]), chaseFor = pathLength(chase) / CHASE_SPEED;
    let it;
    if (t < 1.5) it = { at: c.hole, phase: "peek", f: t / 1.5 };
    else if (t < 4) it = { at: mix(c.hole, c.foot, ease((t - 1.5) / 2.5)), phase: "walk" };
    else if (t < 6) it = { at: c.foot, phase: "claw" };
    else if (t < 6.5) it = { at: c.foot, phase: "pinch" };
    else if (t < 6.5 + crabFor) {
        const a = alongPath(c.run, t - 6.5, CRAB_SPEED);
        it = { at: { u: a.u, v: a.v }, phase: "walk" };
    } else it = { at: c.den, phase: "dive", f: Math.min(1, (t - 6.5 - crabFor) / 0.6) };
    const holes = [c.hole, c.den];
    const props = it.phase === "dive" && it.f >= 1 ? { holes } : { crab: it, holes };
    if (t < 2.5) return still(p.spot, 0, "idle", t, { props, bubble: bubble("exclaim", t, 0.6, 2.4) });
    if (t < 6) return still(p.spot, 0, "crouchFront", t - 2.5, { props, bubble: bubble("question", t, 3, 5.5) });
    if (t < 7.4) return still(p.spot, 0, "startle", t - 6, { props, bubble: bubble("exclaim", t, 6, 7.6) });
    if (t < CHASE_FROM) return still(p.spot, 0, "fist", t - 7.4, { props, bubble: bubble("grawlix", t, 7.4, 8.6) });
    if (t < CHASE_FROM + chaseFor) return walkPath(chase, t - CHASE_FROM, CHASE_SPEED, { props });
    const at = crabEnd(p), after = t - CHASE_FROM - chaseFor;
    if (after < 3) return still(at, 0, "crouchFront", after, { props, bubble: bubble("question", after, 0.5, 3) });
    if (after < 5.5) return still(at, 0, "fist", after - 3, { props, bubble: bubble("grawlix", after, 3, 5.5) });
    return still(at, 0, "idle", t, after < 30 ? { props: { holes } } : {});
}

// ---- chess with the crab --------------------------------------------------------------------
// He scratches a board in the sand and sets out pebbles and shells; a crab comes up from the
// water and takes the other side. They play. Usually the crab wins (and dances); when he wins,
// it tips the board over and stalks off to the sea.
// He sits on one side of the board and the crab on the other (the beach is too shallow,
// seen from here, to put them in front of and behind it).
export function chessBoard(k) {
    const side = hash(k * 4.7) < 0.5 ? -1 : 1;
    return { u: side * (0.3 + 0.25 * hash(k * 6.1)), v: 0.55 };
}

export function chessSeat(k) { const b = chessBoard(k); return { u: b.u - sideOf(b.u) * 0.2, v: b.v - 0.02 }; }

const GAME_FROM = 6, GAME_END = 40, MOVE = 4.5;

export function chess(p, t) {
    const board = chessBoard(p.k), side = sideOf(board.u);
    const crabSeat = { u: board.u + side * 0.17, v: board.v + 0.02 }, shore = { u: board.u + side * 0.35, v: 0.96 };
    const crabWins = p.roll < 0.7;
    const moves = Math.max(0, Math.min(Math.floor((GAME_END - GAME_FROM) / MOVE), Math.floor((t - GAME_FROM) / MOVE) + 1));
    const crabsTurn = t >= GAME_FROM && t < GAME_END && moves % 2 === 1;
    const game = extra => Object.assign({ at: board, drawn: Math.min(1, t / 3), moves: t < GAME_FROM - 1 ? 0 : moves, flipped: 0 }, extra);
    let it;
    if (t < 1) it = null;
    else if (t < 5) it = { at: mix(shore, crabSeat, ease((t - 1) / 4)), phase: "walk" };
    else if (t < GAME_END) it = { at: crabSeat, phase: crabsTurn && (t - GAME_FROM) % MOVE < 1.6 ? "claw" : "sit" };
    else if (crabWins) it = t < GAME_END + 7 ? { at: crabSeat, phase: "dance" }
        : (t < GAME_END + 13 ? { at: mix(crabSeat, shore, ease((t - GAME_END - 7) / 6)), phase: "walk" } : null);
    else it = t < GAME_END + 2.5 ? { at: crabSeat, phase: t < GAME_END + 1.2 ? "claw" : "sit" }
        : (t < GAME_END + 8.5 ? { at: mix(crabSeat, shore, ease((t - GAME_END - 2.5) / 6)), phase: "walk" } : null);
    const flipped = !crabWins && t >= GAME_END + 1.2 ? Math.min(1, (t - GAME_END - 1.2) / 0.5) : 0;
    const props = { chess: game({ flipped }), crab: it };
    if (t < 3) return still(p.spot, 0, "crouchFront", t, { props });
    if (t < GAME_END) {
        const think = !crabsTurn && t >= GAME_FROM && (t - GAME_FROM) % MOVE > 1 && (t - GAME_FROM) % MOVE < 3.5;
        return still(p.spot, 0, "sit", t, { props, bubble: think && Math.floor((t - GAME_FROM) / MOVE) % 4 === 0 ? { icon: "question", age: (t - GAME_FROM) % MOVE - 1 } : null });
    }
    const end = t - GAME_END;
    if (crabWins) {
        if (end < 4) return still(p.spot, 0, "sit", t, { props, bubble: bubble("sigh", end, 0.3, 3.5) });
        if (end < 5.5) return still(p.spot, 0, "crouchFront", 1.5 - (end - 4), { props });
        if (end < 9.5) return still(p.spot, 0, "facepalm", end - 5.5, { props });
        return still(p.spot, 0, "idle", t, { props });
    }
    if (end < 1.5) return still(p.spot, 0, "crouchFront", 1.5 - end, { props });
    if (end < 4) return still(p.spot, 0, "celebrate", end - 1.5, { props, bubble: bubble("heart", end, 1.6, 3.6) });
    if (end < 5.6) return still(p.spot, 0, "shrug", end - 4, { props, bubble: bubble("question", end, 4, 6) });
    return still(p.spot, 0, "idle", t, { props });
}

// ---- cooking ------------------------------------------------------------------------------------
// He builds a little fire, roasts a fish on a stick, props it over the flames and gazes out to
// sea, daydreaming... until he smells it. Usually it is charcoal by then (he eats it anyway);
// sometimes he turns back just in time.
export function cookFire(k) {
    const side = hash(k * 4.7) < 0.5 ? -1 : 1;
    return { u: side * (0.25 + 0.25 * hash(k * 2.6)), v: 0.52 };
}

export function cookSpot(k) {
    const f = cookFire(k);
    return { u: f.u - sideOf(f.u) * 0.2, v: f.v - 0.02 };
}

export function cook(p, t) {
    const fire = cookFire(p.k), side = sideOf(fire.u), toFire = side * 90, burnt = p.roll < 0.65;
    const turnBack = burnt ? 31 : 26;
    const char = t < 15 ? 0 : Math.min(burnt ? 1 : 0.45, (Math.min(t, turnBack + 1) - 15) / 16);
    const flame = t < 5 ? 0 : (t < 7 ? ease((t - 5) / 2) : (t < 46 ? 1 : Math.max(0.3, 1 - (t - 46) / 10)));
    const smoke = t < 2 ? 0 : (t < 5 ? 0.25 : 0.35 + 0.65 * char);
    const props = skewer => ({ cook: { at: fire, flame, char, skewer, smoke, side }, held: skewer === "eat" ? (burnt ? "burntFish" : "roastFish") : undefined });
    if (t < 5) return still(p.spot, toFire, "crouch", t, { props: props("ground") });
    if (t < 9) return still(p.spot, toFire, "crouch", t, { props: props("ground"), bubble: bubble("heart", t, 6, 8.5) });
    if (t < 15) return still(p.spot, toFire, "fishHold", t, { props: props("hand") });
    if (t < turnBack) return still(p.spot, -toFire, "lookOut", t - 15,
        { props: props("spit"), bubble: bubble("ship", t, 17, 20.5) || bubble("sun", t, 22, 25.5) });
    const back = t - turnBack;
    if (back < 1.2) return still(p.spot, toFire, "startle", back, { props: props("spit"), bubble: bubble(burnt ? "exclaim" : "heart", back, 0, 2) });
    if (back < 3) return still(p.spot, toFire, "crouch", back, { props: props("spit") });
    if (swapped(p)) return crabSwap(p, back - 3, props("none"), toFire) || still(p.spot, 0, "idle", t, { props: props("none") });
    if (back < 7) return still(p.spot, 0, burnt ? "facepalm" : "celebrate", back - 3,
        { props: props("eat"), bubble: bubble(burnt ? "sigh" : "heart", back, 3.2, 6.5) });
    if (back < 11) return still(p.spot, 0, "drink", back - 7, { props: props("eat"), bubble: burnt ? bubble("question", back, 8, 10.5) : null });
    if (burnt && back < 12.6) return still(p.spot, 0, "shrug", back - 11, { props: props("none") });
    return still(p.spot, 0, "idle", t, { props: props("none") });
}

// Done to a turn, for once... and he sets it down to cool and has one more look at the sea. A
// crab comes up out of the sand, takes the fish and leaves him an empty shell for it. `t` from
// when he sets it down; `fire` is the fire's props; null when it is over.
export function swapped(p) { return p.roll >= 0.65 && hash(p.k * 7.3 + 0.6) < 0.45; }
function crabSwap(p, t, fire, toFire) {
    const side = sideOf(p.spot.u), dish = { u: p.spot.u - side * 0.1, v: p.spot.v + 0.07 }, hole = { u: dish.u - side * 0.16, v: dish.v + 0.05 };
    // The crab: up out of its hole, over to the fish, back with it, down.
    const it = t < 3 ? null : t < 4 ? { at: hole, phase: "peek", f: t - 3 } : t < 5.2 ? { at: mix(hole, dish, ease((t - 4) / 1.2)), phase: "walk" }
        : t < 6 ? { at: dish, phase: "claw" } : t < 7.4 ? { at: mix(dish, hole, ease((t - 6) / 1.4)), phase: "walk", carry: "roastFish" }
        : t < 8 ? { at: hole, phase: "dive", f: (t - 7.4) / 0.6 } : null;
    const things = extra => Object.assign({}, fire, { dish: { at: dish, kind: t < 6 ? "roastFish" : "shell" }, holes: t >= 3 ? [hole] : [] }, it ? { crab: it } : {}, extra);
    if (t < 1.4) return still(p.spot, 0, "crouchFront", t, { props: things() });
    if (t < 8.6) return still(p.spot, -toFire, "lookOut", t - 1.4, { props: things(), bubble: bubble("sun", t, 2, 5.5) });
    if (t < 10) return still(p.spot, 0, "startle", t - 8.6, { props: things(), bubble: bubble("question", t, 8.6, 10.6) });
    if (t < 11.5) return still(p.spot, 0, "crouchFront", t - 10, { props: things() });
    const left = Object.assign({}, fire, { shell: { fill: 0, up: false }, holes: [hole] });
    if (t < 15.5) return still(p.spot, 0, "facepalm", t - 11.5, { props: left, bubble: bubble("sigh", t, 12, 15) });
    if (t < 17.1) return still(p.spot, 0, "shrug", t - 15.5, { props: left });
    return null;
}

// ---- catching rain ------------------------------------------------------------------------------
// In steady rain (not a storm) he sometimes stands out in it holding a coconut shell up over
// his head, lets it fill and drinks, again and again, delighted.
export function catchRain(p, t) {
    if (t < 1.5) return still(p.spot, 0, "crouchFront", t);
    const c = (t - 1.5) % 24, round = Math.floor((t - 1.5) / 24);
    if (c < 18) return still(p.spot, 0, "holdBowl", c, { props: { shell: { fill: c / 18, up: true } },
                                                      bubble: round === 0 ? bubble("question", c, 1, 3.5) : null });
    if (c < 22) return still(p.spot, 0, "drink", c - 18, { props: { shell: { fill: 1 - (c - 18) / 4, up: false } }, bubble: bubble("heart", c, 19, 21.8) });
    return still(p.spot, 0, "idle", c, { props: { shell: { fill: 0, up: false } } });
}

// ---- the hammock ------------------------------------------------------------------------------
// He drives two posts into the sand, strings a woven hammock between them, climbs in and
// sways, dozing... and usually a rope gives way and drops him on the sand.
const SLUNG = 12;

export function hammockAt(k) {
    const side = hash(k * 4.7) < 0.5 ? -1 : 1, c = side * (0.38 + 0.12 * hash(k * 7.3));
    return { a: { u: c - 0.26, v: 0.12 }, b: { u: c + 0.26, v: 0.12 }, mid: { u: c, v: 0.15 } };
}

export function hammockSpot(k) { const h = hammockAt(k); return { u: h.a.u - 0.06, v: h.a.v + 0.05 }; }

export function hammock(p, t) {
    const h = hammockAt(p.k), snaps = p.roll < 0.75;
    const atB = { u: h.b.u + 0.06, v: h.b.v + 0.05 };
    const cross = walkDuration(p.spot, atB, SPEED), toMid = walkDuration(atB, h.mid, SPEED);
    const T1 = 5, T2 = T1 + cross, T3 = T2 + 3.5, T4 = T3 + 3, T5 = T4 + toMid, T6 = T5 + 1.4;
    const SNAP = 36;
    const posts = [Math.min(1, t / 4), t < T2 ? 0 : Math.min(1, (t - T2) / 3)];
    const slung = t < T3 ? 0 : Math.min(1, (t - T3) / 3);
    const snap = snaps && t >= SNAP ? Math.min(1, (t - SNAP) / 0.4) : 0;
    const sway = t >= T6 && (!snaps || t < SNAP) ? Math.sin((t - T6) * 1.3) * 0.012 : 0;
    const gear = load => ({ hammock: { a: h.a, b: h.b, posts, slung, snap, load, sway } });
    if (t < T1) return still(p.spot, 90, "hit", t, { props: Object.assign(gear(0), { held: "stone" }) });
    if (t < T2) return Object.assign(walk(p.spot, atB, T1, t, SPEED, 90, -90), { props: gear(0) });
    if (t < T3) return still(atB, -90, "hit", t - T2, { props: Object.assign(gear(0), { held: "stone" }) });
    if (t < T4) return still(atB, -90, "crouch", t - T3, { props: gear(0) });
    if (t < T5) return Object.assign(walk(atB, h.mid, T4, t, SPEED, -90, 0), { props: gear(0) });
    if (t < T6) {
        const f = (t - T5) / 1.4;
        return still(h.mid, SLEEP_HEADING, "crouch", t - T5, { props: gear(f), lift: SLUNG * ease(f) });
    }
    const lying = { u: h.mid.u + sway, v: h.mid.v };
    const centred = { centred: true };
    if (!snaps || t < SNAP) {
        if (snaps || t < 50) {
            const doze = t - T6 > 6 && Math.floor(t / 4) % 3 === 0 ? { icon: "zzz", age: t % 4 } : null;
            return still(lying, SLEEP_HEADING, "sleep", t, Object.assign({ props: gear(1), lift: SLUNG, bubble: bubble("sun", t - T6, 0.5, 3.5) || doze }, centred));
        }
        if (t < 51.5) return still(h.mid, SLEEP_HEADING, "crouch", t - 50, { props: gear(1 - (t - 50) / 1.5), lift: SLUNG * (1 - ease((t - 50) / 1.5)) });
        if (t < 54) return still(h.mid, 0, "celebrate", t - 51.5, { props: gear(0), bubble: bubble("heart", t, 51.6, 53.8) });
        return still(h.mid, 0, "idle", t, { props: gear(0) });
    }
    const fall = t - SNAP;
    if (fall < 3) {
        const drop = Math.min(1, fall / 0.35);
        return still(h.mid, SLEEP_HEADING, "sleep", SNAP, Object.assign({ rate: 0, props: gear(1 - drop), lift: SLUNG * (1 - drop * drop),
                                                           bubble: bubble("exclaim", fall, 0.2, 1.6) || bubble("stars", fall, 1.6, 3) }, centred));
    }
    if (fall < 4.5) return still(h.mid, SLEEP_HEADING, "crouch", fall - 3, { props: gear(0) });
    if (fall < 8.5) return still(h.mid, 0, "facepalm", fall - 4.5, { props: gear(0), bubble: bubble("sigh", fall, 4.6, 7.8) });
    return still(h.mid, 0, "idle", t, { props: gear(0) });
}

// ---- sunbathing ---------------------------------------------------------------------------------
// Flat out in the midday sun, dozing; he slowly turns red (`burn`, 0 to 1, for the looks to
// tint his skin). He wakes, sees it, and runs into the sea to cool off. The red fades over the
// next hour (choreography.mjs keeps it).
export function sunbatheSpot(k) {
    const side = hash(k * 4.7) < 0.5 ? -1 : 1;
    return { u: side * (0.25 + 0.35 * hash(k * 8.3)), v: 0.55 };
}

export const BURN_FROM = 6, BURNT_AT = 32;

export function sunbatheEnd(p) { return { u: p.spot.u + sideOf(p.spot.u) * 0.05, v: 0.86 }; }

export function sunbathe(p, t) {
    const burn = ease((t - BURN_FROM) / (BURNT_AT - BURN_FROM));
    const sea = { u: p.spot.u + sideOf(p.spot.u) * 0.05, v: 1.2 }, out = sunbatheEnd(p);
    if (t < 1.5) return still(p.spot, SLEEP_HEADING, "crouch", t);
    if (t < 36) {
        const doze = t > 9 && Math.floor(t / 4) % 3 === 0 ? { icon: "zzz", age: t % 4 } : null;
        return still(p.spot, SLEEP_HEADING, "sleep", t, { burn, bubble: bubble("sun", t, 2, 5.5) || doze });
    }
    if (t < 37.5) return still(p.spot, SLEEP_HEADING, "crouch", t - 36, { burn: 1 });
    if (t < 40) return still(p.spot, 0, "startle", t - 37.5, { burn: 1, bubble: bubble("exclaim", t, 37.6, 40) });
    const run = walkDuration(p.spot, sea, SPEED * RUN);
    if (t < 40 + run) return Object.assign(walk(p.spot, sea, 40, t, SPEED * RUN, 0, 0), { burn: 1 });
    const cool = t - 40 - run;
    if (cool < 5) return still(sea, 0, "idle", cool, { burn: 1, sink: wading(sea.v), bubble: bubble("heart", cool, 0.8, 4) });
    if (cool < 7.5) return wade(sea, out, 5, cool, { burn: 1 });
    return still(out, 0, "idle", t, { burn: 1 });
}

// ---- the coconut friend ---------------------------------------------------------------------------
// Making it: he carves a face into a coconut with a shell, sets it on its stump beside him, and
// steps back, pleased. `props.friend` draws it in his hands (`held`) or on its stump.
const FACING_FRIEND = -90;

export function befriend(p, t) {
    if (t < 1.5) return still(p.spot, 0, "crouchFront", t);
    if (t < 13.5) return still(p.spot, 0, "hit", t - 1.5, { props: { friend: { held: true, carved: Math.min(1, (t - 1.5) / 10) } } });
    if (t < 15.5) return still(p.spot, FACING_FRIEND, "crouch", t - 13.5, { props: { friend: { held: t < 14.5, carved: 1 } } });
    const placed = { props: { friend: { carved: 1 } } };
    if (t < 19) return still(p.spot, 0, "celebrate", t - 15.5, Object.assign(placed, { bubble: bubble("heart", t, 15.6, 18.8) }));
    if (t < 26) return still(p.spot, FACING_FRIEND, "lookOut", t - 19, Object.assign(placed, { bubble: bubble("question", t, 20, 23) }));
    return still(p.spot, 0, "idle", t, placed);
}

// A chat with it, sitting beside it, in thought bubbles: he says something, it answers in its
// own. It is a sleepy thing: it often nods off mid-conversation (he facepalms); sometimes it
// hums (he gets up and dances); now and then it agrees with him, and he is delighted.
const HIS = ["question", "ship", "fish", "sun", "stars"];

export function chat(p, t) {
    const mood = p.roll < 0.4 ? "sleepy" : (p.roll < 0.72 ? "humming" : "agrees");
    const says = icon => ({ props: { friendSays: icon } });
    const line = i => HIS[Math.floor(hash(p.k * 1.7 + i) * HIS.length)];
    if (t < 1.5) return still(p.spot, 0, "crouchFront", t);
    // He talks, it answers: three rounds of five seconds.
    if (t < 16.5) {
        const r = Math.floor((t - 1.5) / 5), c = (t - 1.5) % 5;
        const its = mood === "sleepy" && r >= 1 ? "zzz" : (mood === "humming" && r === 2 ? "music" : (r === 2 && mood === "agrees" ? "heart" : "question"));
        if (c < 2.5) return still(p.spot, 0, "sit", t, { bubble: { icon: line(r), age: c } });
        return still(p.spot, 0, "sit", t, { props: { friendSays: { icon: its, age: c - 2.5 } } });
    }
    const e = t - 16.5;
    if (mood === "sleepy") {
        if (e < 3) return still(p.spot, 0, "sit", t, { props: { friendSays: { icon: "zzz", age: e } }, bubble: bubble("sigh", e, 0.5, 3) });
        if (e < 4.5) return still(p.spot, 0, "crouchFront", 1.5 - (e - 3), says(null));
        if (e < 8.5) return still(p.spot, 0, "facepalm", e - 4.5, { props: { friendSays: { icon: "zzz", age: e } } });
        return still(p.spot, 0, "idle", t);
    }
    if (mood === "humming") {
        if (e < 1.5) return still(p.spot, 0, "crouchFront", 1.5 - e, { props: { friendSays: { icon: "music", age: e + 2.5 } } });
        if (e < 14) return still(p.spot, 0, e < 7.5 ? "dance" : "twist", e, { props: { friendSays: { icon: "music", age: (e % 4) } }, bubble: bubble("music", e % 6, 1, 4) });
        return still(p.spot, 0, "idle", t);
    }
    if (e < 1.5) return still(p.spot, 0, "crouchFront", 1.5 - e, { props: { friendSays: { icon: "heart", age: e + 2.5 } } });
    if (e < 4.5) return still(p.spot, 0, "celebrate", e - 1.5, { bubble: bubble("heart", e, 1.5, 4.5) });
    return still(p.spot, 0, "idle", t);
}

// ---- the end of the rainbow ------------------------------------------------------------------------
// He spots where it comes down, points, and digs there. Almost always: a boot. Very rarely: gold.
export function rainbow(p, t) {
    const gold = p.roll < 0.12;
    const hole = (depth, fly) => ({ dig: { at: { u: p.spot.u, v: p.spot.v + 0.04 }, depth, fly } });
    if (t < 2.5) return still(p.spot, 0, "point", t, { bubble: bubble("exclaim", t, 0.3, 2.5) });
    if (t < 4) return still(p.spot, 0, "celebrate", t - 2.5);
    if (t < 16) return still(p.spot, 0, Math.floor(t / 1.5) % 2 ? "hit" : "crouchFront", t % 1.5, { props: hole(0.2 + 0.6 * (t - 4) / 12, true) });
    if (t < 17.5) return still(p.spot, 0, "crouchFront", t - 16, { props: hole(0.8, false) });
    const found = Object.assign(hole(0.8, false), { held: gold ? "coin" : "boot" });
    if (t < 21.5) return still(p.spot, 0, gold ? "celebrate" : "facepalm", t - 17.5, { props: found, bubble: bubble(gold ? "stars" : "sigh", t, 17.6, 21) });
    return still(p.spot, 0, "idle", t, { props: t < 40 ? found : hole(0.8, false) });
}
