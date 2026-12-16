// Guards the brain: no teleporting anywhere in a whole day of gags, asleep after midnight, a gag every
// few minutes by day, and a schedule both monitors compute the same way.
import { test } from "node:test";
import assert from "node:assert/strict";
import { islanderAt, plan, isNight, SLOT, SPEED, RUN, GAGS, DAILY, PLACES } from "../package/contents/ui/actors/choreography.mjs";
import { shipOfSlot, planeAt, SHIP_SLOT } from "../package/contents/ui/world/events.mjs";

const CTX = { lat: 31.78, lon: 35.22 };
const DAY = Date.UTC(2026, 5, 21, -3) / 1000;

test("a whole day: he never teleports and never leaves the island (or, swimming, its lagoon)", () => {
    const maxSpeed = Math.PI / 2 * SPEED * RUN / 1.25;
    let prev = islanderAt(DAY, CTX);
    for (let t = DAY + 0.1; t < DAY + 86400; t += 0.1) {
        const cur = islanderAt(t, CTX);
        const moved = Math.hypot(cur.u - prev.u, cur.v - prev.v);
        assert.ok(moved <= maxSpeed * 0.1 * 1.05 + 1e-9, `jump of ${moved.toFixed(3)} at ${new Date(t * 1000).toISOString()} (${prev.clip} -> ${cur.clip})`);
        const wet = cur.clip === "swim" || (cur.sink || 0) > 0;
        assert.ok(Math.abs(cur.u) <= (wet ? 1.4 : 0.95) && cur.v >= (wet ? -1.25 : -0.95) && cur.v <= (wet ? 1.45 : 1.0), `off the island at ${t}: ${cur.u}, ${cur.v} (${cur.clip})`);
        prev = cur;
    }
});

test("asleep at night, awake and busy by day", () => {
    assert.equal(islanderAt(DAY + 2 * 3600, CTX).clip, "sleep");
    let gags = 0, slots = 0;
    for (let k = Math.floor((DAY + 9 * 3600) / SLOT); k < Math.floor((DAY + 17 * 3600) / SLOT); k++) {
        slots++;
        if (GAGS.includes(plan(k, CTX).kind)) gags++;
        assert.ok(!isNight((k + 0.5) * SLOT, CTX));
    }
    const minutesPerGag = slots * SLOT / 60 / gags;
    assert.ok(minutesPerGag > 3 && minutesPerGag < 8, `a gag every ${minutesPerGag.toFixed(1)} minutes`);
});

test("no everyday gag twice in a row; each happens within two days, and the rarer rescue attempts within three", () => {
    const seen = new Set();
    for (let k = Math.floor(DAY / SLOT); k < Math.floor((DAY + 3 * 86400) / SLOT); k++) {
        const p = plan(k, CTX), q = plan(k + 1, CTX);
        if (GAGS.includes(p.kind)) {
            seen.add(p.kind);
            if (!p.forced && !q.forced) assert.notEqual(p.kind, q.kind, `repeat at slot ${k}`);
        }
        if (k === Math.floor((DAY + 2 * 86400) / SLOT))
            for (const g of DAILY) assert.ok(seen.has(g), `no ${g} in two days`);
    }
    assert.ok(seen.has("sos") && seen.has("bottle"));
});

test("rescue attempts are rare: a few SOS and bottles a day at most", () => {
    const count = { sos: 0, bottle: 0 };
    for (let k = Math.floor(DAY / SLOT); k < Math.floor((DAY + 10 * 86400) / SLOT); k++) {
        const kind = plan(k, CTX).kind;
        if (kind in count) count[kind]++;
    }
    assert.ok(count.sos / 10 <= 4 && count.bottle / 10 <= 3.5, `${count.sos / 10} SOS and ${count.bottle / 10} bottles a day`);
});

test("ships never sail while a plane is around", () => {
    const k0 = Math.floor(DAY / SHIP_SLOT);
    for (let k = k0; k < k0 + 60; k++) {
        const s = shipOfSlot(k);
        for (let t = s.start - 10; t <= s.end + 15; t += 2) assert.equal(planeAt(t), null, `ship ${k} meets a plane`);
    }
});

test("he shelters under the palm while it rains, and not with the weather off", async () => {
    const { weatherOfSlot, WEATHER_SLOT } = await import("../package/contents/ui/world/weather.mjs");
    let k = Math.floor(DAY / WEATHER_SLOT), s;
    for (let n = 0; ; k++, n++) {
        assert.ok(n < 2000, "no rain by day within 2000 weather slots");
        s = weatherOfSlot(k);
        if (s.kind === "rain" && !isNight((s.start + s.end) / 2, CTX)) break;
    }
    const mid = (s.start + s.end) / 2;
    const wet = islanderAt(mid, CTX), p = plan(Math.floor(mid / SLOT), CTX);
    // Under the palm, or (now and then, in steady rain) out in it catching rainwater.
    const shelter = p.catchRain ? p.spot : PLACES.shelter;
    if (!["signal", "lookOut", "shrug", "walk"].includes(wet.clip)) {
        assert.ok(Math.hypot(wet.u - shelter.u, wet.v - shelter.v) < 1e-6, `at ${wet.u}, ${wet.v} in the rain`);
    }
    assert.equal(plan(Math.floor(mid / SLOT), CTX).kind, "shelter");
    assert.notEqual(plan(Math.floor(mid / SLOT), Object.assign({ weather: false }, CTX)).kind, "shelter");
});

test("at any pace he never teleports, and a slow gag still ends within its slot", () => {
    for (const pace of [0.75, 1.6]) {
        const ctx = Object.assign({ pace }, CTX);
        const maxSpeed = Math.PI / 2 * SPEED * RUN * pace / 1.25;
        let prev = islanderAt(DAY + 6 * 3600, ctx);
        for (let t = DAY + 6 * 3600 + 0.1; t < DAY + 12 * 3600; t += 0.1) {
            const cur = islanderAt(t, ctx);
            const moved = Math.hypot(cur.u - prev.u, cur.v - prev.v);
            assert.ok(moved <= maxSpeed * 0.1 * 1.05 + 1e-9, `pace ${pace}: jump of ${moved.toFixed(3)} at ${t} (${prev.clip} -> ${cur.clip})`);
            prev = cur;
        }
    }
    // At the slowest pace, the last second of every gag slot is calm: no walking, no props in use.
    const slow = Object.assign({ pace: 0.75 }, CTX);
    for (let k = Math.floor((DAY + 7 * 3600) / SLOT); k < Math.floor((DAY + 17 * 3600) / SLOT); k++) {
        const p = plan(k, slow);
        if (!GAGS.includes(p.kind)) continue;
        const end = islanderAt((k + 1) * SLOT - 0.5, slow);
        if (end.clip === "signal" || end.clip === "lookOut" || end.clip === "shrug") continue;
        assert.notEqual(end.clip, "walk", `${p.kind} in slot ${k} still walking at its end`);
    }
});
