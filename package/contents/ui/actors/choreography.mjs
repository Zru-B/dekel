// The islander's brain: where he is and what he is doing, as a pure function of the clock
// (epoch seconds) and the place, so every monitor and the preview's time slider agree.
//
// Time is cut into SLOT-second slots. Each slot gets one activity, chosen from the time of day
// and his needs: up after dark round a campfire until his bedtime, then asleep by the palm
// until dawn, food around mealtimes, rescue attempts more in the hopeful morning, sheltering
// while it rains, building his camp on its schedule (camp.mjs), fetching driftwood after
// storms, and otherwise idling and strolling. He walks from the last slot's spot to this one's,
// does the activity, then stands until the slot ends. Planes and ships interrupt whatever he
// is doing, except sleep.
//
// Positions are (u, v) on the island: u from -1 (left edge) to 1 (right edge), v from -1 (the
// back ridge) to 1 (the front shore); v > 1 is the water in front. `heading` is where he faces:
// 0 towards the viewer, 90 to the screen's right, 180 away, -90 to the left.
//
// A state is { u, v, heading, clip, clipTime, rate, walked, dirU, dirV, bubble, props }:
// `bubble` is { icon, age } or null; `props` describes the gag's objects for the look to draw.

import { hash } from "../world/shapes.mjs";
import { planeAt, planeOfSlot, shipAt, shipOfSlot, freighterWaveAt, PLANE_SLOT, PLANE_TAIL, SHIP_TAIL, DROP_TAIL, PLANE_FLIGHT,
         FREIGHTER_WAVE, FREIGHTER_TAIL, planeX, shipX, freighterX } from "../world/events.mjs";
import { sunPosition } from "../calendar/sun.mjs";
import { weatherAt, weatherOfSlot, lightningAt, rainingSince, WEATHER_SLOT, RAMP } from "../world/weather.mjs";
import * as Camp from "./camp.mjs";
import * as Sos from "../world/sos.mjs";
import * as Social from "./social.mjs";
import * as Cal from "../calendar/holidays.mjs";
import * as Decor from "../world/decor.mjs";

import { SPEED, RUN, SLEEP_HEADING, sideOf, lerpAngle, heading, mix, ease, wading, walkDuration, walk, still, bubble, wade, getIn, gettingIn, rejoin, depart, awkward, GET_IN, footing, ashore, swimDepth, wade as wadeIn,
         route, routeDuration, walkRoute } from "./moves.mjs";
import * as Pastimes from "./pastimes.mjs";
import * as Rescue from "./rescue.mjs";
import * as Visitors from "./visitors.mjs";
import * as Needs from "./needs.mjs";
import * as Pokes from "./pokes.mjs";
import * as Oddities from "../world/oddities.mjs";
import * as Groom from "./groom.mjs";
import * as Arrival from "./arrival.mjs";
import * as Privy from "./privy.mjs";
import * as Dances from "./dances.mjs";
import * as Woes from "./woes.mjs";

export { SPEED, RUN, walkDuration };
export const SLOT = 90;
const RUSH_LEAD = 6;
const SHRUG = 1.6;
const GET_UP = 1.5;
// Up in the morning he has a good stretch; at bedtime, a yawning one before he lies down.
const WAKE_STRETCH = 2.6, BED_STRETCH = 1.8;

// His pace: how fast he walks and gets through a gag (`ctx.pace`, 1 as the scripts are timed;
// the wallpaper runs him at PACE, a brisk one). His day stays on the clock: what he does when,
// and when he sleeps, don't change.
export const PACE = 1.3;
function pace(ctx) { return Math.max(0.75, Math.min(2, ctx.pace ?? 1)); }

export const PLACES = {
    sleep: { u: -0.02, v: -0.45 },
    rock: { u: 0.62, v: 0.7 },
    shelter: { u: -0.12, v: -0.6 },
};

// What he gets up to. Most are everyday life; the two rescue attempts (SOS, the bottle) are
// rationed by RARE so they stay special.
export const DAILY = ["fishing", "coconut", "comb", "siesta", "swim", "castle", "juggle", "exercise", "dance", "doodle",
                      "spear", "crab", "chess", "cook", "hammock", "sunbathe", "lookout", "dig"];
// Holiday gags, only on their days (see `holidayWeights`).
export const FESTIVE = ["read", "sukkah", "shofar", "plant", "partSea", "grill"];
// Talking with his coconut friend, once he has made one (Camp.friendThere).
export const FRIENDLY = ["chat"];
export const GAGS = DAILY.concat(FESTIVE, FRIENDLY, ["sos", "bottle", "signalFire", "swimFor"]);
// When a gag has to be swapped (no repeats), only these, which suit any hour.
const SWAPPABLE = ["fishing", "coconut", "comb", "castle", "juggle", "doodle", "dance", "crab", "chess"];

// The bigger rescue attempts: at most one of a kind in each window of slots (4 to 8 hours), at
// a slot the dice pick, and not every window.
const RARE = {
    sos: { window: 160, chance: 0.75, salt: 11.3 },
    bottle: { window: 200, chance: 0.7, salt: 17.9 },
    signalFire: { window: 240, chance: 0.55, salt: 23.7 },
    swimFor: { window: 320, chance: 0.5, salt: 31.3 },
};

// A gull takes his hat (see "the hat thief", below): at most once in each window of slots, half
// a day, at a slot the dice pick.
const HAT = { window: 480, chance: 0.7, salt: 53.9 };
// A rain cloud of his own, on a fine day ("his own troubles", below): likewise.
const CLOUD = { window: 520, chance: 0.6, salt: 61.7 };
// A coconut that had turned, and the afternoon it gives him: likewise.
const QUEASY = { window: 760, chance: 0.6, salt: 71.3 };

// Nature's calls (see "nature calls", below): by day at most one in each window of slots, some
// three hours; and how likely one is before bed, and in the middle of the night.
const CALL = { window: 130, chance: 0.8, salt: 41.3, apart: 40 };
const CALL_BEFORE_BED = 0.7, CALL_AT_NIGHT = 0.3;

const DREAMS = ["ship", "pizza", "heart", "fish", "sun", "coconut", "music"];

// Every gag's script, by kind (the functions are below).
const SCRIPTS = { fishing, coconut, sos, bottle, build, comb, boatBuild: build, launch, bottleBack,
                  doodle, siesta, swim, castle, juggle, exercise, dance,
                  siren, quiet: stillDay, candles, menorah, seder, sukkah, bonfire, stargaze, read, shofar,
                  fireside, fireDance,
                  plant, partSea, grill, fireworks,
                  spear: Pastimes.spear, crab: Pastimes.crab, chess: Pastimes.chess, cook: Pastimes.cook,
                  hammock: Pastimes.hammock, sunbathe: Pastimes.sunbathe,
                  signalFire: Rescue.signalFire, swimFor: Rescue.swimFor, lookout: Rescue.lookout, dig: Rescue.dig, junk,
                  befriend: Pastimes.befriend, chat: Pastimes.chat, rainbow: Pastimes.rainbow, trim: Groom.trim,
                  privy: Privy.script, privyBuild: build, hatThief: Woes.hatThief, hatFetch: Woes.hatFetch,
                  rainCloud: Woes.rainCloud };

// Where the boat goes when he launches it (see `launch`).
const LAUNCH = {
    afloat: { u: Camp.BOAT_SITE.u + 0.22, v: 1.14 },
    out: { u: 1.08, v: 1.3 },
    ashore: { u: 0.74, v: 1.2 },
    dry: { u: 0.64, v: 0.86 },
};

export const JUNK = ["ring", "ball", "chair", "duck"];
// Seconds into its slot at which he picks up what washed up.
const HANDOFF = 30;

// A trim: the bottle with the scissors lies on the front beach on one side; he stands just up
// the beach from it (Groom.trim). `grown`: his growth as the slot starts.
function trimPick(k, ctx, r) {
    const home = hash(k * 1.37 + seed(ctx) * 3.1) < 0.5 ? -1 : 1, beach = { u: home * 0.42, v: 0.97 };
    const stand = { u: beach.u - home * 0.1, v: beach.v - 0.15 };
    const woman = ((ctx.islands || [])[ctx.me ?? 0] || {}).gender === "woman";
    return { kind: "trim", forced: true, spot: stand, journey: { home, beach, stand }, handoff: HANDOFF, k: r, woman,
             grown: Camp.growthAt(timeOf(k, ctx), ctx.arrival, lon(ctx), SLOT, seed(ctx), rest(ctx)) };
}

function rareSlot(kind, w, ctx) {
    const R = RARE[kind], key = w + seed(ctx) * 7919.5;
    if (hash(key * R.salt) > R.chance) return -1;
    return w * R.window + Math.floor(hash(key * R.salt * 1.7 + 0.3) * (R.window - 12));
}

// A rescue attempt only happens in a slot with no plane or ship about to interrupt it.
// (And the swim only in the warm hours: see `choose`.)
function isRare(kind, k, ctx) { return rareSlot(kind, Math.floor(k / RARE[kind].window), ctx) === k && quiet(k, ctx); }


// The sun as he sees it: where it is at t, or, with a fixed time of day (the setting;
// `ctx.sky`, epoch seconds of the moment shown), always there.
function sunOf(t, ctx) {
    return sunPosition((ctx.sky || t) * 1000, ctx.lat ?? 31.78, ctx.lon ?? 35.22);
}

// His day is his own, and a little different every day: some mornings he is up before first
// light, on others he sleeps on until the sun is well up; some evenings he packs up as soon as
// the sun has set, on others he goes on until it is quite dark. So it is night for him while
// the sun is lower than `nightBelow` degrees: the morning's between UP_FROM and UP_FROM +
// UP_SPREAD, the evening's between DOWN_FROM and DOWN_FROM + DOWN_SPREAD, drawn for each day,
// and for each island's islander his own, so neighbours don't rise and turn in together.
// (Under a fixed sky, whose one moment is day or night for good: -6, where civil twilight ends.)
const UP_FROM = -8, UP_SPREAD = 12, DOWN_FROM = -10, DOWN_SPREAD = 6;

function nightBelow(t, sun, ctx) {
    if (ctx.sky) return -6;
    const day = Math.floor((t + lon(ctx) * 240) / 86400);
    if (sun.hourAngle >= 0) return DOWN_FROM + DOWN_SPREAD * hash(day * 3.37 + seed(ctx) * 4.1 + 0.2);
    // (Never so late that the day would be over before he is up: where the winter sun barely
    // clears the horizon at noon, he is up a good while before that.)
    const noon = 90 - Math.abs((ctx.lat ?? 31.78) - sun.declination);
    return Math.min(UP_FROM + UP_SPREAD * hash(day * 2.71 + seed(ctx) * 5.3 + 0.9), noon - 3);
}

export function isNight(t, ctx) {
    const sun = sunOf(t, ctx);
    return sun.elevation < nightBelow(t, sun, ctx);
}

// Solar time of day in hours (12 = local noon), from the sun's hour angle.
function solarHour(t, ctx) {
    return ((12 + sunOf(t, ctx).hourAngle / 15) + 24) % 24;
}

function idleSpot(k) {
    const a = hash(k * 2.17) * 2 * Math.PI;
    const r = 0.2 + 0.6 * Math.sqrt(hash(k * 5.31));
    return { u: Math.cos(a) * r, v: Math.sin(a) * r * 0.9 };
}

function restHeading(k, spot) {
    if (hash(k * 9.13) < 0.6) return 0;
    return spot.u < 0 ? -90 : 90;
}

function gagSpot(kind, k) {
    const side = hash(k * 4.7) < 0.5 ? -1 : 1;
    switch (kind) {
    case "fishing": return { u: side * 0.6, v: 0.55 };
    case "bottle": return { u: side * 0.58, v: 0.6 };
    case "sos": return sosStart(sosLeft(k));
    case "coconut": return { u: PLACES.rock.u - 0.14, v: PLACES.rock.v - 0.05 };
    case "comb": return { u: side * (0.25 + 0.45 * hash(k * 2.9)), v: 0.86 };
    case "siesta": return { u: -0.04, v: -0.3 };
    case "swim": return { u: side * (0.12 + 0.3 * hash(k * 2.3)), v: 0.9 };
    case "castle": return { u: side * (0.2 + 0.3 * hash(k * 5.9)), v: 0.58 };
    case "doodle": return doodleStart(doodleLeft(k), doodleKind(k));
    case "read": case "shofar": return { u: side * (0.15 + 0.4 * hash(k * 3.1)), v: 0.4 + 0.3 * hash(k * 6.6) };
    case "sukkah": return Decor.SUKKAH_SEAT;
    case "plant": return Decor.SEEDLING_SPOT;
    case "partSea": return { u: side * (0.2 + 0.4 * hash(k * 7.7)), v: 0.9 };
    case "grill": return Decor.GRILL_SPOT;
    case "spear": return Pastimes.spearSpot(k);
    case "crab": return Pastimes.crabSpot(k);
    case "chess": return Pastimes.chessSeat(k);
    case "cook": return Pastimes.cookSpot(k);
    case "hammock": return Pastimes.hammockSpot(k);
    case "sunbathe": return Pastimes.sunbatheSpot(k);
    case "signalFire": return Rescue.beaconSpot(k);
    case "swimFor": return Rescue.swimSpot(k);
    case "lookout": return Rescue.PALM_FOOT;
    case "chat": return Camp.FRIEND_SEAT;
    case "hatFetch": return Rescue.PALM_FOOT;
    case "rainCloud": return { u: side * (0.05 + 0.2 * hash(k * 3.9)), v: 0.3 + 0.2 * hash(k * 7.3) };
    case "hatThief": return { u: side * (0.12 + 0.3 * hash(k * 4.3)), v: 0.3 + 0.25 * hash(k * 6.1) };
    case "dig": return Rescue.digSpot(k);
    case "juggle": case "exercise": case "dance":
        return { u: side * (0.1 + 0.45 * hash(k * 3.7)), v: 0.25 + 0.35 * hash(k * 8.1) };
    }
    return idleSpot(k);
}

function lon(ctx) { return ctx.lon ?? 35.22; }

// Which island's islander this is: his own hours and his own dice.
function seed(ctx) { return ctx.seed || 0; }
function calendarKey(ctx) {
    const c = ctx.calendar, sky = ctx.sky ? "sky" + ctx.sky : "";
    if (!c) return sky;
    const s = c.sets || {};
    return [c.tz, c.shabbat, s.jewish, s.israeli, s.christian, s.secular, sky].join(",");
}
function remember(map, key, value, room) {
    if (map.size > room) map.delete(map.keys().next().value);
    map.set(key, value);
    return value;
}

// The days he keeps (the solemn ones): work waits for the day after.
function rest(ctx) { return Camp.restOf(ctx); }
// The number slot k's dice are rolled from.
function dice(k, ctx) { return k + seed(ctx) * 104729.5; }
// His slots: the one t falls in, and when slot k starts (k + 0.5: its middle). Each island's
// islander keeps his own beat (Camp.beatOf): his slots start that much after the first
// island's, so neighbours don't all set off for the next thing at the same moment.
export function slotAt(t, ctx = {}) { return Math.floor((t - Camp.beatOf(seed(ctx), SLOT)) / SLOT); }
export function timeOf(k, ctx = {}) { return k * SLOT + Camp.beatOf(seed(ctx), SLOT); }

function rainy(k, ctx) {
    if (ctx.weather === false) return false;
    return Math.max(weatherAt(timeOf(k, ctx)).rain, weatherAt(timeOf(k + 0.5, ctx)).rain, weatherAt(timeOf(k + 1, ctx)).rain) > 0.3;
}

// With a roof over the camp he sits out the rain in front of it, else by the palm; and he
// sleeps inside it (Camp.bedOf), else by the palm.
function campBed(t, ctx) {
    return Camp.bedOf(Camp.progressAt(t, ctx.arrival, lon(ctx), SLOT, seed(ctx), rest(ctx)).done);
}
function campRoof(t, ctx) {
    return Camp.hasRoof(Camp.progressAt(t, ctx.arrival, lon(ctx), SLOT, seed(ctx), rest(ctx)).done);
}
const AT_CAMP = { u: Camp.SITE.u - 0.08, v: Camp.SITE.v + 0.24 };
// Out of the rain: into his shelter (`bed`: where he lies in it, as at night), once it has a
// roof; until then, under the palm, for what that is worth.
function takeCover(k, ctx) {
    const bed = campBed(timeOf(k + 0.5, ctx), ctx);
    return { kind: "shelter", spot: bed ? bed.door : PLACES.shelter, bed, rest: 0, urgent: true };
}
// How hard it is raining at t (to the second: asked every frame, and the same for everyone).
let rainSecond = NaN, rainThen = 0;
function rainAt(t) {
    const s = Math.floor(t);
    if (s !== rainSecond) { rainSecond = s; rainThen = weatherAt(s).rain; }
    return rainThen;
}
// How angry something has made him this time (0 to 1; the looks redden his face by it, from
// 0.4 up): his dice say, slot by slot.
function angerOf(k, ctx) { return 0.15 + 0.85 * hash(dice(k, ctx) * 3.93 + 0.4); }

// His arrival story, from his arrival until he has walked into his first day (null if he has
// no arrival date). The world starts afresh with it, as it does when you start over: no
// ship, freighter or plane passes by while it is told (and one that was passing as it began
// is gone), and nothing he would have left lying about before it (a sandcastle, driftwood, a
// bottle, a sunburn) is there.
export function arrivalWindow(ctx) {
    if (!(ctx.arrival > 0)) return null;
    const S = Arrival.storyOf(ctx);
    return { start: S.start, end: S.back };
}

// When his own days begin: things from before are none of his.
function dayOne(ctx) { const w = arrivalWindow(ctx); return w ? w.end : -Infinity; }

// A passing ship, freighter or plane (`start`, `end`), unless it overlaps the arrival story.
export function clearOfArrival(ev, ctx) {
    if (!ev) return null;
    const w = arrivalWindow(ctx);
    return w && ev.start - 120 < w.end && ev.end + 120 > w.start ? null : ev;
}

// A slot in which nothing else claims him: daylight and dry, no siren, nothing built, launched,
// befriended or trimmed, no rainbow to chase, a plain or festive day with no evening rites (he
// keeps quiet on solemn days), and no neighbour's event or visitors. The errands that move
// things about the world (fetching driftwood, picking up what washed up) are only given such
// slots: in any other, something else would have him and the thing would go with nobody there.
// (Not whether he is fetching a log: calm adds that, as fetchSlots asks this.)
// The rainbow at t he would go after: one the sun lights as he sets off (the look shows it only
// with the sun above 2 degrees, at full strength above 4).
function chasedRainbow(t, ctx) {
    const bow = ctx.weather !== false ? Oddities.rainbowAt(t) : null;
    return bow && sunOf(bow.start + 60, ctx).elevation > 3 ? bow : null;
}

function free(k, ctx) {
    const mid = timeOf(k + 0.5, ctx), a = [ctx.arrival, lon(ctx), SLOT, seed(ctx), rest(ctx)];
    if (timeOf(k, ctx) < dayOne(ctx) || isNight(mid, ctx) || rainy(k, ctx) || sirenIn(k, ctx)) return false;
    if (Camp.buildInSlot(k, ...a) >= 0 || Camp.boatInSlot(k, ...a) || Camp.friendInSlot(k, ...a) || Camp.trimInSlot(k, ...a) >= 0
        || Camp.privyInSlot(k, ...a) >= 0) return false;
    const bow = chasedRainbow(mid, ctx);
    if (bow && k === slotAt(bow.start + 60, ctx)) return false;
    const cal = calendarOf(mid, ctx);
    if (!(cal.rank === "ordinary" || cal.rank === "festive") || cal.candles || cal.eve.includes("pesach")
        || (cal.sinceSunset >= 0 && (cal.hanukkah || cal.days.includes("lagBaomer")))) return false;
    for (const x of [timeOf(k, ctx), mid, timeOf(k + 1, ctx) - 1])
        if (Social.eventAt(x, ctx, SLOT) || Visitors.busyAt(x, ctx)) return false;
    return true;
}

// After a storm, three slots fetching the logs it washed up: the first daytime, dry, non-build
// slots from two slots after it has passed, three apart. Remembered per storm.
const stormFetches = new Map();

function fetchSlots(storm, ctx) {
    const key = [storm.slot, ctx.lat, ctx.lon, ctx.arrival, ctx.weather, ctx.seed, calendarKey(ctx)].join("|");
    let slots = stormFetches.get(key);
    if (slots) return slots;
    slots = [];
    let c = slotAt(storm.end + RAMP, ctx) + 2 + 2 * seed(ctx);
    for (let guard = 0; slots.length < Camp.LOGS.length && guard < 2000; guard++) {
        if (free(c, ctx) && quiet(c, ctx)) {
            slots.push(c);
            c += 3;
        } else {
            c += 1;
        }
    }
    return remember(stormFetches, key, slots, 32);
}

// Storms of the last day and a half whose driftwood is still being fetched around slot k.
function recentStorms(t, ctx) {
    if (ctx.weather === false) return [];
    const kw = Math.floor(t / WEATHER_SLOT), out = [];
    for (let w = kw - 12; w <= kw; w++) {
        const s = weatherOfSlot(w);
        if (s.kind === "storm" && s.end < t && s.start >= dayOne(ctx)) out.push(s);
    }
    return out;
}

