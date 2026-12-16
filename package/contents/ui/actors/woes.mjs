// What makes his life harder (and ours merrier): the small disasters that befall him. Each is
// a script like any gag's (choreography.mjs says when); `t` is script seconds since he got to
// his spot.
//
// His hat: `bareheaded` in his state means it is not on his head; where it is instead is in
// his props (`hat`: flying or afloat; `thief`: in a gull's feet; `hatUp`: left in the palm).

import { hash } from "../world/shapes.mjs";
import { SPEED, RUN, sideOf, walk, walkDuration, still, bubble, mix, ease } from "./moves.mjs";
import { PALM_FOOT } from "./rescue.mjs";

// ---- the hat thief ----------------------------------------------------------------------------
// A gull comes down out of the sky, lifts the hat off his head and makes for the palm with
// it. He gives chase, jumps for it under the palm, shakes his fist; the gull drops the hat in
// the crown and goes. He is bareheaded until he climbs for it (hatFetch, some slots later).
const SNATCH = 2.2, FLEE = 4.6;
// Under the palm, looking up at it.
export const UNDER_PALM = { u: PALM_FOOT.u + 0.13, v: PALM_FOOT.v + 0.24 };

export function hatThief(p, t) {
    const side = hash((p.k || 0) * 3.3 + 0.2) < 0.5 ? -1 : 1;
    if (t < SNATCH) return still(p.spot, 0, "idle", t, { props: { thief: { phase: "swoop", f: t / SNATCH, side } }, bubble: bubble("question", t, 1, SNATCH) });
    const s = t - SNATCH, run = walkDuration(p.spot, UNDER_PALM, SPEED * RUN);
    // The gull: off to the palm with it, sits there a while, lets it fall into the crown, goes.
    const there = Math.max(FLEE, 1.2 + run + 0.5), gone = there + 5.5;
    const thief = s < there ? { phase: "flee", f: s / there, side, carry: "hat" }
        : s < gone ? { phase: "perched", side, carry: "hat" }
        : s < gone + 2.5 ? { phase: "leave", f: (s - gone) / 2.5, side } : null;
    const props = Object.assign({}, thief ? { thief } : {}, s >= gone ? { hatUp: true } : {});
    const bare = extra => Object.assign({ bareheaded: true, props }, extra);
    if (s < 1.2) return still(p.spot, 0, "startle", s, bare({ bubble: bubble("exclaim", s, 0, 1.2) }));
    if (s < 1.2 + run) return Object.assign(walk(p.spot, UNDER_PALM, 1.2, s, SPEED * RUN, 0, 180), bare());
    const u = s - 1.2 - run;
    // Jumping for it, his back to us; then a fist; then he gives it up.
    if (u < 4.2) return still(UNDER_PALM, 180, "signal", u, bare({ bubble: bubble("grawlix", u, 0.8, 3.8) }));
    if (u < 7.2) return still(UNDER_PALM, 0, "fist", u - 4.2, bare({ anger: 0.9, bubble: bubble("grawlix", u, 4.4, 7) }));
    if (u < 8.8) return still(UNDER_PALM, 0, "shrug", u - 7.2, bare({ bubble: bubble("sigh", u, 7.2, 8.8) }));
    return still(UNDER_PALM, 0, "idle", t, bare());
}

// Up the palm for it: hand over hand to the crown, the hat back on his head, down again, and
// very pleased with himself.
const CROWN = 0.78;
export function hatFetch(p, t) {
    const lost = { bareheaded: true, props: { hatUp: true } };
    if (t < 1) return still(p.spot, 90, "crouch", t, lost);
    if (t < 8) return still(p.spot, 90, "climb", t, Object.assign({ climb: CROWN * ease((t - 1) / 7) }, lost));
    if (t < 9.4) return still(p.spot, 90, "lookOut", t - 8, Object.assign({ climb: CROWN }, lost));
    if (t < 11) return still(p.spot, 90, "lookOut", t - 8, { climb: CROWN, bubble: bubble("heart", t, 9.4, 11) });
    if (t < 17) return still(p.spot, 90, "climb", t, { climb: CROWN * (1 - ease((t - 11) / 6)) });
    if (t < 19.4) return still(p.spot, 0, "celebrate", t - 17, { bubble: bubble("heart", t, 17, 19.4) });
    return still(p.spot, 0, "idle", t);
}

