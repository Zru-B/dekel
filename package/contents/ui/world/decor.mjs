// Holiday things on the island: where they stand (island coordinates, see choreography.mjs) and
// what they look like, as flat parts in puppet units like the shelter's (shelter.mjs): origin on
// the ground in the middle, y up negative, colour roles the looks map to their palette.
// Flames, glows, smoke and blinking lights are drawn live by the looks at the `flames` points.

import { SITE } from "../actors/camp.mjs";

// ---- where things are -------------------------------------------------------------------------
export const TABLE = { u: SITE.u - 0.34, v: SITE.v + 0.44 };
export const TABLE_SEAT = { u: TABLE.u + 0.17, v: TABLE.v - 0.03 };
// The hanukiah on its own stand, by the Shabbat table (Shabbat in Hanukkah).
export const HANUKIAH_STAND = { u: TABLE.u - 0.2, v: TABLE.v + 0.01 };
// (Between the outhouse at the island's end, actors/camp.mjs PRIVY, and his coconut friend's
// stump: clear of both. Its foot a little in front of the outhouse's, so that its roof's corner
// is seen in front of the outhouse's wall, not run into it.)
export const SUKKAH = { u: -0.54, v: -0.08 };
export const SUKKAH_SEAT = { u: SUKKAH.u, v: SUKKAH.v + 0.05 };
export const FLAG = { u: -0.36, v: -0.85 };
export const GRILL = { u: SITE.u + 0.06, v: SITE.v + 0.52 };
export const GRILL_SPOT = { u: GRILL.u - 0.14, v: GRILL.v - 0.06 };
export const BONFIRE = { u: 0.02, v: 0.52 };
export const BONFIRE_SEAT = { u: BONFIRE.u - 0.2, v: BONFIRE.v - 0.1 };
export const BASKET = { u: SITE.u - 0.62, v: SITE.v + 0.42 };
export const SEEDLING = { u: -0.78, v: 0.12 };
export const SEEDLING_SPOT = { u: SEEDLING.u + 0.14, v: SEEDLING.v - 0.06 };
export const STARGAZE = { u: 0.1, v: 0.35 };
export const SHORE = { u: -0.25, v: 0.92 };
export const EGGS = [{ u: -0.6, v: 0.45 }, { u: -0.15, v: 0.75 }, { u: 0.3, v: 0.2 }, { u: 0.7, v: 0.55 }, { u: -0.42, v: -0.1 }];

// ---- what they look like ------------------------------------------------------------------------
const fill = (role, d) => ({ fill: role, d });
const stroke = (role, width, d) => ({ stroke: role, width, d });
const rect = (x0, y0, x1, y1) => `M ${x0} ${y0} L ${x1} ${y0} L ${x1} ${y1} L ${x0} ${y1} Z`;
const circle = (x, y, r) => `M ${x - r} ${y} A ${r} ${r} 0 1 0 ${x + r} ${y} A ${r} ${r} 0 1 0 ${x - r} ${y} Z`;

const TABLE_PARTS = [
    fill("woodDark", rect(-17, -10, -14, 0)), fill("woodDark", rect(14, -10, 17, 0)),
    fill("wood", rect(-21, -14, 21, -10)),
];

// Each decoration: { parts, flames: [{ x, y }] in puppet units (where a flame burns when lit) }.
export function shabbatTable() {
    return {
        parts: [...TABLE_PARTS,
            fill("sandLit", "M -13 -14 Q -9 -18 -5 -14 Z"), fill("sandLit", "M -1 -14 Q 3 -18 7 -14 Z"),
            fill("candle", rect(-10, -26, -8, -15)), fill("candle", rect(2, -26, 4, -15)),
            fill("straw", "M 9 -14 Q 14 -20 19 -14 Z"), stroke("strawDark", 0.8, "M 11 -15.5 L 13 -17 M 14 -15.5 L 16 -17.5")],
        flames: [{ x: -9, y: -27 }, { x: 3, y: -27 }],
    };
}

// (On its own stand, a post on a foot, instead of the table.)
const STAND_PARTS = [fill("woodDark", rect(-1.5, -14, 1.5, 0)), fill("woodDark", rect(-6, -1.5, 6, 0))];

export function menorah(nights, onStand = false) {
    const parts = [...(onStand ? STAND_PARTS : TABLE_PARTS), fill("woodDark", rect(-19, -17, 19, -14))];
    const flames = [];
    for (let i = 0; i < 9; i++) {
        const x = -16 + i * 4, top = i === 4 ? -29 : -24;
        parts.push(fill("candle", rect(x - 0.9, top, x + 0.9, -17)));
        // The shamash (middle) always burns; the others from the right, one more each night.
        const light = i === 4 || (i > 4 ? 8 - i : 7 - i) < nights;
        if (light) flames.push({ x, y: top - 1 });
    }
    return { parts, flames };
}

export function sederTable() {
    return {
        parts: [...TABLE_PARTS,
            fill("straw", rect(-16, -17, -4, -14)), stroke("strawDark", 0.7, "M -14 -15.5 L -13 -15.5 M -10 -15.5 L -9 -15.5 M -7 -15.5 L -6 -15.5"),
            fill("wine", "M 2 -24 L 10 -24 L 8 -18 L 7 -18 L 7 -15.5 L 9 -14 L 3 -14 L 5 -15.5 L 5 -18 L 4 -18 Z"),
            fill("candle", rect(13, -24, 15, -14))],
        flames: [{ x: 14, y: -25 }],
    };
}