// Which log (0-2) slot k fetches, or -1.
function logFetchedIn(k, ctx) {
    for (const s of recentStorms(timeOf(k, ctx), ctx)) {
        const j = fetchSlots(s, ctx).indexOf(k);
        if (j >= 0) return j;
    }
    return -1;
}

// Logs lying on the beach at time t: washed up when a storm passes, there until the slot that
// fetches each begins (the brain draws it from then until he picks it up).
export function logsAt(t, ctx = {}) {
    const out = [];
    for (const s of recentStorms(t, ctx)) {
        const slots = fetchSlots(s, ctx);
        for (let j = 0; j < slots.length; j++)
            if (t < timeOf(slots[j], ctx) && !out.includes(j)) out.push(j);
    }
    return out;
}

// The holidays and Shabbat at t (calendar/holidays.mjs), from the settings in `ctx.calendar`
// ({ tz, sets, shabbat }); an ordinary day when there are none (as in most tests).
const ORDINARY = { days: [], shabbat: false, candles: false, solemn: null, siren: false,
                   hanukkah: 0, sinceSunset: -1, rank: "ordinary", hour: 12, weekday: 3, eve: [] };

export function calendarOf(t, ctx) {
    if (!ctx.calendar) return ORDINARY;
    return Cal.calendarAt(t, Object.assign({ lat: ctx.lat, lon: ctx.lon, arrival: ctx.arrival }, ctx.calendar));
}

function sirenIn(k, ctx) {
    for (let t = timeOf(k, ctx) + 2; t < timeOf(k + 1, ctx); t += 20) if (calendarOf(t, ctx).siren) return true;
    return false;
}

// ---- evenings ------------------------------------------------------------------------------------
// He stays up after dark until his bedtime, between 22:00 and 23:15 on his clock (a little
// different every night): the evening's first thing is to light a campfire, and then he sits
// by it, dances by it, watches the stars. It burns until he turns in, and dies down to embers.
// On a Friday the Shabbat candles come first, and the fire after them. Not on a solemn day,
// nor in the rain (which puts it out for the night), and on Lag BaOmer the bonfire is the fire.
export const CAMPFIRE = Decor.BONFIRE;
const FIRESIDE = Decor.BONFIRE_SEAT;
const FIRE_DANCE = { u: CAMPFIRE.u + 0.24, v: CAMPFIRE.v + 0.02 };
const BED_FROM = 22, BED_SPREAD = 1.25;
// Script seconds into the lighting slot (after the walk) when the flames take.
const FIRE_TAKES = 2.5, FIRE_LIGHTING = 8;
const LINGER = 3000;

// The hour on his clock, 0 to 24: local time (the calendar's time zone, in minutes, else one
// guessed from the longitude); with a fixed sky, the sky's moment.
function clockHour(t, ctx) {
    const tz = ctx.calendar && Number.isFinite(ctx.calendar.tz) ? ctx.calendar.tz : Math.round(lon(ctx) / 15) * 60;
    return ((((ctx.sky || t) / 3600 + tz / 60) % 24) + 24) % 24;
}

// Whether t is in his evening: dark, and not yet his bedtime that night.
export function isEvening(t, ctx) {
    if (!isNight(t, ctx)) return false;
    const h = clockHour(t, ctx);
    if (h < 12) return false;
    const night = Math.floor(((ctx.sky || t) - h * 3600) / 86400);
    return h < BED_FROM + BED_SPREAD * hash(night * 1.93 + seed(ctx) * 0.37);
}

function eveningSlot(k, ctx) { return isEvening(timeOf(k + 0.5, ctx), ctx); }

// Nights he stays up for, evening or not: a Lag BaOmer bonfire, New Year's fireworks.
function nightRite(cal) {
    const on = d => cal.days.includes(d);
    if (on("lagBaomer") && cal.sinceSunset >= 0 && cal.sinceSunset < 2.5 * 3600)
        return { kind: "bonfire", forced: true, spot: Decor.BONFIRE_SEAT };
    if (on("newYear") && (cal.hour >= 23.5 || cal.hour < 0.25)) return { kind: "fireworks", forced: true, spot: Decor.SHORE };
    return null;
}

// What an evening slot holds before the campfire is thought of: the night's rites, rain, the
// day's own, or nothing in particular (null), when the fire is his.
function eveningRite(k, ctx, r, cal) {
    const on = d => cal.days.includes(d);
    const night = nightRite(cal);
    if (night) return night;
    if (rainy(k, ctx)) return takeCover(k, ctx);
    if (cal.solemn) return { kind: "quiet", spot: idleSpot(r), rest: 0, sit: true };
    if (on("lagBaomer")) return { kind: "bonfire", forced: true, spot: Decor.BONFIRE_SEAT };
    if (cal.eve.includes("pesach")) return { kind: "seder", forced: true, spot: Decor.TABLE_SEAT };
    // (How long he sits by the lights is his own affair: up to LINGER less than the hours
    // given, each evening and each island's islander differently, so neighbours don't get up
    // from them together.)
    const sunset = Math.round((timeOf(k + 0.5, ctx) - cal.sinceSunset) / 600);
    const sits = hours => cal.sinceSunset >= 0 && cal.sinceSunset < hours * 3600 - LINGER * hash(sunset * 0.731 + seed(ctx) * 2.9 + 0.1);
    if (cal.hanukkah && sits(3)) return { kind: "menorah", forced: true, spot: Decor.TABLE_SEAT };
    // Friday evening: the Shabbat candles, for some four hours from sunset.
    if (cal.candles && sits(4)) return { kind: "candles", forced: true, spot: Decor.TABLE_SEAT };
    return null;
}

// The evening slot k belongs to: its first slot, the slot he lights the fire in (-1 for none),
// the slot rain puts it out in (-1), and the first slot after (his bedtime). Remembered.
const evenings = new Map();

function eveningOf(k, ctx) {
    let j0 = k;
    while (j0 > k - 400 && eveningSlot(j0 - 1, ctx)) j0--;
    const key = [j0, ctx.lat, ctx.lon, ctx.weather, ctx.seed, ctx.arrival, ctx.pace, calendarKey(ctx)].join("|");
    let e = evenings.get(key);
    if (e) return e;
    e = { start: j0, light: -1, out: -1, end: j0 };
    for (let j = j0; eveningSlot(j, ctx) && j < j0 + 400; j++) {
        e.end = j + 1;
        const cal = calendarOf(timeOf(j + 0.5, ctx), ctx), rite = eveningRite(j, ctx, dice(j, ctx), cal);
        // (He lights it in a slot with no ship or plane about to call him away from it.)
        if (e.light < 0 && !rite && quiet(j, ctx)) e.light = j;
        else if (e.light >= 0 && e.out < 0 && rainy(j, ctx)) e.out = j;
    }
    return remember(evenings, key, e, 64);
}

// His evening plan for slot k. He settles into one thing for a while (a run of EVENING_RUN
// slots, twelve minutes): mostly sitting by the fire, sometimes out under the stars or standing
// looking out to sea, and in some runs he gets up for one dance by the fire.
const EVENING_RUN = 8;

function eveningChoice(k, ctx, r, cal) {
    const rite = eveningRite(k, ctx, r, cal);
    if (rite) return rite;
    const e = eveningOf(k, ctx);
    if (k === e.light) return { kind: "fireside", forced: true, light: true, spot: FIRESIDE, k: r };
    // The last thing before he turns in, most evenings.
    if (k === e.end - 1 && k > e.start && hash(e.start * 0.0173 + seed(ctx) * 3.9) < CALL_BEFORE_BED && undisturbed(k, ctx)) return privyPlan(k, ctx, true);
    const burning = e.light >= 0 && k > e.light && (e.out < 0 || k < e.out);
    const run = Math.floor((k - e.start) / EVENING_RUN), salt = e.start * 0.0137 + run * 1.13 + seed(ctx) * 7.1;
    const x = hash(salt * 3.3);
    if (burning && hash(salt * 2.3) < 0.35 && (k - e.start) % EVENING_RUN === 1 + Math.floor(hash(salt * 3.7) * (EVENING_RUN - 2)))
        return { kind: "fireDance", forced: true, spot: FIRE_DANCE, k: r };
    if (burning && x < 0.6) return { kind: "fireside", forced: true, spot: FIRESIDE, k: r };
    if (x < (burning ? 0.85 : 0.6)) return { kind: "stargaze", forced: true, spot: Decor.STARGAZE, k: r };
    const spot = idleSpot(salt * 5.9);
    return { kind: "idle", spot, rest: restHeading(salt * 5.9, spot) };
}

// The campfire at t, as the cooking fire's props describe one ({ at, flame, ... }), or null:
// from when he gets it going until he turns in, then dying down to embers; or put out by rain.
const fireSlots = new Map();

export function campfireAt(t, ctx = {}) {
    const k = slotAt(t, ctx);
    const key = [k, ctx.lat, ctx.lon, ctx.weather, ctx.seed, ctx.arrival, ctx.pace, calendarKey(ctx), ctx.force].join("|");
    let e = fireSlots.get(key);
    if (e === undefined) {
        let j = k;
        while (j > k - 12 && !eveningSlot(j, ctx)) j--;
        e = j > k - 12 ? eveningOf(j, ctx) : null;
        if (e && e.light >= 0) {
            const prev = plan(e.light - 1, ctx), from = prev.kind === "sleep" ? prev.spot : endSpot(prev);
            const way = wayIn(e.light, from, FIRESIDE, ctx);
            e = Object.assign({ lit: timeOf(e.light, ctx) + routeDuration(way, SPEED * pace(ctx)) + FIRE_TAKES / pace(ctx) }, e);
        }
        remember(fireSlots, key, e, 64);
    }
    if (!e) return null;
    if (e.light < 0 || k < e.light) return null;
    const lit = e.lit;
    const fire = flame => ({ at: CAMPFIRE, flame, char: 0, skewer: "none", smoke: 0, side: 1, campfire: true });
    if (t < lit) return null;
    if (e.out >= 0) {
        const out = timeOf(e.out, ctx);
        if (t < out) return fire(Math.min(1, (t - lit) / 3));
        return t < out + 20 ? fire(1 - (t - out) / 20) : null;
    }
    const bed = timeOf(e.end, ctx);
    if (t < bed) return fire(Math.min(1, (t - lit) / 3));
    if (t < bed + 180) return fire(1 - 0.8 * (t - bed) / 180);
    return t < bed + 780 ? fire(0.2 * (1 - (t - bed - 180) / 600)) : null;
}

// ---- the hat thief ------------------------------------------------------------------------------
// Now and then a gull makes off with his hat and leaves it in the top of the palm (woes.mjs
// hatThief). He is bareheaded from then until he climbs for it (hatFetch), in the first slot
// after a few in which nothing else has him: after the night, if the gull came late.
// On days he wears his own straw hat (not Santa's, a crown or a party hat).
function ownHat(cal) { return !["christmas", "purim", "anniversary"].some(d => cal.days.includes(d)); }

// The theft of window w: { slot, fetch }, or null. Remembered.
const hatThefts = new Map();
function hatTheft(w, ctx, depth = 0) {
    const key = [w, ctx.lat, ctx.lon, ctx.arrival, ctx.weather, ctx.seed, ctx.gagRate, calendarKey(ctx), ctx.force].join("|");
    let T = hatThefts.get(key);
    if (T !== undefined) return T;
    T = null;
    const r = w + seed(ctx) * 4271.5;
    if (hash(r * HAT.salt) < HAT.chance) {
        const S = w * HAT.window + Math.floor(hash(r * HAT.salt * 1.7 + 0.3) * (HAT.window - 12));
        // (Not while the one before is still up there.)
        const before = depth < 2 ? hatTheft(w - 1, ctx, depth + 1) : null;
        if (ownHat(calendarOf(timeOf(S + 0.5, ctx), ctx)) && calm(S, ctx) && !bottleBackIn(S, ctx) && !junkPickIn(S, ctx) && !isRare("bottle", S, ctx)
            && !(before && before.fetch >= S)) {
            let F = S + 6;
            for (let guard = 0; guard < 3000 && !(freeForBottle(F, ctx) && !bottleBackIn(F, ctx) && !junkPickIn(F, ctx)); guard++) F++;
            T = { slot: S, fetch: F };
        }
    }
    return remember(hatThefts, key, T, 64);
}

function hatTheftIn(k, ctx) {
    const T = hatTheft(Math.floor(k / HAT.window), ctx);
    return !!T && T.slot === k;
}

// The theft whose hat is fetched in slot k, or still up the palm through it (looking back over
// the windows a night's wait can span).
function hatFetchIn(k, ctx) {
    const w = Math.floor(k / HAT.window);
    for (let i = w - 3; i <= w; i++) { const T = hatTheft(i, ctx); if (T && T.fetch === k) return true; }
    return false;
}
// Whether slot k is one of the hat's: the others that are given out by the dice keep off them.
function hatSlot(k, ctx) { return hatTheftIn(k, ctx) || hatFetchIn(k, ctx); }

// Whether his hat is up the palm at t: between the slot it was taken in and the one he fetches
// it in (in those two, the scripts say where it is). Remembered per slot.
const hatsAway = new Map();
function hatAwayAt(t, ctx) {
    const k = slotAt(t, ctx);
    const key = [k, ctx.lat, ctx.lon, ctx.arrival, ctx.weather, ctx.seed, ctx.gagRate, calendarKey(ctx), ctx.force].join("|");
    let away = hatsAway.get(key);
    if (away === undefined) {
        away = false;
        const w = Math.floor(k / HAT.window);
        for (let i = w - 3; i <= w && !away; i++) { const T = hatTheft(i, ctx); away = !!T && k > T.slot && k < T.fetch; }
        remember(hatsAway, key, away, 64);
    }
    return away;
}

// ---- his own troubles ------------------------------------------------------------------------------
// Other things that befall him out of the blue (woes.mjs), each at most once in a window of
// slots, at a slot the dice pick: one in which nothing else has him (and not one of his hat's).
function troubleSlot(W, w, ctx) {
    const r = w + seed(ctx) * 3301.5;
    return hash(r * W.salt) < W.chance ? w * W.window + Math.floor(hash(r * W.salt * 1.7 + 0.3) * (W.window - 12)) : -1;
}
// (Never the slot he throws a bottle in: its journey starts there whatever he does.)
function clearFor(k, ctx) { return calm(k, ctx) && !bottleBackIn(k, ctx) && !junkPickIn(k, ctx) && !hatSlot(k, ctx) && !isRare("bottle", k, ctx); }
function troubleIn(W, k, ctx) { return troubleSlot(W, Math.floor(k / W.window), ctx) === k && clearFor(k, ctx); }

// The coconut that had turned: 0 if slot k is the one he drinks it in, 1 or 2 if it is one of
// the two runs for the privy it costs him after (four and nine slots on), else -1.
function queasyIn(k, ctx) {
    const w = Math.floor(k / QUEASY.window);
    for (const i of [w, w - 1]) {
        const S = troubleSlot(QUEASY, i, ctx), n = [0, 4, 9].indexOf(k - S);
        if (S >= 0 && n >= 0 && clearFor(S, ctx) && clearFor(k, ctx)) return n;
    }
    return -1;
}
// How green he still is at t, in the slots after it: all of an hour and a half, then it passes.
function queasyAfter(t, ctx) {
    const k = slotAt(t, ctx), w = Math.floor(k / QUEASY.window);
    for (const i of [w, w - 1]) {
        const S = troubleSlot(QUEASY, i, ctx);
        if (S < 0 || k <= S || k > S + 11) continue;
        return clearFor(S, ctx) ? Math.max(0, Math.min(1, (timeOf(S + 12, ctx) - t) / (2 * SLOT))) * 0.85 : 0;
    }
    return 0;
}

// Whether the roof lets a drip through on the night slot k is in: in the rain, six nights in ten.
function leaky(k, ctx) {
    if (!rainy(k, ctx)) return false;
    const night = Math.floor((timeOf(k, ctx) + lon(ctx) * 240 - 43200) / 86400);
    return hash(night * 4.57 + seed(ctx) * 2.1 + 0.3) < 0.6;
}

// ---- nature calls -------------------------------------------------------------------------------
// A few times a day (privy.mjs has what he does about it): a little while after he gets up; now
// and then through the day, at most once in each window of CALL.window slots (some three hours),
// at a slot the dice pick; before he turns in, most evenings; and some nights in the middle of
// the night, when he gets up for it and goes back to bed. Never while something else has him
// (a neighbour, visitors), and by day not in the rain: it can wait. (CALL and the chances of
// the evening's and the night's are with RARE, above.)
function privyPlan(k, ctx, night) {
    const r = dice(k, ctx), built = Camp.privyStage(timeOf(k, ctx), ctx.arrival, lon(ctx), SLOT, seed(ctx), rest(ctx)) >= 2;
    const p = { kind: "privy", forced: true, built, night, roll: hash(r * 6.37), k: r };
    return Object.assign(p, { spot: Privy.spot(p) });
}

// Nothing else has him in slot k: no neighbour's event, no visitors, and his own days begun.
function undisturbed(k, ctx) {
    if (timeOf(k, ctx) < dayOne(ctx)) return false;
    for (const x of [timeOf(k, ctx), timeOf(k + 0.5, ctx), timeOf(k + 1, ctx) - 1])
        if (Social.eventAt(x, ctx, SLOT) || Visitors.busyAt(x, ctx)) return false;
    return true;
}

// The first slot of his morning on mean solar day `day` (he is up in it), or -1 (he isn't up
// by noon, or the sky is fixed: no mornings). Remembered.
const mornings = new Map();
function morningOf(day, ctx) {
    if (ctx.sky) return -1;
    const key = [day, ctx.lat, ctx.lon, ctx.seed].join("|");
    let first = mornings.get(key);
    if (first !== undefined) return first;
    first = -1;
    const midnight = day * 86400 - lon(ctx) * 240;
    if (isNight(midnight + 2 * 3600, ctx))
        for (let k = slotAt(midnight + 2 * 3600, ctx); timeOf(k, ctx) < midnight + 12 * 3600 && first < 0; k++)
            if (!isNight(timeOf(k + 0.5, ctx), ctx)) first = k;
    return remember(mornings, key, first, 64);
}

// The slot the dice pick in window w, or -1 for none.
function callSlot(w, ctx) {
    const key = w + seed(ctx) * 6151.5;
    return hash(key * CALL.salt) < CALL.chance ? w * CALL.window + Math.floor(hash(key * CALL.salt * 1.7 + 0.3) * (CALL.window - 8)) : -1;
}

function dayCall(k, ctx) {
    if (!undisturbed(k, ctx) || isRare("bottle", k, ctx)) return false;
    // (Three to ten minutes after he is up.)
    const mid = timeOf(k + 0.5, ctx), day = Math.floor((mid + lon(ctx) * 240) / 86400), first = morningOf(day, ctx);
    const morning = first < 0 ? -1 : first + 2 + Math.floor(hash(day * 5.71 + seed(ctx) * 2.3) * 5);
    if (k === morning) return true;
    const w = Math.floor(k / CALL.window);
    if (callSlot(w, ctx) !== k) return false;
    // (Not within the hour of another.)
    const before = callSlot(w - 1, ctx);
    return !(morning >= 0 && Math.abs(k - morning) < CALL.apart) && !(before >= 0 && k - before < CALL.apart);
}

// Whether slot k is plain sleep: night, past his bedtime, no rite keeping him up.
function sleeping(k, ctx) {
    const mid = timeOf(k + 0.5, ctx);
    return isNight(mid, ctx) && !isEvening(mid, ctx) && !nightRite(calendarOf(mid, ctx));
}

// The night's trip: at a moment between one and half past three (by the sun), in the nights
// the dice say; asleep before and after it, and dry out.
function nightCall(k, ctx) {
    const mid = timeOf(k + 0.5, ctx), night = Math.floor((mid + lon(ctx) * 240 - 43200) / 86400), r = night * 3.91 + seed(ctx) * 6.7;
    if (hash(r) >= CALL_AT_NIGHT) return false;
    const at = (night + 1) * 86400 - lon(ctx) * 240 + (1 + 2.5 * hash(r * 1.7 + 0.4)) * 3600;
    if (slotAt(at, ctx) !== k) return false;
    return sleeping(k - 1, ctx) && sleeping(k, ctx) && sleeping(k + 1, ctx) && !rainy(k, ctx) && !sirenIn(k, ctx) && undisturbed(k, ctx)
        && Camp.trimInSlot(k + 1, ctx.arrival, lon(ctx), SLOT, seed(ctx), rest(ctx)) < 0;
}

// Gags the day rules out (so a swap for variety can't bring them back).
function forbidden(k, ctx) {
    const cal = calendarOf(timeOf(k + 0.5, ctx), ctx);
    return cal.days.includes("yomKippur") ? ["fishing", "coconut", "spear", "cook"] : [];
}

// What a holiday changes in his day: gags that suit it (or don't), by weight.
function holidayWeights(cal, weights, hour) {
    const on = d => cal.days.includes(d);
    if (on("yomKippur")) weights.fishing = weights.coconut = weights.spear = weights.cook = 0;
    if (on("roshHashanah")) weights.shofar = hour < 13 ? 3 : 1;
    if (on("sukkot")) weights.sukkah = 3;
    if (on("simchatTorah")) weights.dance = 5;
    if (on("tuBishvat")) weights.plant = 3;
    if (on("purim")) { weights.dance += 2; weights.juggle += 2; }
    if (on("pesach")) weights.partSea = 1.5;
    if (on("shavuot")) weights.coconut += 3;
    if (on("tuBav")) weights.doodle = 3;
    if (on("yomHaatzmaut")) weights.grill = 3;
    if (on("anniversary") || on("christmas")) weights.dance += 1.5;
    return weights;
}

