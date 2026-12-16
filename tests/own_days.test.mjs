// Guards each island's islander living his own days, with an island on every screen: his own
// beat (neighbours don't set off for their next thing at the same moment), his own hours (they
// don't rise and call it a day together), his own likes and so his own story, and his own
// share of what passes (a plane's crate comes down on one island; not everyone looks up at
// every plane). And that the first island's islander keeps to the slots' own beat.
import { test } from "node:test";
import assert from "node:assert/strict";
import { islanderAt, baseAt, plan, slotAt, timeOf, isNight, SLOT, PACE } from "../package/contents/ui/actors/choreography.mjs";
import { beatOf } from "../package/contents/ui/actors/camp.mjs";
import { planeOfSlot, PLANE_SLOT, PLANE_FLIGHT } from "../package/contents/ui/world/events.mjs";
import * as Stats from "../package/contents/ui/actors/stats.mjs";

const at = iso => Date.parse(iso) / 1000;
const ARRIVAL = at("2026-11-12T10:00:00+02:00"), DAY = at("2026-11-22T00:00:00+02:00");
const islands = [{ x: 960, unit: 400, gender: "man" }, { x: 2880, unit: 400, gender: "woman" }];
const ctxOf = (me, extra = {}) => Object.assign({ lat: 31.78, lon: 35.22, arrival: ARRIVAL, pace: PACE, gagRate: 0.33, weather: false, islands, me, seed: me,
    calendar: { tz: 120, sets: { jewish: true, israeli: true, christian: true, secular: true }, shabbat: true }, world: { left: 0, width: 3840 } }, extra);

test("each island has its own beat, a good way from its neighbours'", () => {
    assert.equal(beatOf(0, SLOT), 0, "the first island's slots start on the slot");
    for (let s = 0; s < 6; s++) {
        const a = beatOf(s, SLOT), b = beatOf(s + 1, SLOT), apart = Math.min((a - b + SLOT) % SLOT, (b - a + SLOT) % SLOT);
        assert.ok(a >= 0 && a < SLOT, `island ${s}'s beat is within a slot`);
        assert.ok(apart >= 15, `islands ${s} and ${s + 1} are ${apart} s apart`);
    }
    for (const me of [0, 1, 2])
        for (const t of [DAY + 12345.6, DAY + 40000, DAY + 86399.9]) {
            const ctx = ctxOf(me), k = slotAt(t, ctx);
            assert.ok(timeOf(k, ctx) <= t && t < timeOf(k + 1, ctx), "a moment is in its slot");
            assert.equal(timeOf(k + 1, ctx) - timeOf(k, ctx), SLOT);
        }
});

test("neighbours don't set off for their next thing together", () => {
    const starts = [[], []], prev = [null, null];
    for (let t = DAY + 9 * 3600; t < DAY + 15 * 3600; t += 0.5)
        for (const me of [0, 1]) {
            const s = islanderAt(t, ctxOf(me));
            if (prev[me] && prev[me].clip !== "walk" && s.clip === "walk") starts[me].push(t);
            prev[me] = s;
        }
    const together = starts[0].filter(t => starts[1].some(u => Math.abs(u - t) <= 1)).length;
    assert.ok(starts[0].length > 100 && starts[1].length > 100, "both are up and about");
    assert.ok(together < starts[0].length * 0.15, `${together} of ${starts[0].length} walks begin together`);
});

// When slot plans turn from sleep to something else in the morning, and back in the evening.
function hours(me, day) {
    const ctx = ctxOf(me);
    let up = null, down = null, was = "sleep";
    for (let k = slotAt(day + 3 * 3600, ctx); k < slotAt(day + 20 * 3600, ctx); k++) {
        const kind = plan(k, ctx).kind, evening = ["fireside", "fireDance", "stargaze"].includes(kind) || (kind === "idle" && isNight(timeOf(k + 0.5, ctx), ctx));
        if (up === null && was === "sleep" && kind !== "sleep") up = timeOf(k, ctx) - day;
        if (up !== null && down === null && evening) down = timeOf(k, ctx) - day;
        was = kind;
    }
    return { up, down };
}

