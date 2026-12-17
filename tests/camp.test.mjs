// Guards the camp: build steps land on mid-mornings in order and the brain turns up to do
// each one; storms leave logs he fetches one by one; the pile fills from beachcombing and is
// used up by the next step; and with a camp he still never teleports.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stepTimes, progressAt, hasRoof, STEP_DAYS, LOGS } from "../package/contents/ui/actors/camp.mjs";
import { plan, campAt, islanderAt, logsAt, SLOT, SPEED, RUN } from "../package/contents/ui/actors/choreography.mjs";
import { weatherOfSlot, WEATHER_SLOT } from "../package/contents/ui/world/weather.mjs";
import { planeAt, shipAt } from "../package/contents/ui/world/events.mjs";

const LON = 35.22;
const ARRIVAL = Date.UTC(2026, 5, 1, 17, 20) / 1000;
const CTX = { lat: 31.78, lon: LON, arrival: ARRIVAL };

test("build steps go up in order, mid-morning, from the first morning after arrival", () => {
    const times = stepTimes(ARRIVAL, LON, SLOT);
    assert.equal(times.length, STEP_DAYS.length);
    assert.ok(times[0] >= ARRIVAL + 1800 && times[0] - ARRIVAL < 86400 + 1800);
    for (let i = 0; i < times.length; i++) {
        const solar = ((times[i] / 3600 + LON / 15) % 24 + 24) % 24;
        assert.ok(Math.abs(solar - 10.5) < 0.05, `step ${i} at solar ${solar.toFixed(2)}`);
        if (i) assert.ok(times[i] > times[i - 1]);
    }
    const last = progressAt(times[14] + 1, ARRIVAL, LON, SLOT);
    assert.deepEqual([last.stage, last.step, last.done], [5, 3, 15]);
    assert.deepEqual([progressAt(times[3] - 1, ARRIVAL, LON, SLOT).stage, progressAt(times[3], ARRIVAL, LON, SLOT).stage], [1, 2]);
    assert.equal(progressAt(ARRIVAL - 5, ARRIVAL, LON, SLOT).done, 0);

});

test("only a finished roof keeps the rain off", () => {
    assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 12, 13, 15].map(hasRoof),
        [false, false, false, true, false, true, true, false, false, true, true, true, true]);
});

test("he is at the camp, building, when each step goes up (unless something flies or sails by)", () => {
    for (const t of stepTimes(ARRIVAL, LON, SLOT)) {
        const k = Math.floor(t / SLOT);
        assert.equal(plan(k, CTX).kind, "build");
        if (planeAt(t - 1) || shipAt(t - 1)) continue;
        assert.equal(islanderAt(t - 1, CTX).clip, "hit");
    }
});

test("a storm's logs are fetched one by one, and the pile is used up by the next step", () => {
    const k0 = Math.floor(ARRIVAL / WEATHER_SLOT);
    let storm = null;
    for (let k = k0; !storm; k++) {
        assert.ok(k < k0 + 2000, "no storm within 2000 weather slots");
        if (weatherOfSlot(k).kind === "storm") storm = weatherOfSlot(k);
    }
    const after = storm.end + 1;
    assert.deepEqual(logsAt(after, CTX), [0, 1, 2]);
    const fetches = [], k1 = Math.floor(after / SLOT);
    for (let k = k1; fetches.length < 3; k++) {
        assert.ok(k < k1 + 2000, `${fetches.length} of the three logs fetched within 2000 slots`);
        const p = plan(k, CTX);
        if (p.kind === "comb" && p.log !== undefined) fetches.push({ k, log: p.log });
    }
    assert.deepEqual(fetches.map(f => f.log), [0, 1, 2]);
    assert.deepEqual(logsAt(fetches[1].k * SLOT + 1, CTX), [2]);
    assert.deepEqual(logsAt(fetches[2].k * SLOT + 1, CTX), []);
    for (const f of fetches) assert.ok(Math.hypot(plan(f.k, CTX).spot.u - LOGS[f.log].u, plan(f.k, CTX).spot.v - LOGS[f.log].v) < 0.2);

    const times = stepTimes(ARRIVAL, LON, SLOT);
    const before = campAt(times[5] - 1, CTX).pile, then = campAt(times[5] + SLOT, CTX).pile;
    assert.ok(before > 0 && before <= 6, `pile ${before} before a step`);
    assert.ok(then <= 1, `pile ${then} just after a step`);
});

