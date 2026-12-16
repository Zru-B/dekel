// Guards the clouds: each comes in from wholly beyond the left edge and leaves wholly past the
// right (a wide one must not begin with part of it already on the screen: a cloud from nowhere),
// and the look can tell when one stands in front of the sun or the moon.
import { test } from "node:test";
import assert from "node:assert/strict";
import { HEAPS, BANK, heapBox, heapX, bankBox, bankX, layOut, covers, hidden } from "../package/contents/ui/world/clouds.mjs";

const skies = [{ height: 1080, skyTop: 0, horizonY: 497, worldWidth: 1920 }, { height: 939, skyTop: 30, horizonY: 432, worldWidth: 3340 },
               { height: 1440, skyTop: 0, horizonY: 662, worldWidth: 2560 }];

test("every cloud drifts in from out of sight and out again", () => {
    for (const sky of skies) {
        const all = HEAPS.map(c => ({ box: heapBox(c, sky), x: t => heapX(c, t, sky), speed: c.speed }))
            .concat(Array.from({ length: BANK }, (_, i) => ({ box: bankBox(i, sky), x: t => bankX(i, t, sky), speed: 1.2 })));
        for (const c of all) {
            let prev = c.x(0), low = Infinity, high = -Infinity;
            for (let t = 1; t < 4000; t++) {
                const x = c.x(t);
                // (Drifting along, or gone round: never a jump while any of it shows.)
                if (x < prev) {
                    assert.ok(prev >= sky.worldWidth, `it leaves at ${prev.toFixed(0)}, still on a screen ${sky.worldWidth} wide`);
                    assert.ok(x + c.box.w <= 0, `it comes back in with its right edge at ${(x + c.box.w).toFixed(0)}`);
                } else assert.ok(x - prev <= c.speed + 1e-6);
                low = Math.min(low, x); high = Math.max(high, x);
                prev = x;
            }
            assert.ok(low + c.box.w <= c.speed && high >= sky.worldWidth - c.speed, "it crosses the whole sky");
        }
    }
});

test("a cloud hides what is behind its mass, and nothing clear of it", () => {
    const sky = skies[0];
    for (const c of HEAPS) {
        const box = heapBox(c, sky), lay = layOut(box.w / box.h, box.heap, box.seed);
        assert.equal(lay.l.length, 10);
        for (const [x, y] of lay.l) assert.equal(covers(lay, x, Math.min(y, 0.89)), 1);
        assert.equal(covers(lay, lay.l[0][0], 0.95), 0, "nothing under its flat base");
        assert.equal(covers(lay, lay.l[0][0], 0.02), 0, "nor above its top");
        assert.equal(covers(lay, -0.2, 0.7), 0);
        // In the sky: behind the middle of its body, hidden; in the clear above the horizon's far side, not.
        const t = 5000, left = heapX(c, t, sky), [mx, my] = lay.l[5];
        const h = hidden(t, sky, left + mx * box.h, box.y + my * box.h, 3);
        assert.ok(h > 0.9, `behind it: ${h}`);
    }
    for (let t = 0; t < 20000; t += 137) {
        const h = hidden(t, sky, (t * 7) % sky.worldWidth, 10 + (t % 400), 30);
        assert.ok(h >= 0 && h <= 1);
    }
});
