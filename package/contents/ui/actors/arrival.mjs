// How each islander got here: a short story told when they first arrive (the wallpaper's first
// launch, and every reset). Each island's islander draws one from STORIES by the moment of
// arrival and the island, so neighbours arrive differently and every reset tells a new one.
// The story is a pure function of the seconds since arrival, like everything else; when it
// ends they walk into their day, arriving BACK seconds later.
//
// Positions are island points ({ u, v }, v > 1 the water in front), or out at sea: `sea`
// ({ u, d }, as the looks' seaPoint) with `behind`, so the island hides them where it is in
// front. sea d = 0 is the same place as v = SEA_V, where a swimmer crosses from one to the
// other. The ship, whale and plane they need are arrivalScene's, for the looks.

import { hash } from "../world/shapes.mjs";
import { SPEED, SLEEP_HEADING, mix, ease, wading, walkDuration, walk, still, bubble, rejoin } from "./moves.mjs";

export const STORIES = ["selfie", "lilo", "balloons", "parachute", "bathtub", "whale", "swimmer", "yoga"];
const LENGTH = { selfie: 42, lilo: 34, balloons: 36, parachute: 39, bathtub: 34, whale: 26, swimmer: 32, yoga: 34 };
const BACK = 18;
const SEA_V = 1.45;
// The cruise liner, in his units: its length, and the height of its after deck above the water
// (CruiseShip.qml's hull top is 8 of its 100 units). The looks draw it this long, in the same
// scale as him, with its stern where arrivalScene says. It sails three quarters of the way out
// to the horizon, well behind the island: any nearer, it would look nearly as long as the
// island and seem moored to it.
export const SHIP_LENGTH = 700;
const DECK = SHIP_LENGTH * 0.08;
const SHIP_D = 0.75;
// Balloons: when the gull pops one (the last pop takes two), and how high they float after so
// many pops; when the skydiver jumps; how far out the whale surfaces.
const POPS = [16, 18.5, 21, 23.2];
const HEIGHTS = [230, 180, 135, 90];
const JUMP = 9;
const WHALE_U = 1.85;

// The story for this island's islander: { kind, side (the side they come from), start, end,
// back }. `ctx.force` "arrive:KIND" picks one (the preview).
export function storyOf(ctx) {
    const A = ctx.arrival, seed = ctx.seed || 0;
    const forced = ctx.force && ctx.force.startsWith("arrive:") ? ctx.force.slice(7) : "";
    const first = Math.floor(hash(A * 0.0137 + 3.1) * STORIES.length);
    const kind = STORIES.includes(forced) ? forced : STORIES[(first + seed * 3) % STORIES.length];
    const side = hash(A * 0.0219 + seed * 1.7) < 0.5 ? -1 : 1;
    return { kind, side, start: A, end: A + LENGTH[kind], back: A + LENGTH[kind] + BACK };
}

// Their state at t while the story is being told (or they are walking from it into their day),
// else null. `routine(t)` is where their day has them.
export function arrivalAt(t, ctx, routine) {
    if (!(ctx.arrival > 0) || t < ctx.arrival) return null;
    const S = storyOf(ctx);
    if (t >= S.back) return null;
    if (t < S.end) return tell(S.kind, t - S.start, S.side);
    const from = tell(S.kind, S.end - S.start - 0.01, S.side);
    const pace = Math.max(0.75, Math.min(2, ctx.pace ?? 1));
    return rejoin(from, routine(S.back), S.end, t, S.back, SPEED * pace, from.props || {});
}