// ---- fishing: the hook finds his own hat ---------------------------------------------------------
// A big back-swing, and the cast takes his hat with it, out to where the float should be. He
// pats his head, sees it bobbing out there, reels it in, tips the water out of it and puts it
// back on. `rod` is the rod's props as fishing has them; `side` the side he fishes on.
export function hookedHat(p, t, side, rod) {
    const h = side * 90, sea = { u: p.spot.u + side * 0.55, v: 1.35 }, feet = { u: p.spot.u + side * 0.13, v: 1.03 };
    const line = extra => ({ rod: Object.assign({}, rod, extra) });
    if (t < 0.9) return still(p.spot, h, "cast", t, { props: line({ line: t / 2 }), bubble: bubble("fish", t, 0, 0.9) });
    // Off his head as the rod comes forward, and away in an arc.
    if (t < 2.2) {
        const f = (t - 0.9) / 1.3, at = mix(p.spot, sea, f);
        return still(p.spot, h, "cast", t, { bareheaded: true, props: Object.assign(line({ line: t / 2 }), { hat: { at, up: 100 * (1 - f) + 70 * Math.sin(Math.PI * f), tilt: side * 200 * f } }) });
    }
    const afloat = { hat: { at: sea, afloat: true } };
    if (t < 4.6) return still(p.spot, h, "fishHold", t, { bareheaded: true, props: Object.assign(line({ line: 1 }), afloat), bubble: bubble("question", t, 3, 4.6) });
    if (t < 6) return still(p.spot, h, "startle", t - 4.6, { bareheaded: true, props: Object.assign(line({ line: 1 }), afloat), bubble: bubble("exclaim", t, 4.6, 6) });
    if (t < 11) {
        const f = ease((t - 6) / 5);
        return still(p.spot, h, "fishReel", t, { bareheaded: true, props: Object.assign(line({ line: 1, reel: f }), { hat: { at: mix(sea, feet, f), afloat: true } }) });
    }
    if (t < 12.5) return still(p.spot, h, "crouch", t - 11, { bareheaded: true, props: { hat: { at: feet, afloat: true } } });
    if (t < 15.6) return still(p.spot, 0, "shrug", (t - 12.5) / 1.94, { bareheaded: true, props: { held: "hat" }, bubble: bubble("sigh", t, 12.8, 15.4) });
    return still(p.spot, 0, "idle", t);
}

// Whether a cast does that (about one in seven, on a day he wears his own straw hat, and not
// when it is a shark's day).
export function hooksHat(p, shark) { return !shark && p.plainHat !== false && hash((p.k || 0) * 8.13 + 0.4) < 0.1; }

// ---- fishing: a gull has his catch --------------------------------------------------------------
// He holds his fish up in triumph, and a gull takes it out of his hand on the way past.
// `t` from when he holds it up; null when it is over (he stands there, as he does anyway).
export function gullTakes(p) { return hash((p.k || 0) * 5.71 + 0.9) < 0.3; }
export function fishStolen(p, t, kind) {
    const side = -sideOf(p.spot.u), TAKE = 1.6;
    if (t < TAKE) return still(p.spot, 0, "celebrate", t, { props: { held: kind, thief: { phase: "swoop", f: t / TAKE, side, carry: null } }, bubble: bubble("heart", t, 0, TAKE) });
    const s = t - TAKE, thief = s < 3.4 ? { thief: { phase: "off", f: s / 3.4, side, carry: "fish" } } : {};
    if (s < 1.4) return still(p.spot, 0, "startle", s, { props: thief, bubble: bubble("exclaim", s, 0, 1.4) });
    if (s < 4.4) return still(p.spot, 0, "fist", s - 1.4, { props: thief, anger: 0.8, bubble: bubble("grawlix", s, 1.4, 4.2) });
    if (s < 6) return still(p.spot, 0, "shrug", s - 4.4, { bubble: bubble("sigh", s, 4.4, 6) });
    return null;
}