export function cake() {
    return {
        parts: [...TABLE_PARTS, fill("candle", rect(-10, -22, 10, -14)), fill("flag", rect(-10, -19, 10, -17.5)),
            fill("stripe", rect(-6, -27, -5, -22)), fill("stripe", rect(-0.5, -27, 0.5, -22)), fill("stripe", rect(5, -27, 6, -22))],
        flames: [{ x: -5.5, y: -28 }, { x: 0, y: -28 }, { x: 5.5, y: -28 }],
    };
}

export function carvedCoconut() {
    return {
        parts: [fill("woodDark", circle(0, -7.5, 7.5)), fill("shade", "M -4.5 -10 L -2 -10 L -3.2 -7.6 Z M 2 -10 L 4.5 -10 L 3.2 -7.6 Z M -4 -4.5 L 4 -4.5 L 2.5 -2.5 L -2.5 -2.5 Z")],
        // The glow shows through its eyes and grin in the evening.
        flames: [{ x: -3.2, y: -9 }, { x: 3.2, y: -9 }, { x: 0, y: -3.5 }],
    };
}

export function sukkah() {
    const parts = [
        fill("canvasDark", rect(-28, -54, 28, -4)),
        fill("wood", rect(-31, -60, -28, 0)), fill("wood", rect(28, -60, 31, 0)),
        fill("leaf", "M -38 -57 L 38 -57 L 32 -66 L -32 -66 Z"),
    ];
    for (let i = 0; i < 12; i++) parts.push(fill("leafDark", `M ${-36 + i * 6} -57 L ${-33 + i * 6} -51 L ${-30 + i * 6} -57 Z`));
    // Its hanging fruit, red and gold by turns.
    [-18, -4, 10, 22].forEach((x, i) => parts.push(fill(i % 2 ? "straw" : "flag", circle(x, -48, 2))));
    return { parts, flames: [] };
}

export function israelFlag() {
    return {
        parts: [stroke("woodDark", 2.5, "M 0 0 L 0 -92"),
            fill("white", rect(1, -91, 33, -70)), fill("flagBlue", rect(1, -89, 33, -87)), fill("flagBlue", rect(1, -74, 33, -72)),
            stroke("flagBlue", 1.1, "M 17 -85.5 L 20.6 -79 L 13.4 -79 Z M 17 -75.5 L 20.6 -82 L 13.4 -82 Z")],
        flames: [],
    };
}

export function grill() {
    return {
        parts: [stroke("steel", 1.5, "M -10 0 L -6 -10 M 10 0 L 6 -10"), fill("steel", rect(-13, -15, 13, -10)),
            stroke("shade", 0.8, "M -11 -15 L 11 -15"), fill("woodDark", "M -7 -17 Q -2 -20 4 -17 L 8 -19 L 8 -15 L 4 -16 Q -2 -14 -7 -17 Z")],
        // Smoke rises from here.
        flames: [{ x: 0, y: -18 }],
    };
}

export function bonfire() {
    return {
        parts: [stroke("woodDark", 3, "M -14 0 L 12 -8 M 14 0 L -12 -8 M -4 0 L 4 -10")],
        flames: [{ x: 0, y: -6 }],
    };
}

export function basket() {
    return {
        parts: [fill("straw", "M -12 -10 L 12 -10 L 9 0 L -9 0 Z"), stroke("strawDark", 0.8, "M -11 -6 L 11 -6 M -10 -3 L 10 -3"),
            fill("woodDark", circle(-5, -13, 4)), fill("woodDark", circle(4, -13, 4)), fill("wood", circle(0, -17, 3.6))],
        flames: [],
    };
}

// A palm seedling planted on Tu BiShvat, growing year by year (`growth` 0 to 1).
export function seedling(growth) {
    const h = 10 + 40 * growth, w = 6 + 14 * growth;
    return {
        parts: [stroke("trunk", 1.5 + 2 * growth, `M 0 0 Q 1 ${-h / 2} 2 ${-h}`),
            fill("leaf", `M 2 ${-h} Q ${2 - w} ${-h - 4} ${2 - w * 1.1} ${-h + 5} Q ${2 - w / 2} ${-h - 1} 2 ${-h} Z`),
            fill("leaf", `M 2 ${-h} Q ${2 + w} ${-h - 4} ${2 + w * 1.1} ${-h + 5} Q ${2 + w / 2} ${-h - 1} 2 ${-h} Z`),
            fill("leafDark", `M 2 ${-h} Q ${2 + w * 0.2} ${-h - w * 0.8} ${2 + w * 0.5} ${-h - w} Q ${2 + w * 0.1} ${-h - w * 0.3} 2 ${-h} Z`)],
        flames: [],
    };
}

export function egg(i) {
    return { parts: [fill("egg" + (i % 4), "M -3 -1 Q -3 -8 0 -8 Q 3 -8 3 -1 Q 3 1 0 1 Q -3 1 -3 -1 Z"),
                     stroke("white", 0.8, "M -2.6 -4 L 2.6 -4")], flames: [] };
}
