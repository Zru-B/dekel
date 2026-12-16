// Guards the sandcastles' fates: some trodden flat (only those he is careless with, and then
// with a "!"), some taken by a wave, the rest crumbling away; walking round the ones he minds
// keeps his feet off them; and a ruin or a wave only ever comes after the castle is built.
import { test } from "node:test";
import assert from "node:assert/strict";
import { castlesAt, islanderAt, SLOT } from "../package/contents/ui/actors/choreography.mjs";
import { route, walkRoute, routeDuration } from "../package/contents/ui/actors/moves.mjs";

const ctx = { lat: 31.78, lon: 35.22, arrival: Date.UTC(2026, 9, 20) / 1000, pace: 1.3, gagRate: 0.33, weather: true, seed: 0, me: 0,
              islands: [{ x: 0, unit: 1, gender: "man" }], calendar: { tz: 120, sets: { jewish: true, israeli: true, christian: true, secular: true }, shabbat: true } };

test("castles are trodden on, washed away or crumble, about a third each", () => {
    const t0 = Date.UTC(2026, 10, 1) / 1000, seen = new Map();
    for (let k = Math.floor(t0 / SLOT); k < Math.floor((t0 + 12 * 86400) / SLOT); k++)
        for (const c of castlesAt(k * SLOT + 1, ctx)) seen.set(c.builtAt, c);
    let trod = 0, washed = 0, crumbled = 0;
    for (const c of seen.values()) {
        if (c.trodAt !== null) {
            assert.ok(c.careless, "only the ones he is careless with");
            assert.ok(c.trodAt > c.builtAt && (c.waveAt === null || c.trodAt < c.waveAt));
            trod++;
            // The moment his foot comes down on it: "!".
            assert.equal(islanderAt(c.trodAt + 0.3, ctx).bubble?.icon, "exclaim");
        } else if (c.waveAt !== null) { assert.ok(c.waveAt > c.builtAt + 600); washed++; }
        else crumbled++;
    }
    const n = seen.size;
    assert.ok(n > 40, `${n} castles`);
    for (const [what, x] of [["trodden", trod], ["washed", washed], ["crumbled", crumbled]])
        assert.ok(x > n * 0.15 && x < n * 0.55, `${what}: ${x} of ${n}`);
});

test("walking round a castle keeps his feet off it, even going to somewhere close by", () => {
    const castle = { u: 0.2, v: 0.72, ru: 0.15, rv: 0.12 };
    const foot = s => Math.hypot((s.u - castle.u) / 0.09, (s.v - castle.v) / 0.07);
    for (const [from, to] of [[{ u: -0.4, v: 0.72 }, { u: 0.7, v: 0.72 }], [{ u: 0.2, v: 0.3 }, { u: 0.2, v: 0.98 }],
                              [{ u: -0.3, v: 0.5 }, { u: 0.31, v: 0.78 }], [{ u: 0.6, v: 0.95 }, { u: 0.12, v: 0.66 }]]) {
        const way = route(from, to, [castle]), d = routeDuration(way, 0.2);
        assert.ok(way.length === 3, "a corner beside it");
        for (let t = 0; t <= d; t += 0.05) assert.ok(foot(walkRoute(way, 0, t, 0.2, 0, 0)) >= 1, `on it at ${t.toFixed(2)}`);
    }
    // Nothing in the way: straight there.
    assert.equal(route({ u: -0.5, v: 0.2 }, { u: 0.5, v: 0.2 }, [castle]).length, 2);
});

// A slot planned for a castle can still go to a visit, a ship or a plane; the castle must not
// then stand on the sand all the same, built by nobody (about one in seventy would).
test("every castle on the sand is one he built", async () => {
    const C = await import("../package/contents/ui/actors/choreography.mjs");
    const start = Date.parse("2026-01-01T00:00:00Z") / 1000;
    const islands = [{ x: 960, unit: 330, gender: "man" }, { x: 2880, unit: 330, gender: "woman" }];
    let checked = 0;
    for (const me of [0, 1]) {
        const ctx = { lat: 31.78, lon: 35.22, gagRate: 0.33, weather: true, arrival: start - 30 * 86400, pace: C.PACE, islands, me, seed: me, romance: false,
            calendar: { tz: 120, sets: { jewish: true, israeli: true, christian: true, secular: true }, shabbat: true }, force: "", pokes: [],
            music: false, lowBattery: false, fog: 0, sky: 0, world: { left: 0, width: 3840 } };
        for (let k = C.slotAt(start, ctx); k < C.slotAt(start + 50 * 86400, ctx); k++) {
            if (C.plan(k, ctx).kind !== "castle") continue;
            if (!C.campAt(C.timeOf(k + 1, ctx) + 5, ctx).castles.some(c => c.builtAt === C.timeOf(k, ctx) + 60)) continue;
            let built = false;
            for (let s = 2; s < 90 && !built; s += 4) built = !!(C.islanderAt(C.timeOf(k, ctx) + s, ctx).props || {}).castle;
            assert.ok(built, `island ${me}: a castle at ${new Date(C.timeOf(k, ctx) * 1000).toISOString()} that he did not build`);
            checked++;
        }
    }
    assert.ok(checked > 40, `${checked} castles`);
});