// ---- sat on a crab ----------------------------------------------------------------------------------
// He lowers himself onto the sand for a rest, and is up again a good deal faster: there was a
// crab there, and it has him by the seat of his shorts (`props.crabOn`). He runs to and fro
// until it lets go and scuttles off, and shakes a fist after it. `t` from when he starts to
// sit; null once it is over (he stands the rest of the slot out).
export function satOnCrab(spot, t, k) {
    const side = hash(k * 6.7 + 0.5) < 0.5 ? -1 : 1, speed = SPEED * 1.7;
    if (t < 1.5) return still(spot, 0, "crouchFront", t);
    if (t < 2.4) return still(spot, 0, "sit", t - 1.5);
    const on = { crabOn: true };
    if (t < 3.1) {
        const f = (t - 2.4) / 0.7;
        return still(spot, 0, "startle", t - 2.4, { lift: 30 * Math.sin(Math.PI * f), props: on, bubble: bubble("exclaim", t, 2.4, 3.6) });
    }
    // To one side, right across to the other, back again, and home.
    const within = u => Math.max(-0.9, Math.min(0.9, u));
    const a = { u: within(spot.u + side * 0.2), v: spot.v }, b = { u: within(spot.u - side * 0.2), v: spot.v };
    const legs = [[spot, a], [a, b], [b, a], [a, spot]];
    let t0 = 3.1;
    for (const [from, to] of legs) {
        const d = walkDuration(from, to, speed);
        if (t < t0 + d) return Object.assign(walk(from, to, t0, t, speed, 0, 0), { props: on, bubble: Math.floor(t * 1.2) % 2 ? { icon: "exclaim", age: 1 } : null });
        t0 += d;
    }
    // It lets go, and makes for the sea.
    const s = t - t0, sea = { u: spot.u + side * 0.3, v: Math.max(spot.v + 0.25, 0.95) };
    const crab = s < 3.4 ? { crab: { at: mix(spot, sea, ease(s / 3.4)), phase: "walk" } } : (s < 4 ? { crab: { at: sea, phase: "dive", f: (s - 3.4) / 0.6 } } : {});
    if (s < 2.6) return still(spot, side * 90, "fist", s, { props: crab, bubble: bubble("grawlix", s, 0, 2.5) });
    if (s < 4.2) return still(spot, 0, "shrug", s - 2.6, { props: crab, bubble: bubble("sigh", s, 2.6, 4.2) });
    return null;
}
export const NIPPED = 0.04, NIPPED_TAKES = 16;

// ---- a rain cloud of his own -------------------------------------------------------------------------
// On a fine day one small dark cloud comes over and rains on him and on nothing else. He steps
// out from under it; it comes after him. He runs the other way; so does it. He shakes his
// fist at it, gives up, and sits it out, soaked, until it has rained itself away.
// `props.cloudlet`: { at (the island point it hangs over), rain (0 to 1), fade (1 to 0 as it
// thins away) }.
const CLOUD_LAG = 0.9, CLOUD_IN = 2.6, CLOUD_SITS = 10;
export function rainCloud(p, t) {
    const side = hash((p.k || 0) * 5.3 + 0.7) < 0.5 ? -1 : 1, run = SPEED * RUN, spot = p.spot;
    const within = u => Math.max(-0.85, Math.min(0.85, u));
    const A = { u: within(spot.u + side * 0.3), v: spot.v }, B = { u: within(spot.u - side * 0.3), v: spot.v };
    const d1 = walkDuration(spot, A, run), d2 = walkDuration(A, B, run), d3 = walkDuration(B, spot, run);
    const T1 = 5.2, T2 = T1 + d1 + 2.8, T3 = T2 + d2 + 3, T4 = T3 + d3, END = T4 + 1.6 + CLOUD_SITS;
    // Where he is at x.
    const where = x => x < T1 ? spot : x < T1 + d1 ? walk(spot, A, T1, x, run, 0, 0) : x < T2 ? A
        : x < T2 + d2 ? walk(A, B, T2, x, run, 0, 0) : x < T3 ? B : x < T3 + d3 ? walk(B, spot, T3, x, run, 0, 0) : spot;
    // The cloud: in from one side, then wherever he was a moment ago.
    const cu = t < CLOUD_IN ? spot.u - side * 1.3 * (1 - ease(t / CLOUD_IN)) : where(t - CLOUD_LAG).u;
    const rain = Math.max(0, Math.min(1, (t - 3.4) / 0.8)) * (t < END ? 1 : Math.max(0, 1 - (t - END) / 1.2));
    const fade = t < END ? 1 : Math.max(0, 1 - (t - END) / 2.4);
    const here = where(t), wet = rain > 0.5 && Math.abs(cu - here.u) < 0.08;
    const more = extra => Object.assign({ props: fade > 0 ? { cloudlet: { at: { u: cu, v: spot.v }, rain, fade } } : {} }, t > 4 ? { soaked: true } : {}, extra);
    if (t < CLOUD_IN) return still(spot, 0, "idle", t, more({ bubble: bubble("question", t, 1, CLOUD_IN) }));
    if (t < 3.8) return still(spot, 0, "point", t - CLOUD_IN, more());
    if (t < T1) return still(spot, 0, "startle", t - 3.8, more({ bubble: bubble("exclaim", t, 3.8, T1) }));
    if (t < T1 + d1) return Object.assign(walk(spot, A, T1, t, run, 0, 0), more());
    if (t < T2) return wet ? still(A, 0, "facepalm", t - T1 - d1 - CLOUD_LAG, more()) : still(A, 0, "idle", t, more({ bubble: bubble("heart", t - T1 - d1, 0, CLOUD_LAG) }));
    if (t < T2 + d2) return Object.assign(walk(A, B, T2, t, run, 0, 0), more());
    if (t < T3) return wet ? still(B, 0, "fist", t - T2 - d2, more({ bubble: bubble("grawlix", t - T2 - d2, CLOUD_LAG, 3) })) : still(B, 0, "idle", t, more());
    if (t < T4) return Object.assign(walk(B, spot, T3, t, run, 0, 0), more());
    const s = t - T4;
    if (s < 1.6) return still(spot, 0, "shrug", s, more({ bubble: bubble("sigh", s, 0, 1.6) }));
    // Sitting it out.
    const sat = s - 1.6, left = END + 2.4 - t;
    if (left > 0) return still(spot, 0, sat < 1.5 || left < 1.5 ? "crouchFront" : "sit", sat < 1.5 || left < 1.5 ? Math.min(sat, left) : sat,
                               more({ bubble: sat > 3 && sat < 6 ? { icon: "sigh", age: sat - 3 } : null }));
    return still(spot, 0, "idle", t, { soaked: t < END + 6 });
}

