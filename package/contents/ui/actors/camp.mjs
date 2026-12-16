// His progress on the island, as a pure function of the clock and the moment he arrived (the
// install date, kept by the wallpaper and shared by every screen).
//
// The shelter grows in five stages of three visible steps each: lean-to, tent, hut, hut on
// stilts, and a lodge with a second room and a lookout tower. Each step goes up during a build
// session at mid-morning (local solar time) on a set day; the first one the first morning after
// he arrives. A new stage replaces the old one where it stands.
//
// Tally marks count whole days on the island. His beard and hair grow until scissors come
// (growthAt, below).

import { hash } from "../world/shapes.mjs";
import { calendarAt } from "../calendar/holidays.mjs";
import { point, unit } from "../world/ground.mjs";

export const STAGES = ["none", "leanTo", "tent", "hut", "stilts", "lodge"];
export const STEPS_PER_STAGE = 3;
// The day (counted from the first build morning) on which each step goes up.
export const STEP_DAYS = [0, 1, 2, 4, 6, 8, 11, 15, 20, 26, 33, 40, 50, 62, 75];
// The step finishes this far into its 90-second slot, after he has walked over and worked.
export const STEP_AT = 75;
const BUILD_HOUR = 10.5;

// Where the camp stands, in island coordinates (see choreography.mjs), and where its bits go.
export const SITE = { u: 0.45, v: -0.72 };
export const TALLY = { u: SITE.u - 0.62, v: SITE.v + 0.12 };
export const PILE = { u: SITE.u + 0.5, v: SITE.v + 0.22 };
// Where he stands to drop things on the pile.
export const PILE_STAND = { u: PILE.u - 0.12, v: PILE.v + 0.1 };

const cache = new Map();

// Day zero: the (mean solar) midnight starting the first day on which a BUILD_HOUR comes at
// least half an hour after he arrived. Every schedule counts days from it.
export function dayZero(arrival, lon = 35.22) {
    const offset = lon / 15 * 3600;
    const day = Math.floor((arrival + 1800 + offset) / 86400);
    let first = day * 86400 - offset + BUILD_HOUR * 3600;
    if (first < arrival + 1800) first += 86400;
    return first - BUILD_HOUR * 3600;
}

// Each island's islander keeps his own hours (`seed` is the island's number), so neighbours
// don't hammer in step. Four sets of hours, round again from the fifth island: growing on,
// the fifth's building would run into his midday trim and the eighth's past dusk in winter.
// The fifth is never the first one's neighbour.
function hourShift(seed) { return ((seed || 0) % 4) * 0.8; }

// And his own beat: his slots (of `slot` seconds) start this many seconds after the first
// island's, each island's a good way from its neighbours', so no two set off for their next
// thing at the same moment. (The first island's start on the slot.)
export function beatOf(seed, slot = 90) {
    const turn = (seed || 0) * 0.6180339887;
    return Math.round((turn - Math.floor(turn)) * slot);
}
// The slot of island `seed` that time falls in, and when that slot starts.
function slotOf(time, slot, seed) { return Math.floor((time - beatOf(seed, slot)) / slot); }
function slotStart(time, slot, seed) { return slotOf(time, slot, seed) * slot + beatOf(seed, slot); }

// Work that would fall on a day he keeps (a solemn one) puts itself off to the next working
// day. `rest` is the calendar (restOf), or false for none.
function restShift(time, lon, rest) {
    if (!rest) return time;
    for (let i = 0; i < 4; i++) {
        const rank = calendarAt(time, rest).rank;
        if (rank === "ordinary" || rank === "festive") break;
        time += 86400;
    }
    return time;
}

// A run of work steps (a stage after a stage), each put off past the days he keeps, and each on
// a later day than the one before: put off onto the next step's day, a step would otherwise be
// built at the same moment as that one, two stages at once.
function restShiftRun(times, lon, rest) {
    const out = [];
    for (const time of times) {
        let at = restShift(time, lon, rest);
        while (out.length && at < out[out.length - 1] + 43200) at = restShift(at + 86400, lon, rest);
        out.push(at);
    }
    return out;
}

function restKey(rest) { return typeof rest === "object" && rest ? rest.key : String(rest); }

// The `rest` for an islander's context: his calendar, as calendarAt takes it (one object per
// setting, so the caches here can key on it), or false without one.
const rests = new Map();

