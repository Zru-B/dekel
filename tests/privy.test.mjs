// Guards nature's calls: a few a day, well apart; behind the thicket until the outhouse is
// built (two afternoons, about a week in) and in it after; out of sight and left alone while
// he is at it; and the night's trip, from his bed and back to it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { islanderAt, campAt, plan, slotAt, timeOf, isNight, SLOT, PACE, UNMOVED } from "../package/contents/ui/actors/choreography.mjs";
import * as Camp from "../package/contents/ui/actors/camp.mjs";
import * as Privy from "../package/contents/ui/actors/privy.mjs";
import { privyParts, gardenParts, blooms } from "../package/contents/ui/world/shelter.mjs";

const at = iso => Date.parse(iso) / 1000;
const ARRIVAL = at("2026-11-12T10:00:00+02:00"), DAY = 86400;
const islands = [{ x: 960, unit: 400, gender: "man" }, { x: 2880, unit: 400, gender: "woman" }];
const ctxOf = (me, extra = {}) => Object.assign({ lat: 31.78, lon: 35.22, arrival: ARRIVAL, pace: PACE, gagRate: 0.33, weather: false, islands, me, seed: me,
    calendar: { tz: 120, sets: { jewish: true, israeli: true, christian: true, secular: true }, shabbat: true }, world: { left: 0, width: 3840 } }, extra);
const midnight = d => at("2026-11-13T00:00:00+02:00") + d * DAY;
// The slots of day d (from its midnight) that are his calls.
const calls = (ctx, d) => {
    const out = [];
    for (let k = slotAt(midnight(d), ctx); k < slotAt(midnight(d + 1), ctx); k++) if (plan(k, ctx).kind === "privy") out.push(k);
    return out;
};

test("a few times a day, never two within the hour by day, and first thing most mornings", () => {
    for (const me of [0, 1]) {
        const ctx = ctxOf(me);
        let total = 0, mornings = 0;
        for (let d = 1; d <= 30; d++) {
            // (Not the runs a coconut that had turned costs him: those come when they must.)
            const ks = calls(ctx, d).filter(k => !plan(k, ctx).urgent), byDay = ks.filter(k => !plan(k, ctx).night);
            assert.ok(ks.length >= 1 && ks.length <= 8, `island ${me}, day ${d}: ${ks.length} calls`);
            for (let i = 1; i < byDay.length; i++) assert.ok(byDay[i] - byDay[i - 1] >= 40, `island ${me}, day ${d}: two within the hour`);
            total += ks.length;
            // Up, and off within a quarter of an hour.
            const first = byDay.find(k => plan(k - 12, ctx).kind === "sleep" || plan(k - 6, ctx).kind === "sleep");
            if (first !== undefined) mornings++;
        }
        assert.ok(total / 30 > 3 && total / 30 < 6.5, `island ${me}: ${(total / 30).toFixed(1)} a day`);
        assert.ok(mornings >= 20, `island ${me}: first thing on ${mornings} mornings of 30`);
    }
});

test("the outhouse goes up on two afternoons about a week in: the thicket until then, the outhouse after", () => {
    const ctx = ctxOf(0), times = Camp.privyTimes(ARRIVAL, 35.22, SLOT, 0, Camp.restOf(ctx));
    assert.equal(times.length, 2);
    const days = times.map(t => (t - ARRIVAL) / DAY);
    assert.ok(days[0] > 5.5 && days[0] < 8 && days[1] - days[0] > 0.9 && days[1] - days[0] < 1.1, `sessions on days ${days.map(d => d.toFixed(1))}`);
    times.forEach((t, i) => {
        assert.equal(plan(slotAt(t + 5, ctx), ctx).kind, "privyBuild");
        assert.equal(campAt(t + 10, ctx).privy, i, "not until he has done the work");
        assert.equal(campAt(t + SLOT, ctx).privy, i + 1);
        assert.equal(islanderAt(t + 40, ctx).clip, "hit", "hammering at it");
    });
    let behind = 0, inside = 0;
    for (let d = 1; d <= 20; d++)
        for (const k of calls(ctx, d)) {
            const p = plan(k, ctx), done = timeOf(k, ctx) >= times[1] + SLOT;
            assert.equal(p.built, done, `day ${d}`);
            assert.deepEqual(p.spot, done ? Privy.DOOR : Privy.ROUND);
            if (done) inside++; else behind++;
        }
    assert.ok(behind > 10 && inside > 10, `${behind} behind the thicket, ${inside} in the outhouse`);
});

