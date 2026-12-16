// What someone standing about does while the mouse rests on them. It is just this screen's
// show (each look lays it over the brain's state; the brain is left alone).
//
// First a greeting, a different one each time you come by (or each round, if you stay): a wave
// and a heart, a selfie with you, a bow, a little dance, juggling, shyness, puzzled pointing,
// showing off, or the offer of a coconut. Stay longer and he gets fed up: a fist, then
// something else (docs/SPOILERS.md), then he eyes you warily; and round again every CYCLE
// seconds. The looks draw the coconut thrown in [THROW_AT, THROW_AT + 1.1).

import { hash } from "../world/shapes.mjs";
import { bubble } from "./moves.mjs";

export const CYCLE = 16;
export const GREET = 7;
export const THROW_AT = 10.3;
export const GREETINGS = ["wave", "selfie", "bow", "dance", "juggle", "shy", "curious", "flex", "offer"];

// The greeting for the round starting at `start` (seconds), the same on every screen.
export function greetingOf(start) {
    return GREETINGS[Math.floor(hash(Math.floor(start) * 0.731 + 1.3) * GREETINGS.length)];
}

// The state laid over theirs `age` seconds into a hover that began at `since`; `toward` is the
// heading that faces the mouse (90 when it is to their right, -90 to their left).
export function hoverState(age, since, toward) {
    const round = Math.floor(age / CYCLE), a = age - round * CYCLE;
    const st = (clip, heading, time, extra = {}) => Object.assign({ clip, heading, clipTime: time, rate: 1, bubble: null }, extra);
    if (a < GREET) return greet(greetingOf(since + round * CYCLE), a, toward, st);
    if (a < 10) return st("fist", 0, a, { bubble: { icon: "grawlix", age: a - 7 } });
    if (a < 11.4) return st("throw", toward, Math.min(1, a - 10));
    if (a < 13.5) return st("bonk", 0, a - 11.4, { bubble: { icon: "stars", age: a - 11.4 } });
    return st("lookOut", toward, a);
}

function greet(kind, a, toward, st) {
    switch (kind) {
    case "selfie":
        // A selfie with you: he holds the phone up, flash!, flash!, and is thrilled.
        if (a < 1) return st("idle", 0, a, { bubble: bubble("exclaim", a, 0, 1) });
        return st("point", 0, a, { props: { held: "phone", flash: (a > 2.4 && a < 2.6) || (a > 4 && a < 4.2) }, bubble: bubble("heart", a, 4.6, 7) });
    case "bow":
        if (a < 2) return st("crouchFront", 0, a * 0.8);
        if (a < 4.5) return st("idle", 0, a, { bubble: bubble("heart", a, 2.2, 4.5) });
        return st("celebrate", 0, a - 4.5);
    case "dance":
        return st(a < 3.5 ? "twist" : "disco", 0, a, { bubble: bubble("music", a, 0.4, 3.5) || bubble("music", a, 4, 6.8) });
    case "juggle":
        if (a < 5.5) return st("juggle", 0, a, { props: { juggle: { t: a } } });
        return st("celebrate", 0, a - 5.5, { bubble: bubble("stars", a, 5.6, 7) });
    case "shy":
        // Bashful: he turns away, peeks back, and hides his face.
        if (a < 2.2) return st("lookOut", -toward, a, { bubble: bubble("heart", a, 0.3, 2.2) });
        if (a < 3.8) return st("idle", 0, a);
        return st("facepalm", 0, a - 3.8, { bubble: bubble("heart", a, 4, 6.5) });
    case "curious":
        // What's that? He points at it, puzzles, then it dawns on him, and he waves.
        if (a < 3) return st("point", toward, a, { bubble: bubble("question", a, 0.2, 2.8) });
        if (a < 4.2) return st("idle", 0, a, { bubble: bubble("exclaim", a, 3, 4.2) });
        return st("wave", 0, a - 4.2);
    case "flex":
        // Showing off: jumping jacks, then arms up, pleased with himself.
        if (a < 4.5) return st("jacks", 0, a);
        return st("holdUp", 0, a - 4.5, { bubble: bubble("stars", a, 4.6, 7) });
    case "offer":
        // He offers you a coconut (it's what he has).
        if (a < 1.5) return st("crouchFront", 0, a);
        return st("holdUp", 0, a - 1.5, { props: { held: "coconut" }, bubble: bubble("coconut", a, 1.8, 4.5) || bubble("heart", a, 5, 7) });
    }
    return st("wave", 0, a, { bubble: bubble("heart", a, 0, 3) });
}

// Asleep, the mouse is a fly. It buzzes about his face and lands on his nose; he twitches,
// swats at it (knocking his hat off his face), grumbles in his sleep, turns over and curls up;
// it comes back, he kicks and shakes a fist at it, still asleep, and settles down again under
// his hat. Round again every SLEEP_CYCLE seconds. Laid over the sleeping state: `poseAdd`
// moves joints on from the sleeping pose, `hatOff` shows his face, `props.fly` the fly.
export const SLEEP_CYCLE = 18;

export function sleepHoverState(age) {
    const a = age % SLEEP_CYCLE;
    const smooth = (x) => { const c = Math.max(0, Math.min(1, x)); return c * c * (3 - 2 * c); };
    const bell = (from, to) => a > from && a < to ? Math.sin(Math.PI * (a - from) / (to - from)) : 0;
    // Curled up from turning over (7.5 s) until settling back (15.5 s).
    const curl = smooth((a - 7.5) / 1.5) * (1 - smooth((a - 15.5) / 2));
    const add = {
        head: 9 * Math.sin(a * 23) * bell(2.6, 3.6) + 5 * Math.sin(a * 9) * bell(4.8, 7.2) + 6 * curl,
        rightShoulderSwing: 105 * bell(3.6, 4.8) + 115 * bell(13, 15.5) + 18 * curl,
        rightElbowBend: 35 * bell(3.6, 4.8) + 25 * Math.sin(a * 14) * bell(13, 15.5),
        leftHipSwing: 55 * curl,
        leftKneeBend: 95 * curl,
        rightKneeBend: -50 * bell(12, 13),
    };
    const flying = (a < 2.6) || (a >= 3.6 && a < 4.4) || (a >= 9 && a < 12) || (a >= 13 && a < 14);
    const landed = (a >= 2.6 && a < 3.6) || (a >= 12 && a < 13);
    const hatOff = a >= 4 && a < 17;
    const cross = (a >= 3.6 && a < 7.5) || (a >= 12 && a < 15.5);
    return {
        clip: "sleep", clipTime: age, rate: 1, poseAdd: add, hatOff, mood: cross ? "grumpy" : "asleep",
        props: flying || landed ? { fly: { t: age, landed } } : {},
        bubble: (a >= 4.8 && a < 7.5) ? { icon: "grawlix", age: a - 4.8 }
              : (a >= 13.2 && a < 15.5) ? { icon: "grawlix", age: a - 13.2 }
              : (a < 2.4) ? { icon: "zzz", age: a }
              : (a >= 9.5 && a < 11.8) ? { icon: "zzz", age: a - 9.5 } : null,
    };
}
