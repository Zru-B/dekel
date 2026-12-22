// What comes to him from the desktop (main.qml): supplies dropped from its right-click menu
// ("crate"), and news in a bottle when the computer shows a notification ("mail"). Each is
// stored with the moment it was asked for in the screens' shared storage, so every screen plays
// it the same way; `ctx.pokes` lists the recent ones as { t, kind }. A poke interrupts his
// routine and then he walks back to it, arriving as it ends (choreography.mjs asks here after
// visitors). `routine(t)` is where he would be without this poke (earlier ones included), so
// pokes in quick succession chain.

import { hash } from "../world/shapes.mjs";
import { SPEED, mix, walkDuration, walk, still, bubble, rejoin, footing, gettingIn } from "./moves.mjs";

export const LENGTH = { mail: 70, crate: 80 };
export const GIFTS = ["book", "duck", "ball", "coconut", "flipflop"];

// The poke under way at t, or null.
export function pokeAt(t, ctx) {
    let best = null;
    for (const p of ctx.pokes || []) {
        if (!(p.kind in LENGTH) || t < p.t || t >= p.t + LENGTH[p.kind]) continue;
        if (!best || p.t > best.t) best = p;
    }
    return best;
}

// He can't come and play while he is out swimming, up the palm, in the hammock (or up in his
// hut on its stilts), down a hole, away, or seeing to something private (`private`: the privy):
// he just thinks of you. Asleep, you wake him (WAKE seconds: he sits up, startled, or comes out
// of his shelter, and stretches), and he goes back to bed afterwards.
const WAKE = 3.5;
function busy(s) {
    return s.clip === "swim" || (s.sink || 0) > 0 || (s.lift || 0) > 0 || s.climb !== undefined
        || s.buried || s.away || s.behind || !!s.private;
}

// Back to his routine, arriving at the end of the poke (and getting back into it: lying down
// again if it has him asleep, up the palm, into the hammock or the water).
function goBack(from, t, start, end, ctx, routine, props) {
    const pace = Math.max(0.75, Math.min(2, ctx.pace ?? 1));
    return rejoin(from, routine(end), start, t, end, SPEED * pace, props || {});
}

// What he does with what came in the crate, `u` seconds after holding it up (null when done):
// reads the book sitting on the sand, plays with the ball until it bounces off his head,
// drinks the coconut, gives the duck a squeeze and sits by it, or puts on the flip-flop and
// looks about for the other one.
const USE = { book: 18, ball: 14.6, coconut: 10, duck: 14, flipflop: 11 };
function use(gift, u, at) {
    if (u >= (USE[gift] || 0)) return null;
    switch (gift) {
    case "book":
        if (u < 1.5) return still(at, 0, "crouchFront", u, { props: { held: "book" } });
        return still(at, 0, "sit", u, { props: { book: true }, bubble: bubble(["question", "heart", "stars"][Math.floor((u - 1.5) / 6) % 3], (u - 1.5) % 6, 1, 4) });
    case "ball":
        if (u < 10) return still(at, 0, "keepUp", u, { props: { ball: { t: u } } });
        if (u < 13) return still(at, 0, "bonk", u - 10, { props: { ball: { t: 10, lost: u - 10 } }, bubble: bubble("stars", u, 10.2, 12.5) });
        return still(at, 0, "shrug", u - 13);
    case "coconut":
        if (u < 6) return still(at, 0, "drink", u, { props: { held: "coconut" }, bubble: bubble("heart", u, 2, 5) });
        return still(at, 0, "celebrate", u - 6, { bubble: bubble("stars", u, 6.2, 9) });
    case "duck": {
        const sand = { u: at.u + 0.09, v: at.v + 0.05 };
        if (u < 3) return still(at, 0, "drink", u, { props: { held: "duck" }, bubble: bubble("heart", u, 0.5, 3) });
        if (u < 4.5) return still(at, 0, "crouchFront", u - 3, { props: { held: "duck" } });
        return still(at, 0, "sit", u, { props: { lying: { kind: "duck", at: sand } }, bubble: bubble("heart", u, 6, 9) });
    }
    case "flipflop":
        if (u < 2) return still(at, 0, "crouchFront", u);
        if (u < 6.5) return still(at, u < 4.25 ? -90 : 90, "lookOut", u - 2, { bubble: bubble("question", u, 2.3, 6.2) });
        if (u < 9) return still(at, 0, "shrug", u - 6.5, { bubble: bubble("sigh", u, 6.6, 8.8) });
        return still(at, 0, "idle", u);
    }
    return null;
}

