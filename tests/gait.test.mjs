// Guards the walk against the marionette look: a planted foot must stay fixed on the ground
// while the body passes over it, and knees must never bend backwards.
import { test } from "node:test";
import assert from "node:assert/strict";
import { GAIT, gaitPose, poseFor, walkDistance } from "../package/contents/ui/actors/animation.mjs";

const RAD = Math.PI / 180;

// Ankle position (y up, relative to the ground point under the hip) from the pose's angles.
function ankle(pose, side) {
    const s = pose[side + "HipSwing"] * RAD, b = pose[side + "KneeBend"] * RAD;
    const h = GAIT.hipHeight - pose.bob;
    return {
        x: GAIT.thigh * Math.sin(s) + GAIT.shin * Math.sin(s - b),
        y: h - GAIT.thigh * Math.cos(s) - GAIT.shin * Math.cos(s - b),
    };
}

test("a planted foot stays put on the ground while the body walks over it", () => {
    for (const side of ["right", "left"]) {
        const offset = side === "right" ? 0 : 0.5;
        let first = null;
        for (let p = 0.05; p <= 0.4; p += 0.01) {
            const distance = (p - offset + 1) % 1 * GAIT.cycle + GAIT.cycle * 3;
            const a = ankle(gaitPose("side", distance), side);
            const world = distance + a.x;
            first ??= world;
            assert.ok(Math.abs(world - first) < 0.3, `${side} foot slides ${(world - first).toFixed(2)} at ${p.toFixed(2)}`);
            assert.ok(Math.abs(a.y - GAIT.ankleHeight) < 0.3, `${side} ankle off the ground: ${a.y.toFixed(2)}`);
        }
    }
});

// Walking at a slant into the island, seen side-on, he crosses the screen slower than he walks:
// his strides are foreshortened to match, or the planted foot slides back under him.
test("seen side-on at a slant, a planted foot stays put on the screen", () => {
    for (const across of [0.95, 0.8, 0.65]) {
        let first = null;
        for (let p = 0.05; p <= 0.4; p += 0.01) {
            const distance = p * GAIT.cycle + GAIT.cycle * 3;
            const world = distance * across + ankle(gaitPose("side", distance, across), "right").x;
            first ??= world;
            assert.ok(Math.abs(world - first) < 0.3, `at ${across} across the foot slides ${(world - first).toFixed(2)} at ${p.toFixed(2)}`);
        }
    }
});

// A walk into the island counts its depth as true ground: counted as drawn (a fifth as tall as
// it is deep, and then some), seen from behind he would take a step every two or three seconds,
// gliding.
test("he steps as often walking into the island or out of it as walking across it", () => {
    const units = 219, across = walkDistance({ walked: 1, dirU: 1, dirV: 0 }, units);
    for (const [dirU, dirV] of [[0, -1], [0, 1], [0.6, -0.8], [-0.28, 0.96]])
        assert.ok(Math.abs(walkDistance({ walked: 1, dirU, dirV }, units) - across) < 1e-9, `${dirU}, ${dirV}`);
    // (And the legs are where that distance puts them, seen from behind as from the side.)
    const away = { clip: "walk", walked: 0.1, dirU: 0, dirV: -1, heading: 180 };
    assert.deepEqual(poseFor(away, "back", units), gaitPose("back", 0.1 * units));
    const slant = { clip: "walk", walked: 0.1, dirU: 0.8, dirV: -0.6, heading: 127 };
    assert.deepEqual(poseFor(slant, "right", units), gaitPose("side", 0.1 * units, 0.8));
});

test("knees bend only one way and the swing foot clears the ground", () => {
    for (let d = 0; d < GAIT.cycle; d += 0.5) {
        const pose = gaitPose("side", d);
        for (const side of ["right", "left"]) {
            assert.ok(pose[side + "KneeBend"] >= -0.01, `knee hyperextends at ${d}`);
            assert.ok(ankle(pose, side).y >= GAIT.ankleHeight - 0.3, `foot through the ground at ${d}`);
        }
    }
});

test("the body dips at double support and rises over the standing leg", () => {
    const contact = gaitPose("side", 0).bob, passing = gaitPose("side", GAIT.cycle * 0.25).bob;
    assert.ok(contact > passing + 2, `contact ${contact} vs passing ${passing}`);
});

// A walk asked for before it starts (the second pirate's, waiting his turn) must not turn him
// past where he faces: it would be a full spin and more as the time to his start grows.
test("before a walk starts he faces where he did, on a line or along a route", async () => {
    const { walk, walkRoute } = await import("../package/contents/ui/actors/moves.mjs");
    const from = { u: 0, v: 0 }, to = { u: 0.5, v: 0.2 }, round = [from, { u: 0.2, v: 0.4 }, to];
    for (const early of [0.1, 1, 5, 30]) {
        assert.equal(walk(from, to, 100, 100 - early, 0.2, 40, -90).heading, 40, `${early} s early`);
        assert.equal(walkRoute(round, 100, 100 - early, 0.2, 40, -90).heading, 40, `${early} s early, round`);
    }
});
