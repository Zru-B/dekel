// Guards his beard and hair, and the fixed time of day. He must arrive clean-shaven and grow
// steadily; the scissors must come at the trim and nowhere else, the trim must shorten him
// snip by snip without a jump at either end, and the crab must leave with the scissors. A
// fixed sky must keep his days and nights to the sky shown, not the clock.
import { test } from "node:test";
import assert from "node:assert/strict";
import { growthAt, growthLook, trimTimes, trimInSlot, TRIMMED, TRIM_FIRST, TRIM_GAP, TRIM_SPREAD } from "../package/contents/ui/actors/camp.mjs";
import { islanderAt, plan, bottlesAt, isNight, SLOT } from "../package/contents/ui/actors/choreography.mjs";
import { sunPosition, skyMoment, MOMENTS } from "../package/contents/ui/calendar/sun.mjs";

const LON = 35.22, DAY = 86400;
const ARRIVAL = Date.UTC(2026, 3, 1, 7) / 1000;
const CTX = { lat: 31.78, lon: LON, arrival: ARRIVAL, pace: 1, gagRate: 0.33 };

test("he arrives clean-shaven and grows until the first scissors", () => {
    const first = trimTimes(ARRIVAL, LON, SLOT, 0, false, ARRIVAL + 200 * DAY)[0];
    assert.equal(growthAt(ARRIVAL, ARRIVAL, LON), 0);
    assert.equal(growthLook(0).fill, 0);
    let last = -1;
    for (let t = ARRIVAL; t < first + SLOT; t += 3 * 3600) {
        const g = growthAt(t, ARRIVAL, LON);
        assert.ok(g > last, `growth goes on at ${(t - ARRIVAL) / DAY} days`);
        last = g;
    }
    assert.ok(growthLook(last).beard > 0.8, "a long beard by the first scissors");
});

test("scissors come every so often, and each trim leaves him with a short beard", () => {
    const all = trimTimes(ARRIVAL, LON, SLOT, 0, false, ARRIVAL + 400 * DAY);
    assert.ok(all.length >= 6);
    const firstDay = (all[0] - ARRIVAL) / DAY;
    assert.ok(firstDay >= TRIM_FIRST - 1 && firstDay <= TRIM_FIRST + TRIM_SPREAD + 2, `first after ${firstDay} days`);
    for (let i = 1; i < all.length; i++) {
        const gap = (all[i] - all[i - 1]) / DAY;
        assert.ok(gap >= TRIM_GAP - 1 && gap <= TRIM_GAP + TRIM_SPREAD + 2, `gap ${gap}`);
        assert.ok(Math.abs(growthAt(all[i] + SLOT, ARRIVAL, LON) - TRIMMED) < 1e-6);
        assert.equal(trimInSlot(all[i] / SLOT, ARRIVAL, LON), all[i]);
        assert.equal(trimInSlot(all[i] / SLOT + 1, ARRIVAL, LON), -1);
    }
    const look = growthLook(TRIMMED);
    assert.deepEqual([look.fill, look.hair], [1, 0]);
    assert.ok(look.beard < 0.15, "trimmed short");
    // Neighbours keep their own schedules.
    assert.notDeepEqual(trimTimes(ARRIVAL, LON, SLOT, 1, false, ARRIVAL + 400 * DAY), all);
});

test("the trim: scissors in a bottle, snip by snip, and off they go with the crab", () => {
    const S = trimTimes(ARRIVAL, LON, SLOT, 0, false, ARRIVAL + 200 * DAY)[0];
    assert.equal(plan(S / SLOT, CTX).kind, "trim");
    // The bottle is out there before the slot, on the beach as it starts, his after.
    assert.equal(bottlesAt(S - 1200, CTX).some(b => b.phase === "sea"), true);
    assert.equal(bottlesAt(S + 5, CTX).some(b => b.phase === "beached"), true);
    assert.equal(bottlesAt(S + 35, CTX).length, 0);
    const G = growthAt(S, ARRIVAL, LON);
    let prev = islanderAt(S - 0.25, CTX).groom, crabHadThem = false;
    for (let t = S; t < S + SLOT + 30; t += 0.25) {
        const s = islanderAt(t, CTX), p = s.props || {};
        assert.ok(s.groom.beard <= prev.beard + 0.01 && s.groom.hair <= prev.hair + 0.01, `never longer at ${t - S}`);
        assert.ok(prev.beard - s.groom.beard < (G - TRIMMED) / 5, `no jump at ${t - S}`);
        if (p.scissors && p.scissors.carried) crabHadThem = true;
        if (t > S + 82) assert.ok(!p.scissors && p.held !== "scissors", "the scissors are gone by the end");
        prev = s.groom;
    }
    assert.ok(crabHadThem);
    assert.ok(Math.abs(prev.beard - TRIMMED) < 0.01 && Math.abs(prev.hair - TRIMMED) < 0.01);
});