export function restOf(ctx) {
    const c = ctx.calendar;
    if (!c) return false;
    const sets = c.sets || {};
    const key = [ctx.lat, ctx.lon, ctx.arrival, c.tz, c.shabbat, sets.jewish, sets.israeli, sets.christian, sets.secular].join("|");
    let r = rests.get(key);
    if (!r) {
        r = Object.assign({ lat: ctx.lat, lon: ctx.lon, arrival: ctx.arrival }, c, { key });
        if (rests.size > 16) rests.delete(rests.keys().next().value);
        rests.set(key, r);
    }
    return r;
}

// The 15 step times (epoch seconds) for an arrival.
export function stepTimes(arrival, lon = 35.22, slot = 90, seed = 0, rest = false) {
    const key = arrival + "|" + lon + "|" + slot + "|" + seed + "|" + restKey(rest);
    let times = cache.get(key);
    if (times) return times;
    const zero = dayZero(arrival, lon), hour = BUILD_HOUR + hourShift(seed);
    times = restShiftRun(STEP_DAYS.map(d => slotStart(zero + d * 86400 + hour * 3600, slot, seed) + STEP_AT), lon, rest);
    if (cache.size > 16) cache.delete(cache.keys().next().value);
    cache.set(key, times);
    return times;
}

// Steps finished by time t (0 to 15), and what that means.
export function progressAt(t, arrival, lon, slot, seed = 0, rest = false) {
    if (!(arrival > 0) || t < arrival) return { days: 0, done: 0, stage: 0, step: 0 };
    const times = stepTimes(arrival, lon, slot, seed, rest);
    let done = 0;
    while (done < times.length && times[done] <= t) done++;
    const days = Math.floor((t - arrival) / 86400);
    return {
        days,
        done,
        stage: done === 0 ? 0 : Math.floor((done - 1) / STEPS_PER_STAGE) + 1,
        step: done === 0 ? 0 : (done - 1) % STEPS_PER_STAGE + 1,
    };
}

// The step built in slot k (0-based index), or -1.
export function buildInSlot(k, arrival, lon, slot, seed = 0, rest = false) {
    if (!(arrival > 0)) return -1;
    const times = stepTimes(arrival, lon, slot, seed, rest);
    for (let i = 0; i < times.length; i++)
        if (slotOf(times[i], slot, seed) === k) return i;
    return -1;
}

// Whether the shelter, as built after `done` steps, keeps the rain off: the lean-to once it
// has its leaves, the tent once it has its canvas, the huts once they have a roof. While a new
// stage is going up, the frame alone shelters nobody.
export function hasRoof(done) {
    if (done <= 0) return false;
    const stage = Math.floor((done - 1) / STEPS_PER_STAGE) + 1, step = (done - 1) % STEPS_PER_STAGE + 1;
    if (stage === 2) return step >= 2;
    if (stage === 5) return true;
    return step === 3;
}

// Where he sleeps once the shelter keeps the rain off: inside it (null without a roof: then he
// sleeps out by the palm). `door` is where he stands at its way in and `inside` where he is
// once in; `takes`, how long going in takes; `top`, how high above him its roof is (puppet
// units: his dreams rise from there); `stoop`, a way in too low to walk through. The huts on
// stilts have a `ladder` (its foot and its top, and how far up its top the floor is from the sand
// there: more than `lift`, the sand falling away down the slope), `lift` puppet units up to the
// floor, which he goes along to the door.
// Inside he lies asleep where the shelter's opening shows him: `lie` is where his feet are,
// puppet units from `inside` (x to the right, y down), and how large he is drawn (further in,
// smaller); `window`, the opening he is seen through, in the same measure ({ x, y, w, h }:
// nothing of him shows outside it): under the lean-to's roof the length of him, on his bed
// behind its planks, as far as the roof comes down over him (they are drawn over him:
// `front`); through the tent's flap and the huts' doors, his head and shoulders.
// (A puppet unit at the site is UNIT island units across: the looks draw him 106 of them tall.
// Lying, his head is some 90 units from his feet.)
const UNIT = 0.0043;
export function bedOf(done) {
    if (!hasRoof(done)) return null;
    const stage = Math.floor((done - 1) / STEPS_PER_STAGE) + 1;
    const at = (x, dv) => ({ u: SITE.u + x * UNIT, v: SITE.v + dv });
    // (The shelter's own measure, from the middle of its foot, turned into his.)
    const seen = (xIn, feet, scale, w) => ({ lie: { x: feet[0] - xIn, y: feet[1], scale }, window: { x: w[0] - xIn, y: w[1], w: w[2] - w[0], h: w[3] - w[1] } });
    if (stage === 1) return Object.assign({ door: at(-8, 0.1), inside: at(-8, 0), takes: 2, top: 74, stoop: true, front: true },
                                          seen(-8, [50, -23], 0.9, [-39.5, -95, 24, -22]));
    if (stage === 2) return Object.assign({ door: at(0, 0.1), inside: at(0, 0), takes: 2, top: 104, stoop: true },
                                          seen(0, [66, 0], 0.75, [-9.5, -21, 9.5, 1.5]));
    if (stage === 3) return Object.assign({ door: at(0, 0.1), inside: at(0, 0), takes: 2, top: 130 },
                                          seen(0, [73, -1], 0.9, [-13.2, -49.2, 13.2, 0]));
    const top = at(81, 0.03), up = 46 + (point(top.u, top.v).y - point(SITE.u, SITE.v).y) / unit(top.v);
    // (The ladder is longer than the floor is high, so going up it takes a little longer.)
    return Object.assign({ door: at(75, 0.06), inside: at(0, 0), takes: 5 * up / 46, top: 130, lift: 46, ladder: { foot: at(75, 0.06), top, lift: up } },
                         seen(0, [73, -1], 0.9, [-13.2, -49.2, 13.2, 0]));
}

