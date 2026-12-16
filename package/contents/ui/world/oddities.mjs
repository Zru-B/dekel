// Rare things in the sky, each on its own clock like the rest of the world (spoilers:
// docs/SPOILERS.md).
//
// - A rainbow after some rain spells, by day, for a quarter of an hour: one foot comes down on
//   the island's beach (`side`), and that is where he digs.
// - Once in a long while, deep in the night, a visitor from somewhere else hovers over the
//   island, takes a good look at his coconut friend (or a coconut from the palm), and puts it
//   back.

import { hash } from "./shapes.mjs";
import { weatherOfSlot, WEATHER_SLOT, RAMP } from "./weather.mjs";

export const RAINBOW_LENGTH = 900;

export function rainbowAt(t) {
    const k = Math.floor(t / WEATHER_SLOT);
    for (const slot of [k - 1, k]) {
        const s = weatherOfSlot(slot);
        if (s.kind !== "rain" && s.kind !== "storm") continue;
        if (hash(slot * 3.71 + 0.4) > 0.65) continue;
        const start = s.end + RAMP, age = t - start;
        if (age < 0 || age > RAINBOW_LENGTH) continue;
        const f = Math.min(1, age / 90, (RAINBOW_LENGTH - age) / 300);
        return { start, f, side: hash(slot * 5.3) < 0.5 ? -1 : 1 };
    }
    return null;
}

// The night visitor: about one night in forty (each island its own), between half past one and
// half past three by the sun, for under a minute.
export const VISIT_LENGTH = 48;

export function saucerAt(t, lon = 35.22, seed = 0) {
    const offset = lon / 15 * 3600;
    const night = Math.floor((t + offset - 43200) / 86400), key = night * 7.31 + seed * 3.3;
    if (hash(key) > 0.025) return null;
    const start = night * 86400 + 43200 - offset + (13.5 + 2 * hash(key * 1.9)) * 3600, s = t - start;
    if (s < 0 || s > VISIT_LENGTH) return null;
    // Comes in, hovers with its beam on, lifts the thing up, sets it down, and is off.
    const phase = s < 8 ? "in" : (s < 36 ? "hover" : "out");
    const lift = s < 12 ? 0 : (s < 20 ? (s - 12) / 8 : (s < 26 ? 1 : (s < 34 ? 1 - (s - 26) / 8 : 0)));
    return { s, phase, f: phase === "in" ? s / 8 : (phase === "out" ? (s - 36) / 12 : 1), beam: s > 9 && s < 35, lift };
}