// The crate comes down over FALL seconds. Headed for his head, it finds it HEAD_HIT seconds in,
// and tumbles off him to the sand over TUMBLE more.
const FALL = 12, HEAD_HIT = 7.9, TUMBLE = 0.9;

// Where the supplies of poke P come down, he being in `here` as they are asked for (null: he is
// busy, and none come): mostly on the sand beside him; now and then on a sandcastle of his
// (`castles`: those standing, each { at }), or on his own head (`over`: where it comes down
// until it hits him). { kind, at (where it ends up), T (when it starts to fall), landAt (when
// it is down) }.
export function crateFall(P, here, castles) {
    if (!here || busy(here)) return null;
    const at = here.indoors ? footing(here) : { u: here.u, v: here.v };
    const T = P.t + (here.clip === "sleep" ? WAKE : 0), r = hash(P.t * 0.317 + 0.5);
    const castle = (castles || [])[0];
    if (castle && r < 0.3) return { kind: "castle", at: castle.at, T, landAt: T + FALL };
    if (r > 0.8)
        return { kind: "head", over: { u: at.u, v: at.v + 0.02 }, T, landAt: T + HEAD_HIT + TUMBLE,
                 at: { u: at.u + (at.u > 0 ? -0.13 : 0.13), v: Math.min(0.95, at.v + 0.05) } };
    return { kind: "beside", T, landAt: T + FALL,
             at: { u: Math.max(-0.7, Math.min(0.7, at.u + (at.u > 0 ? -0.25 : 0.25))), v: Math.max(0.2, Math.min(0.8, at.v + 0.1)) } };
}

