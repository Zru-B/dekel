// Guards the rain: the ground wet while it falls and drying afterwards; him under his roof and
// dry once he has one, at a run to get there; with none, under the palm with a leaf over his
// head, wet through and angrier the longer it lasts; and that anger is always given a measure
// (the looks redden his face by it).
import { test } from "node:test";
import assert from "node:assert/strict";
import { islanderAt, plan, slotAt, timeOf, PACE } from "../package/contents/ui/actors/choreography.mjs";
import { weatherAt, weatherOfSlot, groundWet, rainingSince, WEATHER_SLOT, RAMP, DRY } from "../package/contents/ui/world/weather.mjs";

const at = iso => Date.parse(iso) / 1000;
const DAY = 86400, FROM = at("2026-11-20T00:00:00+02:00");
const ctxOf = arrival => ({ lat: 31.78, lon: 35.22, arrival, pace: PACE, gagRate: 0.33, weather: true,
    islands: [{ x: 960, unit: 400, gender: "man" }], me: 0, seed: 0,
    calendar: { tz: 120, sets: { jewish: true, israeli: true, christian: true, secular: true }, shabbat: true }, world: { left: 0, width: 1920 } });
// The first spell of plain rain around the middle of a day, half an hour of it or more.
function spell() {
    const w0 = Math.floor(FROM / WEATHER_SLOT);
    for (let w = w0; w < w0 + 2000; w++) {
        const s = weatherOfSlot(w), hour = ((s.start + 7200) % DAY) / 3600;
        if (s.kind === "rain" && hour > 9 && hour < 14 && s.end - s.start >= 1800) return s;
    }
    assert.fail("no midday rain within 2000 weather slots");
}
// His states through the spell (a quarter of an hour either side), ten a second, with no jumps.
function through(ctx, s, from = s.start - 900, to = s.end + 900) {
    const states = [];
    let prev = null;
    for (let t = from; t < to; t += 0.1) {
        const c = islanderAt(t, ctx);
        if (prev) assert.ok(Math.hypot(c.u - prev.u, c.v - prev.v) < 0.075, `jump at ${new Date(t * 1000).toISOString()} (${prev.clip} -> ${c.clip})`);
        states.push(Object.assign({ t }, c));
        prev = c;
    }
    return states;
}

test("the ground is wet while it rains, and dries out afterwards", () => {
    const s = spell();
    assert.equal(groundWet(s.start - RAMP - 120), 0, "dry before");
    assert.equal(groundWet((s.start + s.end) / 2), 1, "wet through in the rain");
    let last = 1;
    for (let t = s.end; t < s.end + RAMP + DRY + 120; t += 60) {
        const wet = groundWet(t);
        assert.ok(wet <= last + 1e-9 && wet >= 0, "only ever drier");
        last = wet;
    }
    assert.ok(groundWet(s.end + DRY / 2) > 0.4 && groundWet(s.end + DRY / 2) < 0.85, `half dry, halfway (${groundWet(s.end + DRY / 2).toFixed(2)})`);
    assert.equal(groundWet(s.end + RAMP + DRY + 60), 0, "dry again");
    assert.equal(rainingSince(s.start - RAMP - 60), null);
    assert.ok(rainingSince(s.start + 600) < s.start && rainingSince(s.start + 600) > s.start - RAMP);
});