// Driftwood after a storm: three logs wash up on the front beach; the first three daytime slots
// from two slots after the storm, three apart, are spent fetching them in turn.
export const LOGS = [{ u: -0.5, v: 0.92 }, { u: 0.12, v: 0.96 }, { u: 0.66, v: 0.9 }];

// ---- the boat ------------------------------------------------------------------------------
// Every BOAT_EVERY days from day BOAT_FIRST (once the hut stands) he tries again: three
// afternoons building a boat on the front beach (hull, mast, sail), and on the fourth he
// launches it. It sinks. Days count from the same first build morning as the camp.
export const BOAT_FIRST = 22;
export const BOAT_EVERY = 21;
// (Built off to the right of the campfire: in front of it, the hull would hide the fire on
// the evenings it stands there.)
export const BOAT_SITE = { u: 0.44, v: 0.9 };
// (Afternoon work comes early enough to be done in daylight even in a northern winter, the
// neighbours' later hours included: by night he would be asleep and it would happen without
// him.)
const BOAT_BUILD_HOUR = 13.5;
const BOAT_LAUNCH_HOUR = 14.25;

// Attempt n: { steps: [three step times], launch: start of the launch slot }.
export function boatAttempt(n, arrival, lon = 35.22, slot = 90, seed = 0, rest = false) {
    const zero = dayZero(arrival, lon), day = BOAT_FIRST + n * BOAT_EVERY, shift = Math.min(1.2, 0.5 * hourShift(seed));
    const at = (d, hour) => slotStart(zero + d * 86400 + (hour + shift) * 3600, slot, seed);
    const run = restShiftRun([0, 1, 2].map(i => at(day + i, BOAT_BUILD_HOUR)).concat([at(day + 3, BOAT_LAUNCH_HOUR)]), lon, rest);
    return {
        n,
        steps: run.slice(0, 3).map(t => t + STEP_AT),
        launch: run[3],
    };
}

// The boat at time t: which attempt, how many parts stand (0 to 3), and whether it is being
// launched (the brain then says where it is) or already gone. Null before the first attempt.
export function boatAt(t, arrival, lon, slot = 90, seed = 0, rest = false) {
    if (!(arrival > 0)) return null;
    const zero = dayZero(arrival, lon);
    const n = Math.floor(((t - zero) / 86400 - BOAT_FIRST + 1) / BOAT_EVERY);
    if (n < 0) return null;
    const a = boatAttempt(n, arrival, lon, slot, seed, rest);
    let built = 0;
    while (built < 3 && a.steps[built] <= t) built++;
    if (built === 0) return null;
    return { n, built, launching: t >= a.launch && t < a.launch + slot, gone: t >= a.launch + slot };
}

