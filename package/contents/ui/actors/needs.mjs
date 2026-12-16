// His needs, 0 (none) to 1 (pressing): hunger, thirst, tiredness, boredom and hope. They steer
// what he chooses to do (choreography.mjs `choose` multiplies each gag's weight by how well it
// meets them) and show in idle thought bubbles.
//
// Needs are worked out alongside his plans, slot by slot through each cached run of plans: a
// run starts from what the time of day suggests (hungry before meals, tired after lunch and
// late, hopeful in the morning) and each plan moves them (a fish eaten, a nap, a game, a rescue
// attempt that came to nothing). So they stay pure functions of the clock, like everything
// else, and every screen agrees.

const HOURS_PER_SLOT = 90 / 3600;
const MEALS = [7.5, 12.5, 18.5];

function clamp(x) { return Math.max(0, Math.min(1, x)); }
function bump(x, at, width) { return Math.max(0, 1 - Math.abs(x - at) / width); }

// What the time of day suggests, `hour` being solar time.
export function needsAt(hour) {
    const sinceMeal = Math.min(...MEALS.map(m => ((hour - m) % 24 + 24) % 24));
    return {
        hunger: clamp(sinceMeal / 6),
        thirst: clamp(0.25 + ((hour % 3) / 3) * 0.5),
        tired: clamp(0.15 + 0.55 * bump(hour, 14, 2.2) + 0.6 * Math.max(0, (hour - 17) / 5)),
        bored: 0.3,
        hope: clamp(hour < 11 ? 0.8 : 0.8 - (hour - 11) * 0.06),
    };
}

// How a plan leaves them: `outcome` is what came of it (a fish or a boot, an empty coconut).
const EASES = {
    fishing: o => o === "fish" || o === "bigFish" ? { hunger: -0.6, bored: -0.1 } : { bored: -0.1 },
    spear: o => o === "fish" ? { hunger: -0.6 } : { bored: -0.05 },
    coconut: o => o === "empty" ? { bored: -0.05 } : { thirst: -0.6, hunger: -0.2 },
    cook: o => (o === "stolen" ? {} : { hunger: -0.7 }),
    grill: () => ({ hunger: -0.6 }),
    shelter: o => o === "rain" ? { thirst: -0.8 } : {},
    siesta: () => ({ tired: -0.6 }),
    hammock: o => o === "snapped" ? { tired: -0.2, bored: -0.1 } : { tired: -0.45 },
    sunbathe: () => ({ tired: -0.3 }),
    sleep: () => ({ tired: -0.05 }),
    exercise: () => ({ tired: 0.08, bored: -0.2 }),
    swim: () => ({ tired: 0.1, bored: -0.3 }),
    juggle: () => ({ bored: -0.3 }), dance: () => ({ bored: -0.3 }), chess: () => ({ bored: -0.4 }),
    castle: () => ({ bored: -0.35 }), doodle: () => ({ bored: -0.3 }), crab: () => ({ bored: -0.3, tired: 0.05 }),
    read: () => ({ bored: -0.35 }), comb: () => ({ bored: -0.15 }), build: () => ({ bored: -0.2, tired: 0.08, hope: 0.1 }),
    // Rescue attempts: hope spent, and nothing came of it.
    sos: () => ({ hope: -0.35, bored: -0.1 }), bottle: () => ({ hope: -0.3, bored: -0.1 }),
    signalFire: () => ({ hope: -0.4 }), swimFor: () => ({ hope: -0.4, tired: 0.2 }),
    lookout: () => ({ hope: -0.2 }), dig: () => ({ hope: -0.25, tired: 0.12 }),
    launch: () => ({ hope: -0.5 }), boatBuild: () => ({ hope: 0.15, tired: 0.08 }),
    idle: () => ({ bored: 0.02 }),
    fireside: () => ({ bored: -0.2 }), fireDance: () => ({ bored: -0.3 }), stargaze: () => ({ bored: -0.15, hope: 0.05 }),
};

// The needs after slot k's plan, from those before it.
export function after(needs, kind, outcome, hour) {
    const base = needsAt(hour);
    const n = {
        hunger: needs.hunger + HOURS_PER_SLOT / 5,
        thirst: needs.thirst + HOURS_PER_SLOT / 3,
        tired: needs.tired + HOURS_PER_SLOT / 14,
        bored: needs.bored + 0.004,
        // Hope drifts back towards what the hour suggests.
        hope: needs.hope + (base.hope - needs.hope) * 0.02,
    };
    const change = EASES[kind] ? EASES[kind](outcome) : {};
    for (const key in change) n[key] += change[key];
    for (const key in n) n[key] = clamp(n[key]);
    return n;
}

// How much a gag appeals given the needs (a factor on its weight).
const MEETS = {
    hunger: ["fishing", "spear", "cook", "coconut"],
    thirst: ["coconut"],
    tired: ["siesta", "hammock", "sunbathe"],
    bored: ["juggle", "dance", "chess", "castle", "doodle", "crab", "swim", "exercise"],
    hope: ["lookout", "dig"],
};

export function appeal(kind, needs) {
    if (!needs) return 1;
    let f = 1;
    for (const need in MEETS) if (MEETS[need].includes(kind)) f *= 0.4 + 1.6 * needs[need];
    return f;
}

// What is on his mind when idle, if anything is pressing: a thought bubble's icon. (Not
// tiredness: z's are for sleeping, and a tired man naps rather than thinks about it.)
export function wish(needs) {
    if (!needs) return null;
    if (needs.hunger > 0.75) return "fish";
    if (needs.thirst > 0.8) return "coconut";
    if (needs.hope > 0.85) return "ship";
    return null;
}
