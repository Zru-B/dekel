// Guards the day/night colours: a gap or jump in the keyframes would make the whole desktop
// flash as the sun crosses an elevation.
import { test } from "node:test";
import assert from "node:assert/strict";
import { KEYFRAMES, COLOR_KEYS, skyPalette, starAmount, sunGlint, moonGlint, accentBand } from "../package/contents/ui/world/sky.mjs";

const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));

test("keyframes are sorted and complete", () => {
    for (let i = 1; i < KEYFRAMES.length; i++) assert.ok(KEYFRAMES[i].elevation > KEYFRAMES[i - 1].elevation);
    for (const f of KEYFRAMES) for (const k of COLOR_KEYS) assert.match(f[k], /^#[0-9a-f]{6}$/, `${f.elevation} ${k}`);
});

test("colours change smoothly with elevation", () => {
    let prev = skyPalette(-40);
    for (let e = -39.9; e <= 90; e += 0.1) {
        const cur = skyPalette(e);
        for (const k of COLOR_KEYS) {
            const jump = Math.max(...rgb(cur[k]).map((v, i) => Math.abs(v - rgb(prev[k])[i])));
            assert.ok(jump <= 4, `${k} jumps ${jump} at ${e.toFixed(1)}°`);
        }
        prev = cur;
    }
});

test("beyond the keyframes the palette clamps", () => {
    assert.deepEqual(skyPalette(-90), skyPalette(KEYFRAMES[0].elevation));
    assert.deepEqual(skyPalette(90), skyPalette(KEYFRAMES.at(-1).elevation));
});

test("at a keyframe the palette is the keyframe's", () => {
    assert.equal(skyPalette(25).lagoon, KEYFRAMES.find(f => f.elevation === 25).lagoon);
});

test("stars, glints and accent follow the sun", () => {
    assert.equal(starAmount(-18), 1);
    assert.equal(starAmount(0), 0);
    assert.equal(sunGlint(-5), 0);
    assert.ok(sunGlint(3) > sunGlint(40));
    assert.equal(moonGlint(20, 10, 0.5), 0, "no moonlight in daytime");
    assert.ok(moonGlint(20, -20, 0.5) > moonGlint(20, -20, 0.1), "full moon brighter");
    // The full moon's path on the water comes up with it, not all at once at the horizon.
    for (let el = -2; el < 2; el += 0.05) assert.ok(Math.abs(moonGlint(el + 0.05, -20, 0.5) - moonGlint(el, -20, 0.5)) < 0.05, `moonrise at ${el.toFixed(2)}°`);
    assert.deepEqual([40, 0, -20].map(accentBand), ["day", "dusk", "night"]);
});

test("cloud puffs stay inside the cloud's base and never stick out", async () => {
    const { cloudParts } = await import("../package/contents/ui/world/shapes.mjs");
    for (let seed = 0; seed < 60; seed++) {
        const [base, ...puffs] = cloudParts(300, 90, seed);
        assert.ok(puffs.length >= 3, `seed ${seed}`);
        for (const p of puffs) {
            const xs = p.match(/-?\d+(\.\d+)?/g).map(Number).filter((_, i) => i % 2 === 0);
            assert.ok(Math.min(...xs) >= -0.01 && Math.max(...xs) <= 300.01, `seed ${seed}: a puff sticks out`);
        }
    }
});

// A sun laid over the sky as a disc of its own, or a moon level with it, would rise and set in
// front of the low bank of cloud along the horizon (and the sun in front of the islands on it).
test("the sun and moon pass behind the clouds and the islands on the horizon", async () => {
    const { readFileSync } = await import("node:fs");
    const ui = new URL("../package/contents/ui/", import.meta.url);
    const look = readFileSync(new URL("looks/FlatLook.qml", ui), "utf8"), sky = readFileSync(new URL("shaders/paintsky.frag", ui), "utf8");
    // The sun is the sky's to paint, after its far islands and only where none stands.
    assert.doesNotMatch(look, /radius: look\.sunR/, "a sun disc of its own over the sky");
    const islands = sky.indexOf("land = 1.0"), disc = sky.indexOf("mix(c, sunColor.rgb, disc");
    assert.ok(islands > 0 && disc > islands, "the disc is painted after the far islands");
    assert.match(sky.slice(disc, sky.indexOf(";", disc)), /\(1\.0 - land\)/, "the far islands stand in front of the disc");
    // The moon below the low bank, the lowest of the clouds (heaps are 0 and 1).
    const bank = Number(look.match(/model: Clouds\.BANK[\s\S]*?z: (-?[\d.]+)/)[1]);
    const moon = Number(look.match(/x: look\.moonX\s+y: look\.moonY\s+z: (-?[\d.]+)/)[1]);
    assert.ok(moon < bank, `moon z ${moon}, the bank's ${bank}`);
});