// The raw choice for slot k, before the no-repeat rule. `forced` plans (building, fetching a
// storm's driftwood, a holiday's evening) are never swapped for another gag.
function choose(k, ctx, needs = null) {
    const mid = timeOf(k + 0.5, ctx), r = dice(k, ctx);
    const roof = campRoof(mid, ctx), cal = calendarOf(mid, ctx);
    const on = d => cal.days.includes(d);
    // Sirens: he stops wherever the slot finds him and stands still.
    if (sirenIn(k, ctx)) return { kind: "siren", forced: true, spot: idleSpot(r), rest: 0 };
    // A preview aid (tools/preview.qml --force KIND[:ROLL]): the same gag in every daytime slot.
    const forcing = ctx.force ? ctx.force.split(":")[0] : "";
    if (forcing && !isNight(mid, ctx) && (SCRIPTS[forcing] || ["sosGull", "catchRain"].includes(forcing) || JUNK.includes(forcing))) {
        const [kind, roll] = ctx.force.split(":");
        const pick = { kind, forced: true, spot: gagSpot(kind, r), roll: roll !== undefined ? parseFloat(roll) : hash(r * 6.37), k: r };
        if (kind === "sosGull") Object.assign(pick, { kind: "sos", spot: gagSpot("sos", r), gull: true });
        if (kind === "catchRain") Object.assign(pick, { kind: "shelter", catchRain: true, spot: { u: PLACES.shelter.u + 0.3, v: 0.15 }, rest: 0 });
        if (JUNK.includes(kind)) {
            const beach = { u: 0.42, v: 0.97 };
            Object.assign(pick, { kind: "junk", journey: { item: kind, beach, stand: { u: beach.u - 0.1, v: beach.v - 0.15 } }, spot: { u: beach.u - 0.1, v: beach.v - 0.15 } });
        }
        if (kind === "trim") return trimPick(k, ctx, r);
        return pick;
    }
    // While his arrival story is told, and in the slot it ends in, his routine has him just
    // standing about: he walks into that, not into the middle of something already under way.
    const story = arrivalWindow(ctx);
    if (story && timeOf(k + 1, ctx) > story.start && timeOf(k, ctx) < story.end) return { kind: "idle", spot: idleSpot(r), rest: 0 };
    // Scissors in a bottle, washed up: time for a trim (camp.mjs says when). Even under a
    // fixed night sky he gets up for it.
    if (Camp.trimInSlot(k, ctx.arrival, lon(ctx), SLOT, seed(ctx), rest(ctx)) >= 0) return trimPick(k, ctx, r);
    if (isNight(mid, ctx)) {
        const rite = nightRite(cal);
        if (rite) return rite;
        if (isEvening(mid, ctx)) return eveningChoice(k, ctx, r, cal);
        // (In the sukkah for the week of Sukkot; else in his shelter, once it has a roof; else
        // out by the palm.)
        if (nightCall(k, ctx)) return privyPlan(k, ctx, true);
        const bed = on("sukkot") ? null : campBed(mid, ctx);
        return { kind: "sleep", spot: on("sukkot") ? Decor.SUKKAH_SEAT : (bed ? bed.door : PLACES.sleep), bed };
    }
    const step = Camp.buildInSlot(k, ctx.arrival, lon(ctx), SLOT, seed(ctx), rest(ctx));
    if (step >= 0)
        return { kind: "build", step, forced: true,
                 spot: { u: Camp.SITE.u + (step % 3 - 1) * 0.14, v: Camp.SITE.v + 0.3 } };
    const boat = Camp.boatInSlot(k, ctx.arrival, lon(ctx), SLOT, seed(ctx), rest(ctx));
    if (boat && boat.kind === "boatBuild")
        return { kind: "boatBuild", step: boat.step, forced: true,
                 spot: { u: Camp.BOAT_SITE.u + (boat.step - 1) * 0.16, v: Camp.BOAT_SITE.v - 0.12 } };
    if (boat) return { kind: "launch", forced: true, spot: { u: Camp.BOAT_SITE.u - 0.3, v: Camp.BOAT_SITE.v } };
    if (Camp.friendInSlot(k, ctx.arrival, lon(ctx), SLOT, seed(ctx), rest(ctx))) return { kind: "befriend", forced: true, spot: Camp.FRIEND_SEAT };
    if (Camp.privyInSlot(k, ctx.arrival, lon(ctx), SLOT, seed(ctx), rest(ctx)) >= 0) return { kind: "privyBuild", forced: true, spot: Privy.WORK };
    // Rain on its way (or still falling) sends him under cover; `weather: false` is the setting
    // that turns weather off.
    // A rainbow after the rain: off to its end, to dig.
    // (Not on a day he keeps: digging for gold is work.)
    const bow = chasedRainbow(mid, ctx);
    if (bow && k === slotAt(bow.start + 60, ctx) && !rainy(k, ctx) && (cal.rank === "ordinary" || cal.rank === "festive"))
        return { kind: "rainbow", forced: true, spot: { u: bow.side * 0.66, v: 0.32 }, roll: hash(r * 6.37), k: r };
    if (rainy(k, ctx)) {
        // In a steady downpour (not a storm) he sometimes goes out in it to catch rainwater:
        // seldom from under a roof, where he is dry; more readily with none, wet as he is.
        const steady = [10, 45, 80].every(s => { const w = weatherAt(timeOf(k, ctx) + s); return w.rain > 0.8 && w.storm < 0.05; });
        if (steady && hash(r * 5.53) < (roof ? 0.1 : 0.25))
            return { kind: "shelter", catchRain: true, spot: { u: (roof ? AT_CAMP.u : PLACES.shelter.u) + 0.3, v: 0.15 }, rest: 0 };
        return takeCover(k, ctx);
    }
    const log = logFetchedIn(k, ctx);
    if (log >= 0)
        return { kind: "comb", log, forced: true, roll: 0,
                 spot: { u: Camp.LOGS[log].u - 0.1, v: Camp.LOGS[log].v - 0.08 } };
    const back = bottleBackIn(k, ctx);
    if (back) return { kind: "bottleBack", forced: true, journey: back, spot: back.stand };
    const flotsam = junkPickIn(k, ctx);
    if (flotsam) return { kind: "junk", forced: true, journey: flotsam, spot: flotsam.stand };
    // His hat: up the palm for it; or a gull is about to have it.
    if (hatFetchIn(k, ctx)) return { kind: "hatFetch", forced: true, spot: Rescue.PALM_FOOT };
    if (hatTheftIn(k, ctx)) return { kind: "hatThief", forced: true, spot: gagSpot("hatThief", r), k: r };
    // (Its own little cloud needs a clear sky to be seen in: not under cloud, not in fog.)
    if (troubleIn(CLOUD, k, ctx) && (ctx.weather === false || (weatherAt(mid).cover < 0.35 && weatherAt(mid).fog < 0.3)))
        return { kind: "rainCloud", forced: true, spot: gagSpot("rainCloud", r), k: r };
    // A coconut that had turned; and, twice after it, a run for the privy.
    const sick = queasyIn(k, ctx);
    if (sick === 0) return Object.assign(privyPlan(k, ctx, false), { kind: "coconut", bad: true, spot: gagSpot("coconut", r), roll: 0.3 });
    if (sick > 0) return Object.assign(privyPlan(k, ctx, false), { urgent: true });
    // Holiday evenings: Shabbat candles, Hanukkah lights, the Seder, a Lag BaOmer bonfire.
    if (cal.candles) return { kind: "candles", forced: true, spot: Decor.TABLE_SEAT };
    if (cal.eve.includes("pesach")) return { kind: "seder", forced: true, spot: Decor.TABLE_SEAT };
    if (cal.hanukkah && cal.sinceSunset >= 0) return { kind: "menorah", forced: true, spot: Decor.TABLE_SEAT };
    if (on("lagBaomer") && cal.sinceSunset >= 0) return { kind: "bonfire", forced: true, spot: Decor.BONFIRE_SEAT };
    // Nature calls, whatever the day.
    if (dayCall(k, ctx)) return privyPlan(k, ctx, false);
    // Solemn days: no gags; he keeps quiet, sitting on the ground on Tisha B'Av.
    if (cal.solemn) return { kind: "quiet", spot: idleSpot(r), rest: 0, sit: cal.solemn === "tishaBav" || hash(r * 2.2) < 0.4 };
    const rescue = cal.rank === "ordinary" || cal.rank === "festive";
    if (rescue && isRare("bottle", k, ctx) && thrownIn(k, ctx)) return { kind: "bottle", forced: true, spot: gagSpot("bottle", r), roll: hash(r * 6.37), k: r };
    if (rescue && isRare("sos", k, ctx))
        return { kind: "sos", forced: true, spot: gagSpot("sos", r), roll: hash(r * 6.37), k: r, gull: hash(r * 4.71) < 0.3 };
    if (rescue && isRare("signalFire", k, ctx)) return { kind: "signalFire", forced: true, spot: gagSpot("signalFire", r), roll: hash(r * 6.37), k: r };
    const sunHour = solarHour(mid, ctx);
    if (rescue && sunHour > 9.5 && sunHour < 17 && isRare("swimFor", k, ctx))
        return { kind: "swimFor", forced: true, spot: gagSpot("swimFor", r), roll: hash(r * 6.37), k: r };
    const rate = ctx.gagRate ?? 0.33;
    if (hash(r * 7.31) > rate) {
        const spot = idleSpot(r);
        // Something pressing on his mind shows in a thought bubble now and then.
        // (And with a beard long enough to tread on, now and then he does: woes.mjs.)
        const trip = hash(r * 4.9 + 0.3) < 0.035 && ((ctx.islands || [])[ctx.me ?? 0] || {}).gender !== "woman"
            && Camp.growthAt(timeOf(k, ctx), ctx.arrival, lon(ctx), SLOT, seed(ctx), rest(ctx)) >= Woes.BEARD_TRIPS;
        return { kind: "idle", spot, rest: trip ? 0 : restHeading(r, spot), wish: hash(r * 3.03) < 0.6 ? Needs.wish(needs) : null, trip };
    }
    const hour = solarHour(mid, ctx);
    const meal = Math.max(...[8, 13, 19].map(m => Math.max(0, 1 - Math.abs(hour - m) / 1.5)));
    const warm = hour > 10 && hour < 17 ? 1 : 0.15;
    const weights = holidayWeights(cal, {
        fishing: 0.8 + 1.4 * meal, coconut: 0.6 + 1.1 * meal, comb: 0.5,
        siesta: hour > 12.5 && hour < 15.5 ? 1.8 : 0, swim: 1.1 * warm, castle: 0.55, juggle: 0.7,
        exercise: hour < 9.5 ? 1.2 : 0.05, dance: hour > 16.5 ? 1.2 : 0.3, doodle: 0.7,
        spear: hour > 6.5 && hour < 18.5 ? 0.4 + 0.7 * meal : 0, crab: 0.45, chess: hour > 11 ? 0.45 : 0.2,
        cook: 0.2 + 0.9 * Math.max(0, 1 - Math.abs(hour - 19) / 1.6) + 0.5 * Math.max(0, 1 - Math.abs(hour - 13) / 1.5),
        hammock: hour > 11.5 && hour < 16.5 ? 0.7 : 0.12,
        sunbathe: hour > 10.5 && hour < 15.5 && (ctx.weather === false || weatherAt(mid).cover < 0.3) ? 0.8 : 0,
        lookout: hour < 11 ? 0.35 : 0.12, dig: 0.12,
        chat: Camp.friendThere(mid, ctx.arrival, lon(ctx), SLOT, seed(ctx), rest(ctx)) ? (hour > 16 ? 1 : 0.35) : 0,
        read: 0, sukkah: 0, shofar: 0, plant: 0, partSea: 0, grill: 0,
    }, hour);
    // His needs: food when hungry, a nap when tired, something to do when bored. And his likes.
    for (const g in weights) weights[g] *= Needs.appeal(g, needs) * taste(g, ctx);
    const kinds = Object.keys(weights);
    const total = kinds.reduce((a, g) => a + weights[g], 0);
    let pick = hash(r * 1.91) * total;
    for (const g of kinds) {
        pick -= weights[g];
        if (pick <= 0) return { kind: g, spot: gagSpot(g, r), roll: hash(r * 6.37), k: r, figure: g === "doodle" && on("tuBav") ? "heart" : undefined,
                                plainHat: ownHat(cal) };
    }
    return { kind: "fishing", spot: gagSpot("fishing", r), roll: hash(r * 6.37), k: r };
}

// Each islander has his own likes. The first island's takes every gag at its plain weight; a
// neighbour may be twice as keen on one, or half: one is forever fishing, another builds
// sandcastles, and their stories go their own ways.
function taste(g, ctx) {
    const who = seed(ctx);
    return who ? 0.45 + 1.4 * hash(who * 7.77 + GAGS.indexOf(g) * 3.31 + 0.2) : 1;
}

// Where a plan leaves him: after SOS he stands back to look at it.
function endSpot(p) {
    if (p.kind === "sos") return sosView(sosLeft(p.k));
    if (p.kind === "doodle") return doodleView(doodleLeft(p.k), p.figure || doodleKind(p.k));
    if (p.kind === "fishing" && catchOf(p) === "shark") return sharkRetreat(p);
    if (p.kind === "comb") return Camp.PILE_STAND;
    if (p.kind === "launch") return LAUNCH.dry;
    if (p.kind === "crab") return Pastimes.crabEnd(p);
    if (p.kind === "hammock") return Pastimes.hammockAt(p.k).mid;
    if (p.kind === "sunbathe") return Pastimes.sunbatheEnd(p);
    if (p.kind === "signalFire") return Rescue.beaconEnd(p);
    if (p.kind === "dig") return Rescue.digEnd(p);
    if (p.kind === "trim") return Groom.trimEnd(p);
    if (p.kind === "privy") return Privy.endSpot(p);
    if (p.kind === "hatThief") return Woes.UNDER_PALM;
    if (p.kind === "coconut" && p.bad) return Privy.endSpot(p);
    return p.spot;
}

// SOS: three big letters on the front beach, left of the rock, written left to right.
function sosLeft(k) { return -0.74 + 0.2 * hash(k * 3.3); }
function sosStart(left) { const a = Sos.along(Sos.sosLetters(left)[0], 0); return { u: a.u, v: a.v }; }
function sosView(left) { return { u: left + 0.37, v: -0.1 }; }

// A doodle: a heart, a star or a fish, drawn big on the front beach for the fun of it.
function doodleKind(k) { return Sos.DOODLES[Math.floor(hash(k * 2.83) * Sos.DOODLES.length)]; }
function doodleLeft(k) { return -0.55 + 0.75 * hash(k * 4.41); }
function doodleStart(left, kind) { const a = Sos.along(Sos.figure(kind, left)[0], 0); return { u: a.u, v: a.v }; }
function doodleView(left, kind) { return { u: left + 0.18, v: -0.12 }; }

// The plan for slot k. A gag never repeats in two slots running. Plans are worked out in runs
// of BLOCK slots; the first slot of a run doesn't know the previous run's last plan for sure
// (it may have been swapped), so it avoids both candidates. Runs are cached: every frame asks
// for the current and previous slot, on every screen.
const BLOCK = 32;
const blocks = new Map();

function nextGag(kind, exclude) {
    const from = Math.max(0, SWAPPABLE.indexOf(kind));
    for (let i = 1; i <= SWAPPABLE.length; i++) {
        const g = SWAPPABLE[(from + i) % SWAPPABLE.length];
        if (!exclude.includes(g)) return g;
    }
    return kind;
}

function block(b, ctx) {
    const who = ((ctx.islands || [])[ctx.me ?? 0] || {}).gender;
    const key = [b, ctx.lat, ctx.lon, ctx.gagRate, ctx.weather, ctx.arrival, ctx.pace, ctx.seed, calendarKey(ctx), ctx.force, who].join("|");
    let plans = blocks.get(key);
    if (plans) return plans;
    plans = [];
    const start = b * BLOCK;
    const before = choose(start - 1, ctx).kind;
    let exclude = GAGS.includes(before) ? [before, nextGag(before, [before])] : [];
    // His needs through the run, from what the hour suggests at its start (Needs).
    let needs = Needs.needsAt(solarHour(timeOf(start, ctx), ctx));
    for (let k = start; k < start + BLOCK; k++) {
        // The run's last slot is chosen without needs, so the next run (which asks for it
        // without knowing this run's needs) knows what to avoid repeating.
        let p = choose(k, ctx, k === start + BLOCK - 1 ? null : needs);
        if (GAGS.includes(p.kind) && !p.forced && exclude.includes(p.kind)) {
            const other = nextGag(p.kind, exclude.concat(forbidden(k, ctx)));
            p = { kind: other, spot: gagSpot(other, dice(k, ctx)), roll: p.roll, k: dice(k, ctx) };
        }
        p.needs = needs;
        needs = Needs.after(needs, p.kind, outcomeOf(p), solarHour(timeOf(k + 0.5, ctx), ctx));
        plans.push(p);
        exclude = GAGS.includes(p.kind) ? [p.kind] : [];
    }
    // (Room for every screen's island: each asks for its own runs every frame.)
    return remember(blocks, key, plans, 512);
}

// What came of a plan, as far as his needs go.
function outcomeOf(p) {
    switch (p.kind) {
    case "fishing": return fishingYield(p);
    case "spear": return p.roll < 0.5 ? "fish" : "none";
    case "coconut": return p.roll < 0.6 ? "empty" : "drink";
    case "cook": return Pastimes.swapped(p) ? "stolen" : "";
    case "shelter": return p.catchRain ? "rain" : "";
    case "hammock": return p.roll < 0.75 ? "snapped" : "";
    }
    return "";
}

export function plan(k, ctx = {}) {
    const b = Math.floor(k / BLOCK);
    return block(b, ctx)[k - b * BLOCK];
}

// ---- gag scripts: `local` is seconds since he arrived at the spot ---------------------------

// What bites: mostly an old boot, sometimes a fish, rarely a big one, and now and then a shark.
function catchOf(p) {
    return p.roll < 0.12 ? "shark" : (p.roll < 0.62 ? "boot" : (p.roll < 0.9 ? "fish" : "bigFish"));
}

// Where the shark leaves him: he jumps back from the water's edge.
function sharkRetreat(p) {
    const side = sideOf(p.spot.u);
    return { u: p.spot.u - side * 0.14, v: p.spot.v - 0.08 };
}

function fishing(p, local) {
    const side = sideOf(p.spot.u), h = side * 90;
    const catchKind = catchOf(p);
    const rod = { side, line: 0, dip: false, reel: 0, catch: null };
    // (Some casts take his hat with them: woes.mjs.)
    if (Woes.hooksHat(p, catchKind === "shark")) return Woes.hookedHat(p, local, side, rod);
    if (local < 2) return still(p.spot, h, "cast", local, { props: { rod: Object.assign({}, rod, { line: local / 2 }) }, bubble: bubble("fish", local, 0, 2) });
    if (catchKind === "shark") return shark(p, local, side, h, rod);
    if (local < 28) {
        const bite = local > 24;
        return still(p.spot, h, "fishHold", local, { props: { rod: Object.assign({}, rod, { line: 1, dip: bite && Math.floor(local * 4) % 2 === 0 }) },
            bubble: bubble("exclaim", local, 24, 26) });
    }
    if (local < 33) return still(p.spot, h, "fishReel", local, { props: { rod: Object.assign({}, rod, { line: 1, reel: (local - 28) / 5, catch: catchKind }) } });
    const happy = catchKind !== "boot";
    // (And some catches a gull has out of his hand as he holds them up.)
    if (happy && Woes.gullTakes(p)) return Woes.fishStolen(p, local - 33, catchKind) || still(p.spot, 0, "idle", local);
    if (local < 38) return still(p.spot, 0, happy ? "celebrate" : "facepalm", local - 33,
        { props: { held: catchKind }, bubble: bubble(happy ? "heart" : "question", local, 33, 36) });
    if (!happy) return bootBack(p.spot, h, side, local - 38) || still(p.spot, 0, "idle", local);
    return still(p.spot, 0, "idle", local, { props: local < 44 ? { held: catchKind } : {} });
}

// An old boot he has fished out goes back where it came from: he turns to the sea and throws
// it, and it turns over in the air and splashes down. `t` from the start of the throw; null
// once it is over.
const BOOT_RELEASE = 0.55, BOOT_FLIGHT = 1.2;
function bootBack(spot, h, side, t) {
    const to = { u: spot.u + side * 0.8, v: 1.55 };
    if (t < BOOT_RELEASE) return still(spot, h, "throw", t, { props: { held: "boot" } });
    const flown = t - BOOT_RELEASE;
    const tossed = { kind: "boot", to, t: Math.min(1, flown / BOOT_FLIGHT), splash: flown >= BOOT_FLIGHT ? flown - BOOT_FLIGHT : -1, side };
    if (flown < BOOT_FLIGHT + 0.8) return still(spot, h, "throw", Math.min(1, t), { props: { tossed } });
    return null;
}

// What his fishing comes to in the end: nothing, when the cast took his hat or a gull his fish.
function fishingYield(p) {
    const kind = catchOf(p);
    return Woes.hooksHat(p, kind === "shark") || (kind !== "boot" && kind !== "shark" && Woes.gullTakes(p)) ? "boot" : kind;
}

