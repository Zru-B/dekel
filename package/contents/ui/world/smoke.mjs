// The volcano's smoke: where each of its puffs is at a moment, and how big. They rise one after
// another from the mouth, grow, drift off on the breeze and shrink away to nothing
// (shaders/smoke.frag draws them: it is given these, the same for every pixel, instead of
// working each puff's path out at every pixel of every frame).

// How many puffs are in the air at once; and the room for them in what the shader is given
// (three matrices of four columns).
export const PUFFS = 11;
export const SLOTS = 12;

function smoothstep(a, b, x) {
    const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
}

// Puff i at `time` (seconds; a puff lives fifteen): [x, y, r], its middle in pixels from the
// middle of the mouth (y down) and its radius, `unit` being the pixels in one h (landmarks.mjs).
// Its radius is 0 before it has left the mouth and once it has gone.
export function puff(i, time, unit) {
    const beat = time / 15 + i / PUFFS, age = beat - Math.floor(beat);
    const r = unit * (0.006 + 0.0098 * age) * smoothstep(0, 0.08, age) * (1 - smoothstep(0.68, 1, age));
    return [unit * (0.078 * age * age + 0.005 * Math.sin(age * 8 + i * 2.1)), unit * (0.004 - 0.102 * age), r];
}

// All of them, one after another ([x, y, r] each), the slots past the last left empty.
export function puffs(time, unit) {
    const out = [];
    for (let i = 0; i < SLOTS; i++) {
        const p = i < PUFFS ? puff(i, time, unit) : [0, 0, 0];
        out.push(p[0], p[1], p[2]);
    }
    return out;
}
