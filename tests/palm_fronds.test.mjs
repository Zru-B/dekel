// A palm's fronds are each painted once, as a picture, and only turned as they sway (drawing
// them anew in every frame takes a third of a millisecond of GPU work). A picture cuts off
// whatever of its frond lies outside its box, and shows whatever was true when it was painted: a
// box too small would clip a frond's tip or its ink, and anything in it that went by the clock
// would have it painted every frame after all.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ISLANDS } from "../package/contents/ui/world/islands.mjs";
import * as Inked from "../package/contents/ui/world/inked.mjs";

const read = path => readFileSync(new URL("../package/contents/ui/" + path, import.meta.url), "utf8");
const code = text => text.replace(/\/\/[^\n]*/g, "");
const palm = code(read("world/PalmTree.qml")), look = code(read("looks/FlatLook.qml"));
const numbers = d => (d.match(/-?\d*\.?\d+(?:e-?\d+)?/g) || []).map(Number);
const PARTS = ["full", "low", "stripes", "top", "cuts", "rachis"];

// Every frond of every island's palm, as PalmTree.qml draws them, for a palm `size` tall.
function* fronds(size) {
    for (const [name, p] of Object.entries(ISLANDS))
        for (const back of [true, false]) {
            const of = p.fronds.filter(q => q.back === back);
            for (let i = 0; i < of.length; i++) {
                const q = of[i], reach = q.length * size * 0.62;
                yield { name, reach, paths: (p.leaf === "fan" ? Inked.fan : Inked.frond)(reach, q.droop + 0.12, i * 7 + (q.side > 0 ? 3 : 0), q.stalk) };
            }
        }
}

test("the box of some paths holds every point of them, and as much more as is asked", () => {
    assert.deepEqual(Inked.pathsBox(["M 1 2 L 5 -3 Q 9 9 4 4 Z", "M -2.5 0 L 0 1e1"]), { x: -2.5, y: -3, width: 11.5, height: 13 });
    assert.deepEqual(Inked.pathsBox(["M 1 2 L 5 -3"], 2), { x: -1, y: -5, width: 8, height: 9 });
    // Nothing to hold: no box (and no picture: the look paints none of no size).
    for (const none of [[], [""], [undefined, ""], ["Z"]])
        assert.deepEqual(Inked.pathsBox(none, 3), { x: 0, y: 0, width: 0, height: 0 });
});

// The box reads a path's numbers two by two, as the corners of its lines and the points its
// curves bend towards: right only while a frond's paths are made of nothing else.
test("a frond's paths are lines and curves between points given in full", () => {
    let seen = 0;
    for (const { name, paths } of fronds(400)) {
        assert.deepEqual(Object.keys(paths).sort(), [...PARTS].sort(), name);
        for (const part of PARTS) {
            assert.doesNotMatch(paths[part], /[^MLQCZ\d\s.e-]/, `${name}: ${part} has another command`);
            assert.equal(numbers(paths[part]).length % 2, 0, `${name}: ${part}`);
            seen++;
        }
    }
    assert.ok(seen >= 5 * 6 * 6);
});

test("a frond's picture holds the whole frond, with the ink round it and the light between its leaflets", () => {
    for (const size of [150, 420, 900]) {
        // (About the ink the look gives a palm that size: 1.35 pixels at 1080 lines, never under one.)
        const ink = Math.max(1, size / 420 * 1.35), pad = ink + 2;
        for (const { name, reach, paths } of fronds(size)) {
            const box = Inked.pathsBox(PARTS.map(k => paths[k]), pad);
            assert.ok(box.width > 2 * pad && box.height > 2 * pad, name);
            // Each part's widest stroke, as PalmTree.qml has them.
            const widths = { full: ink, low: 0, stripes: Math.max(1.4, reach * 0.02), top: 0, cuts: ink * 0.6, rachis: ink * 0.9 };
            for (const part of PARTS) {
                const n = numbers(paths[part]), half = widths[part] / 2;
                for (let k = 0; k + 1 < n.length; k += 2) {
                    const room = Math.min(n[k] - box.x, box.x + box.width - n[k], n[k + 1] - box.y, box.y + box.height - n[k + 1]);
                    // (And a pixel over, for the soft edge of a stroke.)
                    assert.ok(room >= half + 1, `${name} at ${size}: ${part} comes within ${room.toFixed(2)} of the picture's edge, its stroke ${half.toFixed(2)} wide either side`);
                }
            }
        }
    }
    assert.match(palm, /readonly property var box: Inked\.pathsBox\(\[p\.full, p\.low, p\.stripes, p\.top, p\.cuts, p\.rachis\], palm\.inkWidth \+ 2\)/);
    assert.match(palm, /strokeWidth: Math\.max\(1\.4, inked\.reach \* 0\.02\)/);
});

test("a frond is a picture, twice as fine as the screen, turned as it sways", () => {
    const frond = palm.slice(palm.indexOf("component Frond: Item {"), palm.indexOf("ShapePath {", palm.indexOf("component Frond: Item {")));
    // The item that sways holds one that places the picture, and that one the picture itself:
    // at no offset of its own (a layer set at a fraction of a pixel is laid down half a pixel
    // off), as large as the box, its frond drawn in it where it was.
    assert.match(frond, /transform: \[\s*Rotation \{ angle: -\(modelData\.angle \+ 2\.5 \* Math\.sin\(palm\.time \* 0\.7 \+ index \* 1\.7\)\) \},\s*Scale \{ xScale: modelData\.side \}\s*\]/);
    assert.match(frond, /Item \{\s*x: frond\.box\.x\s*y: frond\.box\.y\s*Item \{\s*width: frond\.box\.width\s*height: frond\.box\.height\s*layer\.enabled: width > 0 && height > 0\s*layer\.smooth: true\s*layer\.textureSize: Qt\.size\(Math\.max\(1, Math\.ceil\(width \* palm\.sharp\)\), Math\.max\(1, Math\.ceil\(height \* palm\.sharp\)\)\)\s*Shape \{\s*id: inked\s*x: -frond\.box\.x\s*y: -frond\.box\.y/);
    // Twice the screen's own pixels, whatever its scale and however far a big screen is drawn
    // down (so that, turned to any angle, it is read as finely as it is shown).
    assert.match(palm, /property real sharp: 2\n/);
    assert.match(look, /PalmTree \{\s*id: palm\s*[^\n]*\n\s*island: look\.theme\s*sharp: 2 \* scene\.dpr \* scene\.drawScale\n/);
});

test("nothing in a frond's picture goes by the clock: only its turning does", () => {
    const from = palm.indexOf("component Frond: Item {"), shape = palm.indexOf("Shape {", from);
    let depth = 0, end = shape;
    for (let i = palm.indexOf("{", shape); i < palm.length; i++) {
        if (palm[i] === "{") depth++;
        else if (palm[i] === "}" && --depth === 0) { end = i; break; }
    }
    const picture = palm.slice(shape, end);
    assert.ok((picture.match(/ShapePath \{/g) || []).length === 6, "the frond's six parts");
    assert.doesNotMatch(picture, /palm\.time|\.time\b|clock|Math\.sin|Date\b/);
    // (Its colours do change, with the light: then it is painted again, and not otherwise.)
    assert.match(picture, /palm\.day/);
    assert.equal((palm.slice(from, shape).match(/palm\.time/g) || []).length, 1);
});
