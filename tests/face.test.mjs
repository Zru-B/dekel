// Guards his beard's shape (actors/face.mjs): stubble stays on his face, a beard leaves his
// eyes, nose and cheeks bare, it grows down from the same jaw without a jump, and hangs
// narrower and lower when wet.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { beardFront, beardSide, beardOut, MOUSTACHE_FRONT, MOUSTACHE_SIDE } from "../package/contents/ui/actors/face.mjs";

// A path's outlines as points: its M, L, Q and Z, each curve in a dozen steps.
function outlines(d) {
    const tokens = d.match(/[MLQZ]|-?\d+(?:\.\d+)?/g) || [], out = [];
    let i = 0, at = null, shape = null;
    const num = () => { const v = Number(tokens[i++]); assert.ok(Number.isFinite(v), `a number in "${d}"`); return v; };
    while (i < tokens.length) {
        const c = tokens[i++];
        if (c === "M") { at = { x: num(), y: num() }; shape = [at]; out.push(shape); }
        else if (c === "L") { at = { x: num(), y: num() }; shape.push(at); }
        else if (c === "Q") {
            const k = { x: num(), y: num() }, to = { x: num(), y: num() };
            for (let s = 1; s <= 12; s++) {
                const t = s / 12, u = 1 - t;
                shape.push({ x: u * u * at.x + 2 * u * t * k.x + t * t * to.x, y: u * u * at.y + 2 * u * t * k.y + t * t * to.y });
            }
            at = to;
        } else assert.equal(c, "Z", `"${c}" in a path`);
    }
    return out;
}
function inside(shape, x, y) {
    let odd = false;
    for (let i = 0, j = shape.length - 1; i < shape.length; j = i++) {
        const a = shape[i], b = shape[j];
        if ((a.y > y) !== (b.y > y) && x < a.x + (b.x - a.x) * (y - a.y) / (b.y - a.y)) odd = !odd;
    }
    return odd;
}
// His head's outline in each view (Islander.qml: a rounded rectangle), drawn in by `inset`.
const HEADS = { front: { x: 0, r: 11.6, top: -13.8, bottom: -12.4 }, side: { x: 1, r: 12, top: -13.4, bottom: -12.8 } };
function onHead(view, p, inset) {
    const h = HEADS[view], y = Math.max(h.top, Math.min(h.bottom, p.y));
    return Math.hypot(p.x - h.x, p.y - y) <= h.r - inset;
}
const VIEWS = { front: beardFront, side: beardSide };
const lowest = shape => shape.reduce((a, p) => (p.y > a.y ? p : a));
const widest = shape => Math.max(...shape.map(p => p.x)) - Math.min(...shape.map(p => p.x));

test("clean-shaven, there is no beard to draw", () => {
    for (const view in VIEWS) assert.deepEqual(VIEWS[view](0, 0, 0, 0, 0), { fill: "", edge: "", strands: "" });
    assert.equal(beardOut(0.4), 0);
    assert.equal(beardOut(1), 1);
});

test("stubble lies on his face, inside the line of his jaw; a full beard stands out from it", () => {
    for (const view in VIEWS) {
        for (const fill of [0.15, 0.25, 0.4]) {
            const [shape] = outlines(VIEWS[view](fill, 0, 0, 2, 1).fill);
            for (const p of shape) assert.ok(onHead(view, p, 0.3), `${view}, fill ${fill}: ${p.x.toFixed(1)}, ${p.y.toFixed(1)} is off his face`);
        }
        const [full] = outlines(VIEWS[view](1, 0, 0, 0, 0).fill);
        assert.ok(full.some(p => !onHead(view, p, -1.5)), `${view}: a full beard keeps to his jaw`);
    }
});

test("a beard leaves his eyes, nose and cheeks bare, and covers his lip, chin and jaw", () => {
    const bare = { front: [[4.6, -14.6], [-4.6, -14.6], [0, -11], [7.2, -10.2], [-7.2, -10.2], [0, -18]],
                   side: [[7.9, -14.6], [-0.9, -13.8], [7.5, -10.5], [13, -12.5], [-6, -10]] };
    const covered = { front: [[0, -8.5], [0, -3], [7, -5.5], [-7, -5.5], [10.2, -11]], side: [[10, -8.2], [8, -5.5], [2, -6], [2.2, -12]] };
    for (const view in VIEWS) {
        for (const fill of [0.15, 0.4, 0.7, 1]) {
            for (const growth of fill === 1 ? [0, 0.5, 1.4] : [0]) {
                for (const wet of [0, 1]) {
                    const [shape] = outlines(VIEWS[view](fill, growth, wet, 0, 0).fill), what = `${view}, fill ${fill}, growth ${growth}, wet ${wet}`;
                    for (const [x, y] of bare[view]) assert.ok(!inside(shape, x, y), `${what}: covers ${x}, ${y}`);
                    for (const [x, y] of covered[view]) assert.ok(inside(shape, x, y), `${what}: leaves ${x}, ${y} bare`);
                }
            }
        }
    }
});

