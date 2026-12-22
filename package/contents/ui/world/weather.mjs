// The weather, as a pure function of the clock like every other schedule. Time is cut into
// three-hour slots; each slot has one spell (or none) placed inside it, ramping in and out
// within the slot, so neighbouring slots never overlap and the weather changes smoothly.
//
// weatherAt(t) gives intensities from 0 to 1: `cover` (overcast, on top of the usual fair
// weather clouds), `rain`, `storm` (heavier rain, darkness, lightning) and `fog`, plus `wind`
// (-1 to 1, slanting the rain).

import { hash } from "./shapes.mjs";

export const WEATHER_SLOT = 10800;
export const RAMP = 600;

// Each kind's share of slots, and how long its spell lasts (seconds).
const KINDS = [
    { kind: "clear", share: 0.5, min: 0, max: 0 },
    { kind: "cloudy", share: 0.22, min: 4800, max: 8000 },
    { kind: "rain", share: 0.14, min: 1500, max: 3600 },
    { kind: "storm", share: 0.06, min: 1800, max: 3000 },
    { kind: "fog", share: 0.08, min: 3600, max: 7200 },
];

export function weatherOfSlot(k) {
    const r = hash(k * 5.17 + 0.3);
    let acc = 0, pick = KINDS[0];
    for (const kd of KINDS) {
        acc += kd.share;
        if (r < acc) { pick = kd; break; }
    }
    const duration = pick.min + (pick.max - pick.min) * hash(k * 2.31 + 0.7);
    // Room for the slow cover ramp (2 * RAMP) on both sides, inside the slot.
    const start = k * WEATHER_SLOT + 2 * RAMP + hash(k * 9.13 + 0.1) * (WEATHER_SLOT - duration - 4 * RAMP);
    return { slot: k, kind: pick.kind, start, end: start + duration, wind: 2 * hash(k * 6.61 + 0.5) - 1 };
}

function smooth(x) {
    const c = Math.max(0, Math.min(1, x));
    return c * c * (3 - 2 * c);
}

// 0 outside the spell, 1 inside it, easing over `ramp` seconds either side.
function inSpell(t, s, ramp) {
    if (s.end <= s.start) return 0;
    return smooth(Math.min((t - (s.start - ramp)) / ramp, (s.end + ramp - t) / ramp));
}

export const CALM = { kind: "clear", cover: 0, rain: 0, storm: 0, fog: 0, wind: 0 };

export function weatherAt(t) {
    const s = weatherOfSlot(Math.floor(t / WEATHER_SLOT));
    const near = inSpell(t, s, RAMP), wide = inSpell(t, s, 2 * RAMP);
    switch (s.kind) {
    case "cloudy": return { kind: s.kind, cover: 0.65 * wide, rain: 0, storm: 0, fog: 0, wind: s.wind * 0.3 };
    case "rain": return { kind: s.kind, cover: 0.8 * wide, rain: near, storm: 0, fog: 0, wind: s.wind * 0.5 };
    case "storm": return { kind: s.kind, cover: wide, rain: near, storm: near, fog: 0, wind: s.wind };
    case "fog": return { kind: s.kind, cover: 0.25 * wide, rain: 0, storm: 0, fog: wide, wind: 0 };
    }
    return CALM;
}

// How wet the ground is at t, 0 to 1: soaked while it rains, drying out over DRY seconds once it
// stops. (Asked to the minute: it looks back over that long.)
export const DRY = 1500;
export function groundWet(t) {
    let wet = 0;
    for (let back = 0; back <= DRY; back += 60) {
        const rain = weatherAt(t - back).rain;
        if (rain > 0) wet = Math.max(wet, Math.min(1, rain * 1.6) * (1 - back / DRY));
    }
    return wet;
}

// When the rain about at t set in in earnest (halfway up its spell's ramp), or null if there is
// none: how long anyone caught out in it has been out in it.
export function rainingSince(t) {
    const s = weatherOfSlot(Math.floor(t / WEATHER_SLOT));
    return (s.kind === "rain" || s.kind === "storm") && t > s.start - RAMP && t < s.end + RAMP ? s.start - RAMP / 2 : null;
}

// Lightning in a storm: at most one strike per six-second cell, about half the cells. A strike
// flickers (bright, dim, bright, fade) over half a second; `x` is where across the whole row of
// monitors the bolt comes down, `seed` shapes it.
const CELL = 6;

export function lightningAt(t) {
    const cell = Math.floor(t / CELL);
    if (hash(cell * 1.73 + 0.2) > 0.55) return null;
    const at = cell * CELL + hash(cell * 3.91 + 0.4) * (CELL - 1);
    const age = t - at;
    if (age < 0 || age > 0.6) return null;
    if (weatherAt(at).storm < 0.6) return null;
    const flash = age < 0.07 ? 1 : age < 0.14 ? 0.25 : age < 0.24 ? 0.8 : 0.8 * Math.exp(-(age - 0.24) * 9);
    return { flash, bolt: age < 0.3, x: 0.08 + 0.84 * hash(cell * 2.21 + 0.9), seed: cell };
}