// A shark takes the bait: its fin circles in to the bobber, it bites and races in as he reels,
// then it leaps out of the shallows at him, jaws open. He jumps back, the rod flies into the
// sea, the shark splashes back and its fin cruises off while he shakes a fist at it.
// Positions in `props.shark` are island points; Props.qml draws it.
function shark(p, t, side, h, rod) {
    const far = { u: p.spot.u + side * 1.3, v: 1.75 };
    const bait = { u: p.spot.u + side * 0.55, v: 1.35 };
    const shallows = { u: p.spot.u + side * 0.38, v: 1.12 };
    const lunge = { u: p.spot.u + side * 0.12, v: 0.98 };
    const back = sharkRetreat(p);
    const swim = (from, to, f) => ({ u: from.u + (to.u - from.u) * f, v: from.v + (to.v - from.v) * f });
    if (t < 28) {
        const fin = t > 15 ? { phase: "fin", at: swim(far, bait, Math.min(1, (t - 15) / 9)), toward: -side } : null;
        const bite = t > 24;
        return still(p.spot, h, "fishHold", t, {
            props: { rod: Object.assign({}, rod, { line: 1, dip: bite && Math.floor(t * 6) % 2 === 0 }), shark: fin },
            bubble: bubble("exclaim", t, 24, 26) });
    }
    if (t < 30.5) {
        const f = (t - 28) / 2.5;
        return still(p.spot, h, "fishReel", t, {
            props: { rod: Object.assign({}, rod, { line: 1, reel: 0.55 * f }), shark: { phase: "fin", at: swim(bait, shallows, f), toward: -side } } });
    }
    if (t < 31.8) {
        const f = (t - 30.5) / 1.3, jump = Math.min(1, f * 2.5), e = jump * jump * (3 - 2 * jump);
        const at = swim(p.spot, back, e);
        const arc = Math.sin(Math.PI * f);
        return still(at, 0, "startle", t - 30.5, {
            props: { shark: { phase: "leap", at: swim(shallows, lunge, arc), f, height: arc, toward: -side },
                     rodLost: { from: at, to: far, f: Math.min(1, f * 1.4), side } },
            bubble: bubble("exclaim", t, 30.6, 32.5) });
    }
    if (t < 34) return still(back, 0, "startle", 1.3, {
        props: { shark: { phase: "splash", at: shallows, f: (t - 31.8) / 2.2, toward: -side } }, bubble: bubble("exclaim", t, 30.6, 32.5) });
    if (t < 38) return still(back, 0, "fist", t - 34, {
        props: { shark: { phase: "fin", at: swim(shallows, far, (t - 34) / 8), toward: side } }, bubble: bubble("grawlix", t, 34, 37.5) });
    if (t < 42) return still(back, 0, "idle", t, { props: { shark: { phase: "fin", at: swim(shallows, far, (t - 34) / 8), toward: side } } });
    return still(back, 0, "idle", t);
}

function coconut(p, local) {
    const bonk = p.roll < 0.08;
    if (local < 3) return still(p.spot, 0, "point", local, { bubble: bubble("coconut", local, 0, 2.5) });
    if (bonk && local < 9) return still(p.spot, 0, "bonk", local - 3, { bubble: bubble("stars", local, 3, 7), props: { coconut: "ground" } });
    if (local < 4.5) return still(p.spot, 0, "crouchFront", local - 3, { props: { coconut: "ground" } });
    if (local < 14) return still(p.spot, 0, "hit", local - 4.5, { props: { coconut: "hand" } });
    // (One that had turned: woes.mjs.)
    if (p.bad) return Woes.badCoconut(p, local - 14, Privy.spot(p), x => Privy.script(p, x));
    const empty = p.roll < 0.6;
    if (local < 19) return still(p.spot, 0, empty ? "shrug" : "drink", local - 14,
        { props: { coconut: "open" }, bubble: bubble(empty ? "question" : "heart", local, 14, 17) });
    return still(p.spot, 0, "idle", local, { props: local < 22 ? { coconut: "dropped" } : {} });
}

// He walks each letter dragging a long stick; the groove appears where its tip passes, a little
// behind him. Between letters he lifts the stick and steps to the next. Then he stands back,
// pictures a ship spotting it, and a big wave runs up the beach and washes it away.
const WRITE = 0.16;
const TRAIL = 0.07;


// Walks a figure's strokes dragging the stick, stepping from stroke to stroke, then to `view`.
// Returns { state } while busy, or { rest } (the time left after it) once he is at `view`.
function drawWithStick(letters, t, view, mark) {
    let walked = 0;
    for (let i = 0; i < letters.length; i++) {
        const L = letters[i], span = L.length + TRAIL, dur = span / WRITE;
        const last = Sos.along(L, L.length), lastLen = Math.hypot(last.du, last.dv) || 1;
        // Past the end of a stroke he carries on a step, so the stick's tip reaches it.
        const at = g => {
            if (g <= L.length) return Sos.along(L, g);
            const q = { u: last.u + last.du / lastLen * (g - L.length), v: last.v + last.dv / lastLen * (g - L.length) };
            return Object.assign({}, last, q, { seen: last.seen + Sos.seen(last, q) });
        };
        if (t < dur) {
            const x = t / dur, feet = (0.5 - 0.5 * Math.cos(Math.PI * x)) * span;
            const here = at(feet), tip = Sos.along(L, feet - TRAIL);
            const state = still({ u: here.u, v: here.v }, heading(here.du, here.dv), "walk", 0,
                                mark({ done: i, current: i, s: Math.max(0, feet - TRAIL) }));
            state.props.stick = { u: tip.u, v: tip.v };
            return { state: Object.assign(state, { walked: 0, walkedU: walked + here.seen, dirU: 1, dirV: 0 }) };
        }
        t -= dur;
        const end = at(span);
        walked += end.seen;
        const from = { u: end.u, v: end.v };
        const to = i < letters.length - 1 ? Sos.along(letters[i + 1], 0) : Object.assign({ du: 0, dv: 1 }, view);
        const dest = { u: to.u, v: to.v };
        const w = walkDuration(from, dest, SPEED);
        if (t < w) {
            const step = walk(from, dest, 0, t, SPEED, heading(end.du, end.dv), i < letters.length - 1 ? heading(to.du, to.dv) : 0);
            const d = Math.hypot(dest.u - from.u, dest.v - from.v);
            return { state: Object.assign(step, mark({ done: i + 1 }), { walked: 0, walkedU: walked + Sos.seen(from, dest) * (d > 0 ? step.walked / d : 0), dirU: 1, dirV: 0 }) };
        }
        t -= w;
        walked += Sos.seen(from, dest);
    }
    return { rest: t };
}

function sos(p, since) {
    const left = sosLeft(p.k), letters = Sos.sosLetters(left), view = sosView(left);
    const mark = extra => ({ props: { sos: Object.assign({ left, done: 0, current: -1, s: 0, wave: -1, fade: 0 }, extra) } });
    const drawn = drawWithStick(letters, since, view, mark);
    if (drawn.state) return drawn.state;
    const t = drawn.rest, done = { done: 3 };
    // Now and then a seagull lands right on it and won't be shooed off; the wave sees to it.
    const perch = p.gull ? gullPerch(letters) : null, pause = p.gull ? 9 : 7;
    if (t < pause && p.gull) {
        const gull = t < 1 ? null : { at: perch, phase: t < 3 ? "land" : "stand", f: Math.min(1, (t - 1) / 2), dir: sideOf(perch.u - view.u) };
        const props = Object.assign(mark(done).props, { gull });
        if (t < 3.5) return still(view, 0, t < 2 ? "idle" : "point", t, { props, bubble: bubble("exclaim", t, 2, 3.5) });
        if (t < 8.5) return still(view, 0, "signal", t - 3.5, { props, bubble: bubble("grawlix", t, 4, 7.5) });
        return still(view, 0, "idle", t, { props });
    }
    if (t < pause) return still(view, 0, "idle", t, Object.assign(mark(done), { bubble: bubble("ship", t, 2, 5.5) }));
    const w = t - pause, wave = Sos.swash(w), total = Sos.WAVE.runUp + Sos.WAVE.turn + Sos.WAVE.back;
    const fade = w < total ? 0.85 * Math.min(1, w / (Sos.WAVE.runUp + Sos.WAVE.turn)) : 0.85 + 0.15 * (1 - wave.wet);
    const props = mark({ done: 3, wave: w, fade });
    if (p.gull && w < 3) props.props.gull = { at: perch, phase: "away", f: w / 3, dir: sideOf(perch.u - view.u) };
    if (w < total) return still(view, 0, w < Sos.WAVE.runUp ? "point" : "idle", w, props);
    if (w < total + 4) return still(view, 0, "facepalm", w - total, Object.assign(props, { bubble: bubble("sigh", w - total, 0, 3) }));
    return still(view, 0, "idle", t, w < total + Sos.WAVE.dry ? props : {});
}

// Where a seagull perches on the SOS: in the middle of the O.
function gullPerch(letters) {
    const O = letters[1], n = 12;
    let u = 0, v = 0;
    for (let i = 0; i < n; i++) { const a = Sos.along(O, O.length * i / n); u += a.u / n; v += a.v / n; }
    return { u, v };
}

// A doodle in the sand for the fun of it: he draws it, steps back, admires it. It fades out
// by the end of the slot, as footprints and the breeze blur it.
function doodle(p, since, local) {
    const kind = p.figure || doodleKind(p.k), left = doodleLeft(p.k), view = doodleView(left, kind);
    const letters = Sos.figure(kind, left);
    const fade = Math.max(0, Math.min(1, (local - 74) / 14));
    const mark = extra => ({ props: { sos: Object.assign({ figure: kind, left, done: 0, current: -1, s: 0, wave: -1, fade }, extra) } });
    const drawn = drawWithStick(letters, since, view, mark);
    if (drawn.state) return drawn.state;
    const t = drawn.rest, icon = { heart: "heart", star: "stars", fish: "fish" }[kind];
    if (t < 3.5) return still(view, 0, "celebrate", t, Object.assign(mark({ done: 1 }), { bubble: bubble(icon, t, 0.3, 3.3) }));
    return still(view, 0, "idle", t, fade < 1 ? mark({ done: 1 }) : {});
}

// The bottle. He writes a letter, corks it, throws it out to sea and cheers it off as it
// drifts away. From then on it is a thing in the world (bottlesAt): it floats far out for a
// long while, sometimes round behind the island, and in the end washes up on the beach, where
// he finds it later (bottleBack). The world takes the bottle over HANDOFF seconds into the
// throw's slot, where it is floating by then, whatever his walk there took.

function bottle(p, since, local) {
    const side = sideOf(p.spot.u), h = side * 90;
    const sea = { u: p.spot.u + side * 0.75, v: 1.45 };
    const afloat = local < HANDOFF ? { bottle: { state: "floating", at: sea, splash: since - 7.4 } } : {};
    if (since < 5) return still(p.spot, h, "crouch", since, { bubble: bubble("letter", since, 0, 3), props: { bottle: { state: "hand" } } });
    if (since < 6) return still(p.spot, h, "throw", since - 5, { props: { bottle: { state: since < 5.5 ? "hand" : "flying", from: p.spot, to: sea, t: 0, side } } });
    if (since < 7.4) return still(p.spot, h, "throw", 1, { props: { bottle: { state: "flying", from: p.spot, to: sea, t: (since - 6) / 1.4, side } } });
    if (since < 11) return still(p.spot, h, "lookOut", since, { props: afloat });
    if (since < 15) return still(p.spot, 0, "celebrate", since - 11, { props: afloat, bubble: bubble("heart", since, 11, 14) });
    if (since < 21) return still(p.spot, 0, "signal", since - 15, { props: afloat });
    return still(p.spot, h, "lookOut", since, { props: afloat });
}

// The bottle's whole trip, worked out from its window alone (not from his plans, which
// themselves ask where bottles are): where it was thrown, how it drifts, where it lands and in
// which slot he goes to pick it up.
const journeys = new Map();
const BOTTLE_FAR = { u: 2.3, d: 0.42 };

// No plane or ship about in the first part of slot k: he would run off to signal it.
function quiet(k, ctx) {
    for (let t = timeOf(k, ctx) - RUSH_LEAD - 2; t <= timeOf(k, ctx) + 50; t += 4)
        if (planeAt(t) || shipAt(t) || freighterWaveAt(t)) return false;
    return true;
}

function calm(k, ctx) {
    return free(k, ctx) && logFetchedIn(k, ctx) < 0 && quiet(k, ctx);
}

// The bottle's throw needs a calm slot, or it would be afloat without his having thrown it.
function thrownIn(k, ctx) { return calm(k, ctx); }

function freeForBottle(k, ctx) {
    return thrownIn(k, ctx) && !isRare("sos", k, ctx) && !isRare("bottle", k, ctx);
}

function journeyBase(ctx) { return [ctx.lat, ctx.lon, ctx.arrival, ctx.weather, ctx.seed, ctx.gagRate, calendarKey(ctx)].join("|"); }

function journeyOf(w, ctx, base = journeyBase(ctx)) {
    const key = w + "|" + base;
    if (journeys.has(key)) return journeys.get(key);
    let J = null;
    const k = rareSlot("bottle", w, ctx);
    if (k >= 0 && thrownIn(k, ctx)) {
        const r = dice(k, ctx), spot = gagSpot("bottle", r), side = sideOf(spot.u);
        const around = hash(r * 9.7) < 0.35, home = around ? -side : side;
        const T0 = timeOf(k, ctx) + HANDOFF;
        const tFar = T0 + 240, tBack = tFar + 900 + 2700 * hash(r * 3.9);
        const tLand = tBack + (around ? 420 : 220), tBeached = tLand + 18;
        let pick = slotAt(tBeached, ctx) + 1;
        for (let guard = 0; guard < 2000 && !freeForBottle(pick, ctx); guard++) pick++;
        const beach = { u: home * 0.55, v: 0.97 };
        const n = hash(r * 2.39), note = n < 0.5 ? "own" : (n < 0.75 ? "no" : "pizza");
        J = { k, side, around, home, note, from: { u: spot.u + side * 0.75 }, T0, tFar, tBack, tLand, tBeached,
              beach, pickSlot: pick, pickAt: timeOf(pick, ctx) + HANDOFF, stand: { u: beach.u - home * 0.1, v: beach.v - 0.15 } };
    }
    return remember(journeys, key, J, 256);
}

// (Far enough back to cover the longest wait to be picked up: a night and a solemn day.)
function recentJourneys(t, ctx) {
    const w = Math.floor(slotAt(t, ctx) / RARE.bottle.window), out = [], base = journeyBase(ctx);
    for (let i = w - 11; i <= w; i++) {
        const J = journeyOf(i, ctx, base);
        if (J) out.push(J);
    }
    return out;
}

function bottleBackIn(k, ctx) {
    for (const J of recentJourneys(timeOf(k, ctx), ctx)) if (J.pickSlot === k) return J;
    return null;
}

// Things the cruise ship's passengers drop overboard: after some of its passages, a lifebuoy,
// a beach ball, a folding deck chair or a rubber duck floats in over the next half hour or
// so, washes up on the beach, and he goes to see what it is in the next free slot.
const junks = new Map();
// (Far enough back, in ship passages, to cover the longest wait to be picked up.)
const JUNK_BACK = 24;

function junkBase(ctx) { return [ctx.lat, ctx.lon, ctx.arrival, ctx.weather, ctx.seed, ctx.gagRate, ctx.pace, calendarKey(ctx), ctx.force].join("|"); }

function junkOf(s, ctx, base = junkBase(ctx)) {
    const key = s + "|" + base;
    if (junks.has(key)) return junks.get(key);
    let J = null;
    const r = s * 3.71 + seed(ctx) * 17.3;
    if (hash(r) < 0.22) {
        const ship = shipOfSlot(s), item = JUNK[Math.floor(hash(r * 1.9) * JUNK.length)], home = hash(r * 2.7) < 0.5 ? -1 : 1;
        const T0 = ship.start + ship.duration * 0.5, tLand = T0 + 900 + 1800 * hash(r * 4.3), tBeached = tLand + 18;
        // (Only from a passage he was there to see.)
        if (T0 < dayOne(ctx) || !clearOfArrival(ship, ctx)) { junks.set(key, null); return null; }
        let pick = slotAt(tBeached, ctx) + 1;
        // A slot of its own: not a bottle's, and (counting slots in JUNK_BACK) one no other
        // passage's flotsam can have, as theirs come JUNK_BACK passages, longer than any wait, apart.
        const mine = k => ((k - s) % JUNK_BACK + JUNK_BACK) % JUNK_BACK === 0;
        for (let guard = 0; guard < 4000 && !(mine(pick) && freeForBottle(pick, ctx) && !bottleBackIn(pick, ctx)); guard++) pick++;
        const beach = { u: home * 0.42, v: 0.97 };
        J = { item, home, T0, tLand, tBeached, beach, wander: hash(r * 5.9) * 6, pickSlot: pick, pickAt: timeOf(pick, ctx) + HANDOFF,
              stand: { u: beach.u - home * 0.1, v: beach.v - 0.15 } };
    }
    return remember(junks, key, J, 512);
}

function recentJunk(t, ctx) {
    const s = Math.floor(t / 9000), out = [], base = junkBase(ctx);
    for (let i = s - JUNK_BACK; i <= s; i++) { const J = junkOf(i, ctx, base); if (J) out.push(J); }
    return out;
}

function junkPickIn(k, ctx) {
    for (const J of recentJunk(timeOf(k, ctx), ctx)) if (J.pickSlot === k) return J;
    return null;
}

function junkDrift(J, t) {
    const f = ease((t - J.T0) / (J.tLand - J.T0)), far = { u: 0.3 * J.home, d: 0.55 }, near = { u: J.home * 1.4, d: 0.04 };
    return { u: far.u + (near.u - far.u) * f + 0.08 * Math.sin((t - J.T0) / 70 + J.wander) * (1 - f), d: far.d + (near.d - far.d) * f };
}

function drift(J, t) {
    const far = { u: J.side * BOTTLE_FAR.u, d: BOTTLE_FAR.d };
    if (t < J.tFar) {
        const f = ease((t - J.T0) / (J.tFar - J.T0));
        return { u: J.from.u + (far.u - J.from.u) * f, d: far.d * f };
    }
    const tau = Math.min(t, J.tBack) - J.tFar;
    const wander = { u: far.u + 0.15 * Math.sin(tau / 85), d: far.d + 0.05 * Math.sin(tau / 131) };
    if (t < J.tBack) return wander;
    const near = { u: J.home * 1.4, d: 0.04 };
    const legs = J.around
        ? [wander, { u: J.side * 2.4, d: 0.6 }, { u: -J.side * 2.4, d: 0.6 }, near]
        : [wander, near];
    const lengths = legs.slice(1).map((q, i) => Math.hypot(q.u - legs[i].u, (q.d - legs[i].d) * 3));
    const total = lengths.reduce((a, b) => a + b, 0);
    let s = ease((t - J.tBack) / (J.tLand - J.tBack)) * total;
    for (let i = 0; i < lengths.length; i++) {
        if (s <= lengths[i] || i === lengths.length - 1) {
            const f = lengths[i] > 0 ? Math.min(1, s / lengths[i]) : 1, a = legs[i], b = legs[i + 1];
            return { u: a.u + (b.u - a.u) * f, d: a.d + (b.d - a.d) * f };
        }
        s -= lengths[i];
    }
    return near;
}

// The bottles out in the world at t: { phase: "sea", u, d } out at sea (u across, d from just
// off the beach, 0, to the horizon, 1), { phase: "land", from, to, f } washing in, or
// { phase: "beached", at } lying at the waterline.
export function bottlesAt(t, ctx = {}) {
    const out = [];
    for (const J of recentJourneys(t, ctx)) {
        if (t < J.T0 || t >= J.pickAt) continue;
        if (t < J.tLand) out.push(Object.assign({ phase: "sea" }, drift(J, t)));
        else if (t < J.tBeached) out.push({ phase: "land", from: { u: J.home * 1.4, d: 0.04 }, to: J.beach, f: ease((t - J.tLand) / (J.tBeached - J.tLand)) });
        else out.push({ phase: "beached", at: J.beach });
    }
    // The bottle with the scissors (a trim, camp.mjs): out at sea for the last 25 minutes
    // before its slot, then on the beach until he picks it up (in the preview's forced trims,
    // just there).
    const forced = ctx.force && ctx.force.startsWith("trim");
    const S = forced ? timeOf(slotAt(t, ctx), ctx) : Camp.nextTrim(t, ctx.arrival, lon(ctx), SLOT, seed(ctx), rest(ctx));
    const P = S === null ? null : plan(slotAt(S, ctx), ctx);
    if (P && P.kind === "trim" && t < S + HANDOFF) {
        const J = { T0: S - 1500, tLand: S - 60, home: P.journey.home, wander: 2.3 };
        if (forced || t >= J.tLand + 18) out.push({ phase: "beached", at: P.journey.beach });
        else if (t >= J.tLand) out.push({ phase: "land", from: { u: J.home * 1.4, d: 0.04 }, to: P.journey.beach, f: ease((t - J.tLand) / 18) });
        else if (t >= J.T0) out.push(Object.assign({ phase: "sea" }, junkDrift(J, t)));
    }
    for (const J of recentJunk(t, ctx)) {
        if (t < J.T0 || t >= J.pickAt) continue;
        if (t < J.tLand) out.push(Object.assign({ phase: "sea", kind: J.item }, junkDrift(J, t)));
        else if (t < J.tBeached) out.push({ phase: "land", kind: J.item, from: { u: J.home * 1.4, d: 0.04 }, to: J.beach, f: ease((t - J.tLand) / (J.tBeached - J.tLand)) });
        else out.push({ phase: "beached", kind: J.item, at: J.beach });
    }
    return out;
}