test("it grows down from the same jaw, with no jump as it starts, and no wider", () => {
    for (const view in VIEWS) {
        let last = lowest(outlines(VIEWS[view](1, 0, 0, 0, 0).fill)[0]).y;
        const short = widest(outlines(VIEWS[view](1, 0, 0, 0, 0).fill)[0]);
        assert.ok(Math.abs(lowest(outlines(VIEWS[view](1, 0.01, 0, 0, 0).fill)[0]).y - last) < 0.5, `${view}: a jump as it starts to grow`);
        for (let g = 0.1; g <= 1.41; g += 0.1) {
            const [shape] = outlines(VIEWS[view](1, g, 0, 0, 0).fill), low = lowest(shape).y;
            assert.ok(low > last + 1, `${view}: no longer at growth ${g.toFixed(1)}`);
            assert.ok(widest(shape) < short + 0.5, `${view}: wider at growth ${g.toFixed(1)}`);
            last = low;
        }
        assert.ok(last > 22, `${view}: down his chest after two months (${last.toFixed(1)})`);
        // The way there from stubble is as smooth.
        let was = lowest(outlines(VIEWS[view](0.4, 0, 0, 0, 0).fill)[0]).y;
        for (let fill = 0.45; fill <= 1.001; fill += 0.05) {
            const low = lowest(outlines(VIEWS[view](fill, 0, 0, 0, 0).fill)[0]).y;
            assert.ok(low >= was && low - was < 1, `${view}: fill ${fill.toFixed(2)}`);
            was = low;
        }
    }
});

test("wet, it hangs lower and narrower; a swing moves its tip and leaves his jaw alone", () => {
    for (const view in VIEWS) {
        const dry = outlines(VIEWS[view](1, 1, 0, 0, 0).fill)[0], wet = outlines(VIEWS[view](1, 1, 1, 0, 0).fill)[0];
        assert.ok(lowest(wet).y > lowest(dry).y + 2, `${view}: no lower wet`);
        const across = (shape, y) => { const xs = shape.filter(p => Math.abs(p.y - y) < 1.5).map(p => p.x); return Math.max(...xs) - Math.min(...xs); };
        assert.ok(across(wet, 8) < across(dry, 8) - 1.5, `${view}: no narrower wet (${across(wet, 8).toFixed(1)} against ${across(dry, 8).toFixed(1)})`);
        const swung = outlines(VIEWS[view](1, 1, 0, 3, 0).fill)[0];
        assert.ok(lowest(swung).x > lowest(dry).x + 2.5, `${view}: the tip stays put`);
        dry.forEach((p, i) => { if (p.y < -7.6) assert.ok(Math.hypot(p.x - swung[i].x, p.y - swung[i].y) < 1e-6, `${view}: his jaw swings too`); });
        const dropped = outlines(VIEWS[view](1, 1, 0, 0, 2).fill)[0];
        assert.ok(Math.abs(lowest(dropped).y - lowest(dry).y - 2) < 1e-6, `${view}: the drop`);
    }
});

test("its ink runs round the outside only, and its strands lie within it", () => {
    for (const view in VIEWS) {
        for (const [fill, growth, wet] of [[0.3, 0, 0], [1, 0, 0], [1, 0.6, 0], [1, 1.4, 0], [1, 1, 1]]) {
            const b = VIEWS[view](fill, growth, wet, 1.5, 0.5), [shape] = outlines(b.fill);
            assert.ok(b.fill.startsWith(b.edge) && b.fill.endsWith("Z") && !b.edge.includes("Z"), `${view}: the edge is the fill's outside`);
            const strands = outlines(b.strands);
            assert.equal(strands.length, view === "front" ? 4 : 2);
            for (const strand of strands)
                for (const p of strand) assert.ok(inside(shape, p.x, p.y), `${view}, growth ${growth}, wet ${wet}: a strand leaves the beard at ${p.x.toFixed(1)}, ${p.y.toFixed(1)}`);
        }
    }
    assert.equal(beardFront(0.15, 0, 0, 0, 0).strands, "");
});

test("his moustache sits between his nose and his mouth, on his face", () => {
    for (const [view, d, mouth] of [["front", MOUSTACHE_FRONT, [0, -6]], ["side", MOUSTACHE_SIDE, [10, -5.6]]]) {
        const [shape] = outlines(d);
        for (const p of shape) assert.ok(onHead(view, p, -1.6) && p.y > -11 && p.y < -6, `${view}: ${p.x}, ${p.y}`);
        assert.ok(!inside(shape, mouth[0], mouth[1]), `${view}: it covers his mouth`);
    }
});

test("the puppet draws them: the mouth over the beard and under the moustache", () => {
    const rig = readFileSync(new URL("../package/contents/ui/actors/Islander.qml", import.meta.url), "utf8");
    for (const [shape, call, mouth, moustache] of [["frontBeard", "Face.beardFront(", "path: rig.frontMouth", "Face.MOUSTACHE_FRONT"],
                                                     ["sideBeard", "Face.beardSide(", "path: rig.sideMouth", "Face.MOUSTACHE_SIDE"]]) {
        const from = rig.indexOf(`id: ${shape}`);
        assert.ok(from > 0 && rig.indexOf(call, from) > from, `${shape} asks face.mjs`);
        const order = [`${shape}.shape.fill`, `${shape}.shape.edge`, `${shape}.shape.strands`, mouth, moustache].map(s => rig.indexOf(s, from));
        assert.ok(order.every((at, i) => at > 0 && (i === 0 || at > order[i - 1])), `${shape}: drawn in order (${order})`);
    }
    assert.match(rig, /rig\.wet, rig\.beardSwing, rig\.beardDrop\)/);
});
