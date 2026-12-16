// Guards the world's own schedules: gulls cross in small groups, a gull perches on the beach now
// and then, dolphins and the whale are occasional, the whale keeps clear of the palm, one night
// in three glows, the freighter never meets a plane or the cruise ship, and crates are rare.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as W from "../package/contents/ui/world/wildlife.mjs";
import * as E from "../package/contents/ui/world/events.mjs";

const DAY = Date.UTC(2026, 5, 21) / 1000;

test("gulls fly over in twos to fours, about four times an hour", () => {
    for (let k = Math.floor(DAY / W.GULL_SLOT); k < Math.floor((DAY + 86400) / W.GULL_SLOT); k++) {
        const g = W.gullsOfSlot(k);
        assert.ok(g.start >= k * W.GULL_SLOT && g.end < (k + 1) * W.GULL_SLOT);
    }
    // (Counted as the sky shows them, a second at a time: each flight from when the first gull
    // appears until the last is gone.)
    const sizes = [];
    let shown = 0;
    for (let t = DAY; t < DAY + 86400; t++) {
        const n = W.gullsAt(t).length;
        if (n && !shown) sizes.push(n);
        shown = n;
    }
    assert.ok(sizes.length >= 90 && sizes.length <= 100, `${sizes.length} flights`);
    assert.ok(sizes.every(n => n >= 2 && n <= 4), `flocks of ${[...new Set(sizes)]}`);
    assert.deepEqual([...new Set(sizes)].sort(), [2, 3, 4]);
});

test("a perching gull lands on the beach, stays, and leaves", () => {
    let landings = 0, last = null;
    for (let t = DAY; t < DAY + 86400; t += 5) {
        const g = W.perchingGull(t, 0);
        if (g && (!last || last.phase === "away")) landings++;
        if (g) assert.ok(Math.abs(g.at.u) <= 0.8 && g.at.v === 0.95);
        last = g;
    }
    assert.ok(landings >= 8 && landings <= 30, `${landings} landings`);
});

test("dolphins and the whale are occasional; the whale stays clear of the palm", () => {
    let whales = 0;
    const pods = new Set();
    for (let t = DAY; t < DAY + 3 * 86400; t += 10) {
        if (W.dolphinsAt(t).length) pods.add(Math.floor(t / W.POD_SLOT));
        const w = W.whaleAt(t);
        if (w) {
            assert.ok(Math.abs(w.u) > 0.85, `whale at u ${w.u}`);
            if (!W.whaleAt(t - 10)) whales++;
        }
    }
    assert.ok(pods.size / 3 > 10 && pods.size / 3 < 35, `${pods.size / 3} pods a day`);
    assert.ok(whales / 3 >= 1 && whales / 3 <= 6, `${whales / 3} whales a day`);
});

test("about one night in three the surf glows, and the tide turns twice a day", () => {
    let glowing = 0;
    for (let n = 0; n < 90; n++) glowing += W.glowingNight(DAY + n * 86400);
    assert.ok(glowing > 20 && glowing < 45, `${glowing} of 90 nights`);
    let turns = 0;
    for (let t = DAY; t < DAY + 86400; t += 60) if (Math.sign(W.tideAt(t + 60) - W.tideAt(t)) !== Math.sign(W.tideAt(t) - W.tideAt(t - 60))) turns++;
    assert.ok(turns >= 3 && turns <= 5, `${turns} turns`);
});

test("the freighter never meets a plane or the cruise ship, and crates fall rarely", () => {
    for (let k = Math.floor(DAY / E.FREIGHTER_SLOT); k < Math.floor((DAY + 5 * 86400) / E.FREIGHTER_SLOT); k++) {
        const f = E.freighterOfSlot(k);
        if (!f) continue;
        for (let t = f.start - 10; t <= f.start + E.FREIGHTER_WAVE + E.FREIGHTER_TAIL; t += 2)
            assert.ok(!E.planeAt(t) && !E.shipAt(t), `freighter ${k} meets a plane or ship`);
    }
    let drops = 0, planes = 0;
    for (let k = Math.floor(DAY / E.PLANE_SLOT); k < Math.floor((DAY + 20 * 86400) / E.PLANE_SLOT); k++, planes++) if (E.planeOfSlot(k).drop) drops++;
    assert.ok(drops / planes > 0.02 && drops / planes < 0.09, `${drops} of ${planes} planes drop a crate`);
});