// He finds what washed up, picks it up at HANDOFF and makes the most of it: puts on the
// lifebuoy and dances, plays with the beach ball until it bounces off his head, sets up the
// deck chair and lounges in it, or holds up the rubber duck, charmed.
function junk(p, since, local) {
    const J = p.journey, item = J.item;
    if (local < HANDOFF - 1.5) {
        if (since < 3) return still(p.spot, 0, "point", since, { bubble: bubble("exclaim", since, 0.2, 2.6) });
        return still(p.spot, 0, "idle", since);
    }
    if (local < HANDOFF + 0.5) return still(p.spot, 0, "crouchFront", local - (HANDOFF - 1.5));
    const t = local - HANDOFF, held = { props: { held: item } };
    if (item === "ring") {
        if (t < 3) return still(p.spot, 0, "celebrate", t, Object.assign(held, { bubble: bubble("heart", t, 0.3, 2.8) }));
        const worn = { props: { ring: true } };
        if (t < 12) return still(p.spot, 0, "hula", t, Object.assign(worn, { bubble: bubble("music", t % 6, 0.5, 4) }));
        return still(p.spot, 0, "idle", t, worn);
    }
    if (item === "ball") {
        if (t < 10) return still(p.spot, 0, "keepUp", t, { props: { ball: { t } } });
        if (t < 13) return still(p.spot, 0, "bonk", t - 10, { props: { ball: { t: 10, lost: t - 10 } }, bubble: bubble("stars", t, 10, 12.5) });
        if (t < 14.6) return still(p.spot, 0, "shrug", t - 13);
        return still(p.spot, 0, "idle", t);
    }
    if (item === "chair") {
        const chair = { u: p.spot.u, v: p.spot.v - 0.04 };
        if (t < 2) return still(p.spot, 0, "idle", t, held);
        if (t < 3.5) return still(p.spot, 0, "crouchFront", t - 2, { props: { chair } });
        return still(p.spot, 0, "sit", t, { props: { chair }, bubble: bubble("sun", t, 4, 7) || bubble("heart", t, 9, 11.5) });
    }
    if (t < 4) return still(p.spot, 0, "celebrate", t, Object.assign(held, { bubble: bubble("heart", t, 0.3, 3.8) }));
    return still(p.spot, 0, "idle", t, t < 20 ? held : {});
}

// He finds his bottle washed up: spots it, picks it up at HANDOFF, reads the letter inside...
// usually his own; sometimes somebody has written back "NO", or stuffed in a pizza menu. He
// sets it down by the camp's things and gets on with the day.
function bottleBack(p, since, local) {
    const J = p.journey, toward = heading(J.beach.u - p.spot.u, J.beach.v - p.spot.v);
    if (local < HANDOFF - 1.5) {
        if (since < 3) return still(p.spot, 0, "point", since, { bubble: bubble("exclaim", since, 0.2, 2.6) });
        return still(p.spot, 0, "idle", since);
    }
    if (local < HANDOFF + 0.5) return still(p.spot, 0, "crouchFront", local - (HANDOFF - 1.5));
    const t = local - HANDOFF;
    const held = { props: { bottle: { state: "hand" } } };
    if (t < 4) return still(p.spot, 0, "drink", t, Object.assign(held, { bubble: bubble("letter", t, 0.8, 3.8) }));
    if (J.note === "no") {
        if (t < 7) return still(p.spot, 0, "shrug", t - 4, Object.assign(held, { bubble: bubble("no", t, 4, 6.8) }));
        if (t < 10) return still(p.spot, 0, "fist", t - 7, Object.assign(held, { bubble: bubble("grawlix", t, 7, 9.6) }));
        return still(p.spot, toward, "idle", local, t < 26 ? held : {});
    }
    if (J.note === "pizza") {
        if (t < 7) return still(p.spot, 0, "drink", t - 4, Object.assign(held, { bubble: bubble("pizza", t, 4, 6.8) }));
        if (t < 10) return still(p.spot, 0, "shrug", t - 7, Object.assign(held, { bubble: bubble("question", t, 7, 9.6) }));
        if (t < 13) return still(p.spot, 0, "idle", t - 10, Object.assign(held, { bubble: bubble("sigh", t, 10, 12.6) }));
        return still(p.spot, toward, "idle", local, t < 26 ? held : {});
    }
    if (t < 7) return still(p.spot, 0, "shrug", t - 4, Object.assign(held, { bubble: bubble("question", t, 4, 6.5) }));
    if (t < 11) return still(p.spot, 0, "facepalm", t - 7, Object.assign(held, { bubble: bubble("sigh", t, 7, 10) }));
    return still(p.spot, toward, "idle", local, t < 26 ? held : {});
}

// ---- holidays and Shabbat -----------------------------------------------------------------

// Standing still for the siren: no fidgeting, no bubbles.
function siren(p) { return still(p.spot, 0, "idle", 0, { rate: 0 }); }

// A solemn day: standing or sitting quietly.
function stillDay(p, t) {
    if (!p.sit) return still(p.spot, 0, "idle", t);
    if (t < 1.5) return still(p.spot, 0, "crouchFront", t);
    return still(p.spot, 0, "sit", t);
}

// Sitting a while by something: Shabbat candles, Hanukkah lights, the Seder table, the sukkah,
// a bonfire, the stars. He lights it first if there is something to light.
function sitBy(p, t, opts) {
    if (t < 1.5) return still(p.spot, 0, "crouchFront", t, { props: opts.props || {} });
    const beat = Math.floor((t - 1.5) / opts.every);
    const b = opts.icons ? bubble(opts.icons[beat % opts.icons.length], (t - 1.5) % opts.every, 1, 4) : null;
    return still(p.spot, 0, "sit", t, { bubble: b, props: opts.props || {} });
}

function candles(p, t) { return sitBy(p, t, { light: true, icons: ["heart", "sun"], every: 14 }); }
function menorah(p, t) { return sitBy(p, t, { light: true, icons: ["stars", "heart"], every: 16 }); }
function seder(p, t) { return sitBy(p, t, { light: true, icons: ["question", "heart", "ship"], every: 12 }); }
function sukkah(p, t) { return sitBy(p, t, { icons: ["sun", "heart"], every: 18 }); }
function bonfire(p, t) { return sitBy(p, t, { icons: ["music", "stars"], every: 15 }); }
function stargaze(p, t) { return sitBy(p, t, { icons: ["stars"], every: 10 }); }

// By the campfire: the evening's first time, he kneels to it and gets it going; then he sits
// beside it a while, thinking of this and that.
const FIRE_THOUGHTS = ["stars", "music", "fish", "heart", "ship", "sun", "pizza"];
function fireside(p, t) {
    if (p.light) {
        const toFire = 90 * sideOf(CAMPFIRE.u - p.spot.u);
        if (t < FIRE_LIGHTING) return still(p.spot, toFire, "crouch", Math.min(t, 1.5), { bubble: bubble("heart", t, FIRE_TAKES + 1.5, FIRE_LIGHTING) });
        t -= FIRE_LIGHTING;
    }
    if (t < 1.5) return still(p.spot, 0, "crouchFront", t);
    // A thought now and then: every half minute or so, not always.
    const beat = Math.floor((t - 1.5) / 30), c = (t - 1.5) % 30, h = hash((p.k || 0) * 1.7 + beat);
    const icon = h < 0.65 ? FIRE_THOUGHTS[Math.floor(h / 0.65 * FIRE_THOUGHTS.length)] : null;
    return still(p.spot, 0, "sit", t, { bubble: icon ? bubble(icon, c, 8, 11.5) : null });
}

// A dance by the fire, to a tune in his head.
// By the campfire: twice round it, stamping, fists at the sky; then a move or two beside it.
function fireDance(p, t) {
    const ring = Dances.roundFire(p.spot, CAMPFIRE, t);
    if (ring) return ring;
    const after = t - 2 * Dances.LAP;
    if (after < Dances.MOVE) return Object.assign(Dances.dancing(p.spot, after, (p.k || 0) + 5.5), { bubble: humming(after) });
    if (after < Dances.MOVE + 2.2) return still(p.spot, 0, "bow", after - Dances.MOVE);
    return still(p.spot, 0, "idle", t);
}
function read(p, t) { return sitBy(p, t, { props: { book: true }, icons: ["question", "heart", "stars"], every: 20 }); }

// Rosh Hashanah: three blasts on a conch-shell shofar.
function shofar(p, t) {
    if (t < 15) {
        const blast = t % 5 < 3;
        return still(p.spot, 0, blast ? "shofar" : "idle", t, { props: { conch: true }, bubble: blast ? bubble("music", t % 5, 0.2, 2.8) : null });
    }
    return still(p.spot, 0, "idle", t, { props: t < 17 ? { conch: true } : {} });
}

// Tu BiShvat: planting a palm seedling (it grows over the years; see Camp.qml).
function plant(p, t) {
    if (t < 1.5) return still(p.spot, 0, "crouchFront", t);
    if (t < 16) return still(p.spot, 0, Math.floor(t / 2) % 2 ? "hit" : "crouchFront", Math.floor(t / 2) % 2 ? t % 2 : 1.5);
    if (t < 19) return still(p.spot, 0, "celebrate", t - 16, { bubble: bubble("heart", t, 16.2, 18.8) });
    return still(p.spot, 0, "idle", t);
}

// Pesach: at the water's edge he raises a staff and waits for the sea to part. A small wave
// wets his feet.
function partSea(p, t) {
    const sea = { left: p.spot.u - 0.36, done: 0, current: -1, s: 0, fade: 1 };
    if (t < 8) return still(p.spot, 0, "signal", 0, { rate: 0, props: { staff: true }, bubble: bubble("exclaim", t, 1, 4) });
    const w = t - 8, wave = Object.assign({}, sea, { wave: w });
    if (w < Sos.WAVE.runUp + Sos.WAVE.turn + Sos.WAVE.back) return still(p.spot, 0, "idle", t, { props: { staff: true, sos: wave } });
    if (w < 12) return still(p.spot, 0, "shrug", w - 4.2, { props: { sos: wave }, bubble: bubble("question", w, 4.4, 7.5) });
    return still(p.spot, 0, "idle", t, w < 4.2 + Sos.WAVE.dry ? { props: { sos: wave } } : {});
}

// Yom HaAtzmaut: grilling fish on the mangal. It burns; today that is tradition.
function grill(p, t) {
    if (t < 20) return still(p.spot, 90, Math.floor(t / 3) % 3 === 2 ? "hit" : "crouch", t % 3);
    if (t < 24) return still(p.spot, 0, "celebrate", t - 20, { props: { held: "fish" }, bubble: bubble("heart", t, 20.2, 23.5) });
    return still(p.spot, 0, "idle", t, t < 30 ? { props: { held: "fish" } } : {});
}

// New Year's Eve: watching the fireworks, cheering at midnight.
function fireworks(p, t) { return still(p.spot, 0, "celebrate", t, { bubble: bubble("stars", t % 8, 1, 5) }); }

// ---- everyday life -------------------------------------------------------------------------

// A siesta in the palm's shade: sit, lie back, doze, stretch.
function siesta(p, t) {
    if (t < 1.5) return still(p.spot, 0, "crouchFront", t);
    if (t < 8) return still(p.spot, 0, "sit", t, { bubble: bubble("sun", t, 2, 5) });
    if (t < 9.5) return still(p.spot, SLEEP_HEADING, "crouch", t - 8);
    if (t < 58) return still(p.spot, SLEEP_HEADING, "sleep", t, { bubble: Math.floor(t / 4) % 3 === 0 ? { icon: "zzz", age: t % 4 } : null });
    if (t < 59.5) return still(p.spot, SLEEP_HEADING, "crouch", t - 58);
    if (t < 62) return still(p.spot, 0, "celebrate", 0, { rate: 0 });
    return still(p.spot, 0, "idle", t);
}

// A swim: wade in, swim a lazy loop in the lagoon, or now and then all the way round the
// island (out of sight behind it: `behind` tells the looks to draw him in the water beyond the
// dune), wade out and shake off.
function swimPath(points, t, speed) {
    const lengths = points.slice(1).map((q, i) => Math.hypot(q.u - points[i].u, q.v - points[i].v));
    const total = lengths.reduce((a, b) => a + b, 0);
    let s = Math.min(total, t * speed);
    for (let i = 0; i < lengths.length; i++) {
        if (s <= lengths[i] || i === lengths.length - 1) {
            const f = lengths[i] > 0 ? Math.min(1, s / lengths[i]) : 1, a = points[i], b = points[i + 1];
            return { u: a.u + (b.u - a.u) * f, v: a.v + (b.v - a.v) * f, behind: !!(a.behind && b.behind) };
        }
        s -= lengths[i];
    }
    return points[points.length - 1];
}

function swimLength(points) {
    return points.slice(1).reduce((sum, q, i) => sum + Math.hypot(q.u - points[i].u, q.v - points[i].v), 0);
}

function swim(p, t) {
    // Out in the lagoon, clear of the beach (seen from the shore a swimmer is long and low).
    const dir = sideOf(p.spot.u), w = { u: p.spot.u, v: 1.27 }, around = p.roll < 0.4;
    const loop = around
        ? [w, { u: dir * 1.36, v: 1.28 }, { u: dir * 1.36, v: -0.2 }, { u: dir * 1.36, v: -1.2, behind: true },
           { u: -dir * 1.36, v: -1.2, behind: true }, { u: -dir * 1.36, v: -0.2 }, { u: -dir * 1.36, v: 1.28 }, w]
        : [w, { u: p.spot.u + dir * 0.25, v: 1.42 }, { u: p.spot.u + dir * 0.6, v: 1.38 },
           { u: p.spot.u + dir * 0.48, v: 1.3 }, w];
    // (Round the island he swims briskly enough to be back and out within the slot even at
    // the most unhurried pace.)
    const speed = around ? 0.25 : 0.12, swimFor = swimLength(loop) / speed;
    if (t < 2.5) return wade(p.spot, w, 0, t);
    if (t < 2.5 + swimFor) {
        const at = swimPath(loop, t - 2.5, speed);
        // Round the back he goes lower in the water as he goes further off.
        const far = Math.max(0, Math.min(1, (-0.2 - at.v) / 1));
        return still({ u: at.u, v: at.v }, 0, "swim", t, { behind: at.behind, sink: swimDepth(t - 2.5, w.v) + 18 * ease(far),
                                                          bubble: bubble("sun", t, 8, 11) });
    }
    const out = t - 2.5 - swimFor;
    if (out < 2.5) return ashore(w, p.spot, 0, out);
    if (out < 5) return still(p.spot, 0, "celebrate", out - 2.5);
    return still(p.spot, 0, "idle", t);
}

// A sandcastle: he kneels and builds it up, mound, walls, towers, flag, and admires it. It
// stands on the beach a while after (see "what becomes of them" below).
function castleAt(p) { return { u: p.spot.u, v: p.spot.v + 0.14 }; }

function castle(p, t) {
    const at = castleAt(p);
    const built = t < 32 ? Math.min(3, 1 + Math.floor(t / 10)) : 3;
    const props = { castle: { at, built } };
    if (t < 1.5) return still(p.spot, 0, "crouchFront", t, { props });
    if (t < 32) return still(p.spot, 0, Math.floor(t / 3) % 3 === 2 ? "hit" : "crouchFront", Math.floor(t / 3) % 3 === 2 ? t % 3 : 1.5, { props });
    if (t < 36) return still(p.spot, 0, "celebrate", t - 32, { props, bubble: bubble("heart", t, 32.3, 35.5) });
    return still(p.spot, 0, "idle", t, { props });
}

// ---- sandcastles: what becomes of them ---------------------------------------------------------
// A sandcastle stands on the beach for an hour and a quarter after he builds it, crumbling away
// at the end, unless something gets it first. He is careless with some (a third): the first
// time his feet find one, whatever he is up to, he treads it flat. A big wave takes some of the
// others, ten to fifty minutes on. Those he minds, he walks round.
export const CASTLE_LIFE = 4500;
// How long a trodden one lies there, and a washed one, before they are gone.
export const CASTLE_RUIN = 720, CASTLE_WASHED = 150;
// His feet on it, and the room he gives it walking round.
const CASTLE_FOOT = { u: 0.09, v: 0.07 }, CASTLE_ROOM = { ru: 0.15, rv: 0.12 };

// What the dice say of the castle built in slot j, if one was: where it is, when it stands
// from (the slot after, when his building is done), whether he minds it, and when a wave
// takes it (or null).
// (Only where he really builds it: a slot planned for a castle may still go to a visit, a ship
// or a plane, and then there is none.)
function castleOf(j, ctx) {
    const q = plan(j, ctx);
    if (q.kind !== "castle" || timeOf(j, ctx) < dayOne(ctx) || !calm(j, ctx)) return null;
    const r = hash(dice(j, ctx) * 3.71 + 0.5), from = timeOf(j + 1, ctx);
    return { j, at: castleAt(q), builtAt: timeOf(j, ctx) + 60, from, careless: r < 0.35,
             waveAt: r >= 0.35 && r < 0.75 ? from + 600 + Math.floor(hash(dice(j, ctx) * 5.3) * 2400) : null };
}

function worldKey(ctx) {
    const who = ((ctx.islands || [])[ctx.me ?? 0] || {}).gender;
    return [ctx.lat, ctx.lon, ctx.gagRate, ctx.weather, ctx.arrival, ctx.pace, ctx.seed, ctx.me, (ctx.islands || []).length, ctx.romance,
            calendarKey(ctx), ctx.force, who, (ctx.pokes || []).map(q => q.t + q.kind).join(",")].join("|");
}

// The castles still standing (or lying) as slot k starts, built in earlier slots. Remembered.
const castleLists = new Map();
function castlesBefore(k, ctx) {
    const key = k + "|" + worldKey(ctx);
    let list = castleLists.get(key);
    if (list) return list;
    list = [];
    for (let j = k - 1; j > k - 1 - Math.ceil(CASTLE_LIFE / SLOT); j--) {
        const c = castleOf(j, ctx);
        if (c && c.builtAt + CASTLE_LIFE > timeOf(k, ctx)) list.push(c);
    }
    return remember(castleLists, key, list, 64);
}

// Those he walks round in slot k: the ones he minds, until a wave has had them.
function keepClear(k, ctx) {
    return castlesBefore(k, ctx).filter(c => !c.careless && (c.waveAt === null || c.waveAt > timeOf(k, ctx)))
        .map(c => ({ u: c.at.u, v: c.at.v, ru: CASTLE_ROOM.ru, rv: CASTLE_ROOM.rv }));
}

// His way from one spot to the next in slot k.
function wayIn(k, from, to, ctx) { return route(from, to, keepClear(k, ctx)); }

// The first moment in slot m his feet come down on castle c (or -1), from where he is every
// quarter second (stateAt: where he goes doesn't depend on what he treads on). Remembered.
const treads = new Map();
function treadIn(c, m, ctx) {
    const key = c.j + "|" + m + "|" + worldKey(ctx);
    let at = treads.get(key);
    if (at !== undefined) return at;
    at = -1;
    const me = ctx.me ?? 0;
    for (let t = Math.max(timeOf(m, ctx), c.from); t < timeOf(m + 1, ctx); t += 0.25) {
        const s = stateAt(t, ctx);
        if (s.ref !== me || s.clip === "swim" || s.behind || (s.lift || 0) > 0.5 || s.climb !== undefined) continue;
        if (Math.hypot((s.u - c.at.u) / CASTLE_FOOT.u, (s.v - c.at.v) / CASTLE_FOOT.v) < 1) { at = t; break; }
    }
    return remember(treads, key, at, 2048);
}

// The castles about in slot k, each with what becomes of it: { at, builtAt, waveAt, trodAt,
// crumbled, gone } (epoch seconds: when a wave takes it, or null; when he treads on it, or
// null, perhaps later in the slot, as the looks go by their own clock; when it would have
// crumbled away; when it is gone, one way or another). Remembered.
const castleFates = new Map();
export function castlesAt(t, ctx = {}) {
    const k = slotAt(t, ctx), key = k + "|" + worldKey(ctx);
    let list = castleFates.get(key);
    if (list) return list;
    list = [];
    const crates = crateLandings(ctx).filter(l => l.kind === "castle");
    for (const c of castlesBefore(k, ctx)) {
        const end = Math.min(c.waveAt ?? Infinity, c.builtAt + CASTLE_LIFE);
        let trodAt = null;
        for (let m = c.j + 1; c.careless && m <= k && timeOf(m, ctx) < end && trodAt === null; m++) {
            const at = treadIn(c, m, ctx);
            if (at >= 0 && at < end) trodAt = at;
        }
        // (Or a crate of supplies comes down on it, which flattens it as his feet would.)
        for (const l of crates)
            if (l.at.u === c.at.u && l.at.v === c.at.v && l.landAt < end && l.landAt < timeOf(k + 1, ctx) && (trodAt === null || l.landAt < trodAt)) trodAt = l.landAt;
        const gone = Math.min(trodAt !== null ? trodAt + CASTLE_RUIN : Infinity, c.waveAt !== null ? c.waveAt + CASTLE_WASHED : Infinity,
                              c.builtAt + CASTLE_LIFE);
        if (gone > timeOf(k, ctx)) list.push({ at: c.at, builtAt: c.builtAt, waveAt: c.waveAt, trodAt, crumbled: c.builtAt + CASTLE_LIFE, gone, careless: c.careless });
    }
    return remember(castleFates, key, list, 32);
}

