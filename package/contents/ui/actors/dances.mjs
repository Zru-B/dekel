// Dancing. A dance is a routine: a few moves, each held for a while, with a twirl into the
// next, picked by his dice so no two dances (nor two islanders) go alike. The moves are clips
// (animation.mjs); some of them travel: stepping side to side, strutting like an Egyptian,
// gliding backwards (the feet walking forwards). Every move starts and ends on his spot,
// facing us, so one runs into the next.
//
// Times are script seconds; a beat is 0.7 s and a move lasts eight of them.

import { hash } from "../world/shapes.mjs";
import { still, ease } from "./moves.mjs";

export const MOVES = ["sway", "twist", "disco", "hula", "kicks", "jig", "pump", "shuffle", "egypt", "moonwalk"];
export const BEAT = 0.7, MOVE = 8 * BEAT, TWIRL = 0.9;
const CLIP = { sway: "dance", shuffle: "stepTouch" };

// The move in part i of the routine with dice k: never the one just before it. `first`
// (0 to 1), when given, picks the opening move.
export function moveOf(k, i, first) {
    const n = MOVES.length, at = j => j === 0 && first !== undefined ? Math.min(n - 1, Math.floor(first * n)) : Math.floor(hash(k * 2.39 + j * 7.13) * n);
    let m = at(0);
    for (let j = 1; j <= i; j++) { const next = at(j); m = next === m ? (next + 1 + Math.floor(hash(k + j) * (n - 1))) % n : next; }
    return MOVES[m];
}

// One move, s seconds into it (0 to MOVE), on `spot`; `side` (-1 or 1) is the way he sets off.
// What travels does so over the part of the move after `from` (a twirl may take up its start),
// leaving his spot then and back on it as the move ends.
function move(name, spot, s, side, from) {
    const f = Math.max(0, Math.min(1, (s - from) / (MOVE - from)));
    if (name === "shuffle") {
        // Two steps one way, two back, and again.
        return still({ u: spot.u + 0.07 * Math.sin(4 * Math.PI * f) * side, v: spot.v }, 0, "stepTouch", s);
    }
    if (name === "egypt" || name === "moonwalk") {
        // Out one way for half of it and back for the other half, side-on. The Egyptian faces
        // the way he goes; the moonwalker has his back to it, his feet walking the other way.
        const out = f < 0.5, e = ease(out ? f * 2 : f * 2 - 1), reach = name === "egypt" ? 0.1 : 0.16;
        const gone = reach * (out ? e : 1 - e), going = out ? side : -side;
        const at = { u: spot.u + side * gone, v: spot.v };
        // (Facing us for a moment at each end and in the middle, as he turns.)
        if (Math.min(f, Math.abs(f - 0.5), 1 - f) * (MOVE - from) < 0.18) return still(at, 0, "idle", s);
        if (name === "egypt") return still(at, going * 90, "egypt", s);
        return Object.assign(still(at, -going * 90, "walk", 0), { walked: 3 * (out ? gone : 2 * reach - gone), dirU: 1, dirV: 0 });
    }
    return still(spot, 0, CLIP[name] || name, s);
}

// Where he is `t` seconds into the routine with dice `k`, danced on `spot`. `first`: see moveOf.
export function dancing(spot, t, k, first) {
    const i = Math.floor(t / MOVE), s = t - i * MOVE, side = hash(k * 3.1 + i * 1.7) < 0.5 ? -1 : 1;
    // A twirl into each new move: once round, arms flung out.
    if (i > 0 && s < TWIRL) return still(spot, 360 * ease(s / TWIRL) * side, "twirl", s);
    return move(moveOf(k, i, first), spot, s, side, i > 0 ? TWIRL : 0);
}

// Round a fire: stamping in a ring about `fire` from `spot` (on the ring, to its right) and
// back to it, `laps` times, facing the flames all the way round.
export const LAP = 12 * BEAT;
export function roundFire(spot, fire, t, laps = 2) {
    const ru = spot.u - fire.u, rv = 0.14;
    if (t >= laps * LAP) return null;
    const a = 2 * Math.PI * t / LAP, at = { u: fire.u + ru * Math.cos(a), v: spot.v + rv * Math.sin(a) };
    // (Towards the fire, as round the ring he is: our way behind it, away from us in front.)
    const facing = Math.atan2(-Math.cos(a), -Math.sin(a)) * 180 / Math.PI;
    return still(at, facing, "stomp", t);
}