// ---- a roof that lets one drop through --------------------------------------------------------------
// A rainy night under his own roof, and one drip that finds his nose. He shuffles along; after a
// while so does the drip. `t` is the time (the leak runs on through the night, a round of
// LEAK seconds; `reach` is how far he can shuffle and still be seen, in puppet units). Gives
// { shift (how far along he has moved), at (where the drop falls, likewise), on (it is falling
// on his face) }.
const LEAK = 30;
export function leak(t, reach = 9) {
    const SHUFFLE = reach;
    const c = ((t % LEAK) + LEAK) % LEAK, half = LEAK / 2, back = c >= half, x = back ? c - half : c;
    // Each half round: the drip on his nose (3.5 s), he shuffles away from it (1.5 s), peace (6 s),
    // and the drip comes over to where he now lies (4 s).
    const moved = ease(Math.max(0, Math.min(1, (x - 3.5) / 1.5))), follows = ease(Math.max(0, Math.min(1, (x - 11) / 4)));
    const shift = SHUFFLE * (back ? 1 - moved : moved), at = SHUFFLE * (back ? 1 - follows : follows);
    return { shift, at, on: Math.abs(shift - at) < Math.min(1.5, reach / 3) };
}

// ---- seaweed ---------------------------------------------------------------------------------------
// Down at the water's edge for a bit of driftwood, and his foot finds a mat of wet seaweed: over
// backwards he goes, flat on his back with his legs in the air, and the next wave rolls right
// over him. Then up, a fist at the sea, and on with what he came for (`t` over SLIP_TAKES:
// his beachcombing takes it from there). `props.seaweed`: { at } on the sand.
export const SLIP_TAKES = 9.6;
export function slips(p) { return p.log === undefined && hash((p.k || 0) * 6.1 + 0.2) < 0.22; }
export function seaweedAt(p) { return { seaweed: { at: { u: p.spot.u, v: p.spot.v + 0.04 } } }; }
export function seaweedSlip(p, t) {
    const h = (sideOf(p.spot.u) || 1) * 90, weed = seaweedAt(p), shore = { u: p.spot.u, v: 1.06 };
    if (t < 2.6) return still(p.spot, h, "slip", t, { props: weed, bubble: bubble("exclaim", t, 0.1, 1.5) });
    if (t < 4.6) {
        // The wave: thrown up from the shore, over him, and breaking.
        const f = (t - 2.6) / 1.3, spray = f < 1 ? { from: shore, f, lying: true } : { from: shore, f: 1, burst: (t - 3.9) / 0.7, lying: true };
        return still(p.spot, h, "slip", t, Object.assign({ props: Object.assign({ spray }, weed) }, f >= 1 ? { soaked: true } : {}));
    }
    if (t < 6) return still(p.spot, h, "crouch", t - 4.6, { props: weed, soaked: true });
    if (t < 8.8) return still(p.spot, 0, "fist", t - 6, { props: weed, soaked: true, bubble: bubble("grawlix", t, 6, 8.6) });
    return still(p.spot, 0, "idle", t, { props: weed, soaked: true });
}

