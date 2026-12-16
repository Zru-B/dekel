// Guards the arrival stories: every story can come up, neighbours arrive differently, nobody
// teleports while one is told, and they walk into their day without a jump when it ends.
import { test } from "node:test";
import assert from "node:assert/strict";
import { STORIES, storyOf, arrivalAt, arrivalScene } from "../package/contents/ui/actors/arrival.mjs";
import { islanderAt } from "../package/contents/ui/actors/choreography.mjs";

const A = Date.UTC(2026, 5, 21, 7, 30) / 1000;
const CTX = { lat: 31.78, lon: 35.22, arrival: A, pace: 1, gagRate: 0.33 };
const where = s => s.sea ? { u: s.sea.u, v: s.v, d: s.sea.d } : { u: s.u, v: s.v, d: 0 };

test("every story comes up, and neighbours arrive differently", () => {
    const seen = new Set();
    for (let i = 0; i < 400; i++) seen.add(storyOf({ arrival: A + i * 977.3 }).kind);
    assert.deepEqual([...seen].sort(), [...STORIES].sort());
    for (let i = 0; i < 50; i++) {
        const a = A + i * 3131.7;
        assert.notEqual(storyOf({ arrival: a, seed: 0 }).kind, storyOf({ arrival: a, seed: 1 }).kind);
    }
});

test("each story: no teleporting, and into the day without a jump", () => {
    for (const kind of STORIES) {
        const ctx = Object.assign({}, CTX, { force: "arrive:" + kind });
        const S = storyOf(ctx);
        let prev = null;
        for (let t = A; t < S.back + 5; t += 0.1) {
            const s = islanderAt(t, ctx);
            if (prev && !prev.away && !s.away) {
                const a = where(prev), b = where(s);
                const step = Math.hypot(b.u - a.u, b.v - a.v, (b.d - a.d) * 3);
                assert.ok(step < 0.12, `${kind}: jumped ${step.toFixed(3)} at ${(t - A).toFixed(1)}s`);
            }
            prev = s;
        }
        assert.equal(arrivalAt(S.back + 1, ctx, () => ({ u: 0, v: 0 })), null);
    }
});

test("nothing before they arrive, and no story without an arrival", () => {
    assert.equal(arrivalAt(A - 1, CTX, () => ({ u: 0, v: 0 })), null);
    assert.equal(arrivalAt(A + 5, { lat: 31.78 }, () => ({ u: 0, v: 0 })), null);
    assert.equal(arrivalScene(A + 3600, CTX), null);
});

test("the stories that need a liner, a whale or a plane say so", () => {
    const scene = (kind, s) => arrivalScene(A + s, Object.assign({}, CTX, { force: "arrive:" + kind })) || {};
    assert.ok(scene("selfie", 3).ship);
    assert.ok(scene("whale", 8).whale && scene("whale", 8.5).whale.spout >= 0);
    assert.ok(scene("parachute", 2).plane);
    assert.deepEqual(scene("lilo", 3), {});
});

// Guards the liner's size on screen: drawn halfway out it would look nearly as long as the
// island and seem moored behind it. (FlatLook's numbers: seaPoint scales by 1 - 0.8 d, the island
// is 0.52 screen heights wide, and one of his units at the waterline is 0.11 / 106 × 1.04 of one.)
test("the liner sails well out, and looks shorter than the island", () => {
    const ship = arrivalScene(A + 3, Object.assign({}, CTX, { force: "arrive:selfie" })).ship;
    const island = 0.52 / (0.11 / 106 * 1.04);
    assert.ok(ship.d >= 0.7, `the liner at d ${ship.d}`);
    assert.ok(ship.length * (1 - 0.8 * ship.d) < 0.65 * island, "the liner looks as long as the island");
});
