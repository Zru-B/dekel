// A trim: a bottle has washed up with a pair of scissors in it (camp.mjs schedules when, the
// brain draws it drifting in). He walks down, picks the bottle up at `p.handoff` seconds into
// the slot, shakes the scissors out, strokes his long beard, and trims it snip by snip, then
// his hair, and is very pleased with himself. What becomes of the scissors: docs/SPOILERS.md.
//
// The state carries `groom: { beard, hair }`, days of growth as shown (camp.growthAt is the
// growth he had at the slot's start, `p.grown`); from the slot's end camp.mjs has him trimmed.
// Times below are seconds after he picks the bottle up. A woman (`p.woman`) has no beard: she
// spends the whole while on her hair.

import { TRIMMED } from "./camp.mjs";
import { SPEED, RUN, mix, still, bubble, walk, walkDuration } from "./moves.mjs";

const BEARD_SNIPS = 6, HAIR_SNIPS = 4, SNIP = 2;
const BEARD_FROM = 10, HAIR_FROM = BEARD_FROM + BEARD_SNIPS * SNIP, DONE = HAIR_FROM + HAIR_SNIPS * SNIP;
const DOWN = DONE + 4, PEEK = DOWN + 2, GRAB = PEEK + 5.5, OFF = GRAB + 3.5;

function shorter(from, n, of) { return from - (from - Math.min(from, TRIMMED)) * Math.min(1, n / of); }

// Where it ends up: the scissors set down beside him, the crab's den at the water, and where
// he stops chasing.
function places(p) {
    const side = p.journey.home, spot = p.spot;
    const down = { u: spot.u + side * 0.12, v: spot.v + 0.04 };
    return { side, down, hole: { u: down.u - side * 0.05, v: down.v + 0.09 }, sea: { u: down.u + side * 0.34, v: 1.06 },
             stop: { u: spot.u + side * 0.24, v: 0.93 } };
}

export function trimEnd(p) { return places(p).stop; }

export function trim(p, since, local) {
    const H = p.handoff, G = p.grown, spot = p.spot;
    const grown = { groom: { beard: G, hair: G } };
    if (local < H - 1.5) {
        if (since < 3) return still(spot, 0, "point", since, Object.assign(grown, { bubble: bubble("exclaim", since, 0.2, 2.6) }));
        return still(spot, 0, "idle", since, grown);
    }
    if (local < H + 0.5) return still(spot, 0, "crouchFront", local - (H - 1.5), grown);
    const t = local - H, bottle = { bottle: { state: "hand" } };
    if (t < 2.5) return still(spot, 0, "drink", t, Object.assign(grown, { props: bottle, bubble: bubble("question", t, 0.3, 2.3) }));
    if (t < 4) return still(spot, 0, "hit", t - 2.5, Object.assign(grown, { props: bottle }));
    const held = { held: "scissors" };
    if (t < 7) return still(spot, 0, "holdUp", t - 4, Object.assign(grown, { props: held, bubble: bubble("exclaim", t, 4.2, 6.6) }));
    if (t < BEARD_FROM) return still(spot, 0, "ponder", t - 7, Object.assign(grown, { props: held }));
    if (p.woman && t < DONE) {
        const n = Math.floor((t - BEARD_FROM) / SNIP) + 1;
        return still(spot, 0, "snipHair", t - BEARD_FROM, { props: Object.assign({ clippings: { from: "head", t: t - BEARD_FROM } }, held),
                                                             groom: { beard: G, hair: shorter(G, n, BEARD_SNIPS + HAIR_SNIPS) } });
    }
    if (t < HAIR_FROM) {
        const n = Math.floor((t - BEARD_FROM) / SNIP) + 1;
        return still(spot, 0, "snip", t - BEARD_FROM, { props: Object.assign({ clippings: { from: "chin", t: t - BEARD_FROM } }, held),
                                                         groom: { beard: shorter(G, n, BEARD_SNIPS), hair: G } });
    }
    const trimmed = Math.min(G, TRIMMED);
    if (t < DONE) {
        const n = Math.floor((t - HAIR_FROM) / SNIP) + 1;
        return still(spot, 0, "snipHair", t - HAIR_FROM, { props: Object.assign({ clippings: { from: "head", t: t - HAIR_FROM } }, held),
                                                             groom: { beard: trimmed, hair: shorter(G, n, HAIR_SNIPS) } });
    }
    const neat = { groom: { beard: trimmed, hair: trimmed } };
    const tufts = { tufts: { at: { u: spot.u, v: spot.v + 0.02 } } };
    if (t < DONE + 4) return still(spot, 0, "celebrate", t - DONE, Object.assign(neat, { props: Object.assign({}, tufts, held), bubble: bubble("stars", t, DONE + 0.2, DONE + 3.6) }));
    const P = places(p), withTufts = extra => Object.assign({}, tufts, extra);
    if (t < DOWN + 1.5) return still(spot, 0, "crouchFront", t - DONE - 4, Object.assign(neat, { props: withTufts(t < DOWN + 0.8 ? held : { scissors: { at: P.down } }) }));
    // Pleased with himself, while something comes up out of the sand.
    let crab = null, lying = P.down;
    if (t >= PEEK) {
        const c = t - PEEK;
        if (c < 1.5) crab = { at: P.hole, phase: "peek", f: c / 1.5 };
        else if (c < 4) crab = { at: mix(P.hole, P.down, (c - 1.5) / 2.5), phase: "walk" };
        else if (c < 5) crab = { at: P.down, phase: "claw" };
        else if (c < 5.5) crab = { at: P.down, phase: "pinch" };
        else if (t < OFF) crab = { at: mix(P.down, P.sea, (t - GRAB) / (OFF - GRAB)), phase: "walk" };
        else crab = { at: P.sea, phase: "dive", f: Math.min(1, (t - OFF) / 0.6) };
        if (t >= GRAB) lying = null;
    }
    const scissors = lying ? { at: lying } : (crab && crab.phase !== "dive" ? { at: crab.at, carried: true } : null);
    const props = withTufts({ crab: crab && !(crab.phase === "dive" && crab.f >= 1) ? crab : null, scissors });
    if (t < GRAB) return still(spot, 0, "idle", t, Object.assign(neat, { props, bubble: bubble("heart", t, DOWN + 2, DOWN + 5) }));
    if (t < GRAB + 1.2) return still(spot, 0, "startle", t - GRAB, Object.assign(neat, { props, bubble: bubble("exclaim", t, GRAB, GRAB + 1.6) }));
    const chase = walkDuration(spot, P.stop, SPEED * RUN), from = GRAB + 1.2;
    if (t < from + chase) return Object.assign(walk(spot, P.stop, from, t, SPEED * RUN, 0, 0), neat, { props });
    const after = t - from - chase;
    if (after < 2.5) return still(P.stop, 0, "fist", after, Object.assign(neat, { props, bubble: bubble("grawlix", after, 0, 2.4) }));
    if (after < 6.5) return still(P.stop, 0, "facepalm", after - 2.5, Object.assign(neat, { props: withTufts({}) }));
    return still(P.stop, 0, "idle", t, Object.assign(neat, { props: withTufts({}) }));
}