// What slot k holds for the boat: { kind: "boatBuild", step } or { kind: "launch" }, or null.
export function boatInSlot(k, arrival, lon, slot = 90, seed = 0, rest = false) {
    if (!(arrival > 0)) return null;
    const t = k * slot + beatOf(seed, slot), zero = dayZero(arrival, lon);
    const n = Math.floor(((t - zero) / 86400 - BOAT_FIRST + 1) / BOAT_EVERY);
    if (n < 0) return null;
    const a = boatAttempt(n, arrival, lon, slot, seed, rest);
    for (let i = 0; i < 3; i++) if (slotOf(a.steps[i], slot, seed) === k) return { kind: "boatBuild", step: i };
    if (slotOf(a.launch, slot, seed) === k) return { kind: "launch" };
    return null;
}

// ---- the privy -------------------------------------------------------------------------------
// Nature calls on an island too (choreography.mjs says when; privy.mjs how). For his first days
// he goes behind the thicket at the far end of the island; on two afternoons about a week in
// he builds a little outhouse of driftwood in front of it (its frame, then the walls, door and
// roof), and uses that from then on.
export const PRIVY_DAYS = [6, 7];
const PRIVY_HOUR = 15.3;
// (Far enough in from the island's tip that the thicket's outermost leaves are over sand.)
export const THICKET = { u: -0.8, v: -0.52 };
// Its bushes: [x across from it in his units, size, leaves, seed, tone] (the looks draw them).
export const THICKET_BUSHES = [[-18, 50, 5, 91, 0], [28, 58, 5, 92, 0], [2, 64, 5, 93, 1], [-20, 34, 5, 94, 2], [42, 44, 5, 95, 2], [14, 46, 5, 96, 1]];
// (A step in front of the thicket, so that none of it shows below the outhouse's floor.)
export const PRIVY = { u: -0.79, v: -0.32 };
const privies = new Map();

// When each of the two building sessions starts (the start of its slot).
export function privyTimes(arrival, lon = 35.22, slot = 90, seed = 0, rest = false) {
    const key = arrival + "|" + lon + "|" + slot + "|" + seed + "|" + restKey(rest);
    let times = privies.get(key);
    if (times) return times;
    const zero = dayZero(arrival, lon), shift = Math.min(1.2, 0.4 * hourShift(seed));
    times = restShiftRun(PRIVY_DAYS.map(d => slotStart(zero + d * 86400 + (PRIVY_HOUR + shift) * 3600, slot, seed)), lon, rest);
    if (privies.size > 16) privies.delete(privies.keys().next().value);
    privies.set(key, times);
    return times;
}

// The session (0 or 1) that slot k holds, or -1.
export function privyInSlot(k, arrival, lon, slot = 90, seed = 0, rest = false) {
    if (!(arrival > 0)) return -1;
    return privyTimes(arrival, lon, slot, seed, rest).indexOf(k * slot + beatOf(seed, slot));
}

// How far along it is at t: 0 (only the thicket), 1 (its frame stands), 2 (finished). Each
// session counts from STEP_AT into its slot, as a step of the shelter does.
export function privyStage(t, arrival, lon, slot = 90, seed = 0, rest = false) {
    if (!(arrival > 0)) return 0;
    const times = privyTimes(arrival, lon, slot, seed, rest);
    return t >= times[1] + STEP_AT ? 2 : (t >= times[0] + STEP_AT ? 1 : 0);
}

// ---- the coconut friend ----------------------------------------------------------------------
// On his fourth afternoon he carves a face into a coconut, gives it a tuft of palm leaf for
// hair and sets it on a stump by the palm: company. From the next slot on it stays there.
export const FRIEND_DAY = 3;
const FRIEND_HOUR = 13.6;
export const FRIEND = { u: -0.42, v: -0.48 };
export const FRIEND_SEAT = { u: FRIEND.u + 0.24, v: FRIEND.v + 0.05 };

// The start of the slot in which he makes it.
export function friendSlotStart(arrival, lon = 35.22, slot = 90, seed = 0, rest = false) {
    const zero = dayZero(arrival, lon);
    return restShift(slotStart(zero + FRIEND_DAY * 86400 + (FRIEND_HOUR + Math.min(1.2, 0.5 * hourShift(seed))) * 3600, slot, seed), lon, rest);
}

export function friendInSlot(k, arrival, lon, slot = 90, seed = 0, rest = false) {
    return arrival > 0 && slotOf(friendSlotStart(arrival, lon, slot, seed, rest), slot, seed) === k;
}

// Whether it sits on its stump at t (from the slot after he made it).
export function friendThere(t, arrival, lon, slot = 90, seed = 0, rest = false) {
    return arrival > 0 && t >= friendSlotStart(arrival, lon, slot, seed, rest) + slot;
}

