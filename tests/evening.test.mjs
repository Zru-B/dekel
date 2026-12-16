// Guards his evenings: up after dark until his bedtime (22:00 to 23:15 by his clock), the
// campfire lit by him as the evening's first thing and burning until he turns in, then embers
// and out; asleep after; rain puts the fire out for the night; and the evening never jumps.
import { test } from "node:test";
import assert from "node:assert/strict";
import { plan, islanderAt, campfireAt, isEvening, isNight, SLOT, SPEED, RUN } from "../package/contents/ui/actors/choreography.mjs";

const ctx = { lat: 31.78, lon: 35.22, weather: false, calendar: { tz: 120, sets: {}, shabbat: false } };
const at = iso => Date.parse(iso) / 1000;
const EVENING = ["fireside", "fireDance", "stargaze", "idle"];

test("dark early in winter, but up until bedtime, then asleep until dawn", () => {
    for (let d = 10; d <= 17; d++) {
        const day = `2026-11-${d}`;
        // Dark by 17:30; still up at 21:30; asleep from 23:20 until dawn.
        assert.ok(isNight(at(`${day}T17:30:00+02:00`), ctx));
        for (const hhmm of ["18:00", "19:30", "21:30"]) {
            const t = at(`${day}T${hhmm}:00+02:00`);
            assert.ok(isEvening(t, ctx), `${day} ${hhmm} is evening`);
            assert.ok(EVENING.includes(plan(Math.floor(t / SLOT), ctx).kind), `${day} ${hhmm}: ${plan(Math.floor(t / SLOT), ctx).kind}`);
        }
        for (const hhmm of ["23:20", "02:00", "05:00"]) {
            const t = at(`${day}T${hhmm}:00+02:00`) + (hhmm < "12" ? 86400 : 0);
            assert.equal(plan(Math.floor(t / SLOT), ctx).kind, "sleep", `${day} ${hhmm}`);
        }
    }
});

test("he lights the campfire himself, it burns all evening, and dies down after he turns in", () => {
    const from = Math.floor(at("2026-11-18T16:00:00+02:00") / SLOT), to = Math.floor(at("2026-11-19T02:00:00+02:00") / SLOT);
    const plans = [];
    for (let k = from; k < to; k++) plans.push([k, plan(k, ctx)]);
    const lighting = plans.find(([, p]) => p.kind === "fireside");
    assert.ok(lighting && lighting[1].light, "the evening's first fireside lights it");
    const lit = lighting[0] * SLOT;
    assert.equal(campfireAt(lit - 1, ctx), null, "no fire before he lights it");
    // While he crouches at it, the flames take.
    let first = null;
    for (let t = lit; t < lit + SLOT && !first; t += 0.5) if (campfireAt(t, ctx)) first = t;
    assert.ok(first, "lit within the slot");
    assert.equal(islanderAt(first, ctx).clip, "crouch");
    const bed = plans.find(([k, p]) => k > lighting[0] && p.kind === "sleep")[0] * SLOT;
    for (let t = first + 5; t < bed; t += 300) assert.equal(campfireAt(t, ctx).flame, 1);
    assert.ok(campfireAt(bed + 120, ctx).flame < 1, "dying down");
    assert.equal(campfireAt(bed + 900, ctx), null, "out");
    // He carries it in his props for the looks to draw, wherever he is.
    assert.ok(islanderAt(bed - 30, ctx).props.campfire);
});

test("the evening: no jumps from dusk to sleep", () => {
    const maxSpeed = Math.PI / 2 * SPEED * RUN / 1.25;
    const from = at("2026-11-20T16:30:00+02:00"), to = at("2026-11-21T00:30:00+02:00");
    let prev = islanderAt(from, ctx);
    for (let t = from + 0.25; t < to; t += 0.25) {
        const cur = islanderAt(t, ctx);
        assert.ok(Math.hypot(cur.u - prev.u, cur.v - prev.v) <= maxSpeed * 0.25 * 1.05 + 1e-9, `jump at ${new Date(t * 1000).toISOString()} (${prev.clip} -> ${cur.clip})`);
        prev = cur;
    }
});

test("rain puts the fire out for the night", () => {
    const wet = Object.assign({}, ctx, { weather: true });
    let doused = 0;
    for (let d = 0; d < 60 && !doused; d++) {
        const from = Math.floor((at("2026-11-01T17:00:00+02:00") + d * 86400) / SLOT);
        let lit = false, out = false;
        for (let k = from; k < from + 240; k++) {
            const p = plan(k, wet), fire = campfireAt((k + 0.5) * SLOT, wet);
            if (fire) { assert.ok(!out, "relit after the rain"); lit = true; }
            if (lit && !fire && p.kind === "shelter") out = true;
        }
        if (out) doused++;
    }
    assert.ok(doused > 0, "some evening's rain put it out");
});
