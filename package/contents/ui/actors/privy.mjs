// Nature calls. Where he goes for it, and what is seen of it: nothing. For his first days he
// slips behind the thicket at the far end of the island, and only his hat shows over the
// leaves; once he has built his outhouse there (camp.mjs: privyStage) he shuts himself in
// that. choreography.mjs says when (a few times a day, and some nights), and hands the plan
// here: `p.built` (the outhouse is finished), `p.night` (after dark: half asleep, he wastes no
// time), `p.roll` (his dice).
//
// While he is at it his state is `private`: nobody waves him out for a crate of supplies or
// a greeting. In the outhouse he is `indoors` in a room that is `shut` (moves.mjs).

import { SPEED, walk, walkDuration, still, bubble, mix, ease, gettingIn } from "./moves.mjs";
import { PRIVY, THICKET } from "./camp.mjs";

// Behind the thicket: where he comes round its end, and where he squats.
export const ROUND = { u: THICKET.u + 0.24, v: THICKET.v - 0.1 };
export const HIDE = { u: THICKET.u + 0.04, v: THICKET.v - 0.1 };
// The outhouse: where he stands at its door, and the room (as moves.mjs takes one: `top` is
// how high over the ground a thought of his shows, over its roof).
export const DOOR = { u: PRIVY.u, v: PRIVY.v + 0.1 };
export const ROOM = { door: DOOR, inside: { u: PRIVY.u, v: PRIVY.v + 0.02 }, takes: 3, top: 132, shut: true };
// Where he stands to build it.
export const WORK = { u: PRIVY.u + 0.16, v: PRIVY.v + 0.1 };

// How long he is about it (script seconds), behind the thicket and in the outhouse.
const SQUAT = 19, STAY = 20;
// Now and then, by day, the outhouse is taken (docs/SPOILERS.md).
const TAKEN = 0.14, TAKEN_FOR = 7.5;

export function spot(p) { return p.built ? DOOR : ROUND; }
export function endSpot(p) { return spot(p); }

// A tune whistled now and then, s seconds in (not in the middle of the night).
function whistle(p, s) { return p.night ? null : bubble("music", s % 8, 2.5, 6); }

function behindThicket(p, t) {
    // A look this way and that first: nobody about? (At night he doesn't bother.)
    const peek = p.night ? 0 : 2.6;
    if (t < peek) return still(ROUND, t < peek / 2 ? 90 : -90, "lookOut", t);
    const go = walkDuration(ROUND, HIDE, SPEED);
    if (t < peek + go) return Object.assign(walk(ROUND, HIDE, peek, t, SPEED, -90, 0), { private: true });
    const s = t - peek - go;
    if (s < SQUAT) {
        const down = still(HIDE, 0, "sit", s, { private: true, props: { rustle: true }, bubble: whistle(p, s) });
        const f = Math.min(s, SQUAT - s) / 1.5;
        return f < 1 ? Object.assign(gettingIn(down, f, t, s > SQUAT / 2), { private: true, props: { rustle: true } }) : down;
    }
    const back = s - SQUAT;
    if (back < go) return Object.assign(walk(HIDE, ROUND, 0, back, SPEED, 0, 0), { private: true });
    return still(ROUND, 0, "idle", t, { bubble: p.night ? null : bubble("music", back - go, 0.3, 3.2) });
}

function inOuthouse(p, t) {
    const taken = !p.night && p.roll < TAKEN ? TAKEN_FOR : 0;
    // Somebody is in there already. He tries the door, hops from foot to foot, and at last
    // out it comes, in no hurry at all.
    const away = { u: DOOR.u + 0.34, v: DOOR.v + 0.3 };
    const crab = !taken || t < 4.6 || t > 4.6 + 5.4 ? null
        : t < 4.6 + 4.8 ? { at: mix(ROOM.inside, away, ease((t - 4.6) / 4.8)), phase: "walk" }
        : { at: away, phase: "dive", f: (t - 4.6 - 4.8) / 0.6 };
    const things = extra => Object.assign(crab ? { crab } : {}, extra);
    if (t < taken) {
        const rattle = t < 1.6 ? 0.1 * Math.abs(Math.sin(t * 9)) : (t > 4 ? Math.min(1, (t - 4) / 0.6) * (1 - Math.max(0, (t - 6.6) / 0.6)) : 0);
        if (t < 1.6) return still(DOOR, 180, "point", t, { props: things({ door: rattle }), private: true, bubble: bubble("question", t, 0.5, 1.6) });
        if (t < 4.6) return still(DOOR, 0, "jig", t * 1.5, { mood: "pained", props: things({ door: rattle }), private: true, bubble: bubble("exclaim", t, 1.8, 4.2) });
        return still(DOOR, 90, "lookOut", t, { props: things({ door: rattle }), private: true });
    }
    const s = t - taken;
    const inside = extra => still(ROOM.inside, 0, "idle", t, Object.assign({ indoors: ROOM, fade: 0, private: true, props: things({ door: 0 }) }, extra));
    if (s < ROOM.takes) return gettingIn(inside(), s / ROOM.takes, t);
    if (s < ROOM.takes + STAY) return inside({ bubble: whistle(p, s - ROOM.takes) });
    const out = s - ROOM.takes - STAY;
    if (out < ROOM.takes) return gettingIn(inside(), 1 - out / ROOM.takes, t, true);
    return still(DOOR, 0, "idle", t, { bubble: p.night ? null : bubble("music", out - ROOM.takes, 0.3, 3.2) });
}

// What he is doing t script seconds after getting to his spot.
export function script(p, t) { return p.built ? inOuthouse(p, t) : behindThicket(p, t); }
