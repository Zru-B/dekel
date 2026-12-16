// Neighbours: with an island on every screen, each islander sooner or later finds the next one
// along. Everything is a pure function of the clock, the arrival date and where the islands are,
// so every screen agrees on where each islander is, including one swimming across the sea
// between two monitors.
//
// `ctx.islands` lists the islands left to right: { x, unit }, the island's centre across the
// whole row of monitors and the size of one island unit there (both in logical pixels).
// `ctx.me` is this islander's island. Island i and i + 1 are neighbours.
//
// The arc, in days from the first build morning (camp.mjs):
//   day 7       they spot each other: both run to their facing beach and wave like mad;
//   after that  they wave across once a day;
//   from day 9  every other day one visits the other (taking turns): wade in, swim across, chat,
//               sit together a while, swim home;
//   from day 27 they build a log bridge across, finished on day 30; visits then walk it;
//   romance     (a setting) from day 12 visits happen at sunset: hearts, and they sit together
//               watching the sun go down.
//   mail        every third day after they meet, one writes a note and throws it towards the
//               other in a bottle; it drifts across the sea between the screens and washes up
//               on the other's beach two slots later, where they find it and read it.

import { hash } from "../world/shapes.mjs";
import { dayZero, buildInSlot, boatInSlot, trimInSlot, restOf, beatOf } from "./camp.mjs";
import { sunTimes } from "../calendar/sun.mjs";
import { calendarAt } from "../calendar/holidays.mjs";
import { busyAt } from "./visitors.mjs";

export const MEET_DAY = 7;
export const VISIT_FROM = 9;
export const ROMANCE_FROM = 12;
export const BRIDGE_START = 27;
export const BRIDGE_DONE = 30;
export const BEACH_V = 0.9;
export const WATER_V = 1.13;
// How fast he crosses between islands, in island units a second.
export const CROSS_SPEED = 0.25;

function rested(ctx) { return restOf(ctx); }

function day(t, ctx) { return Math.floor((t - dayZero(ctx.arrival, ctx.lon ?? 35.22)) / 86400); }

function at(ctx, d, hour, slot) {
    const zero = dayZero(ctx.arrival, ctx.lon ?? 35.22);
    return Math.floor((zero + d * 86400 + hour * 3600) / slot) * slot;
}

// The pairs this islander belongs to: the neighbour on each side.
export function neighbours(ctx) {
    const n = (ctx.islands || []).length, me = ctx.me ?? 0, out = [];
    if (me > 0) out.push({ pair: me - 1, partner: me - 1, side: -1 });
    if (me < n - 1) out.push({ pair: me, partner: me + 1, side: 1 });
    return out;
}

// Does either of the pair have a build, a boat launch or a trim booked in these slots, or
// visitors of his own then (pirates, a rescue that takes him away, a delivery)? Then no visit.
// (Each in his own slots, camp.mjs beatOf: every one of them that the event touches. Visitors
// are looked for every half minute, shorter than any of their calls.)
function busy(ctx, left, start, slots, slot) {
    const lon = ctx.lon ?? 35.22, rest = rested(ctx);
    for (const s of [left, left + 1]) {
        const beat = beatOf(s, slot);
        for (let k = Math.floor((start - beat) / slot); k * slot + beat < start + slots * slot; k++)
            if (buildInSlot(k, ctx.arrival, lon, slot, s, rest) >= 0 || boatInSlot(k, ctx.arrival, lon, slot, s, rest)
                || trimInSlot(k, ctx.arrival, lon, slot, s, rest) >= 0) return true;
        const his = Object.assign({}, ctx, { me: s, seed: s });
        for (let t = start; t <= start + slots * slot; t += 30)
            if (busyAt(t, his)) return true;
    }
    return false;
}

// The neighbourly events of pair p (islands p and p + 1) on day d. Remembered: every frame asks.
const eventCache = new Map();

export function pairEvents(p, d, ctx, slot = 90) {
    const rest = rested(ctx), key = [p, d, slot, ctx.arrival, ctx.lat, ctx.lon, ctx.romance, rest ? rest.key : ""].join("|");
    let events = eventCache.get(key);
    if (!events) {
        if (eventCache.size > 32) eventCache.delete(eventCache.keys().next().value);
        events = computeEvents(p, d, ctx, slot);
        eventCache.set(key, events);
    }
    return events;
}

// Does the calendar let them have it? Nothing on a solemn day, and no visit over an evening's
// rites (Shabbat candles, a holiday's eve, Hanukkah lights, a bonfire).
function allowed(kind, start, slots, ctx, slot) {
    const cal = rested(ctx);
    if (!cal) return true;
    for (let t = start + slot / 2; t < start + slots * slot; t += slot) {
        const c = calendarAt(t, cal);
        if (c.solemn) return false;
        if (kind === "visit" && (c.candles || c.eve.length || (c.sinceSunset >= 0 && (c.hanukkah || c.days.includes("lagBaomer")))))
            return false;
    }
    return true;
}