// A forked bolt from the cloud base down to the sea, as an SVG path in a 0..1 box (x centred
// on 0.5), jagged by its seed.
export function boltPath(seed) {
    let x = 0.5, y = 0, d = "M 0.5 0";
    const branches = [];
    for (let i = 1; i <= 9; i++) {
        x += (hash(seed * 1.3 + i * 7.7) - 0.5) * 0.22;
        y = i / 9;
        d += ` L ${x.toFixed(3)} ${y.toFixed(3)}`;
        if (i === 3 || i === 6) branches.push({ x, y, dir: hash(seed + i) < 0.5 ? -1 : 1 });
    }
    for (const b of branches) {
        let bx = b.x, by = b.y;
        d += ` M ${bx.toFixed(3)} ${by.toFixed(3)}`;
        for (let j = 1; j <= 3; j++) {
            bx += b.dir * (0.05 + 0.06 * hash(seed * 2.1 + j + b.y * 10));
            by += 0.07;
            d += ` L ${bx.toFixed(3)} ${by.toFixed(3)}`;
        }
    }
    return d;
}

// The overcast deck: a band hanging from the top of the sky (from `top` above it, so a blur
// has cloud to spread), whose lower edge is a row of rounded billows of uneven size, as an
// SVG path `repeats` patterns wide. The pattern repeats every DECK_BUMPS billows, so a look
// scrolls the deck seamlessly by moving it modulo one pattern; `salt` varies the billows
// from one layer to the next.
export const DECK_BUMPS = 9;

export function deckPath(bump, depth, repeats, salt = 0, top = 0) {
    // Billows of uneven width (summing to one pattern's width, so it still repeats seamlessly)
    // and uneven depth: where neighbours meet (fairly high), and how far each hangs below.
    const widths = [];
    for (let k = 0; k < DECK_BUMPS; k++) widths.push(0.55 + 0.9 * hash(k * 7.31 + 2.9 + salt));
    const scale = DECK_BUMPS / widths.reduce((a, b) => a + b, 0);
    const xs = [0];
    for (let i = 0; i < DECK_BUMPS * repeats; i++) xs.push(xs[i] + widths[i % DECK_BUMPS] * scale * bump);
    const n = DECK_BUMPS * repeats;
    const edge = i => depth * (0.55 + 0.25 * hash((i % DECK_BUMPS) * 3.71 + 1.3 + salt));
    const sag = i => depth * (0.15 + 0.4 * hash((i % DECK_BUMPS) * 5.13 + 0.7 + salt)) * Math.sqrt(widths[i % DECK_BUMPS]);
    let d = `M 0 ${-top} L ${xs[n].toFixed(1)} ${-top} L ${xs[n].toFixed(1)} ${edge(n).toFixed(1)}`;
    for (let i = n - 1; i >= 0; i--) {
        // A billow as two quarter-rounds (rounder than one curve, which comes to a point).
        // (No deeper than about half as wide, or a narrow one hangs down like a drip.)
        const x0 = xs[i + 1], x1 = xs[i], w = x0 - x1, hang = Math.min(sag(i), 0.45 * w);
        const low = Math.max(edge(i), edge(i + 1)) + hang, mid = (x0 + x1) / 2;
        d += ` C ${(x0 - w * 0.02).toFixed(1)} ${(edge(i + 1) + hang * 0.7).toFixed(1)} ${(mid + w * 0.3).toFixed(1)} ${low.toFixed(1)} ${mid.toFixed(1)} ${low.toFixed(1)}`;
        d += ` C ${(mid - w * 0.3).toFixed(1)} ${low.toFixed(1)} ${(x1 + w * 0.02).toFixed(1)} ${(edge(i) + hang * 0.7).toFixed(1)} ${x1.toFixed(1)} ${edge(i).toFixed(1)}`;
    }
    return d + " Z";
}

// The one colour that, laid on `1 - (1 - a)(1 - b)` strong, does what colour `under` laid on `a`
// strong and then colour `over` laid on `b` strong do together ({ r, g, b } each, 0 to 1, or a
// "#rrggbb" string): for two washes over the whole picture drawn as one.
export function washOver(under, a, over, b) {
    const rgb = c => typeof c === "string" ? [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255) : [c.r, c.g, c.b];
    const u = rgb(under), o = rgb(over), both = 1 - (1 - a) * (1 - b);
    if (!(both > 0)) return "#000000";
    const hex = v => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, "0");
    return "#" + u.map((v, i) => hex((v * a * (1 - b) + o[i] * b) / both)).join("");
}