test("they rise and call it a day at their own times, different every day", () => {
    const ups = [[], []], downs = [[], []];
    let apartUp = 0, apartDown = 0;
    for (let d = 0; d < 12; d++) {
        const h = [hours(0, DAY + d * 86400), hours(1, DAY + d * 86400)];
        for (const me of [0, 1]) { ups[me].push(h[me].up); downs[me].push(h[me].down); }
        if (Math.abs(h[0].up - h[1].up) > 300) apartUp++;
        if (Math.abs(h[0].down - h[1].down) > 180) apartDown++;
    }
    for (const me of [0, 1]) {
        assert.ok(Math.max(...ups[me]) - Math.min(...ups[me]) > 1200, `island ${me}'s mornings vary`);
        assert.ok(Math.max(...downs[me]) - Math.min(...downs[me]) > 480, `island ${me}'s evenings vary`);
        assert.ok(ups[me].every(u => u > 4.5 * 3600 && u < 8 * 3600), "up around dawn");
    }
    assert.ok(apartUp >= 7, `more than five minutes apart on ${apartUp} mornings of 12`);
    assert.ok(apartDown >= 6, `more than three minutes apart on ${apartDown} evenings of 12`);
});

test("under a fixed sky, day is day and night is night for everyone, every day", () => {
    // Twenty minutes after sunset (the sun some 5 degrees down): still day.
    const dusk = at("2026-11-22T16:58:00+02:00");
    for (const me of [0, 1])
        for (let d = 0; d < 10; d++) assert.equal(isNight(DAY + d * 86400 + 30000, ctxOf(me, { sky: dusk })), false);
});

test("each has his own story", () => {
    const stories = [0, 1].map(me => {
        const ctx = ctxOf(me);
        return Stats.tally(Stats.fresh(), Stats.slotAt(ARRIVAL, ctx), Stats.slotAt(DAY + 86400, ctx), ctx);
    });
    const kinds = Object.keys(stories[0]).filter(k => k !== "slots");
    const differing = kinds.filter(k => stories[0][k] !== stories[1][k]);
    assert.ok(differing.length >= kinds.length / 2, `they differ in ${differing.length} of ${kinds.length} counts`);
});

// Daytime planes over a few weeks: those that drop a crate, and those that don't.
function planes(drops, count) {
    const out = [];
    for (let k = Math.floor(DAY / PLANE_SLOT); out.length < count && k < Math.floor(DAY / PLANE_SLOT) + 6000; k++) {
        const p = planeOfSlot(k), hour = ((p.start + 7200) % 86400) / 3600;
        if (!!p.drop === drops && hour > 8 && hour < 15) out.push(p);
    }
    return out;
}

test("a plane's crate comes down on one island, not on every one", () => {
    const got = [0, 0];
    for (const p of planes(true, 30)) {
        const landed = p.start + PLANE_FLIGHT / 2 + 14.3;
        const here = [0, 1].filter(me => (islanderAt(landed, ctxOf(me)).props || {}).drop);
        assert.ok(here.length <= 1, "never on both");
        for (const me of here) got[me]++;
    }
    assert.ok(got[0] > 0 && got[1] > 0, `each island gets some (${got})`);
    // Alone on the sea, every crate is his.
    const alone = ctxOf(0, { islands: [islands[0]] });
    assert.ok(planes(true, 30).filter(p => (islanderAt(p.start + PLANE_FLIGHT / 2 + 14.3, alone).props || {}).drop).length > got[0]);
});

