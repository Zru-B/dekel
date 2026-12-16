// Guards the settings page's kept count: carried on, it comes to what a count from his arrival
// does, and a count of another story, or one that does not fit, is not carried on.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as Stats from "../package/contents/ui/actors/stats.mjs";

const arrival = Date.UTC(2026, 9, 10, 7) / 1000;
const ctx = { lat: 31.78, lon: 35.22, gagRate: 0.33, weather: true, arrival, pace: Stats.PACE, seed: 0, me: 0, romance: true,
              islands: [{ x: 0, unit: 1, gender: "man" }, { x: 1, unit: 1, gender: "woman" }],
              calendar: { tz: 120, sets: { jewish: true, israeli: true, christian: true, secular: true }, shabbat: true } };

test("a kept count carried on comes to the count from his arrival", () => {
    const first = Stats.slotAt(arrival, ctx), mid = first + 2000, last = first + 4000;
    const whole = Stats.fresh();
    Stats.tally(whole, first, last, ctx);
    const part = Stats.fresh();
    Stats.tally(part, first, mid, ctx);
    const kept = Stats.keptCount(Stats.keepCount(ctx, mid, part), ctx, first, last);
    assert.equal(kept.next, mid);
    Stats.tally(kept.counts, kept.next, last, ctx);
    assert.deepEqual(kept.counts, whole);
});

test("a count of another story, or one that does not fit, starts afresh", () => {
    const first = Stats.slotAt(arrival, ctx), stored = Stats.keepCount(ctx, first + 10, Stats.fresh());
    assert.ok(Stats.keptCount(stored, ctx, first, first + 20));
    assert.equal(Stats.keptCount(stored, Object.assign({}, ctx, { romance: false }), first, first + 20), null);
    assert.equal(Stats.keptCount(stored, Object.assign({}, ctx, { arrival: arrival + 86400 }), first, first + 20), null);
    // (The clock gone back behind it.)
    assert.equal(Stats.keptCount(stored, ctx, first, first + 5), null);
    assert.equal(Stats.keptCount("", ctx, first, first + 20), null);
    assert.equal(Stats.keptCount("{not json", ctx, first, first + 20), null);
    // Counts kept before a new kind of thing was counted take it as none yet.
    const old = JSON.stringify({ of: JSON.stringify(ctx), next: first + 10, counts: { sos: 3 } });
    assert.equal(Stats.keptCount(old, ctx, first, first + 20).counts.fish, 0);
});

// The settings page tells his story in a few lines: one total of his rescue attempts, and only
// the moments that are rare, each left out until it has happened.
test("his story is the total of his rescue attempts and the rare moments alone", async () => {
    const c = Object.assign(Stats.fresh(), { sos: 27, bottles: 26, replies: 12, fires: 8, lookouts: 76, tunnels: 47, swims: 7,
                                             sharks: 3, dolphins: 4, boats: 1, fish: 161, castles: 112, raids: 2 });
    const h = Stats.storyHighlights(c);
    assert.equal(h.rescue, 27 + 26 + 8 + 76 + 47 + 7 + 1);
    assert.deepEqual(h.rare, [
        { n: 12, text: "messages in bottles answered" },
        { n: 3, text: "swims for it, chased back by sharks" },
        { n: 1, text: "boat built, and sunk" },
        { n: 2, text: "pirate raids" },
    ]);
    assert.deepEqual(Stats.storyHighlights(Object.assign(Stats.fresh(), { fish: 3, sos: 1 })), { rescue: 1, rare: [] });
    const { readFileSync } = await import("node:fs");
    const page = readFileSync(new URL("../package/contents/ui/config.qml", import.meta.url), "utf8");
    for (const gone of ["Food:", "Pastimes:", "Visitors:"]) assert.ok(!page.includes(`i18n("${gone}")`), gone);
});
