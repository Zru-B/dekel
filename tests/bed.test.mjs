// Guards his nights: once his shelter keeps the rain off he sleeps inside it (seen through its
// opening, his dreams rising from its roof), going in by its door (up the ladder first, for a
// hut on stilts) and coming out in the morning without a jump; with no roof, out on the sand.
import { test } from "node:test";
import assert from "node:assert/strict";
import { plan, islanderAt, SLOT } from "../package/contents/ui/actors/choreography.mjs";
import { bedOf, hasRoof, SITE } from "../package/contents/ui/actors/camp.mjs";

const DAY = Date.parse("2026-11-22T00:00:00+02:00") / 1000;
const ctx = arrived => ({ lat: 31.78, lon: 35.22, arrival: Date.parse(arrived + "T10:00:00+02:00") / 1000, pace: 1.3, gagRate: 0.33, weather: false,
                          seed: 0, me: 0, islands: [{ x: 0, unit: 1, gender: "man" }], calendar: { tz: 120, sets: {}, shabbat: false } });
// Lean-to, tent, hut, hut on stilts, lodge.
const STAGES = ["2026-11-19", "2026-11-12", "2026-10-31", "2026-10-10", "2026-09-01"];

test("a bed in every shelter with a roof, and none without", () => {
    for (let done = 0; done <= 15; done++) {
        const bed = bedOf(done);
        assert.equal(!!bed, hasRoof(done), `after ${done} steps`);
        if (!bed) continue;
        assert.ok(Math.abs(bed.inside.u - SITE.u) < 0.05 && bed.inside.v < bed.door.v + 1e-9 && bed.takes > 0 && bed.top > 50);
        // He is seen in it: lying with his head (some 90 units from his feet) in the opening.
        const head = bed.lie.x - 88 * bed.lie.scale;
        assert.ok(bed.window.w > 15 && bed.window.h > 15 && head > bed.window.x && head < bed.window.x + bed.window.w, `after ${done} steps: his head shows`);
        assert.ok(bed.lie.y <= 0 && bed.lie.y > bed.window.y && bed.lie.scale > 0.6 && bed.lie.scale <= 1);
        assert.equal(!!bed.front, done <= 3, "only the lean-to has parts in front of him");
        assert.equal(!!bed.ladder, done > 9, "a ladder for the huts on stilts");
    }
});

test("he sleeps indoors, goes in and comes out without a jump", () => {
    for (const arrived of STAGES) {
        const c = ctx(arrived);
        const k0 = Math.floor((DAY + 21 * 3600) / SLOT);
        let k = k0;
        while (plan(k, c).kind !== "sleep") assert.ok(++k < k0 + 86400 / SLOT, `${arrived}: no sleep within a day`);
        assert.ok(plan(k, c).bed, `${arrived}: a bed`);
        let last = k;
        while (plan(last + 1, c).kind === "sleep") assert.ok(++last < k + 86400 / SLOT, `${arrived}: asleep for a day`);
        for (const [from, to, what] of [[k * SLOT - 5, k * SLOT + 40, "to bed"], [(last + 1) * SLOT - 5, (last + 1) * SLOT + 30, "up"]]) {
            let prev = islanderAt(from, c);
            const seen = new Set();
            for (let t = from + 0.1; t < to; t += 0.1) {
                const s = islanderAt(t, c);
                assert.ok(Math.hypot(s.u - prev.u, s.v - prev.v) < 0.06, `${arrived} ${what}: jump at +${(t - from).toFixed(1)} (${prev.clip} -> ${s.clip})`);
                assert.ok(Math.abs((s.lift || 0) - (prev.lift || 0)) < 6, `${arrived} ${what}: lifted at a bound at +${(t - from).toFixed(1)}`);
                seen.add(s.indoors ? "indoors" : s.clip);
                prev = s;
            }
            assert.ok(seen.has("indoors") && seen.has("stretch"), `${arrived} ${what}: ${[...seen]}`);
            if (plan(k, c).bed.ladder) assert.ok(seen.has("climb"), `${arrived} ${what}: up or down the ladder`);
        }
        const asleep = islanderAt((k + 40) * SLOT + 13, c);
        assert.ok(asleep.indoors && asleep.clip === "sleep" && asleep.indoors.top > 0);
        assert.ok(asleep.fade === undefined && Math.abs(asleep.heading) === 90, "lying there, to be seen");
    }
});

test("with no roof yet he sleeps out by the palm", () => {
    const c = ctx("2026-11-21");
    const night = islanderAt(DAY + 26 * 3600, c);
    assert.equal(night.clip, "sleep");
    assert.ok(!night.indoors && night.v < 0);
});

test("the lean-to's front is drawn over him; the other shelters show him through an opening", async () => {
    const { shelterFront, shelterParts } = await import("../package/contents/ui/world/shelter.mjs");
    const front = shelterFront(1, 3);
    assert.ok(front.length > 5 && front.length < shelterParts(1, 3).length);
    assert.equal(shelterFront(1, 3), front, "the same list each time");
    for (const stage of [2, 3, 4, 5]) assert.equal(shelterFront(stage, 3).length, 0);
});