test("at it, he is out of sight and left alone: only a hat over the leaves, or a shut door", () => {
    const ctx = ctxOf(0);
    assert.ok(UNMOVED.includes("privy"), "no ship or plane calls him out");
    for (const d of [3, 4, 14, 15, 16]) {
        for (const k of calls(ctx, d)) {
            const p = plan(k, ctx);
            let hidden = 0;
            for (let t = timeOf(k, ctx); t < timeOf(k + 1, ctx); t += 0.25) {
                const s = islanderAt(t, ctx);
                assert.notEqual(s.clip, "signal", "waving at something from the privy");
                assert.ok(Math.abs(s.u) <= 0.95 && s.v >= -0.95, `on the island (${s.u.toFixed(2)}, ${s.v.toFixed(2)})`);
                if (p.built && s.indoors) {
                    assert.ok(s.indoors.shut && s.private && s.fade === 0, "shut in, not seen");
                    // (The door swinging to behind him, and open again before he comes out.)
                    if (!(s.props.door > 0)) hidden++;
                } else if (!p.built && s.clip === "sit") {
                    // Behind the thicket: further back than it stands, so it is drawn over him.
                    assert.ok(s.private && s.v < Camp.THICKET.v && Math.abs(s.u - Camp.THICKET.u) < 0.1, "squatting behind the thicket");
                    hidden++;
                }
            }
            assert.ok(hidden * 0.25 > 8, `day ${d}: out of sight for ${hidden * 0.25} s`);
            // And he is back on his feet where he started by the slot's end.
            const end = islanderAt(timeOf(k + 1, ctx) - 0.5, ctx);
            assert.ok(!end.private && !end.indoors && end.clip === "idle", `done by the end of the slot (${end.clip})`);
        }
    }
});

test("supplies asked for while he is at it don't come: he only thinks of you", () => {
    const base = ctxOf(0), k = calls(base, 15)[0], go = timeOf(k, base);
    // (A moment when he is shut in.)
    let t = go;
    while (!islanderAt(t, base).indoors) { t += 0.5; assert.ok(t < go + 3600, "not shut in within the hour"); }
    const ctx = ctxOf(0, { pokes: [{ t: t + 2, kind: "crate" }] });
    for (let x = t + 2; x < t + 12; x += 0.5) {
        const s = islanderAt(x, ctx);
        assert.ok(!s.props.drop, "no crate");
        if (x < t + 5) assert.equal(s.bubble && s.bubble.icon, "heart");
    }
});

test("the night's trip: up from his bed, there and back, and asleep again", () => {
    let nights = 0;
    for (const me of [0, 1]) {
        const ctx = ctxOf(me);
        for (let d = 1; d <= 40; d++)
            for (const k of calls(ctx, d)) {
                const p = plan(k, ctx), hour = ((timeOf(k, ctx) + 7200) % DAY) / 3600;
                if (!p.night || hour > 5) continue;
                nights++;
                assert.ok(isNight(timeOf(k + 0.5, ctx), ctx));
                assert.equal(plan(k - 1, ctx).kind, "sleep");
                assert.equal(plan(k + 1, ctx).kind, "sleep");
                assert.equal(islanderAt(timeOf(k, ctx) - 5, ctx).clip, "sleep");
                assert.equal(islanderAt(timeOf(k + 2, ctx) - 5, ctx).clip, "sleep", "back in bed within the next slot");
                for (let t = timeOf(k, ctx); t < timeOf(k + 1, ctx); t += 1) {
                    const s = islanderAt(t, ctx);
                    assert.ok(!(s.bubble && s.bubble.icon === "music"), "no whistling in the middle of the night");
                }
            }
    }
    assert.ok(nights >= 10 && nights <= 40, `${nights} night trips in 80 nights`);
});

test("the outhouse and its flowers, as drawn", () => {
    assert.equal(privyParts(0).length, 0);
    assert.ok(privyParts(1).length > 4 && privyParts(2).length > privyParts(1).length);
    assert.equal(privyParts(2, 0.52), privyParts(2, 0.5), "the same list for the same door, in tenths");
    assert.notDeepEqual(privyParts(2, 1), privyParts(2, 0));
    assert.ok(privyParts(2, 0, true).some(p => p.fill === "lamp") && !privyParts(2, 0, false).some(p => p.fill === "lamp"));
    for (const p of privyParts(2, 0.7).concat(gardenParts(40))) assert.ok(!/NaN|undefined/.test(p.d), p.d);
    // Nothing for his first days, then more as the weeks go by, and in bloom from the third.
    assert.equal(gardenParts(3).length, 0);
    assert.ok(gardenParts(8).length > 0 && gardenParts(40).length > gardenParts(12).length);
    assert.equal(blooms(10).length, 0);
    assert.ok(blooms(15).length >= 1 && blooms(60).length === 9);
});