// ---- his own beard ------------------------------------------------------------------------------------
// Once it has grown long enough to get under his feet (BEARD_TRIPS days of it), now and then
// it does: strolling about with nothing to do, he treads on the end of it and goes flat on his
// face. He picks himself up and stands glaring at it, stroking it. `t` from when he gets to his
// spot; null before and after (he stands about as usual).
export const BEARD_TRIPS = 28;
export function beardTrip(spot, t, k) {
    const side = hash(k * 2.9 + 0.8) < 0.5 ? -1 : 1, out = { u: Math.max(-0.88, Math.min(0.88, spot.u + side * 0.26)), v: spot.v };
    const back = Math.sign(spot.u - out.u) || -side, mid = mix(out, spot, 0.5), down = mix(out, spot, 0.72);
    const d1 = walkDuration(spot, out, SPEED), d2 = walkDuration(out, mid, SPEED);
    if (t < 1.2) return null;
    if (t < 1.2 + d1) return walk(spot, out, 1.2, t, SPEED, 0, 0);
    const turned = 1.2 + d1 + 0.6;
    if (t < turned) return still(out, 0, "idle", t);
    if (t < turned + d2) return walk(out, mid, turned, t, SPEED, 0, back * 90);
    const s = t - turned - d2;
    // Down, sliding a little way on his front.
    if (s < 4.2) return still(mix(mid, down, ease(Math.min(1, s / 0.6))), back * 90, "tripped", s, { bubble: bubble("stars", s, 0.9, 4) });
    if (s < 5.6) return still(down, back * 90, "crouch", s - 4.2);
    if (s < 9.2) return still(down, 0, "ponder", s - 5.6, { bubble: bubble("grawlix", s, 6, 9) });
    const d3 = walkDuration(down, spot, SPEED);
    if (s < 9.2 + d3) return walk(down, spot, 9.2, s, SPEED, 0, 0);
    return null;
}

// ---- a coconut that had turned ------------------------------------------------------------------------
// He cracks it, drinks it down, and stands there a moment while it dawns on him. Then he is
// green, and running: to the thicket or the outhouse (privy.mjs), as fast as he can go. And
// again, twice, before the afternoon is out (choreography.mjs: the plans after this one).
// `t` from the moment he puts it to his lips; `privy(t)` is the privy's script from when he
// gets there. `queasy` (0 to 1) in his state is how green he is.
export function badCoconut(p, t, to, privy) {
    const open = { coconut: "open" };
    if (t < 4.5) return still(p.spot, 0, "drink", t, { props: open, bubble: bubble("heart", t, 0, 3) });
    if (t < 6.4) return still(p.spot, 0, "idle", t, { props: open, queasy: ease((t - 4.5) / 1.9), bubble: bubble("question", t, 4.8, 6.4) });
    if (t < 7.6) return still(p.spot, 0, "startle", t - 6.4, { props: { coconut: "dropped" }, queasy: 1, bubble: bubble("exclaim", t, 6.4, 7.6) });
    const run = walkDuration(p.spot, to, SPEED * RUN);
    if (t < 7.6 + run) return Object.assign(walk(p.spot, to, 7.6, t, SPEED * RUN, 0, 0), { queasy: 1, props: { coconut: "dropped" } });
    return Object.assign(privy(t - 7.6 - run), { queasy: 1 });
}

// ---- out in the rain with no roof ----------------------------------------------------------------------
// Before his shelter keeps the rain off (or between two of them), all he has is the palm: he
// stands under it with a big leaf held over his head (`props.leaf`), wet through all the same,
// and every so often it gets too much for him: the leaf comes down and he shakes his fist at
// the sky, crosser each time (`cross`, 0 to 1: how long he has been out in it), and then, there
// being nothing else for it, the leaf goes up again. `t` is the time (the round runs on from
// one slot to the next).
const ROUND = 30;
export function outInRain(spot, t, cross) {
    const c = ((t % ROUND) + ROUND) % ROUND, wet = { soaked: true };
    if (c < 17.5) return still(spot, 0, "holdUp", t, Object.assign({ props: { leaf: true }, mood: "sad" }, wet));
    if (c < 22.5) return still(spot, 0, "fist", c - 17.5, Object.assign({ props: { leaf: "down" }, anger: cross, bubble: bubble("grawlix", c, 17.8, 22.2) }, wet));
    if (c < 24.1) return still(spot, 0, "shrug", c - 22.5, Object.assign({ props: { leaf: "down" }, bubble: bubble("sigh", c, 22.5, 24.1) }, wet));
    return still(spot, 0, "holdUp", t, Object.assign({ props: { leaf: true }, mood: "sad" }, wet));
}