// ---- beard and hair --------------------------------------------------------------------------
// He arrives clean-shaven with short hair, and both grow: growth is counted in days. Now and
// then a pair of scissors washes up in a bottle (the first after TRIM_FIRST to TRIM_FIRST +
// TRIM_SPREAD days, then every TRIM_GAP to TRIM_GAP + TRIM_SPREAD days), and around midday he
// trims both back to TRIMMED days' worth: a short, tidy beard. He doesn't keep the scissors.
export const TRIM_FIRST = 40;
export const TRIM_GAP = 35;
export const TRIM_SPREAD = 20;
export const TRIMMED = 9;
const TRIM_HOUR = 12.75;
// Growth shown without an arrival (no progress kept): a short beard.
const UNKNOWN = 12;

const trims = new Map();

// The start of every trim slot (epoch seconds) up to `until`.
export function trimTimes(arrival, lon = 35.22, slot = 90, seed = 0, rest = false, until = arrival) {
    const zero = dayZero(arrival, lon), shift = 0.3 * hourShift(seed);
    const key = arrival + "|" + lon + "|" + slot + "|" + seed + "|" + restKey(rest);
    let known = trims.get(key);
    if (!known) {
        if (trims.size > 16) trims.delete(trims.keys().next().value);
        known = [];
        trims.set(key, known);
    }
    let day = known.length ? known[known.length - 1].day : null;
    while (!known.length || known[known.length - 1].at <= until) {
        const n = known.length;
        day = n === 0 ? TRIM_FIRST + Math.floor(hash((seed + 1) * 7.31) * (TRIM_SPREAD + 1))
                      : day + TRIM_GAP + Math.floor(hash((seed + 1) * 3.17 + n * 1.93) * (TRIM_SPREAD + 1));
        known.push({ day, at: restShift(slotStart(zero + day * 86400 + (TRIM_HOUR + shift) * 3600, slot, seed), lon, rest) });
    }
    return known.filter(k => k.at <= until).map(k => k.at);
}

// The trim (its slot start) that slot k holds, or -1.
export function trimInSlot(k, arrival, lon, slot = 90, seed = 0, rest = false) {
    if (!(arrival > 0)) return -1;
    const at = k * slot + beatOf(seed, slot), all = trimTimes(arrival, lon, slot, seed, rest, at);
    return all.length && all[all.length - 1] === at ? at : -1;
}

// The next trim slot after t (epoch seconds), for the scissors on their way in.
export function nextTrim(t, arrival, lon, slot = 90, seed = 0, rest = false) {
    if (!(arrival > 0)) return null;
    const ahead = trimTimes(arrival, lon, slot, seed, rest, t + 86400 * (TRIM_GAP + TRIM_SPREAD + 2));
    return ahead.find(a => a + slot > t) ?? null;
}

// Days of growth at t, beard and hair alike. The trim itself plays out over its slot (the
// brain shows it snip by snip); from the slot's end he is TRIMMED.
// (A trim counts from TRIM_DONE into its slot, when he has made the last snip: should anything
// take him off before the slot is out, he keeps his new look.)
export const TRIM_DONE = 60;

export function growthAt(t, arrival, lon, slot = 90, seed = 0, rest = false) {
    if (!(arrival > 0)) return UNKNOWN;
    if (t < arrival) return 0;
    const done = trimTimes(arrival, lon, slot, seed, rest, t - TRIM_DONE);
    if (!done.length) return (t - arrival) / 86400;
    return TRIMMED + Math.max(0, t - done[done.length - 1] - slot) / 86400;
}

// How a growth looks. `fill`: the beard over his jaw, 0 clean-shaven, about 0.4 stubble, 1
// full; `beard`: how far it hangs below the chin (1 after about six weeks, up to 1.4); `hair`:
// how far his hair falls below his hat (0 to 1.2); `tresses`: a woman's hair past her
// shoulders, as `beard`.
export function growthLook(beardDays, hairDays = beardDays) {
    const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
    const below = d => clamp((d - 8) / 37, 0, 1.4);
    const fill = beardDays < 1 ? 0 : (beardDays < 4 ? 0.15 + 0.25 * (beardDays - 1) / 3 : clamp(0.4 + 0.6 * (beardDays - 4) / 4, 0, 1));
    return { fill, beard: below(beardDays), hair: clamp((hairDays - 12) / 40, 0, 1.2), tresses: below(hairDays) };
}