test("a woman trims her hair only", () => {
    const ctx = Object.assign({}, CTX, { islands: [{ x: 0, unit: 1, gender: "woman" }] });
    const S = trimTimes(ARRIVAL, LON, SLOT, 0, false, ARRIVAL + 200 * DAY)[0];
    const clips = new Set();
    for (let t = S + 30; t < S + 62; t += 0.5) clips.add(islanderAt(t, ctx).clip);
    assert.ok(clips.has("snipHair") && !clips.has("snip"));
});

test("the fixed times of day fall in order through the day, and look like their names", () => {
    const [lat, lon] = [31.78, LON];
    for (const day of [Date.UTC(2026, 5, 21, 9), Date.UTC(2026, 11, 21, 9)]) {
        const at = MOMENTS.map(m => skyMoment(day, lat, lon, m));
        for (let i = 1; i < at.length; i++) assert.ok(at[i] > at[i - 1], `${MOMENTS[i]} after ${MOMENTS[i - 1]}`);
        const el = m => sunPosition(skyMoment(day, lat, lon, m), lat, lon).elevation;
        assert.ok(el("dawn") < 0 && el("dawn") > -6 && el("dusk") < 0 && el("dusk") > -6);
        assert.ok(el("sunrise") > 0 && el("sunrise") < 3 && el("sunset") > 0 && el("sunset") < 3);
        assert.ok(el("night") < -30 && el("midday") > 30);
        // The same moment all day long.
        assert.equal(skyMoment(day + 3 * 3600 * 1000, lat, lon, "sunset"), skyMoment(day, lat, lon, "sunset"));
    }
});

// Near the equator the sun drops so steeply that 22 minutes past sunset is already below -6
// degrees, night for him: a fixed dawn or dusk there must stay above it, or he sleeps all day.
test("a fixed dawn or dusk is above the night line in the tropics too, so he is up for it", () => {
    for (const [lat, lon] of [[1.35, 103.82], [-0.18, -78.47], [19.08, 72.88], [-23, 135]]) {
        for (let d = 0; d < 365; d += 7) {
            const day = Date.UTC(2026, 0, 1, 12) + d * 86400000;
            for (const m of ["dawn", "dusk"]) {
                const t = skyMoment(day, lat, lon, m), el = sunPosition(t, lat, lon).elevation;
                assert.ok(el < 0 && el > -6, `${m} at ${lat}, day ${d}: ${el.toFixed(2)}`);
                assert.equal(isNight(t / 1000, { lat, lon, sky: t / 1000 }), false, `${m} at ${lat}, day ${d}`);
            }
        }
    }
});

test("a fixed sky sets his day and night, not the clock", () => {
    const noon = Date.UTC(2026, 5, 21, 9, 45) / 1000, midnight = Date.UTC(2026, 5, 20, 21, 45) / 1000;
    const night = skyMoment(noon * 1000, 31.78, LON, "night") / 1000, midday = skyMoment(noon * 1000, 31.78, LON, "midday") / 1000;
    const ctx = { lat: 31.78, lon: LON };
    assert.equal(isNight(noon, Object.assign({ sky: night }, ctx)), true);
    assert.equal(plan(Math.floor(noon / SLOT), Object.assign({ sky: night }, ctx)).kind, "sleep");
    assert.equal(isNight(midnight, Object.assign({ sky: midday }, ctx)), false);
    assert.notEqual(plan(Math.floor(midnight / SLOT), Object.assign({ sky: midday }, ctx)).kind, "sleep");
    assert.equal(plan(Math.floor(midnight / SLOT), ctx).kind, "sleep");
});

test("mail or a crate wakes him: up he gets, sees to it, and goes back to bed", () => {
    const night = Date.UTC(2026, 5, 21, -1, 0, 20) / 1000;
    for (const kind of ["mail", "crate"]) {
        const ctx = { lat: 31.78, lon: LON, arrival: Date.UTC(2026, 5, 1) / 1000, pace: 1, gagRate: 0.33, pokes: [{ t: night + 5, kind }] };
        const clips = new Set();
        let prev = islanderAt(night, ctx);
        assert.equal(prev.clip, "sleep");
        for (let t = night; t < night + 80; t += 0.1) {
            const s = islanderAt(t, ctx);
            assert.ok(Math.hypot(s.u - prev.u, s.v - prev.v) < 0.05, `${kind}: no jump at ${(t - night).toFixed(1)}`);
            clips.add(s.clip);
            prev = s;
        }
        assert.ok(clips.has("stretch") && !(clips.size === 1), `${kind} woke him`);
        assert.equal(prev.clip, "sleep", `${kind}: back to sleep`);
    }
});
