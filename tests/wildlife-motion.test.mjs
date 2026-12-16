// Guards how the wildlife moves, frame to frame: nothing may vanish or jump while it is in view.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as W from "../package/contents/ui/world/wildlife.mjs";

const DAY = Date.UTC(2026, 5, 21) / 1000;

// The last of four gulls trails by up to a tenth of the world: the flight must last until it too
// has left, or it vanishes just inside the edge.
test("a flight of gulls ends only when every gull is off the screen", () => {
    for (let k = Math.floor(DAY / W.GULL_SLOT); k < Math.floor(DAY / W.GULL_SLOT) + 300; k++) {
        const g = W.gullsOfSlot(k);
        for (const t of [g.start, g.end]) for (const b of W.gullsAt(t))
            assert.ok(b.x <= -0.05 || b.x >= 1.05, `slot ${k}: a gull at x ${b.x.toFixed(3)} as the flight ${t === g.start ? "starts" : "ends"}`);
    }
});

// (A step walks at most 0.08 in two seconds, 0.01 a quarter second.)
test("a perching gull never jumps along the sand, and faces the way it walks", () => {
    for (const seed of [0, 1, 2]) {
        let last = null, walks = 0;
        for (let t = DAY; t < DAY + 2 * 86400; t += 0.25) {
            const g = W.perchingGull(t, seed);
            if (g && last) {
                const step = g.at.u - last.at.u;
                assert.ok(Math.abs(step) < 0.012, `seed ${seed}, t ${t}: moved ${step.toFixed(4)} in a quarter second (${last.phase} to ${g.phase})`);
                if (g.phase === "stand" && Math.abs(step) > 1e-4) { walks++; assert.equal(Math.sign(step), g.dir, `seed ${seed}, t ${t}: walking backwards`); }
            }
            last = g;
        }
        assert.ok(walks > 0);
    }
});

test("dolphins only show whole leaps, never one cut off as the pod comes or goes", () => {
    let leaps = 0;
    for (let t = DAY; t < DAY + 86400; t += 0.05) {
        for (const d of W.dolphinsAt(t)) {
            leaps++;
            // A leap seen at f must have been there since f = 0 and stay until f = 1.
            const born = t - d.f * 2.2, gone = t + (1 - d.f) * 2.2;
            for (const s of [born + 0.02, gone - 0.02]) assert.ok(W.dolphinsAt(s).length > 0, `a leap at ${t} not whole`);
        }
    }
    assert.ok(leaps > 0);
});

// Nights are counted from noon to noon by the local sun: counted by UTC's they would turn over at
// 20:00 in Singapore, and the surf stop (or begin) glowing in the middle of the evening.
test("the surf glows all night or not at all, wherever the island is", () => {
    for (const lon of [-120, -75, 0, 35.22, 103.82, 151.21]) {
        for (let n = 0; n < 60; n++) {
            const noon = Date.UTC(2026, 0, 1, 12) / 1000 + n * 86400 - lon * 240;
            const evening = W.glowingNight(noon + 7 * 3600, 0, lon);
            for (let h = 8; h < 23; h++) assert.equal(W.glowingNight(noon + h * 3600, 0, lon), evening, `lon ${lon}, night ${n}, ${h} h after noon`);
        }
    }
});