test("a day at the camp: no teleporting", () => {
    const day = stepTimes(ARRIVAL, LON, SLOT)[4] - 12 * 3600;
    const maxSpeed = Math.PI / 2 * SPEED * RUN / 1.25;
    let prev = islanderAt(day, CTX);
    for (let t = day + 0.1; t < day + 86400; t += 0.1) {
        const cur = islanderAt(t, CTX);
        const moved = Math.hypot(cur.u - prev.u, cur.v - prev.v);
        assert.ok(moved <= maxSpeed * 0.1 * 1.05 + 1e-9, `jump of ${moved.toFixed(3)} at ${new Date(t * 1000).toISOString()} (${prev.clip} -> ${cur.clip})`);
        prev = cur;
    }
});

test("the boat: three afternoons building, then he launches it, it sinks, and he swims back", async () => {
    const { boatAttempt } = await import("../package/contents/ui/actors/camp.mjs");
    const a = boatAttempt(0, ARRIVAL, LON, SLOT);
    for (const [i, st] of a.steps.entries()) assert.equal(plan(Math.floor(st / SLOT), CTX).kind, "boatBuild", `step ${i}`);
    const k = Math.floor(a.launch / SLOT);
    assert.equal(plan(k, CTX).kind, "launch");
    const seen = new Set();
    let prev = islanderAt(k * SLOT, CTX), boat = false, sank = false;
    for (let t = k * SLOT + 0.1; t < (k + 1) * SLOT; t += 0.1) {
        const s = islanderAt(t, CTX);
        seen.add(s.clip);
        if (s.props.boat) boat = true;
        if (s.props.boat && s.props.boat.sink > 30) sank = true;
        assert.ok(Math.hypot(s.u - prev.u, s.v - prev.v) < 0.06, `jump at ${t - k * SLOT}`);
        prev = s;
    }
    assert.ok(boat && sank, "the boat floats and sinks");
    for (const clip of ["walk", "celebrate", "swim", "facepalm"]) assert.ok(seen.has(clip), `no ${clip}`);
    assert.ok(prev.v < 1 && !prev.sink, "back on dry sand");
    assert.equal(campAt(k * SLOT + SLOT + 1, CTX).boat.gone, true);
});

// The fire lies further back than the boat, so where the hull covers it on screen the hull
// hides it, three evenings in every three weeks.
test("the boat on the beach leaves the campfire in sight", async () => {
    const { BOAT_SITE } = await import("../package/contents/ui/actors/camp.mjs");
    const { CAMPFIRE } = await import("../package/contents/ui/actors/choreography.mjs");
    const { boatParts } = await import("../package/contents/ui/world/boat.mjs");
    const { point, unit } = await import("../package/contents/ui/world/ground.mjs");
    // (The hull's ends, read off its drawing; the fire's stones lie 10 out, 2.4 across, in Props.qml.)
    const xs = boatParts(1).flatMap(p => p.d.match(/-?\d+(\.\d+)?/g).map(Number).filter((n, i) => i % 2 === 0));
    const boat = point(BOAT_SITE.u, BOAT_SITE.v).x, k = unit(BOAT_SITE.v);
    const fire = point(CAMPFIRE.u, CAMPFIRE.v).x, half = 12.4 * unit(CAMPFIRE.v);
    assert.ok(CAMPFIRE.v < BOAT_SITE.v, "the fire is behind the boat");
    const hull = [boat + Math.min(...xs) * k, boat + Math.max(...xs) * k];
    assert.ok(hull[0] > fire + half || hull[1] < fire - half,
              `hull ${hull.map(x => x.toFixed(3))} across the fire ${(fire - half).toFixed(3)}..${(fire + half).toFixed(3)}`);
});