// What the story brings for the looks to draw at t: `ship` (the liner's stern at sea { u, d },
// heading `dir`), `whale` (as wildlife's whaleAt), `plane` ({ jumpAt, dir }: the plane flies
// over the island, and he jumps at jumpAt). Null outside the story.
export function arrivalScene(t, ctx) {
    if (!(ctx.arrival > 0) || t < ctx.arrival) return null;
    const S = storyOf(ctx), s = t - S.start;
    if (S.kind === "selfie" && s < 70) return { ship: { u: sternU(s, S.side), d: SHIP_D, dir: -S.side, length: SHIP_LENGTH } };
    if (S.kind === "whale" && s < 26) return { whale: whaleOf(s, S.side) };
    if (S.kind === "parachute" && s < JUMP + 12) return { plane: { jumpAt: S.start + JUMP, dir: S.side } };
    return null;
}

// ---- the stories, s seconds in --------------------------------------------------------------

function tell(kind, s, side) {
    switch (kind) {
    case "selfie": return selfie(s, side);
    case "lilo": return lilo(s, side);
    case "balloons": return balloons(s, side);
    case "parachute": return parachute(s, side);
    case "bathtub": return bathtub(s, side);
    case "whale": return whale(s, side);
    case "swimmer": return swimmer(s, side);
    }
    return yoga(s, side);
}

function sternU(s, side) { return side * (3.0 - 0.1 * s); }

// Leaning off the stern of a passing liner for a selfie, over they go. The liner sails on,
// they swim ashore, and take a selfie with their new island.
function selfie(s, side) {
    // Out at sea: drawn there, behind the island; u, v say where the shore would be.
    const atSea = (u, d, extra) => [{ u, v: SEA_V }, Object.assign({ sea: { u, d }, behind: true }, extra)];
    const fallU = sternU(7, side), sand = { u: side * 0.56, v: 0.9 };
    const phone = flash => ({ held: "phone", flash });
    const out = (u, d, clip, time, extra) => { const [spot, more] = atSea(u, d, extra); return still(spot, 0, clip, time, more); };
    if (s < 6) return out(sternU(s, side), SHIP_D, "point", s, { lift: DECK, props: phone(s % 2.2 < 0.15), bubble: bubble("heart", s, 2.5, 5) });
    if (s < 7) return out(sternU(s, side), SHIP_D, "startle", s - 6, { lift: DECK, props: phone(false), bubble: bubble("exclaim", s, 6, 7.5) });
    if (s < 8.2) { const f = (s - 7) / 1.2; return out(fallU, SHIP_D, "startle", s - 7, { lift: DECK * (1 - f * f), flip: 0.15 * f, bubble: bubble("exclaim", s, 6, 7.5) }); }
    if (s < 10) return out(fallU, SHIP_D, "swim", s, { props: { splash: { f: (s - 8.2) / 1.2 } }, bubble: bubble("exclaim", s, 8.4, 10) });
    if (s < 22) { const f = (s - 10) / 12; return out(fallU + (side * 1.5 - fallU) * f, SHIP_D * (1 - f), "swim", s); }
    const near = { u: side * 1.5, v: SEA_V }, shallows = { u: side * 0.75, v: 1.12 };
    if (s < 30) return still(mix(near, shallows, (s - 22) / 8), 0, "swim", s);
    const go = walkDuration(shallows, sand, SPEED);
    if (s < 30 + go) return walk(shallows, sand, 30, s, SPEED, -side * 90, 0);
    const r = s - 30 - go;
    if (r < 4) return still(sand, 0, "point", r, { props: phone(r % 1.6 < 0.15), bubble: bubble("stars", r, 0.5, 3.5) });
    if (r < 7.5) return still(sand, -side * 90, "lookOut", r - 4, { bubble: bubble("sigh", r, 4.5, 7) });
    return still(sand, 0, "shrug", r - 7.5);
}

