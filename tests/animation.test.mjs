// Guards the islander's motion: a loop that doesn't close makes him twitch once per cycle,
// and a gap in the choreography makes him teleport across the island.
import { test } from "node:test";
import assert from "node:assert/strict";
import { CLIPS, JOINTS, STAND, samplePose } from "../package/contents/ui/actors/animation.mjs";
import { islanderAt, SPEED, RUN } from "../package/contents/ui/actors/choreography.mjs";
import { facingOf, clipFor } from "../package/contents/ui/actors/animation.mjs";
import { planeOfSlot, planeAt, nextPlane, planeX, PLANE_SLOT } from "../package/contents/ui/world/events.mjs";

test("looping clips end where they start", () => {
    for (const [name, clip] of Object.entries(CLIPS).filter(([, c]) => c.loop)) {
        const a = samplePose(name, 0), b = samplePose(name, clip.duration - 1e-6);
        for (const j of JOINTS) assert.ok(Math.abs(a[j] - b[j]) < 1e-3, `${name}.${j}`);
    }
});

test("one-shot clips start and end standing, unless they hold their last pose", () => {
    for (const [name, clip] of Object.entries(CLIPS).filter(([, c]) => !c.loop && !c.hold)) {
        assert.deepEqual(samplePose(name, 0), STAND, name);
        assert.deepEqual(samplePose(name, clip.duration + 5), STAND, name);
    }
});

test("every pose has every joint", () => {
    for (const [name, clip] of Object.entries(CLIPS)) {
        for (let t = 0; t < clip.duration * 2; t += 0.05) {
            const p = samplePose(name, t);
            for (const j of JOINTS) assert.ok(Number.isFinite(p[j]), `${name}.${j} at ${t}`);
        }
    }
});

test("the walk cycle follows distance, so the feet don't slide", () => {
    const t0 = Date.UTC(2026, 5, 21, 6) / 1000;
    let prev = null;
    for (let t = t0; t < t0 + 3600; t += 0.1) {
        const cur = islanderAt(t, { lat: 31.78, lon: 35.22 });
        // Curved walks (drawing in the sand) measure their path with walkedU instead.
        if (prev && prev.clip === "walk" && cur.clip === "walk" && prev.walkedU === undefined && cur.walkedU === undefined) {
            const moved = Math.hypot(cur.u - prev.u, cur.v - prev.v);
            const cycled = cur.clipTime - prev.clipTime;
            if (cycled >= 0) assert.ok(Math.abs(cycled * SPEED - moved) < 1e-6, `slide at ${t}`);
        }
        prev = cur;
    }
});

test("facing and drawn clip follow the heading", () => {
    assert.deepEqual([0, 90, 180, -90].map(facingOf), ["front", "right", "back", "left"]);
    assert.deepEqual(["front", "right", "back"].map(f => clipFor("walk", f)), ["walkFront", "walk", "walkBack"]);
    assert.equal(clipFor("signal", "right"), "signal");
});

test("a plane (by day): he waits for it at the end it comes from, keeps abreast of it along the beach, and waves after it", () => {
    const ctx = { lat: 31.78, lon: 35.22 };
    const WAVING = ["signal", "hail"];
    let t = Date.UTC(2026, 5, 21, 7) / 1000;
    // Some planes he lets pass (asleep, swimming, in the hammock...); one of the first few he signals.
    let p = nextPlane(t), found = false;
    for (let tries = 0; tries < 8 && !found; tries++) {
        if (WAVING.includes(islanderAt(p.start + 3, ctx).clip)) found = true; else p = nextPlane(p.end + 60);
    }
    assert.ok(found, "he waves at one of the first few");
    // As it comes: at the end of the island on its side, turned to it, hailing it.
    const first = islanderAt(p.start + 3, ctx);
    assert.equal(Math.sign(first.u), -p.dir);
    assert.equal(first.clip, "hail");
    assert.equal(Math.sign(first.heading), -p.dir, "facing where it comes from");
    // Through its passing he only ever goes its way, in dashes, waving in between (his back to
    // us while it is behind the island), and ends at the other end, waving after it.
    let last = first.u, walked = 0, waved = 0, back = 0;
    for (let x = p.start + 3; x < p.end - 0.5; x += 0.25) {
        const s = islanderAt(x, ctx);
        assert.ok((s.u - last) * p.dir >= -1e-9, "never back the way it came");
        assert.ok(WAVING.includes(s.clip) || s.clip === "walk", s.clip);
        if (s.clip === "walk") walked++; else waved++;
        if (s.clip === "signal") { back++; assert.equal(s.heading, 180); }
        last = s.u;
    }
    assert.ok(walked > 4 && waved > walked && back > 4, `walked ${walked}, waved ${waved}, ${back} of it with his back to us`);
    const gone = islanderAt(p.end - 1, ctx);
    assert.equal(Math.sign(gone.u), p.dir);
    assert.equal(gone.clip, "hail");
    assert.equal(Math.sign(gone.heading), p.dir, "looking after it");
    assert.ok(Math.abs(gone.u - first.u) > 1.1, "from one end of the island to the other");
    assert.equal(islanderAt(p.end + 0.5, ctx).clip, "shrug");
    // And what he thinks as he spots one is a plane, not a ship.
    let icons = new Set();
    for (let x = p.start - 8; x < p.start + 1; x += 0.25) { const b = islanderAt(x, ctx).bubble; if (b) icons.add(b.icon); }
    assert.ok(!icons.has("ship"), [...icons].join(","));
});

test("planes: one per slot, windows never overlap, they cross the whole row of monitors", () => {
    const k0 = Math.floor(Date.UTC(2026, 0, 1) / 1000 / PLANE_SLOT);
    for (let k = k0; k < k0 + 500; k++) {
        const p = planeOfSlot(k), q = planeOfSlot(k + 1);
        assert.ok(p.start >= k * PLANE_SLOT && p.end < (k + 1) * PLANE_SLOT, `slot ${k}`);
        assert.ok(q.start - 10 > p.end + 15, `windows overlap at slot ${k}`);
        assert.equal(planeAt((p.start + p.end) / 2).slot, k);
        const xs = [planeX(p, p.start), planeX(p, p.end)];
        assert.ok(Math.min(...xs) < 0 && Math.max(...xs) > 1, `slot ${k} does not cross`);
    }
});
