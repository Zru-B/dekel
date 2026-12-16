// Guards "Start over from day one": the world starts afresh with his arrival. Nothing from
// before it may be lying about when he walks into his first day (a sandcastle built "before",
// driftwood, a bottle or flotsam afloat, a sunburn), and no ship, freighter or plane may pass
// while the arrival story is told (one passing at the moment you start over must be gone).
import { test } from "node:test";
import assert from "node:assert/strict";
import { campAt, islanderAt, bottlesAt, arrivalWindow, clearOfArrival } from "../package/contents/ui/actors/choreography.mjs";
import { planeAt, shipAt, freighterAt } from "../package/contents/ui/world/events.mjs";

const BASE = Date.UTC(2026, 5, 1, 7) / 1000;

test("nothing from before day one is about when his first day starts", () => {
    for (let i = 0; i < 60; i++) {
        const arrival = BASE + i * 86400 * 1.37 + i * 3917;
        const ctx = { lat: 31.78, lon: 35.22, arrival, pace: 1, gagRate: 0.9, islands: [{ x: 0, unit: 1, gender: "man" }], me: 0, seed: 0 };
        const w = arrivalWindow(ctx);
        for (const t of [w.end + 1, w.end + 600]) {
            const camp = campAt(t, ctx);
            assert.ok(camp.castles.every(c => c.builtAt >= w.end), `a castle from before at ${i}`);
            assert.equal((camp.logs || []).length, 0, `driftwood at ${i}`);
        }
        assert.equal(bottlesAt(w.end + 1, ctx).length, 0, `something afloat at ${i}`);
        assert.ok(!islanderAt(w.end + 1, ctx).burn, `sunburnt at ${i}`);
    }
});

test("nothing passes by while the arrival story is told", () => {
    for (let i = 0; i < 200; i++) {
        const arrival = BASE + i * 7919.3;
        const ctx = { lat: 31.78, lon: 35.22, arrival };
        const w = arrivalWindow(ctx);
        for (let t = w.start; t < w.end; t += 5)
            for (const ev of [planeAt(t), shipAt(t), freighterAt(t)])
                assert.equal(clearOfArrival(ev, ctx), null, `traffic at ${i}, ${t - w.start}s in`);
    }
});
