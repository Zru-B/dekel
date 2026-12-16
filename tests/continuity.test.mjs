// Guards against "pops": him jumping from one place or pose to another between two frames,
// which happens wherever one script hands him to another (a slot ending, a visit or a poke
// taking over and giving him back) and the two disagree about where he is. Steps a busy day
// and a half on two islands, with desktop pokes sprinkled in and the calendar running (its `tz`
// is minutes east of UTC, as the wallpaper gives it; a zone name would leave it inert), at the
// slowest pace (where scripts come nearest to overrunning their slots).
import { test } from "node:test";
import assert from "node:assert/strict";
import { islanderAt } from "../package/contents/ui/actors/choreography.mjs";

const T0 = Date.parse("2026-09-19T03:00:00+03:00") / 1000;
const islands = [{ x: -1, unit: 1, gender: "man" }, { x: 0, unit: 1, gender: "woman" }, { x: 1, unit: 1, gender: "man" }];
const KINDS = ["mail", "crate"];

function pops(me) {
    const pokes = [];
    for (let i = 0, t = T0 + 1234; t < T0 + 2 * 86400; i++, t += 1700 + (i * 7919) % 2600) pokes.push({ t, kind: KINDS[i % KINDS.length] });
    const ctx = { lat: 31.78, lon: 35.22, arrival: T0 - 40 * 86400, pace: 0.75, gagRate: 0.9, islands, me, seed: me, pokes,
                  calendar: { tz: 180, sets: { jewish: true, israeli: true, christian: true, secular: true }, shabbat: true } };
    const found = [];
    let prev = null;
    for (let t = T0; t < T0 + 1.5 * 86400; t += 0.25) {
        const s = islanderAt(t, ctx);
        if (prev && !s.away && !prev.away && s.ref === prev.ref) {
            const d = Math.hypot(s.u - prev.u, s.v - prev.v);
            if (d > 0.25) found.push(`${new Date(t * 1000).toISOString()} ${prev.clip}->${s.clip} jumps ${d.toFixed(2)}`);
            if (s.climb !== undefined && prev.climb === undefined && s.climb > 0.2) found.push(`${new Date(t * 1000).toISOString()} appears up the palm`);
        }
        prev = s;
    }
    return found;
}

// (Every island: each islander keeps his own beat, so what takes him off and hands him back
// catches each at different points of what he is doing.)
for (const me of [0, 1, 2]) {
    test(`island ${me}: he never jumps between frames`, () => {
        assert.deepEqual(pops(me), []);
    });
}
