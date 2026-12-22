// Guards the juggling: his hands and the coconuts follow one pattern, so a coconut he holds lies
// in his hand, and one in the air has left one hand and lands in the other.
import { test } from "node:test";
import assert from "node:assert/strict";
import { CLIPS, JUGGLE, juggled, samplePose, handPosition, headPosition } from "../package/contents/ui/actors/animation.mjs";
import { islanderAt, SLOT } from "../package/contents/ui/actors/choreography.mjs";

const CYCLE = 6 * JUGGLE.beat, STEP = JUGGLE.beat / 80, RADIUS = 5.2;

// Which hand a coconut lies on ("right", "left"), or "air".
function holder(coconut, time) {
    const pose = samplePose("juggle", time);
    for (const which of ["right", "left"]) {
        const hand = handPosition(pose, "front", which), inward = which === "right" ? JUGGLE.rest.inward : -JUGGLE.rest.inward;
        if (Math.hypot(coconut.x - hand.x - inward, coconut.y - hand.y + JUGGLE.rest.up) < 1e-6) return which;
    }
    return "air";
}

test("juggling: a coconut is in a hand or in the air, one to a hand, and none ever jumps", () => {
    let prev = juggled(0);
    for (let t = STEP; t < 2 * CYCLE; t += STEP) {
        const now = juggled(t), held = now.map(c => holder(c, t));
        assert.equal(now.length, 3);
        now.forEach((c, i) => assert.ok(Math.hypot(c.x - prev[i].x, c.y - prev[i].y) < 2, `coconut ${i} jumps at ${t.toFixed(3)}`));
        for (const which of ["right", "left"])
            assert.ok(held.filter(h => h === which).length <= 1, `two in his ${which} hand at ${t.toFixed(3)}`);
        assert.ok(held.includes("air"), `none in the air at ${t.toFixed(3)}`);
        prev = now;
    }
});

test("juggling: each coconut goes from one hand over his head to the other, a toss every beat", () => {
    const hatTop = headPosition(samplePose("juggle", 0), "front").y - 13;
    for (let i = 0; i < 3; i++) {
        // (From where this coconut has just landed in his right hand.)
        const start = 2 * i * JUGGLE.beat + STEP / 2;
        const path = [];
        let top = 0;
        for (let n = 0; n < Math.round(CYCLE / STEP) - 1; n++) {
            const t = start + n * STEP, c = juggled(t)[i], h = holder(c, t);
            if (path[path.length - 1] !== h) path.push(h);
            top = Math.min(top, c.y);
        }
        assert.deepEqual(path, ["right", "air", "left", "air"], `coconut ${i}`);
        assert.ok(top + RADIUS < hatTop, `coconut ${i} clears his hat: ${top.toFixed(1)}`);
    }
    // Hands let go in turn, a beat apart.
    const tosses = [];
    let was = juggled(0).map(c => holder(c, 0));
    for (let t = STEP; t < CYCLE; t += STEP) {
        const now = juggled(t).map(c => holder(c, t));
        now.forEach((h, i) => { if (h === "air" && was[i] !== "air") tosses.push({ t, from: was[i] }); });
        was = now;
    }
    assert.equal(tosses.length, 6);
    tosses.forEach((toss, n) => {
        if (n === 0) return;
        assert.notEqual(toss.from, tosses[n - 1].from, "the same hand twice running");
        assert.ok(Math.abs(toss.t - tosses[n - 1].t - JUGGLE.beat) < 2 * STEP, `toss ${n} off the beat`);
    });
});

test("juggling: two coconuts passing in the air stay two", () => {
    let nearest = Infinity;
    for (let t = 0; t < CYCLE; t += STEP) {
        const c = juggled(t);
        for (let i = 0; i < 3; i++)
            for (let j = i + 1; j < 3; j++) nearest = Math.min(nearest, Math.hypot(c[i].x - c[j].x, c[i].y - c[j].y));
    }
    assert.ok(nearest > 1.5 * RADIUS, `their middles come within ${nearest.toFixed(1)}`);
});

test("juggling: his hands stay out at his sides, and his elbows never fold back on themselves", () => {
    for (let t = 0; t < CLIPS.juggle.duration; t += STEP) {
        const pose = samplePose("juggle", t);
        for (const which of ["right", "left"]) {
            const hand = handPosition(pose, "front", which);
            assert.ok(Math.abs(hand.x) > 22 && Math.abs(hand.x) < 40 && hand.y > -72 && hand.y < -52, `${which} hand at ${hand.x.toFixed(1)}, ${hand.y.toFixed(1)}`);
            assert.ok(pose[which + "Shoulder"] > -15 && pose[which + "Shoulder"] < 35, `${which} shoulder ${pose[which + "Shoulder"].toFixed(0)}`);
            assert.ok(pose[which + "Elbow"] > 40 && pose[which + "Elbow"] < 135, `${which} elbow ${pose[which + "Elbow"].toFixed(0)}`);
        }
    }
});

test("juggling on the island: the coconuts keep his arms' time, and the beach ball has its own clip", () => {
    const ctx = { lat: 31.78, lon: 35.22, weather: false, force: "juggle:0.6" };
    const k0 = Math.floor(Date.UTC(2026, 5, 21, 7) / 1000 / SLOT);
    let seen = 0;
    for (let t = k0 * SLOT; t < (k0 + 2) * SLOT; t += 0.25) {
        const s = islanderAt(t, ctx);
        if (!s.props || !s.props.juggle) continue;
        seen++;
        assert.equal(s.clip, "juggle");
        assert.equal(s.props.juggle.t, s.clipTime * s.rate);
    }
    assert.ok(seen > 40, `he juggled for ${seen / 4} s`);
    assert.ok(CLIPS.keepUp && CLIPS.keepUp.keys, "the beach ball's clip");
    let ball = 0;
    for (let n = 0; n < 40 && !ball; n++) {
        const T = Date.UTC(2026, 5, 21, 10) / 1000 + n * 977, poked = { lat: 31.78, lon: 35.22, weather: false, pokes: [{ t: T, kind: "crate" }] };
        for (let t = T; t < T + 80; t += 0.5) {
            const s = islanderAt(t, poked);
            if (s.props && s.props.ball && s.props.ball.lost === undefined) { ball++; assert.equal(s.clip, "keepUp"); }
        }
    }
    assert.ok(ball > 0, "no crate brought a ball");
});