// Asleep on a lilo, drifted far from the hotel beach: it bumps ashore, they roll off onto the
// sand, wake with a start and look about them.
function lilo(s, side) {
    const from = { u: side * 3.6, v: 1.38 }, shore = { u: side * 0.66, v: 1.07 }, sand = { u: side * 0.5, v: 0.93 };
    const f = Math.min(1, s / 22), at = mix(from, shore, 1 - Math.pow(1 - f, 1.6));
    if (s < 22) return still(at, SLEEP_HEADING, "sleep", s, { lift: 4, centred: true, props: { lilo: { at, rock: Math.sin(s * 1.4) * (1 - 0.7 * f) } },
                                                             bubble: Math.floor(s / 4) % 2 ? { icon: "zzz", age: s % 4 } : null });
    const beached = { lilo: { at: shore, rock: 0 } };
    if (s < 23.5) return still(mix(shore, sand, ease((s - 22) / 1.3)), SLEEP_HEADING, "sleep", s, { props: beached, centred: true });
    if (s < 25) return still(sand, 0, "crouchFront", s - 23.5, { props: beached, bubble: bubble("exclaim", s, 23.6, 25) });
    if (s < 26.5) return still(sand, 0, "startle", s - 25, { props: beached, bubble: bubble("exclaim", s, 25, 26.5) });
    if (s < 30) return still(sand, s < 28.2 ? -90 : 90, "lookOut", s - 26.5, { props: beached, bubble: bubble("question", s, 27, 29.8) });
    return still(sand, 0, "shrug", s - 30, { props: beached });
}

// Carried off by a bunch of party balloons: a gull pecks them one by one, down they come in
// stages, and the last ones drop them in the lagoon.
function balloons(s, side) {
    const from = { u: side * 3.4, v: 1.3 }, over = { u: side * 0.85, v: 1.3 }, sand = { u: side * 0.55, v: 0.92 };
    const popped = POPS.filter(p => s >= p).length, n = 5 - popped - (popped === 4 ? 1 : 0);
    const lastPop = popped ? POPS[popped - 1] : -9;
    const height = i => HEIGHTS[Math.max(0, Math.min(3, i))];
    const lift = height(popped - 1) + (height(popped) - height(popped - 1)) * ease((s - lastPop) / 1.2);
    const at = s < 16 ? mix(from, over, ease(s / 16)) : over;
    const bob = 5 * Math.sin(s * 1.3);
    const gull = s < 9 ? null : s < 15 ? { at, lift: lift + 95, phase: "land", f: (s - 9) / 6.2, dir: -side }
        : s < 24 ? { at: over, lift: lift + 95 + 4 * Math.sin(s * 5), phase: "land", f: 0.97, dir: -side }
        : s < 28 ? { at: over, lift: 190, phase: "away", f: (s - 24) / 4, dir: side } : null;
    const pop = s - lastPop < 0.6 ? { f: (s - lastPop) / 0.6 } : null;
    if (s < 23.6) {
        const startled = s - lastPop < 0.9;
        return still(at, 0, startled ? "startle" : "holdOn", s, { lift: lift + bob, props: { balloons: { n }, gull, pop },
                                                                  bubble: bubble("exclaim", s, lastPop, lastPop + 1) || bubble("heart", s, 4, 7.5) });
    }
    if (s < 24.6) { const f = (s - 23.6) / 1; return still(over, 0, "startle", s - 23.6, { lift: 90 * (1 - f * f), props: { gull, pop } }); }
    if (s < 27) return still(over, 0, "startle", s - 24.6, { sink: wading(over.v), props: { gull, splash: { f: (s - 24.6) / 1.2 } }, bubble: bubble("exclaim", s, 24.7, 26.5) });
    const go = walkDuration(over, sand, SPEED);
    if (s < 27 + go) return Object.assign(walk(over, sand, 27, s, SPEED, 0, 0), { props: { gull } });
    const r = s - 27 - go;
    if (r < 3) return still(sand, side * 90, "fist", r, { bubble: bubble("grawlix", r, 0, 2.8) });
    return still(sand, 0, "idle", r);
}

