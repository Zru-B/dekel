// Guards the neighbours: they discover each other on day 7 at their facing beaches; a visit
// carries the visitor smoothly across the sea between two monitors (as both screens see it)
// to sit beside the host and back home; romance moves visits to sunset; and a lone island
// has no neighbourly events.
import { test } from "node:test";
import assert from "node:assert/strict";
import { islanderAt, SLOT } from "../package/contents/ui/actors/choreography.mjs";
import { eventAt, pairEvents, toWorld, MEET_DAY, ROMANCE_FROM } from "../package/contents/ui/actors/social.mjs";
import { dayZero } from "../package/contents/ui/actors/camp.mjs";
import { sunTimes } from "../package/contents/ui/calendar/sun.mjs";

const ARRIVAL = Date.UTC(2026, 5, 1, 14, 20) / 1000;
const ISLANDS = [{ x: 835, unit: 205 }, { x: 2505, unit: 205 }];
const base = me => ({ lat: 31.78, lon: 35.22, arrival: ARRIVAL, islands: ISLANDS, me, seed: me });
const world = (s, ctx) => toWorld(ctx, s.ref, s);

test("on day 7 they spot each other and wave from their facing beaches", () => {
    const [ev] = pairEvents(0, MEET_DAY, base(0), SLOT);
    assert.equal(ev.kind, "discover");
    const mid = ev.start + 60;
    const a = islanderAt(mid, base(0)), b = islanderAt(mid, base(1));
    assert.ok(a.u > 0.8 && b.u < -0.8, `${a.u} ${b.u}`);
    assert.equal(eventAt(mid, Object.assign(base(0), { islands: [ISLANDS[0]] }), SLOT), null);
});

test("a visit: the visitor crosses smoothly, sits by the host, and goes home", () => {
    const zero = dayZero(ARRIVAL, 35.22);
    let ev = null, day = 9;
    for (; !ev; day++) {
        assert.ok(day < 9 + 365, "no visit within a year");
        ev = pairEvents(0, day, base(0), SLOT).find(e => e.kind === "visit");
        if (ev) break;
    }
    const v = ev.visitor, h = 1 - v;
    let prev = world(islanderAt(ev.start - 1, base(v)), base(v)), atHost = false, swam = false, closest = Infinity;
    for (let t = ev.start; t < ev.end + 30; t += 0.1) {
        const s = islanderAt(t, base(v)), w = world(s, base(v));
        assert.ok(Math.abs(w.x - prev.x) < 0.2 * 205 && Math.abs(w.v - prev.v) < 0.2, `jump at ${(t - ev.start).toFixed(1)} s: ${prev.x.toFixed(0)} -> ${w.x.toFixed(0)} (${s.clip})`);
        if (s.ref === h) atHost = true;
        if (s.clip === "swim") swam = true;
        const host = world(islanderAt(t, base(h)), base(h));
        closest = Math.min(closest, Math.abs(host.x - w.x));
        prev = w;
    }
    assert.ok(atHost && swam, "he swims over to the host's island");
    assert.ok(closest < 0.4 * 205, `they come within ${closest.toFixed(0)} px`);
    const after = islanderAt(ev.end + 30, base(v));
    assert.equal(after.ref, v);
    // (And it fell on the day it was asked for, counted from his first morning.)
    assert.ok(ev.start >= zero + day * 86400 && ev.end < zero + (day + 1) * 86400, `day ${day}: ${((ev.start - zero) / 86400).toFixed(2)}`);
});

test("with romance, visits from day 12 happen at sunset", () => {
    const ctx = Object.assign(base(0), { romance: true });
    let ev = null;
    for (let d = ROMANCE_FROM; !ev; d++) {
        assert.ok(d < ROMANCE_FROM + 365, "no visit within a year");
        ev = pairEvents(0, d, ctx, SLOT).find(e => e.kind === "visit");
    }
    assert.ok(ev.romantic);
    const set = sunTimes(ev.start * 1000, 31.78, 35.22).set / 1000;
    assert.ok(set > ev.start && set < ev.end, "the sun sets during the visit");
});

test("mail: one throws a bottle towards the other, it drifts across and is found; nobody jumps", async () => {
    const { mailAt } = await import("../package/contents/ui/actors/social.mjs");
    let ev = null;
    for (let d = MEET_DAY + 1; !ev; d++) {
        assert.ok(d < MEET_DAY + 1 + 365, "no mail within a year");
        ev = pairEvents(0, d, base(0), SLOT).find(e => e.kind === "mail");
    }
    const finder = 1 - ev.sender;
    let read = false, drifted = 0, beached = false;
    for (const me of [ev.sender, finder]) {
        let prev = islanderAt(ev.start - 1, base(me));
        for (let t = ev.start; t < ev.end + 5; t += 0.1) {
            const s = islanderAt(t, base(me));
            assert.ok(Math.hypot(s.u - prev.u, s.v - prev.v) < 0.06, `${me === ev.sender ? "sender" : "finder"} jumps at +${(t - ev.start).toFixed(1)} (${prev.clip} -> ${s.clip})`);
            if (me === finder && s.bubble && s.bubble.icon === "letter") read = true;
            prev = s;
        }
    }
    let last = null;
    for (let t = ev.start; t < ev.end; t += 1) {
        for (const m of mailAt(t, base(0))) {
            if (m.phase === "beached") beached = true;
            if (last !== null) drifted += Math.abs(m.x - last);
            last = m.x;
        }
    }
    assert.ok(read && beached && drifted > 600, `read ${read}, beached ${beached}, drifted ${drifted.toFixed(0)} px`);
});

// A neighbour's visit falling while one of the pair is away with his rescuers would bring him
// back for it, mid-rescue, and he would be gone again after.
test("no neighbourly visit while either of the pair is away with his own visitors", async () => {
    const V = await import("../package/contents/ui/actors/visitors.mjs");
    const S = await import("../package/contents/ui/actors/social.mjs");
    const islands = [0, 1, 2, 3].map(i => ({ x: 960 + 1920 * i, unit: 330, gender: i % 2 ? "woman" : "man" }));
    const arrival = Date.parse("2026-01-01T09:00:00Z") / 1000;
    let rescues = 0;
    for (const me of [0, 1, 2, 3]) for (const romance of [false, true]) {
        const ctx = { lat: 31.78, lon: 35.22, gagRate: 0.33, weather: true, pace: 1.3, islands, me, seed: me, arrival, romance,
                      calendar: { tz: 120, sets: { jewish: true, israeli: true, christian: true, secular: true }, shabbat: true }, world: { left: 0, width: 7680 } };
        let last = -1;
        for (let t = arrival + 30 * 86400; t < arrival + 30 * 365 * 86400; t += 3600) {
            const R = V.rescueAt(t, ctx);
            if (!R || R.T === last) continue;
            last = R.T; rescues++;
            for (let x = R.T; x < R.T + R.t.end; x += 30) {
                const e = S.eventAt(x, ctx, 90);
                assert.ok(!e || e.kind !== "visit", `island ${me}: a visit at ${new Date(x * 1000).toISOString()} during his rescue`);
            }
        }
    }
    assert.ok(rescues > 100, `${rescues} rescues`);
});