test("with neighbours about, not everyone looks up at every plane, nor at the same moment", () => {
    let one = 0, both = 0, apart = 0;
    for (const p of planes(false, 80)) {
        // (Out for it: not where his day has him, half way through its flight.)
        const waves = [0, 1].map(me => {
            const s = islanderAt(p.start + PLANE_FLIGHT / 2, ctxOf(me)), day = baseAt(p.start + PLANE_FLIGHT / 2, ctxOf(me));
            return ["signal", "hail", "walk"].includes(s.clip) && Math.hypot(s.u - day.u, s.v - day.v) > 0.05;
        });
        if (waves[0] !== waves[1]) one++;
        if (waves[0] && waves[1]) {
            both++;
            // When each sets off for the beach: the first moment he is not where his day has him.
            const off = [0, 1].map(me => {
                for (let t = p.start - 8; t < p.start + 8; t += 0.25) {
                    const s = islanderAt(t, ctxOf(me)), day = baseAt(t, ctxOf(me));
                    if (Math.hypot(s.u - day.u, s.v - day.v) > 1e-6 || s.clip !== day.clip) return t;
                }
                return null;
            });
            if (off[0] !== null && off[1] !== null && Math.abs(off[0] - off[1]) >= 0.5) apart++;
        }
    }
    assert.ok(one >= 8, `only one of them waved at ${one} planes of 80`);
    assert.ok(both >= 8, `both waved at ${both}`);
    assert.ok(apart >= both / 3, `and set off at different moments for ${apart} of those`);
});

test("idling, he sometimes sits down on the sand or stands pondering, and is up again before he moves on", () => {
    const ctx = ctxOf(0, { gagRate: 0, islands: [islands[0]] });
    let sat = 0, pondered = 0, stood = 0;
    for (let k = slotAt(DAY + 9 * 3600, ctx); k < slotAt(DAY + 15 * 3600, ctx); k++) {
        if (plan(k, ctx).kind !== "idle") continue;
        const clips = new Set();
        for (let t = timeOf(k, ctx); t < timeOf(k + 1, ctx); t += 0.5) clips.add(islanderAt(t, ctx).clip);
        if (clips.has("sit")) sat++;
        else if (clips.has("ponder")) pondered++;
        else stood++;
        assert.notEqual(islanderAt(timeOf(k + 1, ctx) - 0.3, ctx).clip, "sit", "on his feet as the slot ends");
    }
    assert.ok(sat > 10 && pondered > 5 && stood > sat, `sat ${sat}, pondered ${pondered}, stood ${stood}`);
});

test("z's are for sleeping: never over someone sitting or standing, whatever else is going on", () => {
    const pokes = [];
    for (let i = 0, t = DAY + 1200; t < DAY + 2 * 86400; i++, t += 2300 + (i * 7919) % 2900) pokes.push({ t, kind: i % 2 ? "crate" : "mail" });
    for (const extra of [{}, { lowBattery: true }, { pokes, weather: true }, { music: true }, { fog: 1 }])
        for (const me of [0, 1]) {
            const ctx = ctxOf(me, extra);
            for (let t = DAY; t < DAY + 2 * 86400; t += 0.5) {
                const s = islanderAt(t, ctx);
                if (s.bubble && s.bubble.icon === "zzz")
                    assert.equal(s.clip, "sleep", `z's over "${s.clip}" at ${new Date(t * 1000).toISOString()} (${JSON.stringify(extra).slice(0, 30)})`);
            }
        }
});

test("the computer's battery running low: he sits idle slots out, worn out, and is up again to move on", () => {
    const ctx = ctxOf(0, { lowBattery: true, gagRate: 0, islands: [islands[0]] });
    let sat = 0, sighed = 0;
    for (let k = slotAt(DAY + 9 * 3600, ctx); k < slotAt(DAY + 12 * 3600, ctx); k++) {
        if (plan(k, ctx).kind !== "idle") continue;
        let sits = false;
        for (let t = timeOf(k, ctx); t < timeOf(k + 1, ctx); t += 0.5) {
            const s = islanderAt(t, ctx);
            if (s.clip === "sit") { sits = true; assert.equal(s.mood, "sleepy"); if (s.bubble && s.bubble.icon === "sigh") sighed++; }
        }
        if (sits) sat++;
        assert.notEqual(islanderAt(timeOf(k + 1, ctx) - 0.3, ctx).clip, "sit", "on his feet as the slot ends");
    }
    assert.ok(sat > 60 && sighed > 60, `sat ${sat} slots out, sighing`);
});