// A skydive from a little plane: they pull the cord and out pops a beach umbrella. Down they
// drift under it, land, plant it in the sand and sit in its shade.
function parachute(s, side) {
    const land = { u: side * 0.25, v: 0.45 };
    // From under the plane (over the middle of the island), drifting down to land.
    const drift = f => ({ u: land.u * f + 0.08 * Math.sin(s * 0.9) * (1 - f), v: land.v });
    if (s < JUMP) return still(drift(0), 0, "idle", s, { away: true });
    const open = JUMP + 1.4, down = JUMP + 20;
    if (s < open) { const f = (s - JUMP) / 1.4; return still(drift(0), 0, "startle", s - JUMP, { lift: 380 - 60 * f * f, flip: 0.1 * Math.sin(s * 6) }); }
    if (s < down) {
        const f = (s - open) / (down - open), lift = 320 * (1 - f) * (1 - 0.35 * f * (1 - f));
        return still(drift(ease(f) * 0.6 + f * 0.4), 0, "holdOn", s, { lift, props: { umbrella: { open: Math.min(1, (s - open) / 0.4) } }, bubble: bubble("question", s, open + 0.3, open + 3) });
    }
    const planted = { umbrella: { planted: { u: land.u - side * 0.13, v: land.v - 0.02 }, open: 1 } }, r = s - down;
    if (r < 1) return still(land, 0, "crouchFront", r, { props: { umbrella: { open: 1 } } });
    if (r < 4) return still(land, 0, "idle", r - 1, { props: planted, bubble: bubble("question", r, 1.3, 3.8) });
    if (r < 6) return still(land, 0, "shrug", r - 4, { props: planted });
    return still(land, 0, "sit", r - 6, { props: planted, bubble: bubble("sun", r, 6.5, 9.5) });
}

// Sailing in, in a bathtub, a towel for a sail and a rubber duck at the bow. In the shallows
// the plug comes out; down goes the tub, and they wade ashore with the duck.
function bathtub(s, side) {
    const from = { u: side * 3.6, v: 1.4 }, stop = { u: side * 0.95, v: 1.22 }, sand = { u: side * 0.58, v: 0.92 };
    const rock = Math.sin(s * 1.6) * 0.5;
    if (s < 20) { const at = mix(from, stop, 1 - Math.pow(1 - s / 20, 1.5)); return still(at, 0, "sit", s, { lift: 12, props: { tub: { at, sink: 0, rock, dir: -side } }, bubble: bubble("music", s, 6, 10) }); }
    const r = s - 20;
    if (r < 1.5) return still(stop, 0, "startle", r, { lift: 12, props: { tub: { at: stop, sink: 0.05 * r, rock: 0, dir: -side } }, bubble: bubble("exclaim", r, 0, 1.5) });
    if (r < 5) {
        const f = (r - 1.5) / 3.5;
        return still(stop, 0, "startle", r, { lift: 12 * (1 - f), sink: wading(stop.v) * f, props: Object.assign({ tub: { at: stop, sink: 0.08 + 0.92 * f, rock: 0, dir: -side } }, r > 3.5 ? { held: "duck" } : {}) });
    }
    const go = walkDuration(stop, sand, SPEED);
    if (r < 5 + go) return Object.assign(walk(stop, sand, 25, s, SPEED, 0, 0), { props: { held: "duck" } });
    const q = r - 5 - go;
    if (q < 3) return still(sand, 0, "idle", q, { props: { held: "duck" }, bubble: bubble("sigh", q, 0.3, 2.8) });
    return still(sand, 0, "celebrate", q - 3, { props: { held: "duck" }, bubble: bubble("heart", q, 3.2, 6) });
}