test("with a roof he runs for it, lies there dry, and comes out when it stops", () => {
    const s = spell(), ctx = ctxOf(s.start - 9 * DAY), states = through(ctx, s);
    const first = slotAt(s.start - RAMP, ctx), last = slotAt(s.end + RAMP, ctx);
    // Slots he spends under it from end to end (he was there already when they began).
    const under = j => plan(j, ctx).kind === "shelter" && !!plan(j, ctx).bed;
    const settled = [];
    for (let j = first; j <= last; j++) if (under(j) && under(j - 1)) settled.push(j);
    assert.ok(settled.length > 10, `${settled.length} slots under his roof`);
    // Through them he is indoors and dry, awake, and not angry about anything.
    const thick = states.filter(c => settled.includes(slotAt(c.t, ctx)));
    assert.ok(thick.every(c => c.indoors && !c.soaked && !c.anger), "indoors, dry and calm");
    assert.ok(thick.every(c => !c.bubble || c.bubble.icon !== "zzz"), "awake");
    // He got there at a run, if he had any way to go.
    let covering = null;
    for (let j = first; j <= last && covering === null; j++) if (under(j) && plan(j - 1, ctx).kind !== "shelter") covering = j;
    assert.ok(covering !== null, "a slot in which he takes cover");
    const going = states.filter(c => c.t >= timeOf(covering, ctx) && c.t < timeOf(covering + 1, ctx) && !c.indoors);
    let fastest = 0;
    for (let i = 1; i < going.length; i++) fastest = Math.max(fastest, Math.hypot(going[i].u - going[i - 1].u, going[i].v - going[i - 1].v) / 0.1);
    const walked = Math.hypot(going[0].u - going[going.length - 1].u, going[0].v - going[going.length - 1].v);
    if (walked > 0.3) assert.ok(fastest > 0.2 * PACE, `at a run (${fastest.toFixed(2)} a second)`);
    // And afterwards he is out again.
    assert.ok(!states[states.length - 1].indoors, "out again");
});

test("with no roof he stands under a leaf, wet through, and gets angrier as it goes on", () => {
    const s = spell(), ctx = ctxOf(s.start - 2 * DAY), states = through(ctx, s);
    const out = j => plan(j, ctx).kind === "shelter" && !plan(j, ctx).bed && !plan(j, ctx).catchRain;
    let outs = 0;
    for (let j = slotAt(s.start, ctx); j <= slotAt(s.end, ctx); j++) if (out(j)) outs++;
    assert.ok(outs > 10, `no roof yet: ${outs} slots out in it`);
    const thick = states.filter(c => c.t > s.start + 300 && c.t < s.end - 60);
    assert.ok(thick.every(c => c.soaked), "wet through");
    const under = thick.filter(c => c.props && c.props.leaf === true);
    const fists = thick.filter(c => c.clip === "fist" && out(slotAt(c.t, ctx)) && out(slotAt(c.t, ctx) - 1));
    assert.ok(under.length > thick.length / 3, "mostly under his leaf");
    assert.ok(fists.length > 100, "and now and then he has had enough");
    assert.ok(fists.every(c => c.anger > 0 && c.anger <= 1 && c.props.leaf === "down"), "his fist at the sky, the leaf down");
    assert.ok(fists[0].anger < 0.7 && fists[fists.length - 1].anger === 1, `crosser as it goes on (${fists[0].anger.toFixed(2)} to ${fists[fists.length - 1].anger.toFixed(2)})`);
    for (let i = 1; i < fists.length; i++) assert.ok(fists[i].anger >= fists[i - 1].anger - 1e-9, "never calmer while it lasts");
    // Dry before it began.
    assert.ok(!states[0].soaked || weatherAt(states[0].t).rain > 0.3);
});

test("out in the rain he is wet; wherever he shakes his fist, his anger has a measure", () => {
    const s = spell();
    for (const days of [2, 9, 40]) {
        const ctx = ctxOf(s.start - days * DAY);
        for (let t = s.start - RAMP; t < s.end + RAMP; t += 7.3) {
            const c = islanderAt(t, ctx);
            if (weatherAt(Math.floor(t)).rain > 0.3 && !c.indoors) assert.equal(c.soaked, true, `out in it at ${new Date(t * 1000).toISOString()} (${c.clip})`);
        }
    }
    // Fair weather, a week of it: every fist has its measure, and they are not all alike.
    const ctx = Object.assign(ctxOf(at("2026-10-10T10:00:00+02:00")), { weather: false }), seen = new Set();
    for (let t = FROM; t < FROM + 7 * DAY; t += 1.7) {
        const c = islanderAt(t, ctx);
        if (c.clip === "fist" || (c.bubble && c.bubble.icon === "grawlix")) {
            assert.ok(c.anger > 0 && c.anger <= 1, `anger ${c.anger} (${c.clip})`);
            seen.add(c.anger.toFixed(2));
        } else assert.ok(c.anger === undefined || c.anger >= 0);
    }
    assert.ok(seen.size >= 3, `${seen.size} degrees of anger in a week`);
    const levels = [...seen].map(Number);
    assert.ok(Math.min(...levels) < 0.3 && Math.max(...levels) > 0.6, "sometimes mild (no red face), sometimes furious");
});
