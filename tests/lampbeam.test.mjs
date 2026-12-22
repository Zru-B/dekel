// The lighthouse's beams: where they point and how bright each is are worked out once a frame
// (world/lampbeam.mjs) for the shader that draws them in two layers, one behind everything on
// the island and one in front of the tower.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { beams, phase, share, REACH, DIST } from "../package/contents/ui/world/lampbeam.mjs";

const read = path => readFileSync(new URL("../package/contents/ui/" + path, import.meta.url), "utf8");
const near = (a, b, eps = 1e-9) => Math.abs(a - b) < eps;

test("the two beams point opposite ways, each along a unit line", () => {
    for (let turn = 0; turn < 6.3; turn += 0.37) {
        const { a, b } = beams(turn, 0.12, 1);
        assert.ok(near(Math.hypot(a[0], a[1]), 1) && near(Math.hypot(b[0], b[1]), 1));
        assert.ok(near(a[0], -b[0]) && near(a[1], -b[1]) && near(a[2], b[2]) && near(a[3], -b[3]));
        assert.ok(near(a[3], Math.sin(turn)));
        // Its line: REACH across for a beam side-on, and up by the lamp's rise over DIST for one
        // coming at us.
        assert.ok(near(a[0] * a[2], REACH * Math.cos(turn)) && near(a[1] * a[2], -0.12 * Math.sin(turn) / DIST));
    }
    // (A beam straight at us from a lamp on the horizon has no line to speak of: it is still one.)
    const flat = beams(Math.PI / 2, 0, 1).a;
    assert.ok(flat.every(Number.isFinite) && flat[2] >= 1e-4);
});

test("every beam is drawn whole between the two layers, and the nearer one brighter", () => {
    for (let turn = 0; turn < 6.3; turn += 0.21) {
        const front = beams(turn, 0.1, 1), back = beams(turn, 0.1, -1), s = Math.sin(turn);
        assert.ok(near(front.gain[0] + back.gain[0], phase(s)) && near(front.gain[1] + back.gain[1], phase(-s)));
        assert.ok(front.gain.every(g => g >= 0) && back.gain.every(g => g >= 0));
        // Well towards us it is all the front layer's, well away all the back's.
        if (s > 0.2) assert.ok(back.gain[0] === 0 && front.gain[1] === 0);
        if (s < -0.2) assert.ok(front.gain[0] === 0 && back.gain[1] === 0);
    }
    assert.ok(phase(1) > 2.5 * phase(0) && phase(0) > 1.5 * phase(-1), "the haze scatters the light forwards");
    assert.equal(share(1, 1), 1);
    assert.equal(share(1, -1), 0);
    assert.ok(near(share(0, 1), 0.5) && near(share(0, -1), 0.5));
});

test("the lamp flashes only as a beam points straight at us, and only in the front layer", () => {
    assert.ok(near(beams(Math.PI / 2, 0.1, 1).flash, 1) && near(beams(3 * Math.PI / 2, 0.1, 1).flash, 1));
    assert.equal(beams(Math.PI / 2, 0.1, -1).flash, 0);
    assert.equal(beams(0, 0.1, 1).flash, 0);
    assert.equal(beams(Math.PI, 0.1, 1).flash, 0);
    // A few degrees either way.
    assert.ok(beams(Math.PI / 2 + 0.05, 0.1, 1).flash > 0.5 && beams(Math.PI / 2 + 0.3, 0.1, 1).flash < 1e-4);
});

test("the shader draws what it is given, in the same measure", () => {
    const shader = read("shaders/lampbeam.frag"), item = read("world/LampBeam.qml");
    assert.match(shader, new RegExp(`const float DIST = ${DIST.toFixed(1)};`));
    assert.match(shader, /float along = dot\(p, b\.xy\);[\s\S]*float q = along \/ b\.z, den = 1\.0 \+ q \* b\.w \/ DIST;[\s\S]*float w = 1\.0 \/ \(1\.0 - t \* b\.w \/ DIST\);/);
    assert.match(item, /readonly property var now: Beams\.beams\(turn, beam\.rise, beam\.side\)/);
    assert.match(item, /property vector4d beamA: Qt\.vector4d\(now\.a\[0\], now\.a\[1\], now\.a\[2\], now\.a\[3\]\)\s*property vector4d beamB: Qt\.vector4d\(now\.b\[0\], now\.b\[1\], now\.b\[2\], now\.b\[3\]\)\s*property point gain: Qt\.point\(now\.gain\[0\], now\.gain\[1\]\)\s*property real flash: now\.flash/);
    // (Still while the lamp is out: nothing here is worked out by day.)
    assert.match(item, /readonly property real turn: beam\.visible \? \(beam\.look\.islandClock % 24\) \/ 24 \* 2 \* Math\.PI : 0/);
});