// A whale surfaces beside the island and blows: out of the spout they shoot, tumble through the
// air and land on the beach, dazed, then wave the whale goodbye.
function whaleOf(s, side) {
    const roll = s < 8 ? 0.15 * s / 8 : s < 15 ? 0.15 + 0.35 * (s - 8) / 7 : s < 18 ? 0.5 : Math.min(1, 0.5 + 0.5 * (s - 18) / 6);
    return { u: side * WHALE_U, d: 0, dir: -side, roll, spout: s >= 8 && s < 9.5 ? (s - 8) / 1.5 : -1, near: true };
}
function whale(s, side) {
    const W = { u: side * WHALE_U, v: SEA_V }, L = { u: side * 0.62, v: 0.86 };
    if (s < 8) return still(W, 0, "idle", s, { away: true });
    if (s < 10.2) { const f = (s - 8) / 2.2; return still(mix(W, L, f), 0, "startle", s - 8, { lift: 20 * (1 - f) + 300 * f * (1 - f), flip: -side * 2 * f }); }
    if (s < 11.2) return still(L, 0, "crouchFront", s - 10.2, { bubble: bubble("stars", s, 10.3, 13.5) });
    if (s < 14) return still(L, 0, "idle", s - 11.2, { bubble: bubble("stars", s, 10.3, 13.5) });
    if (s < 18) return still(L, side * 90, "lookOut", s - 14, { bubble: bubble("exclaim", s, 14, 16) });
    if (s < 24) return still(L, 0, "wave", s - 18, { bubble: bubble("heart", s, 19, 22.5) });
    return still(L, 0, "idle", s - 24);
}

// A determined channel swimmer, front crawl all the way. Out they climb, unfold the map, turn
// it the right way up, and facepalm.
function swimmer(s, side) {
    const from = { u: side * 3.6, v: 1.45 }, shallows = { u: side * 0.72, v: 1.14 }, sand = { u: side * 0.55, v: 0.9 };
    if (s < 18) return still(mix(from, shallows, s / 18), 0, "swim", s);
    const go = walkDuration(shallows, sand, SPEED);
    if (s < 18 + go) return walk(shallows, sand, 18, s, SPEED, -side * 90, 0);
    const r = s - 18 - go;
    if (r < 1) return still(sand, 0, "idle", r);
    if (r < 4.5) return still(sand, 0, "drink", r - 1, { props: { held: "map" }, bubble: bubble("question", r, 1.5, 4.3) });
    if (r < 5.3) return still(sand, 0, "drink", r - 1, { props: { held: "map", turn: (r - 4.5) / 0.8 } });
    if (r < 7.5) return still(sand, 0, "drink", r - 1, { props: { held: "map", turn: 1 }, bubble: bubble("exclaim", r, 5.4, 7.4) });
    if (r < 11.5) return still(sand, 0, "facepalm", r - 7.5);
    return still(sand, 0, "idle", r);
}

// Paddleboard yoga that drifted rather far: they come in holding the pose, step off serenely,
// bow, and only then look about them.
function yoga(s, side) {
    const from = { u: side * 3.6, v: 1.36 }, shore = { u: side * 0.62, v: 1.05 }, sand = { u: side * 0.48, v: 0.92 };
    if (s < 22) {
        const at = mix(from, shore, 1 - Math.pow(1 - s / 22, 1.6));
        return still(at, 0, "stretch", s, { lift: 4, props: { board: { at, rock: Math.sin(s * 1.1) * 0.6 } }, bubble: bubble("sun", s, 8, 11.5) });
    }
    const board = { board: { at: shore, rock: 0 } }, go = walkDuration(shore, sand, SPEED * 0.7);
    if (s < 22 + go) return Object.assign(walk(shore, sand, 22, s, SPEED * 0.7, 0, 0), { props: board });
    const r = s - 22 - go;
    if (r < 2) return still(sand, 0, "crouchFront", r, { props: board });
    if (r < 5.5) return still(sand, r < 3.75 ? -90 : 90, "lookOut", r - 2, { props: board, bubble: bubble("question", r, 2.3, 5.3) });
    if (r < 8.5) return still(sand, 0, "shrug", r - 5.5, { props: board });
    return still(sand, 0, "sit", r - 8.5, { props: board, bubble: bubble("sun", r, 9, 12) });
}
