// Guards his holidays: on Shabbat he lights candles on Friday evening and otherwise goes about
// his days as on any other (no Havdalah, and camp work falls on a Saturday as on any day); he
// stands still for a siren; solemn days are quiet; Hanukkah evenings are by the lights.
import { test } from "node:test";
import assert from "node:assert/strict";
import { plan, islanderAt, calendarOf, SLOT } from "../package/contents/ui/actors/choreography.mjs";
import { stepTimes } from "../package/contents/ui/actors/camp.mjs";

const ARRIVAL = Date.parse("2026-06-01T17:20:00+03:00") / 1000;
const ctx = tz => ({ lat: 31.78, lon: 35.22, arrival: ARRIVAL, calendar: { tz, sets: {}, shabbat: true } });
const slots = (fromIso, toIso) => {
    const out = [];
    for (let k = Math.floor(Date.parse(fromIso) / 1000 / SLOT); k < Math.floor(Date.parse(toIso) / 1000 / SLOT); k++) out.push(k);
    return out;
};

test("Shabbat is a day like any other: the same day with and without it, but for Friday's candles", () => {
    const plain = { lat: 31.78, lon: 35.22, arrival: ARRIVAL, calendar: { tz: 180, sets: {}, shabbat: false } };
    const saturday = slots("2026-06-20T07:00:00+03:00", "2026-06-20T22:00:00+03:00");
    assert.deepEqual(saturday.map(k => plan(k, ctx(180)).kind), saturday.map(k => plan(k, plain).kind));
    const kinds = new Set(saturday.map(k => plan(k, ctx(180)).kind));
    assert.ok(!kinds.has("havdalah") && !kinds.has("candles"), [...kinds].join(" "));
    // (And he is up to things: not a day of rest.)
    assert.ok(["fishing", "comb", "castle", "doodle", "spear", "cook", "hammock", "crab", "lookout", "dig"].some(g => kinds.has(g)), [...kinds].join(" "));
});

test("Friday's candles, and then his evening as on any night", () => {
    const friday = slots("2026-06-19T19:20:00+03:00", "2026-06-19T19:40:00+03:00").map(k => plan(k, ctx(180)).kind);
    assert.ok(friday.includes("candles"));
    // Four hours from sunset they have burnt down: what is left of the evening is his own.
    const late = slots("2026-06-19T19:50:00+03:00", "2026-06-20T01:00:00+03:00").map(k => plan(k, ctx(180)).kind);
    assert.ok(late.slice(0, 20).every(kind => kind === "candles"), late.slice(0, 20).join(" "));
    assert.ok(late.includes("sleep"));
    assert.ok(!late.includes("havdalah"));
    // Saturday evening: the campfire, as ever.
    const saturday = slots("2026-06-20T19:50:00+03:00", "2026-06-20T21:30:00+03:00").map(k => plan(k, ctx(180)));
    assert.ok(saturday.some(p => p.kind === "fireside" && p.light), saturday.map(p => p.kind).join(" "));
});

test("camp work falls on a Saturday as on any day", () => {
    const withShabbat = { lat: 31.78, lon: 35.22, arrival: ARRIVAL, tz: 180, sets: {}, shabbat: true, key: "a" };
    const without = Object.assign({}, withShabbat, { shabbat: false, key: "b" });
    assert.deepEqual(stepTimes(ARRIVAL, 35.22, SLOT, 0, withShabbat), stepTimes(ARRIVAL, 35.22, SLOT, 0, without));
});

test("he stands still for the siren, keeps solemn days quiet, and sits by the Hanukkah lights", () => {
    const k = Math.floor(Date.parse("2026-04-21T11:00:30+03:00") / 1000 / SLOT);
    assert.equal(plan(k, ctx(180)).kind, "siren");
    const s = islanderAt(Date.parse("2026-04-21T11:00:50+03:00") / 1000, ctx(180));
    assert.ok(["idle", "walk"].includes(s.clip) && !s.bubble);
    const yk = new Set(slots("2026-09-21T08:00:00+03:00", "2026-09-21T17:00:00+03:00").map(k => plan(k, ctx(180)).kind));
    // (Quiet, but for nature's calls: those don't keep the calendar.)
    for (const kind of yk) assert.ok(["quiet", "shelter", "siren", "privy"].includes(kind), kind);
    const lights = slots("2026-12-08T16:45:00+02:00", "2026-12-08T17:00:00+02:00").map(k => plan(k, ctx(120)).kind);
    assert.ok(lights.includes("menorah"), lights.join(" "));
    assert.ok(calendarOf(Date.parse("2026-12-08T17:00:00+02:00") / 1000, ctx(120)).hanukkah >= 4);
});