// A step put off past a day he keeps must not land on the next step's day, or two stages go up
// at once (for the shelter in one install in 45, for the privy in one in 90).
test("each building step falls on a later day than the one before, even put off past a day he keeps", async () => {
    const Camp = await import("../package/contents/ui/actors/camp.mjs");
    const base = { lat: 31.78, lon: 35.22, calendar: { tz: 180, sets: { jewish: true, israeli: true, christian: true, secular: true }, shabbat: true } };
    const apart = (a, what) => { for (let i = 1; i < a.length; i++) assert.ok(a[i] - a[i - 1] >= 43200, `${what}: steps ${i - 1} and ${i} on one day`); };
    for (let d = 0; d < 400; d++) {
        const arrival = Date.parse("2026-01-01T07:00:00Z") / 1000 + d * 86400, rest = Camp.restOf(Object.assign({ arrival }, base));
        apart(Camp.stepTimes(arrival, 35.22, 90, 0, rest), `shelter, arrival day ${d}`);
        apart(Camp.privyTimes(arrival, 35.22, 90, 0, rest), `privy, arrival day ${d}`);
        if (d % 40 === 0) for (let k = 0; k < 60; k++) {
            const b = Camp.boatAttempt(k, arrival, 35.22, 90, 0, rest);
            apart(b.steps.concat([b.launch + 1]), `boat ${k}, arrival day ${d}`);
        }
    }
});

// Each island builds 48 minutes after the one before, starting again at the fifth: run on
// without end, the fifth island's building would run into his midday trim and the eighth's past
// dusk in winter.
test("the islands' building hours go round every four", () => {
    const hour = seed => ((stepTimes(ARRIVAL, LON, SLOT, seed)[0] - 3 * 3600 + 86400) % 86400) / 3600;
    for (let s = 1; s < 4; s++)
        assert.ok(Math.abs(hour(s) - hour(0) - 0.8 * s) < SLOT / 3600 + 1e-9, "island " + s + " keeps its hour");
    assert.ok(Math.abs(hour(4) - hour(0)) < SLOT / 3600 + 1e-9, "the fifth works at the first one's hour");
    assert.ok(Math.abs(hour(7) - hour(3)) < SLOT / 3600 + 1e-9);
});

// A coconut knocked from the palm must not roll into the shelter's walls: on the sand beside them
// it would show against the wall. Where its way crosses a part standing on the sand it rests in
// front.
test("a coconut knocked from the palm rests in front of the shelter, not against its walls", async () => {
    const { shelterAcross } = await import("../package/contents/ui/world/shelter.mjs");
    assert.equal(shelterAcross(3, 9, -110, -90), false);
    assert.equal(shelterAcross(3, 9, -95, -80), true);
    assert.equal(shelterAcross(4, 12, -50, -30, 20), false, "under the stilt hut, between its stilts");
    assert.equal(shelterAcross(4, 12, -50, -30, 50), true, "too big to pass under it");
    assert.equal(shelterAcross(4, 12, -60, -50, 20), true, "against a stilt");
    assert.equal(shelterAcross(0, 0, -200, 200), false, "no shelter yet");
    const look = readFileSync(new URL("../package/contents/ui/looks/FlatLook.qml", import.meta.url), "utf8");
    assert.match(look, /Shelter\.shelterAcross\(scene\.camp\.stage, scene\.camp\.step,/);
    assert.match(look, /y: from\.y \+ \(rest - from\.y\) \* fall \* fall/);
});

test("a hut with its walls up and no roof yet shows the inside of its back wall over the front one", async () => {
    // Walls drawn as a front and one side alone, with nothing behind the front wall's top, look
    // like a stage flat: the back wall must run behind it, from its left-hand end to the side wall.
    const { shelterParts } = await import("../package/contents/ui/world/shelter.mjs");
    const points = part => (part.d || "").includes("A") ? [] : (part.d || "").match(/-?\d+(\.\d+)?/g).map(Number)
        .reduce((out, n, i, all) => (i % 2 ? out : out.concat([[n, all[i + 1]]])), []);
    for (const [stage, lift] of [[3, 0], [4, 46]]) {
        const top = shelterParts(stage, 2).flatMap(points).filter(([, y]) => y <= -84 - lift);
        assert.ok(top.some(([x]) => x <= -40) && top.some(([x]) => x >= 78), `stage ${stage}: no back wall over the front one`);
    }
});