// `world`: what of the island the poke may land on ({ castles }, as crateFall takes them).
export function poked(P, ctx, routine, t, world = {}) {
    const here = routine(P.t), end = P.t + LENGTH[P.kind];
    if (busy(here)) {
        const now = routine(t), s = t - P.t;
        return Object.assign(now, { bubble: s < 4 ? { icon: "heart", age: s } : now.bubble });
    }
    const at = here.indoors ? footing(here) : { u: here.u, v: here.v };
    // Woken up: he sits up with a start (or comes out) and has a stretch, then the rest begins.
    let T = P.t;
    if (here.clip === "sleep") {
        const w = t - P.t;
        if (w < 1.5 && here.indoors) return Object.assign(gettingIn(here, 1 - w / 1.5, t), { bubble: bubble("exclaim", w, 0.2, 1.5) });
        if (w < 1.5) return still(at, here.heading || 0, "crouch", 1.5 - w, { bubble: bubble("exclaim", w, 0.2, 1.5) });
        if (w < WAKE) return still(at, 0, "stretch", w - 1.5, { bubble: bubble("question", w, 1.6, WAKE) });
        T = P.t + WAKE;
    }
    const s = t - T;
    if (P.kind === "mail") {
        // A bottle floats in to the beach in front of him; he picks it up and reads the news
        // in it: he can hardly believe it.
        const u = Math.max(-0.6, Math.min(0.6, at.u)), sea = { u, v: 1.45 }, beach = { u, v: 1.0 }, stand = { u, v: 0.86 };
        const floating = f => ({ bottle: { state: "floating", at: mix(sea, beach, f) } });
        if (s < 6) return still(at, 0, "idle", s, { props: floating(s / 14) });
        if (s < 8) return still(at, 0, "point", s - 6, { props: floating(s / 14), bubble: bubble("exclaim", s, 6, 8) });
        const go = walkDuration(at, stand, SPEED);
        if (s < 8 + go) return Object.assign(walk(at, stand, T + 8, t, SPEED, 0, 0), { props: floating(Math.min(1, s / 14)) });
        const r = s - 8 - go;
        if (r < 1.5) return still(stand, 0, "crouchFront", r, { props: floating(1) });
        const held = { bottle: { state: "hand" } };
        if (r < 6) return still(stand, 0, "drink", r - 1.5, { props: held, bubble: bubble("letter", r, 1.8, 5.5) });
        if (r < 9.5) return still(stand, 0, "startle", r - 6, { props: held, bubble: bubble("exclaim", r, 6, 9.5) });
        if (r < 14) return still(stand, 0, "idle", r, { props: held });
        return goBack(stand, t, T + 8 + go + 14, end, ctx, routine, held);
    }
    // Supplies: a crate on a parachute lands beside him (or on a sandcastle of his, or on his
    // head, and tumbles off: crateFall); he opens it and holds up what's inside.
    const fall = crateFall(P, here, world.castles), drop = fall.at;
    const gift = GIFTS[Math.floor(hash(P.t * 0.731) * GIFTS.length)];
    const lying = (f, open, where = drop) => ({ drop: { at: where, f, open, contents: gift } });
    const crate = (f, open) => lying(f, open);
    let from = FALL;
    if (fall.kind === "head") {
        // He watches it come... all the way down.
        if (s < HEAD_HIT) return still(at, 0, s < 1 ? "idle" : "point", s, { props: lying(s / FALL, 0, fall.over), bubble: bubble("exclaim", s, 1, 3) });
        const g = Math.min(1, (s - HEAD_HIT) / TUMBLE);
        const tumbling = g < 1 ? lying(HEAD_HIT / FALL + (1 - HEAD_HIT / FALL) * g * g, 0, mix(fall.over, drop, g)) : crate(1, 0);
        if (s < HEAD_HIT + 3.2) return still(at, 0, "bonk", s - HEAD_HIT, { props: tumbling, bubble: bubble("stars", s, HEAD_HIT + 0.15, HEAD_HIT + 3.2) });
        if (s < FALL) return still(at, 0, "idle", s, { props: crate(1, 0) });
    } else {
        if (s < FALL) return still(at, 0, s < 1 ? "idle" : "point", s, { props: crate(s / FALL, 0), bubble: bubble("exclaim", s, 1, 3) });
        // (On his castle: a moment to take that in. The look he gives it is the one he has for
        // one trodden on.)
        if (fall.kind === "castle") {
            from += 2.4;
            if (s < from) return still(at, 0, "facepalm", s - FALL, { props: crate(1, 0) });
        }
    }
    const stand = { u: drop.u + (at.u > drop.u ? 0.1 : -0.1), v: drop.v - 0.04 }, go = walkDuration(at, stand, SPEED);
    if (s < from + go) return Object.assign(walk(at, stand, T + from, t, SPEED, 0, 0), { props: crate(1, 0) });
    const r = s - from - go;
    if (r < 2) return still(stand, 0, "crouchFront", r, { props: crate(1, Math.min(1, r / 1.5)) });
    const mood = gift === "coconut" ? ["facepalm", "sigh"] : (gift === "flipflop" ? ["shrug", "question"] : ["celebrate", "heart"]);
    if (r < 6) return still(stand, 0, mood[0], r - 2, { props: Object.assign(crate(1, 1), { held: gift }), bubble: bubble(mood[1], r, 2, 5.5) });
    // Then he makes use of it, by the open crate.
    const u = r - 6, using = use(gift, u, stand);
    if (using) return Object.assign(using, { props: Object.assign(crate(1, 1), using.props || {}) });
    return goBack(stand, t, T + from + go + 6 + USE[gift], end, ctx, routine, crate(1, 1));
}