// ---- supplies from the sky: where they come down, and the mark they leave ----------------------
// (How long a crate a plane drops is coming down.)
const DROP_FALL = 14;
// The castles a crate asked for at t might come down on: those he minds (so none he has
// trodden flat), built and standing a while yet. (From his plans alone, not from where he is:
// where the crate lands decides where he goes.)
function standingCastles(t, ctx) {
    return castlesBefore(slotAt(t, ctx), ctx)
        .filter(c => !c.careless && c.from <= t && (c.waveAt === null || c.waveAt > t + 60) && c.builtAt + CASTLE_LIFE - 1260 > t);
}

// The crates of supplies asked for from the desktop that have come down (or will, in what is
// known of the pokes): where, when and how (Pokes.crateFall). Remembered.
const landingLists = new Map();
function crateLandings(ctx) {
    const pokes = scheduledPokes(ctx).filter(q => q.kind === "crate");
    if (!pokes.length) return pokes;
    const key = worldKey(ctx);
    let list = landingLists.get(key);
    if (list) return list;
    list = [];
    for (const P of pokes) {
        const earlier = Object.assign({}, ctx, { pokes: scheduledPokes(ctx).filter(q => q.t < P.t) });
        const fall = Pokes.crateFall(P, stateAt(P.t, earlier), standingCastles(P.t, ctx));
        if (!fall) continue;
        // (Unless something else has him then, a neighbour or pirates, and it never comes.)
        const drop = (stateAt(fall.landAt + 0.3, ctx).props || {}).drop;
        if (drop && drop.f >= 1) list.push(fall);
    }
    return remember(landingLists, key, list, 16);
}

// A crate landing leaves its mark in the sand: a square dent, the sand it threw out round it.
// It lies there until a wave washes it out, five minutes to three quarters of an hour on (far up
// the beach, where no wave comes, the wind smooths it away instead). The marks about in slot k,
// from the desktop's crates and those a passing plane drops: each { at, madeAt, washAt, wave
// (whether it is a wave that takes it), gone }. Remembered.
export const MARK_WASHED = 6, MARK_BLOWN = 240;
const markLists = new Map();
export function marksAt(t, ctx = {}) {
    const k = slotAt(t, ctx), key = k + "|" + worldKey(ctx);
    let list = markLists.get(key);
    if (list) return list;
    list = [];
    const add = (at, madeAt) => {
        const wave = at.v >= -0.1, washAt = madeAt + 300 + Math.floor(hash(madeAt * 0.0137 + 0.3) * 2400);
        const gone = washAt + (wave ? MARK_WASHED : MARK_BLOWN);
        if (madeAt < timeOf(k + 1, ctx) && gone > timeOf(k, ctx) && madeAt >= dayOne(ctx)) list.push({ at, madeAt, washAt, wave, gone });
    };
    for (const l of crateLandings(ctx)) add(l.at, l.landAt);
    for (let slot = Math.floor(timeOf(k, ctx) / PLANE_SLOT) - 3; slot <= Math.floor(timeOf(k + 1, ctx) / PLANE_SLOT); slot++) {
        const plane = clearOfArrival(planeOfSlot(slot), ctx);
        if (!plane || !dropsHere(plane, ctx)) continue;
        const landAt = plane.start + PLANE_FLIGHT / 2 + DROP_FALL;
        if (landAt >= timeOf(k + 1, ctx)) continue;
        // (Only one he went down to the beach for: a plane he doesn't heed drops nothing.)
        const drop = (stateAt(landAt + 0.3, ctx).props || {}).drop;
        if (drop && drop.f >= 1) add(dropAt(plane), landAt);
    }
    return remember(markLists, key, list, 32);
}

// Juggling three coconuts; now and then one comes down on his head.
function juggle(p, t) {
    const bonk = p.roll < 0.25;
    if (t < (bonk ? 14 : 22)) return still(p.spot, 0, "juggle", t, { props: { juggle: { t } } });
    if (bonk && t < 18) return still(p.spot, 0, "bonk", t - 14, { props: { coconut: "dropped" }, bubble: bubble("stars", t, 14.2, 17.5) });
    if (t < (bonk ? 20 : 24.5)) return still(p.spot, 0, bonk ? "shrug" : "celebrate", t - (bonk ? 18 : 22),
                                             { bubble: bonk ? null : bubble("heart", t, 22.2, 24.4) });
    return still(p.spot, 0, "idle", t);
}

// Morning exercise: jumping jacks, a good stretch.
function exercise(p, t) {
    if (t < 16) return still(p.spot, 0, "jacks", t);
    if (t < 27) return still(p.spot, 0, "stretch", t - 16);
    if (t < 29) return still(p.spot, 0, "celebrate", t - 27, { bubble: bubble("sun", t, 27, 29) });
    return still(p.spot, 0, "idle", t);
}

// A dance on the sand, humming: a routine of four moves (dances.mjs: his dice pick them, and
// `p.roll` the one he opens with), and a bow.
const DANCE = 4 * Dances.MOVE;
function humming(t) { return Math.floor(t / 6) % 2 === 0 ? bubble("music", t % 6, 0.5, 4) : null; }
function dance(p, t) {
    if (t < DANCE) return Object.assign(Dances.dancing(p.spot, t, p.k || 0, p.roll), { bubble: humming(t) });
    if (t < DANCE + 2.2) return still(p.spot, 0, "bow", t - DANCE, { bubble: bubble("heart", t - DANCE, 0.4, 2.2) });
    return still(p.spot, 0, "idle", t);
}

// Building: he works at the camp until the step is done (STEP_AT into the slot, whatever the
// walk took), then admires it.
function build(p, since, local) {
    if (local < Camp.STEP_AT)
        return still(p.spot, 0, "hit", since, { props: { held: "stone" } });
    const after = local - Camp.STEP_AT;
    if (after < 3) return still(p.spot, 0, "celebrate", after, { bubble: bubble("heart", after, 0, 2.5) });
    return still(p.spot, 0, "idle", local);
}

// Beachcombing: pick something up at the shore, carry it to the pile by the camp, drop it.
// After a storm it is one of the washed-up logs (`p.log`), lying there until he lifts it.
function comb(p, since) {
    // (Some days there is wet seaweed where he puts his foot: woes.mjs.)
    if (Woes.slips(p)) {
        if (since < Woes.SLIP_TAKES) return Woes.seaweedSlip(p, since);
        const on = combing(p, since - Woes.SLIP_TAKES);
        return Object.assign(on, { props: Object.assign({}, on.props, Woes.seaweedAt(p)) }, since < Woes.SLIP_TAKES + 20 ? { soaked: true } : {});
    }
    return combing(p, since);
}
function combing(p, since) {
    const item = p.log !== undefined ? "log" : "plank";
    const ground = p.log !== undefined ? { log: p.log } : {};
    if (since < 1.5)
        return still(p.spot, 0, "crouchFront", since, { props: since < 1 ? ground : { held: item }, bubble: bubble("exclaim", since, 1, 2.5) });
    const to = Camp.PILE_STAND, w = walkDuration(p.spot, to, SPEED);
    if (since < 1.5 + w)
        return Object.assign(walk(p.spot, to, 1.5, since, SPEED, 0, 0), { props: { held: item } });
    const after = since - 1.5 - w;
    if (after < 1.5) return still(to, 0, "crouchFront", after, { props: after < 1 ? { held: item } : { dropped: item } });
    return still(to, 0, "idle", after, { props: { dropped: item } });
}

// Launching the boat: he pushes it off the beach into the water, climbs in and sails away
// waving, until it springs a leak and goes down under him. He swims back, wades ashore and
// facepalms. `props.boat` says where the boat is (Camp.qml draws it); `sink` and `lift` (puppet
// units) put him in the water or up on its deck.
const DECK = 4, TREAD = 62;


function launch(p, t) {
    const site = Camp.BOAT_SITE, L = LAUNCH;
    const boatProps = (at, extra) => ({ boat: Object.assign({ at, built: 3, tilt: 0, sink: 0, afloat: at.v > 1 }, extra) });
    if (t < 4) {
        const f = ease(t / 4), boat = mix(site, L.afloat, f), him = { u: boat.u - 0.3, v: boat.v };
        const d = Math.hypot(L.afloat.u - site.u, L.afloat.v - site.v);
        return Object.assign(still(him, 90, "walk", 0, { props: boatProps(boat), sink: wading(him.v) }),
                             { walked: d * f, dirU: (L.afloat.u - site.u) / d, dirV: (L.afloat.v - site.v) / d });
    }
    const aboard = boat => ({ u: boat.u - 0.05, v: boat.v });
    if (t < 5.5) {
        const f = (t - 4) / 1.5, from = { u: L.afloat.u - 0.3, v: L.afloat.v };
        return still(mix(from, aboard(L.afloat), ease(f)), 90, "crouch", t - 4,
                     { props: boatProps(L.afloat), lift: DECK * f, sink: wading(L.afloat.v) * (1 - f) });
    }
    if (t < 20) {
        const f = ease((t - 5.5) / 14.5), boat = mix(L.afloat, L.out, f), tilt = 3 * Math.sin(t * 1.6);
        return still(aboard(boat), 0, "celebrate", t - 5.5,
                     { props: boatProps(boat, { tilt }), lift: DECK, bubble: bubble("heart", t, 6, 9.5) });
    }
    const him = aboard(L.out);
    if (t < 26) {
        const f = (t - 20) / 6;
        return still(him, 0, f < 0.35 ? "startle" : "swim", f < 0.35 ? t - 20 : t, {
            props: boatProps(L.out, { tilt: 18 * f, sink: 46 * f * f }),
            lift: DECK * (1 - Math.min(1, f * 2)), sink: TREAD * Math.min(1, f * 1.6), bubble: bubble("exclaim", t, 20, 22.5) });
    }
    if (t < 28) return still(him, 0, "swim", t, { sink: TREAD, bubble: bubble("sigh", t, 26, 28) });
    if (t < 41) {
        const f = ease((t - 28) / 13), at = mix(him, L.ashore, f);
        return still(at, 0, "swim", t, { sink: Math.max(wading(at.v), TREAD * Math.min(1, (at.v - 1) / 0.15)) });
    }
    const w = 2.5;
    if (t < 41 + w) return ashore(L.ashore, L.dry, 41, t);
    const after = t - 41 - w;
    if (after < 4) return still(L.dry, 0, "facepalm", after, { bubble: bubble("sigh", after, 0, 3) });
    return still(L.dry, 0, "idle", t);
}


// Under the palm in the rain, dreaming of sunshine (or out in it, catching rainwater);
// lightning makes him jump.
// Under his own roof (`p.bed`) he goes in and lies there, dry, dreaming of sunshine (`settled`:
// he is in there already); with no roof he is out in it (woes.mjs outInRain), wet through and
// crosser the longer it lasts.
function sheltering(bed, t, extra) {
    return still(bed.inside, SLEEP_HEADING, "sleep", t, Object.assign({ indoors: bed, lift: bed.lift || 0, hatOff: true, mood: "content" }, extra));
}
// (Put out at first; beside himself after twenty minutes of it.)
const FURY_AFTER = 1200;
function crossAt(t) {
    const from = rainingSince(t);
    return from === null ? 0.2 : Math.max(0.2, Math.min(1, 0.2 + 0.8 * (t - from) / FURY_AFTER));
}
function shelter(p, t, since, ctx, settled = false) {
    // (He jumps, and takes a moment to get over it: a strike in the last second and a half.)
    const startled = ctx.weather === false ? -1 : [0, 0.5, 1].find(back => lightningAt(t - back)) ?? -1;
    if (p.bed && !p.catchRain) {
        const takes = p.bed.takes / pace(ctx);
        if (!settled && since < takes) return gettingIn(sheltering(p.bed, t), since / takes, t);
        if (startled >= 0) return sheltering(p.bed, t, { mood: "surprised", bubble: { icon: "exclaim", age: 1 } });
        const cycle = t % 24;
        return sheltering(p.bed, t, { bubble: cycle > 8 && cycle < 11 ? { icon: "sun", age: cycle - 8 } : null });
    }
    if (startled >= 0) return still(p.spot, 0, "startle", startled, { bubble: { icon: "exclaim", age: 1 } });
    if (p.catchRain) return Pastimes.catchRain(p, since * pace(ctx));
    return Woes.outInRain(p.spot, t, crossAt(t));
}

// Idling: of the idle slots in which he faces us (in the others he looks out to sea), the
// share he sits one out in, and stands pondering in; how long after he has strolled to his
// spot he sits down, and how long before the slot ends he is up again.
const IDLE_SITS = 0.38, IDLE_PONDERS = 0.22, IDLE_SETTLE = 3, IDLE_RISE = 3.5;

// What he does in slot k when nothing interrupts.
export function baseAt(t, ctx = {}) {
    const k = slotAt(t, ctx);
    const local = t - timeOf(k, ctx);
    const p = plan(k, ctx), prev = plan(k - 1, ctx);
    const from = endSpot(prev);
    if (p.kind === "sleep") {
        // Asleep: lying where he sleeps, or indoors in his shelter (seen through its opening).
        // (A rainy night under his own roof: some nights one drip comes through it, on to his
        // nose; he shuffles along, and after a while so does the drip. woes.mjs.)
        const drips = p.bed && leaky(k, ctx) ? Woes.leak(t, Math.max(3, Math.min(14, p.bed.window.w / 2 - 4))) : null;
        const bed = drips ? Object.assign({}, p.bed, { lie: { x: p.bed.lie.x + drips.shift, y: p.bed.lie.y, scale: p.bed.lie.scale } }) : p.bed;
        const dripped = extra => drips ? Object.assign({}, extra, { props: { drip: { at: p.bed.lie.x + drips.at, on: drips.on } } },
                                                       drips.on ? { mood: "grumpy", bubble: null, hatOff: true } : {}) : extra;
        const asleep = extra => p.bed
            ? still(p.bed.inside, SLEEP_HEADING, "sleep", local, Object.assign({ indoors: bed, lift: p.bed.lift || 0 }, dripped(extra)))
            : still(p.spot, SLEEP_HEADING, "sleep", local, extra);
        // (In already, out of the rain: he just drops off.)
        if (prev.kind !== "sleep" && !(prev.kind === "shelter" && prev.bed && p.bed)) {
            const way = wayIn(k, from, p.spot, ctx), w = routeDuration(way, SPEED * pace(ctx));
            if (local < w) return walkRoute(way, timeOf(k, ctx), t, SPEED * pace(ctx), prev.rest ?? 0, 0);
            if (local < w + BED_STRETCH) return still(p.spot, 0, "stretch", local - w);
            const lying = local - w - BED_STRETCH;
            if (p.bed && lying < p.bed.takes) return gettingIn(asleep(), lying / p.bed.takes, t);
            if (!p.bed && lying < 1.5) return still(p.spot, SLEEP_HEADING, "crouch", lying);
        }
        // Now and then a dream instead of the z's.
        const dream = Math.floor(local / 30), d = local % 30;
        if (d > 18 && d < 23 && hash(k * 1.31 + dream * 0.7) < 0.3)
            return asleep({ bubble: { icon: DREAMS[Math.floor(hash(k * 2.7 + dream) * DREAMS.length)], age: d - 18 } });
        return asleep({ bubble: Math.floor(local / 4) % 3 === 0 ? { icon: "zzz", age: local % 4 } : null });
    }
    // Rain, and he is under his roof already (asleep there, or sheltering): he stays where he is.
    if (p.kind === "shelter" && p.bed && !p.catchRain && prev.bed && (prev.kind === "sleep" || (prev.kind === "shelter" && !prev.catchRain)))
        return shelter(p, t, local, ctx, true);
    let start = 0;
    // (And when it stops, out he comes.)
    if (prev.kind === "shelter" && prev.bed && !prev.catchRain) {
        const out = prev.bed.takes / pace(ctx);
        if (local < out) return gettingIn(sheltering(prev.bed, t), 1 - local / out, t, true);
        start = out;
    }
    if (prev.kind === "sleep") {
        // Up: out of his shelter, or up off the sand; and a good stretch.
        const up = (prev.bed ? prev.bed.takes : GET_UP) / pace(ctx);
        if (local < up)
            return prev.bed ? gettingIn(still(prev.bed.inside, SLEEP_HEADING, "sleep", local, { indoors: prev.bed, lift: prev.bed.lift || 0 }), 1 - local / up, t)
                            : still(from, SLEEP_HEADING, "crouch", local * pace(ctx));
        if (local < up + WAKE_STRETCH / pace(ctx)) {
            const a = (local - up) * pace(ctx);
            return still(from, 0, "stretch", a, { bubble: isNight(t, ctx) ? null : bubble("sun", a, 0.4, WAKE_STRETCH) });
        }
        start = up + WAKE_STRETCH / pace(ctx);
    }
    // Sitting on by the fire or under the stars from one slot to the next: he stays put.
    if ((p.kind === "fireside" || p.kind === "stargaze") && !p.light && prev.kind === p.kind && start === 0)
        return SCRIPTS[p.kind](p, 1.5 + local * pace(ctx), local);
    const stays = prev.kind === p.kind && Math.hypot(from.u - p.spot.u, from.v - p.spot.v) < 1e-6;
    // (With no time to lose, `urgent`, he runs.)
    const stride = SPEED * pace(ctx) * (p.urgent ? RUN : 1);
    const way = stays ? null : wayIn(k, from, p.spot, ctx), w = stays ? 0 : routeDuration(way, stride);
    const startHeading = prev.kind === "sleep" ? (prev.bed ? 0 : SLEEP_HEADING) : (prev.rest ?? 0);
    const endHeading = p.kind === "idle" || p.kind === "shelter" || p.kind === "siren" || p.kind === "quiet" ? (p.rest || 0) : 0;
    if (local < start + w) {
        const going = walkRoute(way, timeOf(k, ctx) + start, t, stride, startHeading, endHeading);
        // (What lies waiting for him where he is going: the seaweed he is about to tread on.)
        return p.kind === "comb" && Woes.slips(p) ? Object.assign(going, { props: Object.assign({}, going.props, Woes.seaweedAt(p)) }) : going;
    }
    const since = local - start - w;
    if (p.kind === "idle") {
        const c = since % 25;
        // Music playing on the computer (ctx.music): he dances instead of standing about.
        if (ctx.music) return Object.assign(Dances.dancing(p.spot, since * pace(ctx), dice(k, ctx)), { bubble: humming(since) });
        // A neighbour lost in fog (their screen unplugged): now and then he gazes that way.
        if (ctx.fog && Math.floor(since / 25) % 3 === 1)
            return still(p.spot, ctx.fog * 90, "lookOut", t, { bubble: c < 3.5 ? { icon: "question", age: c } : null });
        const wish = p.wish && c > 4 && c < 7.5 ? { icon: p.wish, age: c - 4 } : null;
        if (p.trip && !ctx.lowBattery) {
            const flat = Woes.beardTrip(p.spot, since * pace(ctx), dice(k, ctx));
            return flat || still(p.spot, 0, "idle", t * pace(ctx), { bubble: wish });
        }
        // With nothing to do he mostly stands about, or looks out to sea; but in some slots he
        // sits down on the sand for the length of it (up again before it ends), and in some he
        // stands a while stroking his chin over something.
        // The computer's battery running low: he is worn out too, and sits every idle slot out,
        // heavy-eyed, with a sigh now and then. (No z's: those are for sleeping, and he is
        // sitting up.)
        const worn = !!ctx.lowBattery, tired = worn ? { mood: "sleepy" } : {};
        const manner = hash(dice(k, ctx) * 8.83 + 0.6), down = since - IDLE_SETTLE, up = SLOT - local - IDLE_RISE;
        if ((worn || (p.rest === 0 && manner < IDLE_SITS)) && down + up >= 12) {
            // (Now and then what he sits down on is a crab: woes.mjs.)
            if (!worn && hash(dice(k, ctx) * 9.9 + 0.1) < Woes.NIPPED && down + up >= Woes.NIPPED_TAKES) {
                const nipped = down >= 0 ? Woes.satOnCrab(p.spot, down, dice(k, ctx)) : null;
                return nipped || still(p.spot, 0, "idle", t * pace(ctx), { bubble: wish });
            }
            if (down >= 0 && up > 0)
                return still(p.spot, 0, down < 1.5 || up < 1.5 ? "crouchFront" : "sit", down < 1.5 || up < 1.5 ? Math.min(down, up) : down,
                             Object.assign({ bubble: worn ? (c > 3 && c < 6.5 ? { icon: "sigh", age: c - 3 } : null) : wish }, tired));
        } else if (!worn && p.rest === 0 && manner < IDLE_SITS + IDLE_PONDERS && since > 6 && since < 17) {
            return still(p.spot, 0, "ponder", since - 6, { bubble: wish || bubble("question", since, 8, 11) });
        }
        if (worn) return still(p.spot, 0, "idle", t * pace(ctx), tired);
        return still(p.spot, p.rest, p.rest === 0 ? "idle" : "lookOut", t * pace(ctx), { bubble: wish });
    }
    if (p.kind === "shelter") return shelter(p, t, since, ctx);
    // Scripts run on their own clock, sped up or slowed down by his pace.
    return SCRIPTS[p.kind](p, since * pace(ctx), local);
}

