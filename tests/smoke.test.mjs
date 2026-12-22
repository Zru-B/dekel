// The volcano's smoke: where its puffs are is worked out once a frame (world/smoke.mjs) and given
// to the shader, which leaves out every puff that cannot reach a pixel.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PUFFS, SLOTS, puff, puffs } from "../package/contents/ui/world/smoke.mjs";

const read = path => readFileSync(new URL("../package/contents/ui/" + path, import.meta.url), "utf8");
const code = text => text.replace(/\/\/[^\n]*/g, "");
const shader = code(read("shaders/smoke.frag")), mark = code(read("world/Landmark.qml"));

test("a puff leaves the mouth small, grows as it rises and drifts, and shrinks away", () => {
    const unit = 1000;
    // Puff 0 is born when the time comes round to a multiple of fifteen seconds.
    assert.ok(puff(0, 0, unit)[2] === 0 && puff(0, 14.999, unit)[2] < 0.05);
    let widest = 0, last = puff(0, 0.01, unit);
    for (let t = 0.2; t < 15; t += 0.2) {
        const p = puff(0, t, unit);
        assert.ok(p[1] < last[1], "it rises all its life");
        widest = Math.max(widest, p[2]);
        last = p;
    }
    assert.ok(widest > 0.01 * unit && widest < 0.02 * unit);
    assert.ok(puff(0, 14, unit)[0] > 0.06 * unit, "and has drifted off to the right by the end");
    // Every position and size goes with the unit.
    const a = puff(3, 7.3, 1000), b = puff(3, 7.3, 2000);
    for (let i = 0; i < 3; i++)
        assert.ok(Math.abs(b[i] - 2 * a[i]) < 1e-9);
});

test("the puffs follow one another, a fifteenth of their number apart, and come round", () => {
    for (let i = 0; i < PUFFS; i++) {
        const a = puff(i, 4.2, 900), b = puff(0, 4.2 + 15 * i / PUFFS, 900);
        // (All but the wobble, which is each puff's own.)
        assert.ok(Math.abs(a[1] - b[1]) < 1e-9 && Math.abs(a[2] - b[2]) < 1e-9, `puff ${i}`);
    }
    const now = puffs(123.4, 900), later = puffs(123.4 + 15, 900);
    for (let i = 0; i < now.length; i++)
        assert.ok(Math.abs(now[i] - later[i]) < 1e-6);
});

test("the shader is given every puff, four to a matrix, and no more than it has room for", () => {
    assert.equal(PUFFS, 11);
    assert.equal(SLOTS, 12);
    const all = puffs(50, 800);
    assert.equal(all.length, SLOTS * 3);
    assert.deepEqual(all.slice(PUFFS * 3), [0, 0, 0], "the empty slot has no radius: no puff");
    for (let i = 0; i < PUFFS; i++)
        assert.deepEqual(all.slice(3 * i, 3 * i + 3), puff(i, 50, 800));
    // Three matrices; a column of each is one puff: its middle across and down, and its radius.
    assert.match(shader, /mat4 puffsA;\s*mat4 puffsB;\s*mat4 puffsC;/);
    assert.match(shader, /for \(int i = 0; i < 4; i\+\+\) \{\s*puffAt\(puffsA\[i\], float\(i\), p, outline, all, middle, top\);\s*puffAt\(puffsB\[i\], float\(i \+ 4\), p, outline, all, middle, top\);\s*puffAt\(puffsC\[i\], float\(i \+ 8\), p, outline, all, middle, top\);/);
    assert.match(mark, /readonly property var puffs: Smoke\.puffs\(time, mark\.h\)/);
    // (Qt takes a matrix row by row: the first row all four puffs' places across, the second
    // down, the third their radii.)
    assert.match(mark, /const p = puffs, i = k \* 12\s*return Qt\.matrix4x4\(p\[i\], p\[i \+ 3\], p\[i \+ 6\], p\[i \+ 9\], p\[i \+ 1\], p\[i \+ 4\], p\[i \+ 7\], p\[i \+ 10\], p\[i \+ 2\], p\[i \+ 5\], p\[i \+ 8\], p\[i \+ 11\], 0, 0, 0, 0\)/);
    assert.match(mark, /property matrix4x4 puffsA: four\(0\)\s*property matrix4x4 puffsB: four\(1\)\s*property matrix4x4 puffsC: four\(2\)/);
    assert.match(mark, /property real unit: mark\.h\b/);
});

// A puff is three blobs: each at most 0.9 r to a side of the puff's middle and 0.55 r above it,
// and up to 1.25 r in radius; its lighter tones lie within the blob but for a hundredth of its
// radius. Beyond `reach` of the middle, less half a pixel of soft edge, none of it shows.
test("a puff is left out only where none of it can show", () => {
    const [, k, pad] = shader.match(/float reach = ([\d.]+) \* r \+ line \+ ([\d.]+);\s*if \(dot\(off, off\) > reach \* reach\)\s*return;/);
    assert.match(shader, /vec2 q = puff\.xy \+ r \* vec2\(\(fj - 1\.0\) \* 0\.9, -0\.55 \* hash\(fi \* 3\.1 \+ fj\)\);/);
    assert.match(shader, /float s = r \* \(0\.75 \+ 0\.5 \* hash\(fi \* 5\.3 \+ fj \* 1\.7\)\);/);
    assert.match(shader, /outline = min\(outline, d - line \* smoothstep\(0\.0, unit \* 0\.003, s\)\);/);
    assert.match(shader, /middle = min\(middle, length\(p - q \+ vec2\(0\.0, 0\.17 \* s\)\) - 0\.84 \* s\);/);
    assert.match(shader, /top = min\(top, length\(p - q \+ vec2\(-0\.12 \* s, 0\.44 \* s\)\) - 0\.46 \* s\);/);
    assert.match(shader, /float cover\(float d\) \{ return clamp\(0\.5 - d, 0\.0, 1\.0\); \}/);
    const blobAway = Math.hypot(0.9, 0.55), widest = 1.25;
    const middleOut = 0.17 + 0.84, topOut = Math.hypot(0.12, 0.44) + 0.46;
    const farthest = blobAway + widest * Math.max(1, middleOut, topOut);
    assert.ok(parseFloat(k) >= farthest, `${k} r holds the blobs' ${farthest.toFixed(3)} r`);
    assert.ok(parseFloat(pad) >= 0.5, "and the half pixel of their soft edge");
    // (The sparks only after dark, when they show.)
    assert.match(shader, /if \(ember > 0\.0\) \{\s*for \(int i = 0; i < SPARKS; i\+\+\) \{/);
});
