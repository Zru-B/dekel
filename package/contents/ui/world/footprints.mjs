// Footprints in the sand: where his feet came down over the last few seconds, fading. They are
// worked out from his past positions (pure functions of the clock, so sampling the past is
// fine), at the moments his walk distance passes each step, so they match the animated feet.
//
// `sample(t)` gives { u, v, d } at time t, d being the distance walked in the current walk (in
// puppet units, restarting at each new walk), or null when he isn't walking on dry sand.
// `step` is the distance between steps. `cache` keeps samples between frames.

export const FADE = 14;
const DT = 0.2;
const MAX = 40;

export function footprints(cache, t, sample, step) {
    if (!cache.samples) cache.samples = new Map();
    const samples = cache.samples, first = Math.floor((t - FADE) / DT), last = Math.floor(t / DT);
    for (const key of samples.keys()) if (key < first) samples.delete(key);
    const at = i => {
        if (!samples.has(i)) samples.set(i, sample(i * DT));
        return samples.get(i);
    };
    const prints = [];
    let prev = at(first);
    for (let i = first + 1; i <= last + 1; i++) {
        const time = i > last ? t : i * DT, cur = i > last ? sample(t) : at(i);
        if (prev && cur && cur.d > prev.d) {
            const t0 = i > last ? last * DT : (i - 1) * DT;
            for (let m = Math.floor(prev.d / step) + 1; m * step <= cur.d; m++) {
                const f = (m * step - prev.d) / (cur.d - prev.d);
                const u = prev.u + (cur.u - prev.u) * f, v = prev.v + (cur.v - prev.v) * f;
                const du = cur.u - prev.u, dv = cur.v - prev.v, n = Math.hypot(du, dv) || 1;
                const side = m % 2 ? 1 : -1;
                prints.push({ u: u - dv / n * 0.022 * side, v: v + du / n * 0.022 * side,
                              age: t - (t0 + (time - t0) * f), foot: m % 2 });
            }
        }
        prev = cur;
    }
    return prints.filter(p => p.age >= 0 && p.age < FADE).slice(-MAX);
}
