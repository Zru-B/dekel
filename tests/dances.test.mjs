// Guards his dancing: several moves, strung into routines that differ from one dance to the
// next; nothing in them jumps; a dance ends with a bow where it began; round the campfire he
// goes right round it; and with music on the computer he doesn't do one thing all the while.
import { test } from "node:test";
import assert from "node:assert/strict";
import { CLIPS, samplePose, JOINTS } from "../package/contents/ui/actors/animation.mjs";
import { MOVES, MOVE, TWIRL, LAP, moveOf, dancing, roundFire } from "../package/contents/ui/actors/dances.mjs";
import { islanderAt, plan, slotAt, timeOf, CAMPFIRE, SLOT, PACE } from "../package/contents/ui/actors/choreography.mjs";

const SPOT = { u: 0.3, v: 0.4 };

test("ten moves, each with a clip of its own that plays", () => {
    assert.ok(MOVES.length >= 10);
    const clips = new Set();
    for (let i = 0; i < MOVES.length; i++) {
        // (The move as the opening of a routine: `first` picks it.)
        const seen = new Set();
        for (let t = 0.3; t < MOVE - 0.3; t += 0.1) seen.add(dancing(SPOT, t, 1, (i + 0.5) / MOVES.length).clip);
        seen.delete("idle");
        assert.equal(seen.size, 1, `${MOVES[i]}: ${[...seen]}`);
        const clip = [...seen][0];
        assert.ok(CLIPS[clip], `${MOVES[i]} has a clip (${clip})`);
        clips.add(clip);
    }
    assert.equal(clips.size, MOVES.length, "no two moves look the same");
    for (const name of ["twirl", "stomp", "bow", "hail"].concat([...clips])) {
        const pose = samplePose(name, 0.37);
        for (const j of JOINTS) assert.ok(Number.isFinite(pose[j]), `${name}.${j}`);
    }
});

test("a routine never does the same move twice running, and no two dances go alike", () => {
    const routines = new Set(), used = new Set();
    for (let k = 1; k <= 200; k++) {
        const r = [0, 1, 2, 3].map(i => moveOf(k * 13.7, i, (k % 10 + 0.5) / 10));
        for (let i = 1; i < r.length; i++) assert.notEqual(r[i], r[i - 1], `dance ${k}: ${r}`);
        r.forEach(m => used.add(m));
        routines.add(r.join(">"));
    }
    assert.equal(used.size, MOVES.length, "every move turns up");
    assert.ok(routines.size > 150, `${routines.size} different routines in 200`);
});

test("nothing in a routine jumps, and every move begins and ends on his spot", () => {
    for (let k = 1; k <= 40; k++) {
        let prev = dancing(SPOT, 0, k * 7.3);
        for (let t = 0.05; t < 6 * MOVE; t += 0.05) {
            const s = dancing(SPOT, t, k * 7.3);
            assert.ok(Math.hypot(s.u - prev.u, s.v - prev.v) < 0.02, `dance ${k} jumps at ${t.toFixed(2)} (${prev.clip} -> ${s.clip})`);
            assert.ok(Math.abs(s.u - SPOT.u) <= 0.17 && s.v === SPOT.v, "he stays about his spot");
            prev = s;
        }
        for (let i = 1; i <= 5; i++) {
            const at = dancing(SPOT, i * MOVE + TWIRL / 2, k * 7.3);
            assert.equal(at.clip, "twirl", "a twirl into each new move");
            assert.ok(Math.abs(at.u - SPOT.u) < 1e-9);
        }
    }
});

const ctx = { lat: 31.78, lon: 35.22, pace: PACE, weather: false, calendar: { tz: 120, sets: {}, shabbat: false } };
const at = iso => Date.parse(iso) / 1000;

test("the dance: a routine of four moves and a bow, back where it began", () => {
    const forced = Object.assign({}, ctx, { force: "dance:0.31" });
    const k = slotAt(at("2026-11-22T10:00:00+02:00"), forced), p = plan(k, forced), clips = [];
    for (let t = timeOf(k, forced); t < timeOf(k + 1, forced); t += 0.1) {
        const s = islanderAt(t, forced);
        if (s.clip !== "walk" && clips[clips.length - 1] !== s.clip) clips.push(s.clip);
    }
    assert.ok(clips.includes("twirl") && clips.includes("bow"), clips.join(" "));
    assert.ok(new Set(clips).size >= 6, `several things in it: ${clips.join(" ")}`);
    const end = islanderAt(timeOf(k + 1, forced) - 1, forced);
    assert.equal(end.clip, "idle");
    assert.ok(Math.hypot(end.u - p.spot.u, end.v - p.spot.v) < 1e-6);
});

test("round the campfire: right round it, twice, facing the flames, and back to his place", () => {
    const spot = { u: CAMPFIRE.u + 0.24, v: CAMPFIRE.v + 0.02 };
    let behind = 0, front = 0, prev = roundFire(spot, CAMPFIRE, 0);
    assert.ok(Math.hypot(prev.u - spot.u, prev.v - spot.v) < 1e-9, "from his place by it");
    for (let t = 0.05; t < 2 * LAP; t += 0.05) {
        const s = roundFire(spot, CAMPFIRE, t);
        assert.equal(s.clip, "stomp");
        assert.ok(Math.hypot(s.u - prev.u, s.v - prev.v) < 0.02, "no jumps");
        const d = Math.hypot((s.u - CAMPFIRE.u) / 0.24, (s.v - spot.v) / 0.14);
        assert.ok(Math.abs(d - 1) < 1e-6, "on the ring");
        // Behind the fire he faces us; in front of it, the fire (his back to us).
        if (s.v < spot.v - 0.1) { behind++; assert.ok(Math.abs(s.heading) < 45); }
        if (s.v > spot.v + 0.1) { front++; assert.ok(Math.abs(s.heading) > 135); }
        prev = s;
    }
    assert.ok(behind > 50 && front > 50);
    assert.equal(roundFire(spot, CAMPFIRE, 2 * LAP), null, "two laps, and it is over");
    assert.ok(Math.hypot(prev.u - spot.u, prev.v - spot.v) < 0.02, "back by his place");
});

test("music on the computer: he dances through his idle slots, and not one move all the while", () => {
    const loud = Object.assign({}, ctx, { music: true, gagRate: 0 });
    const clips = new Set();
    for (let k = slotAt(at("2026-11-22T10:00:00+02:00"), loud); k < slotAt(at("2026-11-22T10:10:00+02:00"), loud); k++) {
        if (plan(k, loud).kind !== "idle") continue;
        for (let t = timeOf(k, loud) + 20; t < timeOf(k + 1, loud); t += 0.5) clips.add(islanderAt(t, loud).clip);
    }
    clips.delete("walk"); clips.delete("idle"); clips.delete("twirl");
    assert.ok(clips.size >= 4, `in ten minutes: ${[...clips].join(" ")}`);
});