// A passing plane or ship: hurry to the beach, signal while it passes, shrug, stroll back.
// He goes where he can see it, and keeps it in sight. It crosses the whole row of screens out
// over the sea behind the island (`event.x(t)`, 0 to 1 across them; `ctx.world` says where
// that is), so he runs to the end of the island it is coming from and looks out for it; as it
// comes level with the island he keeps abreast of it along the beach, a dash at a time,
// waving between dashes; and from the far end he waves after it until it is gone.

// How far along the beach he follows it (island units either side of the middle), in dashes
// of STRIDE; and how far to one side of him it must be for him to turn that way to wave (out
// behind the island, he waves with his back to us).
const ABREAST = 0.6, STRIDE = 0.3, ASIDE = 0.75;

// Where what passes is at t: how far along from the middle of his island, in island units.
// (Not knowing where the screens are, as if his island stood in the middle of one screen five
// units wide.)
function abeam(event, t, ctx) {
    const me = (ctx.islands || [])[ctx.me ?? 0], w = ctx.world;
    if (!event.x) return (event.dir || 1) * 9;
    if (!me || !w || !(w.width > 0)) return (event.x(t) - 0.5) * 5;
    return (w.left + event.x(t) * w.width - me.x) / (me.unit || 1);
}

// His place on the beach (at depth v) through its passing, as a function of the time: { at,
// dash }: where he is, and the dash he is in the middle of ({ from, to, t0 }) or null. He
// waits at the end it comes from; from when it is level with that end he moves a STRIDE each
// time it has gone one (as fast as he can run, if it goes faster than that: then it leaves
// him behind), to the other end, and stays there.
function shoreline(event, ctx, v) {
    const a = abeam(event, event.start, ctx), rate = abeam(event, event.start + 1, ctx) - a, dir = rate >= 0 ? 1 : -1;
    const speed = SPEED * RUN * pace(ctx), steps = Math.round(2 * ABREAST / STRIDE);
    const station = i => ({ u: dir * (-ABREAST + Math.max(0, Math.min(steps, i)) * STRIDE), v });
    const dash = walkDuration(station(0), station(1), speed);
    const level = Math.abs(rate) > 1e-9 ? event.start + (-ABREAST * dir - a) / rate : Infinity;
    const every = Math.abs(rate) > 1e-9 ? Math.max(STRIDE / Math.abs(rate), dash) : Infinity;
    return t => {
        if (!(t > level)) return { at: station(0), dash: null };
        const i = Math.floor((t - level) / every);
        if (i >= steps) return { at: station(steps), dash: null };
        const t0 = level + (i + 1) * every - dash;
        if (t < t0) return { at: station(i), dash: null };
        const w = walk(station(i), station(i + 1), t0, t, speed, dir * 90, dir * 90);
        return { at: { u: w.u, v: w.v }, dash: { from: station(i), to: station(i + 1), t0 } };
    };
}

// When he gets to the beach, setting off from `from` at t0: where his place there (`along`)
// has him by then. (The moment at which the walk to his place at that moment ends.)
function meet(from, t0, along, speed) {
    let lo = t0, hi = t0 + 40;
    for (let i = 0; i < 40; i++) {
        const mid = (lo + hi) / 2;
        if (t0 + walkDuration(from, along(mid).at, speed) > mid) lo = mid; else hi = mid;
    }
    return { t: hi, at: along(hi).at };
}

// Where his following of it leaves him as it goes (`until`).
function shoreSpot(event, ctx, v, until) { return shoreline(event, ctx, v)(until).at; }

function react(t, ctx, event, v, signalFrom, signalTo, tail, gear, late = 0, icon = "ship") {
    const rushStart = event.start - RUSH_LEAD + late, kit = gear ? gear(t) : {};
    const here = baseAt(rushStart, ctx);
    const along = shoreline(event, ctx, v), speed = SPEED * RUN * pace(ctx);
    // Out of whatever he was in first (sitting, the water...), then off down the beach.
    const leave = depart(here, rushStart, t);
    if (leave.state) return leave.state;
    const reached = meet(leave.from, leave.start, along, speed);
    // Which way it is from where he stands: off to one side, or out behind the island.
    const side = at => (abeam(event, t, ctx) - at.u >= 0 ? 90 : -90);
    if (t < reached.t)
        return Object.assign(walk(leave.from, reached.at, leave.start, t, speed, leave.from.heading || 0, side(reached.at)), { props: kit.drop ? { drop: kit.drop } : {} });
    const since = t - reached.t;
    if (t < signalTo) {
        const place = along(t);
        if (place.dash) return Object.assign(walk(place.dash.from, place.dash.to, place.dash.t0, t, speed, side(place.dash.from), side(place.dash.to)), { props: kit });
        // He spots it, then waves for all he is worth: SOS! (The ship's passengers take it for a
        // friendly wave: Scene's shipSays.)
        if (t < signalFrom) return still(place.at, side(place.at), "lookOut", since, { bubble: bubble(icon, since, 0, 2.5), props: kit });
        const c = (t - signalFrom) % 4, aside = Math.abs(abeam(event, t, ctx) - place.at.u) > ASIDE;
        return still(place.at, aside ? side(place.at) : 180, aside ? "hail" : "signal", since, { bubble: c < 3.2 ? { icon: "sos", age: c } : null, props: kit });
    }
    const end = along(signalTo).at;
    if (t < signalTo + SHRUG) return still(end, 0, "shrug", t - signalTo, { bubble: bubble("sigh", t - signalTo, 0, 1.6), props: kit.drop ? { drop: kit.drop } : {} });
    const backStart = signalTo + SHRUG, backEnd = event.end + tail;
    return rejoin(Object.assign({ heading: 0 }, end), baseAt(backEnd, ctx), backStart, t, backEnd, SPEED * pace(ctx));
}

// His routine: the slot's plan, interrupted by passing planes and ships.
// Plans he doesn't leave for a passing plane or ship: sleep, standing for a siren, quiet days,
// candles, lights and the Seder table; and being out swimming, in the hammock, sunbathing,
// minding the fire or in the middle of a game.
export const UNMOVED = ["sleep", "siren", "quiet", "candles", "menorah", "seder",
                 "swim", "hammock", "sunbathe", "cook", "chess", "signalFire", "swimFor", "lookout", "dig", "trim", "launch", "privy", "hatThief", "hatFetch", "rainCloud"];

// He only goes if he can walk back afterwards: not when by then his routine has him out in
// the water, round the back of the island, up in the hammock or lying down.
function reacts(t0, ctx, back) {
    const at = baseAt(t0, ctx);
    if (at.clip === "sleep") return false;
    // (Nor if anything he can't leave falls anywhere in it, not just where it starts.)
    for (let k = slotAt(t0, ctx); k <= slotAt(back, ctx); k++) if (UNMOVED.includes(plan(k, ctx).kind)) return false;
    const dest = baseAt(back, ctx);
    return !(dest.v > 1 || dest.sink > 0 || dest.behind || dest.lift > 0 || dest.clip === "sleep" || dest.clip === "swim");
}

// A plane that drops a crate: where it comes down (on the beach on the plane's side), and
// the crate (`f` 0 to 1 coming down under its parachute, then `open` 0 to 1) at t.
function dropAt(plane) { return { u: plane.dir * 0.3, v: 0.82 }; }
function dropProps(plane, t, open = 0) {
    const from = plane.start + PLANE_FLIGHT / 2;
    if (t < from) return {};
    return { drop: { at: dropAt(plane), f: Math.min(1, (t - from) / DROP_FALL), open, contents: plane.drop } };
}
// (A plane has one crate to drop: with an island on every screen, one of them gets it.)
function dropsHere(plane, ctx) {
    const n = (ctx.islands || []).length;
    return !!plane.drop && (n < 2 || Math.floor(hash(plane.start * 0.0113 + 0.7) * n) === (ctx.me ?? 0));
}
function tailOf(plane, ctx) { return dropsHere(plane, ctx) ? PLANE_TAIL + DROP_TAIL : PLANE_TAIL; }

// After the plane has gone he goes over to the crate, opens it, holds up what was inside, and
// carries it back with him.
const DROP_MOOD = { coconut: ["facepalm", "sigh"], flipflop: ["shrug", "question"], duck: ["celebrate", "heart"], book: ["celebrate", "heart"] };

function dropVisit(t, ctx, plane, beach) {
    const t0 = plane.end + SHRUG, at = dropAt(plane), stand = { u: at.u - plane.dir * 0.1, v: at.v - 0.04 };
    const there = walk(beach, stand, t0, t, SPEED * pace(ctx), 0, 0);
    if (t < t0 + there.duration) return Object.assign(there, { props: dropProps(plane, t), bubble: bubble("exclaim", t - t0, 0, 1.5) });
    const s = t - t0 - there.duration, gift = plane.drop, mood = DROP_MOOD[gift] || ["shrug", "question"];
    if (s < 2) return still(stand, 0, "crouchFront", s, { props: dropProps(plane, t, Math.min(1, s / 1.5)) });
    if (s < 6) return still(stand, 0, mood[0], s - 2, { props: Object.assign(dropProps(plane, t, 1), { held: gift }), bubble: bubble(mood[1], s, 2, 5.5) });
    const backStart = t0 + there.duration + 6, backEnd = plane.end + tailOf(plane, ctx);
    return rejoin(stand, baseAt(backEnd, ctx), backStart, t, backEnd, SPEED * pace(ctx), { held: gift });
}

// With neighbours about, not everyone looks up at the same moment, nor every time. How late
// he is to notice what passes (a ship, a freighter, a plane, starting at `start`), in seconds;
// or -1, when he is too taken up with his own affairs to notice at all (he still thinks of
// rescue for a moment: see routineAt). Alone on the sea he misses nothing, and nobody misses a
// crate of supplies coming down on his own island (`sure`).
const HEED_LATE = 7, HEED_MISSED = 0.3;
// How far down the beach he keeps watch: for a ship out at sea (behind the rocks and castles of
// the front beach), and further up for a plane overhead.
const SHORE_WATCH = 0.42, SKY_WATCH = 0.3;
function heed(start, ctx, sure = false) {
    if ((ctx.islands || []).length < 2) return 0;
    const r = start * 0.0271 + seed(ctx) * 3.7 + 0.4;
    if (!sure && hash(r) < HEED_MISSED) return -1;
    return HEED_LATE * hash(r * 1.9 + 0.6);
}

function routineAt(t, ctx) {
    const freighter = clearOfArrival(freighterWaveAt(t), ctx);
    const lateF = freighter ? heed(freighter.start, ctx) : -1, rushF = freighter ? freighter.start - RUSH_LEAD + lateF : 0;
    if (lateF >= 0 && t >= rushF && reacts(rushF, ctx, freighter.start + FREIGHTER_WAVE + FREIGHTER_TAIL))
        return react(t, ctx, { start: freighter.start, end: freighter.start + FREIGHTER_WAVE, dir: freighter.dir, x: tt => freighterX(freighter, tt) }, SHORE_WATCH,
                     freighter.start + 3, freighter.start + FREIGHTER_WAVE - 6, FREIGHTER_TAIL, () => ({ rag: true }), lateF);
    const ship = clearOfArrival(shipAt(t), ctx);
    const lateS = ship ? heed(ship.start, ctx) : -1, rushS = ship ? ship.start - RUSH_LEAD + lateS : 0;
    if (lateS >= 0 && t >= rushS && reacts(rushS, ctx, ship.end + SHIP_TAIL))
        return react(t, ctx, Object.assign({ x: tt => shipX(ship, tt) }, ship), SHORE_WATCH, ship.start + ship.duration * 0.2, ship.start + ship.duration * 0.8, SHIP_TAIL,
                     undefined, lateS);
    const plane = clearOfArrival(planeAt(t), ctx);
    const drops = !!plane && dropsHere(plane, ctx);
    const lateP = plane ? heed(plane.start, ctx, drops) : -1, rushP = plane ? plane.start - RUSH_LEAD + lateP : 0;
    // (Until he is back from it: a plane that drops its crate on a neighbour's island is about
    // for longer than he is.)
    if (lateP >= 0 && t >= rushP && t <= plane.end + tailOf(plane, ctx) && reacts(rushP, ctx, plane.end + tailOf(plane, ctx))) {
        plane.x = tt => planeX(plane, tt);
        if (!drops) return react(t, ctx, plane, SKY_WATCH, plane.start, plane.end, PLANE_TAIL, undefined, lateP, "plane");
        else if (t >= plane.end + SHRUG) return dropVisit(t, ctx, plane, shoreSpot(plane, ctx, SKY_WATCH, plane.end));
        else return react(t, ctx, plane, SKY_WATCH, plane.start, plane.end, tailOf(plane, ctx), tt => dropProps(plane, tt), lateP, "plane");
    }
    // One he can't run off to (out swimming, in the hammock, busy): he still notices it, and
    // thinks of rescue, for a moment partway through its passing.
    const base = baseAt(t, ctx), passing = plane || ship || (freighter && { start: freighter.start, end: freighter.start + FREIGHTER_WAVE });
    if (passing && !base.bubble && base.clip !== "sleep" && !base.away && !base.buried) {
        const at = passing.start + (passing.end - passing.start) * 0.3;
        if (t >= at && t < at + 3) base.bubble = bubble(plane ? "plane" : "ship", t - at, 0, 3);
    }
    return base;
}

// The camp at time t: progress (camp.mjs), the logs on the beach, the size of the pile of
// materials (combs finished since the last build step, which uses them up; at most 6), and the
// boat on the beach, if one is being built.
// Remembered per slot: it looks back over plans.
// One entry per island and slot: with an island on every screen, each screen asks for its own
// every frame, and a single entry would be recomputed every time.
const campCache = new Map();

export function campAt(t, ctx = {}) {
    if (!Number.isFinite(t)) t = 0;
    const k = slotAt(t, ctx);
    const progress = Camp.progressAt(t, ctx.arrival, lon(ctx), SLOT, seed(ctx), rest(ctx));
    const loot = Visitors.lastLoot(t, ctx);
    const key = [k, ctx.lat, ctx.lon, ctx.gagRate, ctx.weather, ctx.arrival, ctx.seed, loot, calendarKey(ctx), ctx.force,
                 (ctx.pokes || []).map(q => q.t + q.kind).join(",")].join("|");
    let entry = campCache.get(key);
    if (!entry) {
        let pile = 0;
        if (ctx.arrival > 0) {
            const times = Camp.stepTimes(ctx.arrival, lon(ctx), SLOT, seed(ctx), rest(ctx));
            let since = ctx.arrival;
            for (const st of times) if (st <= timeOf(k, ctx)) since = st;
            // Pirates take the lot.
            since = Math.max(since, loot);
            for (let j = k - 1; timeOf(j, ctx) >= since && pile < 6 && j > k - 1920; j--)
                if (plan(j, ctx).kind === "comb") pile++;
        }
        // Sandcastles built earlier, and what becomes of them (the one in progress is the
        // script's).
        entry = { value: pile, castles: castlesAt(t, ctx), marks: marksAt(t, ctx) };
        remember(campCache, key, entry, 16);
    }
    return Object.assign({}, progress, { pile: entry.value, logs: logsAt(t, ctx),
                                         friend: Camp.friendThere(t, ctx.arrival, lon(ctx), SLOT, seed(ctx), rest(ctx)) ? Camp.FRIEND : null,
                                         friendAsleep: isNight(t, ctx) && !isEvening(t, ctx),
                                         friendLift: (Oddities.saucerAt(t, lon(ctx), seed(ctx)) || { lift: 0 }).lift,
                                         boat: Camp.boatAt(t, ctx.arrival, lon(ctx), SLOT, seed(ctx), rest(ctx)),
                                         privy: Camp.privyStage(t, ctx.arrival, lon(ctx), SLOT, seed(ctx), rest(ctx)),
                                         hatUp: hatAwayAt(t, ctx),
                                         castles: entry.castles, marks: entry.marks });
}

// ---- neighbours (social.mjs) ------------------------------------------------------------------

// Where he is and what he is doing at t. `ref` is the island his (u, v) are measured on: his
// own, unless he is visiting a neighbour.
export function islanderAt(t, ctx = {}) {
    if (!Number.isFinite(t)) t = 0;
    const state = stateAt(t, ctx);
    // Treading on one of his sandcastles: "!" (whatever else was on his mind), then a sigh as he
    // walks on.
    if (state.ref === (ctx.me ?? 0))
        for (const c of castlesAt(t, ctx)) {
            const since = c.trodAt === null ? -1 : t - c.trodAt;
            if (since >= 0 && since < 1.4) state.bubble = { icon: "exclaim", age: since };
            else if (since >= 1.4 && since < 3.6 && !state.bubble) state.bubble = { icon: "sigh", age: since - 1.4 };
        }
    // A swimmer faces the way they swim (as it looks on screen, where going out or in is
    // foreshortened), and `swimSpeed` says whether they are crawling along or treading water.
    if (state.clip === "swim" && !state.away) {
        const before = stateAt(t - 0.3, ctx);
        const du = state.u - before.u, dv = (state.v - before.v) * 0.35;
        const speed = before.ref === state.ref ? Math.hypot(du, dv) / 0.3 : 0;
        state.swimSpeed = speed;
        if (speed > 0.02) state.heading = Math.atan2(du, dv) * 180 / Math.PI;
    }
    return state;
}

function stateAt(t, ctx) {
    const me = ctx.me ?? 0;
    // How they got here (Arrival), first of all, just after they arrive.
    let state = Arrival.arrivalAt(t, ctx, tt => routineAt(tt, ctx));
    let ev = state ? null : Social.eventAt(t, ctx, SLOT);
    // Mail and waves give way to his own visitors (pirates, a rescue, a delivery), rather than
    // haul him out of hiding or off the boat.
    if (ev && ev.kind !== "visit" && visitorsDuring(ev, ctx)) ev = null;
    if (ev) state = ev.kind === "visit" ? visitState(t, ctx, ev) : (ev.kind === "mail" ? mailState(t, ctx, ev) : waveState(t, ctx, ev));
    if (!state) {
        // Pirates (he hides) or, very rarely, a rescue (he goes, and comes back).
        const routine = tt => routineAt(tt, ctx);
        const raid = Visitors.raidAt(t, ctx), rescue = raid ? null : Visitors.rescueAt(t, ctx);
        const delivery = raid || rescue ? null : Visitors.deliveryAt(t, ctx);
        state = (raid && Visitors.hideFromPirates(raid, ctx, routine)) || (rescue && Visitors.rescued(rescue, ctx, routine))
            || (delivery && Visitors.delivered(delivery, ctx, routine));
        // Something asked for from the desktop's menu: a wave, a bottle, supplies.
        // A poke takes him from wherever earlier pokes left him, and back to that.
        const pokes = scheduledPokes(ctx), poke = state ? null : Pokes.pokeAt(t, Object.assign({}, ctx, { pokes }));
        if (!state && poke) {
            const earlier = Object.assign({}, ctx, { pokes: pokes.filter(q => q.t < poke.t) });
            state = Pokes.poked(poke, ctx, tt => stateAt(tt, earlier), t, { castles: standingCastles(poke.t, ctx) });
        }
        // A splash from the sea, on him as he lies asleep.
        const splash = state ? null : splashAt(t, ctx);
        if (splash) state = splashed(splash, ctx, t);
        if (!state) state = routineAt(t, ctx);
    }
    const burn = Math.max(state.burn || 0, burnAfter(t, ctx));
    if (burn > 0) state.burn = burn;
    // Out in the rain he gets wet (not under his roof, nor in his outhouse); asleep in it, he is
    // none too pleased.
    if (ctx.weather !== false && !state.indoors && !state.away && rainAt(t) > 0.3) {
        state.soaked = true;
        if (state.clip === "sleep" && !state.mood) state.mood = "grumpy";
    }
    // How angry he is, when he is (a fist shaken, or words for it): the looks redden his face
    // by it. What made him so may say; else his dice do.
    if (state.anger === undefined && (state.clip === "fist" || (state.bubble && state.bubble.icon === "grawlix")))
        state.anger = angerOf(slotAt(t, ctx), ctx);
    const home = state.ref === undefined || state.ref === me;
    // (Green about the gills for a while after a coconut that had turned.)
    const green = Math.max(state.queasy || 0, queasyAfter(t, ctx));
    if (green > 0 && home) state.queasy = green;
    // (His hat up the palm, where a gull left it: bareheaded until he has fetched it.)
    if (home && hatAwayAt(t, ctx)) state.bareheaded = true;
    // The evening's campfire burns on his island whatever he is up to (his props draw it).
    const fire = home && !state.away ? campfireAt(t, ctx) : null;
    if (fire && !(state.props && (state.props.cook || state.props.campfire)))
        state.props = Object.assign({}, state.props, { campfire: fire });
    // How long his beard and hair have grown (camp.mjs; a trim in progress says itself).
    if (!state.groom) {
        const g = Camp.growthAt(t, ctx.arrival, lon(ctx), SLOT, seed(ctx), rest(ctx));
        state.groom = { beard: g, hair: g };
    }
    return state.ref === undefined ? Object.assign(state, { ref: me }) : state;
}

