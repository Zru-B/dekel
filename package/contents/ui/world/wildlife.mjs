// Life around the island, each on its own schedule (pure functions of the clock, like
// events.mjs, so every monitor agrees): gulls crossing the sky and now and then one landing on
// the beach, a pod of dolphins leaping far out, a whale spouting on the horizon, the tide, and
// nights when the surf glows with plankton.
//
// Sky positions are world fractions across the whole row of monitors (x) and fractions of the
// screen height (y); sea positions are (u across in island units, d from just off the beach,
// 0, to the horizon, 1), as for drifting bottles; beach positions are island points (u, v).

import { hash } from "./shapes.mjs";

// ---- gulls --------------------------------------------------------------------------------------
// About every quarter of an hour two to four gulls fly across the sky, a loose line flapping
// and gliding. Each trails the one ahead by up to GULL_LAG of the world's width, so the flight
// goes on until the last of them is off the screen too.
export const GULL_SLOT = 900;
export const GULL_FLIGHT = 66;
const GULL_LAG = 0.11;

export function gullsOfSlot(k) {
    const start = k * GULL_SLOT + 30 + hash(k * 2.93) * (GULL_SLOT - GULL_FLIGHT - 60);
    return { start, end: start + GULL_FLIGHT, dir: hash(k * 6.1) < 0.5 ? 1 : -1, count: 2 + Math.floor(hash(k * 4.13) * 3),
             altitude: 0.1 + 0.18 * hash(k * 3.7), slot: k };
}

export function gullsAt(t) {
    const k = Math.floor(t / GULL_SLOT);
    for (const slot of [k - 1, k]) {
        const g = gullsOfSlot(slot);
        if (t < g.start || t > g.end) continue;
        const f = (t - g.start) / GULL_FLIGHT, birds = [];
        for (let i = 0; i < g.count; i++) {
            const lag = i * 0.03 + hash(slot * 7 + i) * 0.02;
            const x = g.dir > 0 ? -0.08 + (1.16 + GULL_LAG) * f - lag : 1.08 - (1.16 + GULL_LAG) * f + lag;
            birds.push({ x, y: g.altitude + 0.025 * Math.sin(i * 2.1) + 0.006 * Math.sin(t * 0.9 + i), dir: g.dir,
                         flap: hash(slot * 3 + i) * 6.28, glide: Math.sin(t * 0.7 + i * 1.7) > 0.3 });
        }
        return birds;
    }
    return [];
}

// A gull that lands on the beach: about every forty minutes (each island its own), at the
// waterline; it stands about, pecks, and flies off after a couple of minutes.
export const PERCH_SLOT = 2400;
const PERCH_STAY = 150;

export function perchingGull(t, seed = 0) {
    const k = Math.floor(t / PERCH_SLOT), key = k + seed * 31.7;
    if (hash(key * 1.91) > 0.55) return null;
    const start = k * PERCH_SLOT + 60 + hash(key * 2.37) * (PERCH_SLOT - PERCH_STAY - 200);
    const local = t - start;
    if (local < 0 || local > PERCH_STAY + 3) return null;
    const side = hash(key * 5.3) < 0.5 ? -1 : 1, at = { u: side * (0.2 + 0.5 * hash(key * 8.1)), v: 0.95 };
    if (local < 3) return { at, phase: "land", f: local / 3, dir: -side };
    // It wanders a few steps along the sand now and then, one every 25 s: how far it has gone
    // after `s` of them (none on landing, so it does not jump there).
    const wander = s => s <= 0 ? 0 : 0.04 * (Math.sin(s * 2.3 + key) - Math.sin(key));
    if (local < PERCH_STAY) {
        const step = Math.floor(local / 25), walked = Math.min(1, (local - step * 25) / 2);
        const from = wander(step - 1), to = wander(step);
        return { at: { u: at.u + from + (to - from) * walked, v: at.v }, phase: "stand", f: 1,
                 dir: to === from ? -side : to > from ? 1 : -1 };
    }
    // (It takes off from where its last step left it.)
    return { at: { u: at.u + wander(Math.floor((PERCH_STAY - 1) / 25)), v: at.v }, phase: "away", f: (local - PERCH_STAY) / 3, dir: side };
}

// ---- dolphins -----------------------------------------------------------------------------------
// About every half hour or so a pod of two or three passes far out, leaping in turn as it goes.
export const POD_SLOT = 2100;
const POD_PASS = 50;

export function dolphinsAt(t, seed = 0) {
    const k = Math.floor(t / POD_SLOT), key = k + seed * 13.1;
    if (hash(key * 3.31) > 0.6) return [];
    const start = k * POD_SLOT + 100 + hash(key * 4.7) * (POD_SLOT - POD_PASS - 200), local = t - start;
    if (local < 0 || local > POD_PASS) return [];
    const dir = hash(key * 2.2) < 0.5 ? 1 : -1, n = 2 + Math.floor(hash(key * 6.6) * 2), d = 0.55 + 0.25 * hash(key * 9.9);
    const out = [];
    for (let i = 0; i < n; i++) {
        const along = local / POD_PASS - i * 0.06, f = ((local + i * 0.7) / 2.2) % 1;
        // Up for a leap two times in three, under water in between; only whole leaps, so none
        // is cut off in mid-air as the pod comes or goes.
        if (Math.floor((local + i * 0.7) / 2.2) % 3 === 2) continue;
        if (local - f * 2.2 < 0 || local + (1 - f) * 2.2 > POD_PASS) continue;
        out.push({ u: dir * (-2.2 + 4.4 * along), d: d + i * 0.03, f, dir });
    }
    return out;
}

// ---- the whale -----------------------------------------------------------------------------------
// Every few hours (not always) a whale surfaces near the horizon: its back rolls up and over,
// with a spout of spray, twice.
export const WHALE_SLOT = 9600;
const WHALE_SHOW = 40;

export function whaleAt(t, seed = 0) {
    const k = Math.floor(t / WHALE_SLOT), key = k + seed * 5.9;
    if (hash(key * 7.7) > 0.5) return null;
    const start = k * WHALE_SLOT + 300 + hash(key * 1.3) * (WHALE_SLOT - WHALE_SHOW - 600), local = t - start;
    if (local < 0 || local > WHALE_SHOW) return null;
    // Off to one side, clear of the palm's crown, swimming further out to that side.
    const side = hash(key * 3.1) < 0.5 ? -1 : 1, dir = side;
    const u = side * (0.9 + 0.9 * hash(key * 2.6)) + dir * local * 0.004;
    const roll = (local % 20) / 20;
    return { u, d: 0.86, dir, roll, spout: roll > 0.15 && roll < 0.5 ? (roll - 0.15) / 0.35 : -1 };
}

// ---- the tide and the glow ------------------------------------------------------------------------
// The tide, -1 (low) to 1 (high), on the moon's half-day.
export function tideAt(t) {
    return Math.sin(2 * Math.PI * (t / 44712 + 0.3));
}

// Some nights (about one in three) the plankton glows blue in the surf and round anyone
// swimming: 0 or 1 for the night t falls in (nights counted from noon to noon by the sun at
// `lon`, so the glow never switches on or off in the middle of a night).
export function glowingNight(t, seed = 0, lon = 0) {
    const night = Math.floor((t + lon * 240 - 43200) / 86400);
    return hash(night * 3.17 + seed * 0.5) < 0.35 ? 1 : 0;
}
