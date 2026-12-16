// His boat, as flat vector parts in puppet units (he is about 106 tall), side-on with the bow
// to the right, origin at the waterline amidships, y up negative; colour roles as in
// shelter.mjs. Three steps: the plank hull, the mast and boom, the patched sail with a flag.

import { remembered } from "./steady.mjs";

const fill = (role, d) => ({ fill: role, d });
const stroke = (role, width, d) => ({ stroke: role, width, d });

const PARTS = [
    [1, fill("wood", "M -56 -20 L 58 -24 Q 52 2 30 7 L -38 7 Q -56 2 -56 -20 Z")],
    [1, stroke("woodDark", 1.5, "M -52 -9 Q 0 -7 54 -12 M -46 0 Q 0 2 46 -3")],
    [1, fill("woodDark", "M -58 -25 L 60 -29 L 60 -23 L -58 -19 Z")],
    [1, fill("woodDark", "M 58 -29 L 64 -33 L 62 -23 Z")],
    [2, fill("wood", "M -2.5 -98 L 2.5 -98 L 2.5 -24 L -2.5 -24 Z")],
    [2, stroke("woodDark", 3, "M -2 -38 L -44 -35")],
    [3, fill("canvas", "M 1 -95 L -43 -37 L 1 -38 Z")],
    [3, fill("stripe", "M -16 -58 L -6 -58 L -6 -48 L -16 -48 Z")],
    [3, stroke("canvasDark", 1, "M 1 -76 L -27 -56 M 1 -56 L -14 -44")],
    [3, stroke("woodDark", 1.5, "M 2 -98 L 2 -110")],
    [3, fill("flag", "M 2 -110 L 16 -106 L 2 -102 Z")],
];

// The parts standing after `built` of its three steps.
function boatPartsFresh(built) {
    return PARTS.filter(([s]) => s <= built).map(([, p]) => p);
}

// How deep the hull sits: the part below this (from the waterline) is under water.
export const DRAFT = 7;

// The same parts for the same arguments: a Repeater given an identical list keeps its
// delegates, so the camp isn't rebuilt every frame.
const boatPartsMade = new Map();
export function boatParts(...args) {
    return remembered(boatPartsMade, args, boatPartsFresh);
}