// Ships, rowboats and crew visiting this island at t (Visitors), for the looks.
export function visitorsAt(t, ctx = {}) { return Visitors.visitorsAt(t, ctx); }

// The liner, whale or plane of the story of how they got here (Arrival), for the looks.
export function arrivalSceneAt(t, ctx = {}) { return Arrival.arrivalScene(t, ctx); }

// ---- a splash from the sea -----------------------------------------------------------------------
// Now and then, while he lies asleep out on the sand (a siesta, sunbathing, or his night's sleep
// while he has no roof to sleep under) or sits watching the stars, a wave breaking on the beach
// in front of him throws a splash of water up the sand and over him. It wakes him with a start:
// he sits up spluttering (or jumps to his feet), shakes a fist at the sea, sighs, and settles
// down again (if that is still what he would be doing), wet through. `props.spray` is the
// water for the looks to draw: thrown from `from` on the shore, `f` of the way to him (0 to
// 1), and then `burst` (0 to 1), breaking over him (`lying`, or sitting).
const SPLASH_FLY = 1.3, SPLASH_LENGTH = 13;
const splashes = new Map();

// The splash that comes in slot k, if one does: { t (when it lands on him), at, heading }.
function splashIn(k, ctx) {
    const key = [k, ctx.lat, ctx.lon, ctx.gagRate, ctx.weather, ctx.arrival, ctx.pace, ctx.seed, calendarKey(ctx), ctx.force].join("|");
    let S = splashes.get(key);
    if (S !== undefined) return S;
    S = null;
    const p = plan(k, ctx), r = dice(k, ctx);
    // (A nap in two or three; a night out on the sand, one in two; an evening under the stars,
    // one in five.)
    const chance = p.kind === "sleep" && !p.bed ? 0.002 : p.kind === "siesta" || p.kind === "sunbathe" ? 0.4 : p.kind === "stargaze" ? 0.03 : 0;
    if (chance && timeOf(k, ctx) >= dayOne(ctx) && hash(r * 9.17 + 0.3) < chance) {
        const t = timeOf(k, ctx) + 16 + 26 * hash(r * 4.41 + 0.7);
        const resting = x => {
            const s = routineAt(x, ctx);
            return (s.clip === "sleep" || (s.clip === "sit" && p.kind === "stargaze")) && !s.indoors && !((s.lift || 0) > 0) && s.v <= 1 ? s : null;
        };
        const here = resting(t - SPLASH_FLY - 0.3) && resting(t);
        if (here) S = { t, at: { u: here.u, v: here.v }, heading: here.heading || 0, lying: here.clip === "sleep" };
    }
    return remember(splashes, key, S, 256);
}

function splashAt(t, ctx) {
    const k = slotAt(t, ctx);
    for (const j of [k, k - 1]) {
        const S = splashIn(j, ctx);
        if (S && t >= S.t - SPLASH_FLY && t < S.t + SPLASH_LENGTH) return S;
    }
    return null;
}

function splashed(S, ctx, t) {
    const s = t - S.t, base = routineAt(t, ctx), end = S.t + SPLASH_LENGTH;
    const from = { u: Math.max(-0.85, Math.min(0.85, S.at.u)), v: 1.02 };
    // (Still asleep as it flies.)
    if (s < 0) return Object.assign(base, { props: Object.assign({}, base.props, { spray: { from, f: 1 + s / SPLASH_FLY, lying: S.lying } }) });
    // (Soaked: the looks wet him as the sea does. And as sunburnt as he was.)
    const wet = extra => Object.assign({ soaked: true }, base.burn ? { burn: base.burn } : {}, extra);
    if (s < 1.2) return still(S.at, S.lying ? S.heading : 0, S.lying ? "crouch" : "startle", S.lying ? 1.5 - 1.25 * s : s,
                              wet({ bubble: bubble("exclaim", s, 0, 1.2), props: { spray: { from, f: 1, burst: s / 1.2, lying: S.lying } } }));
    if (s < 3.8) return still(S.at, 0, "fist", s - 1.2, wet({ bubble: bubble("grawlix", s, 1.5, 3.8) }));
    if (s < 5.8) return still(S.at, 0, "shrug", s - 3.8, wet({ bubble: bubble("sigh", s, 4, 5.6) }));
    return Object.assign(rejoin(Object.assign({ heading: 0 }, S.at), routineAt(end, ctx), S.t + 5.8, t, end, SPEED * pace(ctx)), s < 8.5 ? wet({}) : {});
}

// A sunburn fades over the hour after he got it (Pastimes.sunbathe).
const burns = new Map();

function burnAfter(t, ctx) {
    const k = slotAt(t, ctx);
    const key = [k, ctx.lat, ctx.lon, ctx.gagRate, ctx.weather, ctx.arrival, ctx.pace, ctx.seed, calendarKey(ctx)].join("|");
    let since = burns.get(key);
    if (since === undefined) {
        since = null;
        for (let j = k - 1; j >= k - 40 && timeOf(j, ctx) >= dayOne(ctx); j--) if (plan(j, ctx).kind === "sunbathe") { since = timeOf(j + 1, ctx); break; }
        remember(burns, key, since, 64);
    }
    return since === null ? 0 : Math.max(0, 1 - (t - since) / 3600);
}

// When each poke plays. One that would run into something bigger (the arrival, a neighbour's
// wave, mail or visit, pirates, a rescue, a delivery) waits until it is over, rather than be cut
// off part way (he would jump from the one to the other); pokes put off together keep their
// spacing, so three quick waves are still three quick waves.
const pokePlans = new Map();

const visitorClashes = new Map();

function visitorsDuring(ev, ctx) {
    const key = [ev.kind, ev.start, ctx.me, ctx.arrival, ctx.gagRate, ctx.lat, ctx.lon, calendarKey(ctx), ctx.force].join("|");
    let clash = visitorClashes.get(key);
    if (clash === undefined) {
        clash = false;
        for (let x = ev.start; x <= ev.end && !clash; x += 5) clash = !!Visitors.busyAt(x, ctx);
        remember(visitorClashes, key, clash, 64);
    }
    return clash;
}

function bigEventAt(x, ctx) {
    const S = ctx.arrival > 0 ? Arrival.storyOf(ctx) : null;
    if (S && x >= S.start && x < S.back) return { start: S.start, end: S.back };
    const ev = Social.eventAt(x, ctx, SLOT);
    if (ev && (ev.kind === "visit" || !visitorsDuring(ev, ctx))) return { start: ev.start, end: ev.end };
    const k = slotAt(x, ctx);
    if (Camp.trimInSlot(k, ctx.arrival, lon(ctx), SLOT, seed(ctx), rest(ctx)) >= 0) return { start: timeOf(k, ctx), end: timeOf(k + 1, ctx) };
    return Visitors.busyAt(x, ctx);
}

function scheduledPokes(ctx) {
    const list = ctx.pokes || [];
    if (!list.length) return list;
    const key = [list.map(q => q.t + q.kind).join(","), ctx.me, ctx.arrival, ctx.pace, ctx.lat, ctx.lon, ctx.gagRate, ctx.weather, calendarKey(ctx),
                 ctx.force, ctx.fog, ctx.music, ctx.romance, (ctx.islands || []).map(i => i.x.toFixed(1) + ":" + i.unit.toFixed(3)).join(",")].join("|");
    let out = pokePlans.get(key);
    if (out) return out;
    // Every poke put off by the same event is put off by the same amount.
    const delays = new Map();
    out = list.map(q => {
        if (!(q.kind in Pokes.LENGTH)) return q;
        let at = q.t;
        for (let tries = 0; tries < 8; tries++) {
            let busy = null;
            for (let x = at; x <= at + Pokes.LENGTH[q.kind] + 2 && !busy; x += 4) busy = bigEventAt(x, ctx);
            if (!busy) break;
            if (!delays.has(busy.start)) delays.set(busy.start, Math.max(0, busy.end + 2 - at));
            at = Math.max(at + delays.get(busy.start), busy.end + 2);
        }
        return at === q.t ? q : { t: at, kind: q.kind };
    });
    return remember(pokePlans, key, out, 32);
}

function asIsland(ctx, i) { return Object.assign({}, ctx, { me: i, seed: i }); }

// Discovering the neighbour, and the daily wave: run to the facing beach, wave, stroll back.
// Mail for the neighbour: the sender walks to the beach facing them, writes a note, throws the
// bottle out towards their island and watches it go; two slots later the finder walks down to
// where it washed up, reads it, and is delighted. Each walks back to their day by the slot's end.
function mailState(t, ctx, ev) {
    const speed = SPEED * pace(ctx), sending = (ctx.me ?? 0) === ev.sender;
    const t0 = sending ? ev.start : ev.start + 2 * SLOT, t1 = t0 + SLOT;
    const to = routineAt(t1, ctx), leave = depart(routineAt(t0, ctx), t0, t);
    if (leave.state) return leave.state;
    const from = leave.from, beach = { u: ev.side * 0.82, v: 0.86 }, look = ev.side * 90;
    const there = leave.start - t0 + walkDuration(from, beach, speed), home = walkDuration(beach, to, speed) + getIn(to);
    const backAt = t1 - home - 0.5, s = t - t0;
    const held = { bottle: { state: "hand" } };
    if (t < t0 + there) return walk(from, beach, leave.start, t, speed, from.heading || 0, sending ? look : 0);
    if (t < backAt) {
        if (sending) {
            if (s < Social.MAIL_THROW - 6) return still(beach, look, "crouch", s, { props: held, bubble: bubble("letter", s, there + 1, there + 4) });
            const sea = { u: ev.side * 1.25, v: 1.3 };
            if (s < Social.MAIL_THROW - 5) return still(beach, look, "throw", s - (Social.MAIL_THROW - 6), { props: { bottle: { state: s < Social.MAIL_THROW - 5.5 ? "hand" : "flying", from: beach, to: sea, t: 0, side: ev.side } } });
            if (s < Social.MAIL_THROW) return still(beach, look, "throw", 1, { props: { bottle: { state: "flying", from: beach, to: sea, t: (s - (Social.MAIL_THROW - 5)) / 5, side: ev.side } } });
            return still(beach, look, s < Social.MAIL_THROW + 6 ? "lookOut" : "idle", s, { bubble: bubble("heart", s, Social.MAIL_THROW + 1, Social.MAIL_THROW + 4) });
        }
        if (s < Social.MAIL_FOUND - 1.5) return still(beach, 0, "point", s, { bubble: bubble("exclaim", s, there, there + 2.5) });
        if (s < Social.MAIL_FOUND + 0.5) return still(beach, 0, "crouchFront", s - (Social.MAIL_FOUND - 1.5));
        const r = s - Social.MAIL_FOUND - 0.5;
        if (r < 4) return still(beach, 0, "drink", r, { props: held, bubble: bubble("letter", r, 0.3, 3.8) });
        if (r < 7.5) return still(beach, 0, "celebrate", r - 4, { props: held, bubble: bubble("heart", r, 4, 7.5) });
        if (r < 12) return still(beach, look, "wave", r - 7.5, { props: held });
        return still(beach, 0, "idle", s, { props: held });
    }
    return rejoin(Object.assign({ heading: look }, beach), to, backAt, t, t1, speed, sending ? undefined : held);
}

function waveState(t, ctx, ev) {
    const speed = SPEED * pace(ctx), to = routineAt(ev.end, ctx), leave = depart(routineAt(ev.start, ctx), ev.start, t);
    if (leave.state) return leave.state;
    const from = leave.from, beach = { u: ev.side * 0.95, v: 0.82 };
    const there = leave.start - ev.start + walkDuration(from, beach, speed * RUN), home = walkDuration(beach, to, speed) + getIn(to);
    const backAt = ev.end - home - 0.5, look = ev.side * 90;
    if (t < ev.start + there) return walk(from, beach, leave.start, t, speed * RUN, from.heading || 0, look);
    const tau = t - ev.start - there;
    if (t < backAt) {
        if (ev.kind === "discover") {
            if (tau < 8) return still(beach, look, "lookOut", tau, { bubble: bubble("exclaim", tau, 2, 5) });
            if (t < backAt - 20) return still(beach, 0, "signal", tau, { bubble: bubble(Math.floor(tau / 9) % 2 ? "question" : "exclaim", tau % 9, 0, 3) });
            return still(beach, look, "lookOut", tau, { bubble: bubble("heart", t - (backAt - 20), 1, 4) });
        }
        if (tau < 20) return still(beach, 0, "signal", tau);
        return still(beach, look, "lookOut", tau);
    }
    return rejoin(Object.assign({ heading: look }, beach), to, backAt, t, ev.end, speed);
}

// A visit: the visitor wades in, swims across to the neighbour (or walks the bridge), they chat
// and sit together, and the visitor goes home; the host waits on the beach and waves. Both
// islanders work out the same plan, so they agree on every moment of it.
function visitPlan(ctx, ev) {
    const v = ev.visitor, h = v === ev.pair ? ev.pair + 1 : ev.pair;
    const vctx = asIsland(ctx, v), hctx = asIsland(ctx, h);
    const sv = h > v ? 1 : -1, sh = -sv;
    const speed = SPEED * pace(ctx);
    const P = {
        v, h, sv, sh, speed, romantic: ev.romantic, bridge: ev.bridge,
        startV: routineAt(ev.start, vctx), endV: routineAt(ev.end, vctx),
        startH: routineAt(ev.start, hctx), endH: routineAt(ev.end, hctx),
        e1: { u: sv * 1.02, v: Social.BEACH_V }, w1: { u: sv * 1.25, v: Social.WATER_V },
        w2: { u: sh * 1.25, v: Social.WATER_V }, e2: { u: sh * 1.02, v: Social.BEACH_V },
        guest: { u: sh * (ev.romantic ? 0.47 : 0.6), v: 0.55 }, host: { u: sh * 0.3, v: 0.55 },
    };
    const x1 = Social.toWorld(ctx, v, P.w1).x, x2 = Social.toWorld(ctx, h, P.w2).x;
    P.cross = Math.abs(x2 - x1) / (Social.CROSS_SPEED * ctx.islands[v].unit * pace(ctx));
    // Getting out of (and back into) what each was doing takes a moment too.
    const out = st => awkward(st) ? getIn(st) + walkDuration(footing(st), P.e1, speed) : walkDuration(st, P.e1, speed);
    P.go = [out(P.startV), 2.5, P.cross, 2.5, walkDuration(P.e2, P.guest, speed)];
    P.ret = [walkDuration(P.guest, P.e2, speed), 2.5, P.cross, 2.5, walkDuration(P.e1, P.endV, speed) + getIn(P.endV)];
    P.arrive = ev.start + P.go.reduce((a, b) => a + b, 0);
    P.leave = ev.end - P.ret.reduce((a, b) => a + b, 0) - 1;
    return P;
}

const visitPlans = new Map();

function planFor(ctx, ev) {
    const key = [ev.pair, ev.start, ctx.arrival, ctx.pace, ctx.lat, ctx.lon, ctx.gagRate, ctx.weather, calendarKey(ctx), ctx.force, ctx.fog, ctx.music,
                 ctx.islands.map(i => i.x.toFixed(1) + ":" + i.unit.toFixed(3)).join(",")].join("|");
    let P = visitPlans.get(key);
    if (!P) {
        if (visitPlans.size > 8) visitPlans.delete(visitPlans.keys().next().value);
        P = visitPlan(ctx, ev);
        visitPlans.set(key, P);
    }
    return P;
}

// The visitor between the two islands: swimming (or walking the bridge), measured on his island.
function crossing(ctx, P, from, to, t0, t, fromIsland, toIsland) {
    const f = Math.max(0, Math.min(1, (t - t0) / P.cross));
    const a = Social.toWorld(ctx, fromIsland, from), b = Social.toWorld(ctx, toIsland, to);
    const w = { x: a.x + (b.x - a.x) * f, v: a.v + (b.v - a.v) * f };
    const at = Social.fromWorld(ctx, P.v, w);
    const dir = Math.sign(b.x - a.x);
    if (P.bridge) {
        const d = Math.abs(b.x - a.x) / ctx.islands[P.v].unit;
        return Object.assign(still(at, dir * 90, "walk", 0), { walked: d * f, dirU: 1, dirV: 0, lift: 3, ref: P.v });
    }
    return Object.assign(still(at, 0, "swim", t), { sink: Math.min(62, wading(at.v) + 62 * Math.min(1, (t - t0) / 1.2)), ref: P.v });
}

function together(ctx, P, ev, t, isVisitor) {
    const spot = isVisitor ? P.guest : P.host, tau = t - P.arrive, span = P.leave - P.arrive;
    const ref = P.h, me = isVisitor ? P.v : P.h;
    const sitFrom = span * (P.romantic ? 0.25 : 0.45), sitTo = span * (P.romantic ? 0.95 : 0.85);
    if (tau >= sitFrom && tau < sitTo) {
        const s = tau - sitFrom;
        const clip = s < 1.5 || sitTo - tau < 1.5 ? "crouchFront" : "sit";
        const beat = Math.floor(s / 12), mine = (beat + (isVisitor ? 0 : 1)) % 2 === 0;
        const icon = P.romantic ? "heart" : (beat % 3 === 0 ? "sun" : "stars");
        return Object.assign(still(spot, 0, clip, clip === "sit" ? s : Math.min(s, sitTo - tau)),
                             { ref, bubble: mine && s > 3 ? bubble(icon, s % 12, 2, 5.5) : null });
    }
    const turn = Math.floor(tau / 5), speaking = (turn % 2 === 0) === isVisitor;
    const say = P.romantic && turn % 3 === 2 ? "heart" : Social.topic(turn + ev.start / 90 + ev.pair * 7);
    const clip = speaking ? ["point", "shrug", "idle", "celebrate"][Math.floor(hash(turn * 1.7 + me) * 4)] : "idle";
    return Object.assign(still(spot, 0, clip, tau % 5), { ref, bubble: speaking ? bubble(say, tau % 5, 0.3, 3.8) : null });
}

function visitState(t, ctx, ev) {
    const P = planFor(ctx, ev), me = ctx.me ?? 0, isVisitor = me === P.v;
    // Where there is a bridge he steps up onto it instead of wading in.
    const wade = (a, b, t0, tt, fromSwim) => {
        const w = fromSwim && !P.bridge ? ashore(a, b, t0, tt) : wadeIn(a, b, t0, tt);
        return P.bridge ? Object.assign(w, { sink: 0, lift: 3 * Math.max(0, Math.min(1, (w.v - Social.BEACH_V) / (Social.WATER_V - Social.BEACH_V))) }) : w;
    };
    if (t >= P.arrive && t < P.leave) return together(ctx, P, ev, t, isVisitor);
    if (isVisitor) {
        let t0 = ev.start;
        const [a, b, c, d, e] = t < P.leave ? P.go : P.ret;
        if (t < P.leave) {
            const leave = depart(P.startV, t0, t);
            if (leave.state) return leave.state;
            if (t < t0 + a) return walk(leave.from, P.e1, leave.start, t, P.speed, leave.from.heading || 0, P.sv * 90);
            t0 += a;
            if (t < t0 + b) return wade(P.e1, P.w1, t0, t);
            t0 += b;
            if (t < t0 + c) return crossing(ctx, P, P.w1, P.w2, t0, t, P.v, P.h);
            t0 += c;
            if (t < t0 + d) return Object.assign(wade(P.w2, P.e2, t0, t, true), { ref: P.h });
            t0 += d;
            return Object.assign(walk(P.e2, P.guest, t0, t, P.speed, P.sv * 90, 0), { ref: P.h });
        }
        t0 = P.leave;
        if (t < t0 + a) return Object.assign(walk(P.guest, P.e2, t0, t, P.speed, 0, P.sh * 90), { ref: P.h });
        t0 += a;
        if (t < t0 + b) return Object.assign(wade(P.e2, P.w2, t0, t), { ref: P.h });
        t0 += b;
        if (t < t0 + c) return crossing(ctx, P, P.w2, P.w1, t0, t, P.h, P.v);
        t0 += c;
        if (t < t0 + d) return wade(P.w1, P.e1, t0, t, true);
        t0 += d;
        return rejoin(Object.assign({ heading: P.sh * 90 }, P.e1), P.endV, t0, t, ev.end, P.speed);
    }
    const look = P.sh * 90, start = ev.start;
    const leave = depart(P.startH, start, t);
    if (leave.state) return leave.state;
    const there = leave.start - start + walkDuration(leave.from, P.host, P.speed), home = walkDuration(P.host, P.endH, P.speed) + getIn(P.endH);
    if (t < P.arrive) {
        if (t < start + there) return walk(leave.from, P.host, leave.start, t, P.speed, leave.from.heading || 0, look);
        if (t < P.arrive - 14) return still(P.host, look, "lookOut", t, { bubble: bubble("exclaim", t - start - there, 1, 3.5) });
        return still(P.host, 0, "signal", t - (P.arrive - 14));
    }
    // He waves them off until it is time to head back (sooner, if that is sooner).
    const backAt = ev.end - home - 0.5;
    if (t < Math.min(P.leave + 14, backAt)) return still(P.host, 0, "signal", t - P.leave, { bubble: bubble(P.romantic ? "heart" : "sigh", t - P.leave, 2, 5) });
    if (t < backAt) return still(P.host, look, "lookOut", t);
    return rejoin(Object.assign({ heading: look }, P.host), P.endH, backAt, t, ev.end, P.speed);
}