function computeEvents(p, d, ctx, slot) {
    const out = [];
    if (d === MEET_DAY) out.push({ kind: "discover", start: at(ctx, d, 9.5 + 0.3 * p, slot), slots: 3 });
    if (d > MEET_DAY) out.push({ kind: "wave", start: at(ctx, d, 12.4 + 0.45 * p, slot), slots: 1 });
    if (d > MEET_DAY && (d + p) % 3 === 0) {
        const start = at(ctx, d, 11.9 + 0.3 * p, slot);
        if (!busy(ctx, p, start, 3, slot)) out.push({ kind: "mail", start, slots: 3, sender: Math.floor(d / 3) % 2 === 0 ? p : p + 1 });
    }
    if (d >= VISIT_FROM && (d + p) % 2 === 1) {
        const romantic = !!ctx.romance && d >= ROMANCE_FROM;
        let start, slots;
        if (romantic) {
            const sun = sunTimes((dayZero(ctx.arrival, ctx.lon ?? 35.22) + (d + 0.5) * 86400) * 1000, ctx.lat ?? 31.78, ctx.lon ?? 35.22);
            start = Math.floor((sun.set / 1000 - 8 * 60) / slot) * slot;
            slots = 9;
        } else {
            start = at(ctx, d, 15.2 + 0.35 * p, slot);
            slots = 7;
        }
        if (!busy(ctx, p, start, slots, slot)) {
            const visit = Math.floor((d - VISIT_FROM) / 2);
            out.push({ kind: "visit", start, slots, romantic, visitor: visit % 2 === 0 ? p : p + 1, bridge: d >= BRIDGE_DONE });
        }
    }
    return out.filter(e => e.kind === "discover" || allowed(e.kind, e.start, e.slots, ctx, slot))
              .map(e => Object.assign(e, { pair: p, end: e.start + e.slots * slot }));
}

// The event this islander is part of at t, with his partner and which way the partner lies.
export function eventAt(t, ctx, slot = 90) {
    if (!(ctx.arrival > 0) || (ctx.islands || []).length < 2) return null;
    const d = day(t, ctx);
    for (const nb of neighbours(ctx))
        for (const e of pairEvents(nb.pair, d, ctx, slot))
            if (t >= e.start && t < e.end) {
                // Mail keeps the sender busy for its first slot and the finder for its last.
                if (e.kind === "mail" && Math.floor((t - e.start) / slot) !== ((ctx.me ?? 0) === e.sender ? 0 : 2)) continue;
                return Object.assign({}, e, nb);
            }
    return null;
}

// Bottles on their way between neighbours at t, anywhere along the row: { x (across the whole
// row, logical pixels), v, phase: "sea" (drifting across) or "beached" (waiting to be found) }.
export const MAIL_THROW = 30, MAIL_FOUND = 30;

export function mailAt(t, ctx, slot = 90) {
    if (!(ctx.arrival > 0) || (ctx.islands || []).length < 2) return [];
    const out = [], d = day(t, ctx);
    for (let p = 0; p + 1 < ctx.islands.length; p++)
        for (const dd of [d - 1, d])
            for (const e of pairEvents(p, dd, ctx, slot)) {
                if (e.kind !== "mail") continue;
                const from = e.start + MAIL_THROW, land = e.start + 2 * slot, found = land + MAIL_FOUND;
                if (t < from || t >= found) continue;
                const toward = e.sender === p ? 1 : -1, finder = e.sender === p ? p + 1 : p;
                const a = toWorld(ctx, e.sender, { u: toward * 1.25, v: 1.3 }), b = toWorld(ctx, finder, { u: -toward * 0.95, v: 1.0 });
                if (t < land - 15) {
                    const f = (t - from) / (land - 15 - from), e2 = 0.5 - 0.5 * Math.cos(Math.PI * f);
                    out.push({ x: a.x + (b.x - a.x) * e2, v: 1.3 + 0.06 * Math.sin(f * 9), phase: "sea" });
                } else out.push({ x: b.x, v: b.v, phase: t < land ? "sea" : "beached" });
            }
    return out;
}

// How much of the bridge between island p and p + 1 stands (0 to 1): built from both ends over
// three days.
export function bridgeAt(t, ctx) {
    if (!(ctx.arrival > 0)) return 0;
    const days = (t - dayZero(ctx.arrival, ctx.lon ?? 35.22)) / 86400;
    return Math.max(0, Math.min(1, (days - BRIDGE_START) / (BRIDGE_DONE - BRIDGE_START)));
}

// ---- conversions between an island's frame and the world ------------------------------------

export function toWorld(ctx, i, p) {
    const isl = ctx.islands[i];
    return { x: isl.x + p.u * isl.unit, v: p.v };
}

export function fromWorld(ctx, i, w) {
    const isl = ctx.islands[i];
    return { u: (w.x - isl.x) / isl.unit, v: w.v };
}

// What the two of them "say" while chatting: wordless bubble icons, picked by the dice.
const TOPICS = ["coconut", "fish", "ship", "sun", "question", "letter", "exclaim", "stars"];

export function topic(seedNumber) {
    return TOPICS[Math.floor(hash(seedNumber * 3.17) * TOPICS.length)];
}
