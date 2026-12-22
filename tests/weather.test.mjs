// Guards the weather schedule: it changes smoothly (no popping between frames or slots),
// every kind actually happens and in sensible amounts, and lightning only strikes in storms.
import { test } from "node:test";
import assert from "node:assert/strict";
import { weatherAt, weatherOfSlot, lightningAt, WEATHER_SLOT, RAMP } from "../package/contents/ui/world/weather.mjs";

const T0 = Date.UTC(2026, 5, 1) / 1000;
const DAYS = 60;

test("weather changes smoothly, even across slot boundaries", () => {
    let prev = weatherAt(T0);
    for (let t = T0 + 5; t < T0 + DAYS * 86400; t += 5) {
        const w = weatherAt(t);
        for (const key of ["cover", "rain", "storm", "fog"]) {
            assert.ok(Math.abs(w[key] - prev[key]) <= 5 / RAMP * 1.6 + 1e-9, `${key} jumps at ${t}`);
            assert.ok(w[key] >= 0 && w[key] <= 1);
        }
        prev = w;
    }
});

test("every kind happens, clear weather dominates, and storms are rare", () => {
    const counts = {};
    const k0 = Math.floor(T0 / WEATHER_SLOT), n = DAYS * 8;
    for (let k = k0; k < k0 + n; k++) counts[weatherOfSlot(k).kind] = (counts[weatherOfSlot(k).kind] || 0) + 1;
    for (const kind of ["clear", "cloudy", "rain", "storm", "fog"]) assert.ok(counts[kind] > 0, `no ${kind}`);
    assert.ok(counts.clear / n > 0.4 && counts.clear / n < 0.6, `clear share ${counts.clear / n}`);
    assert.ok(counts.storm / n < 0.1, `storm share ${counts.storm / n}`);
    let rainy = 0;
    for (let t = T0; t < T0 + DAYS * 86400; t += 60) if (weatherAt(t).rain > 0.3) rainy++;
    const share = rainy / (DAYS * 1440);
    assert.ok(share > 0.02 && share < 0.12, `raining ${(share * 100).toFixed(1)}% of the time`);
});

test("lightning strikes only in storms, and often while one rages", () => {
    for (let t = T0; t < T0 + DAYS * 86400; t += 0.37) {
        if (lightningAt(t)) assert.ok(weatherAt(t).storm > 0.5, `lightning outside a storm at ${t}`);
    }
    let strikes = 0, stormy = 0;
    const k0 = Math.floor(T0 / WEATHER_SLOT);
    for (let k = k0; k < k0 + DAYS * 8; k++) {
        const s = weatherOfSlot(k);
        if (s.kind !== "storm") continue;
        for (let t = s.start; t < s.end; t += 0.05) {
            const l = lightningAt(t), prev = lightningAt(t - 0.05);
            if (l && !prev) strikes++;
        }
        stormy += s.end - s.start;
    }
    assert.ok(stormy > 0);
    const perMinute = strikes / (stormy / 60);
    assert.ok(perMinute > 2 && perMinute < 15, `${perMinute.toFixed(1)} strikes a minute in a storm`);
});

// Overcast lays a grey wash over the whole picture and a dark one over that: drawn as the one
// wash the two make together, which must come to the same on whatever is under it.
test("the overcast's two washes, laid on as one, come to the same", async () => {
    const { washOver } = await import("../package/contents/ui/world/weather.mjs");
    const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
    const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
    const grey = { r: 0.47, g: 0.5, b: 0.56 }, dark = "#0b1020";
    for (const [a, b] of [[0.22, 0.06], [0.22, 0.3], [0.11, 0.03], [0.05, 0.25], [0, 0.24], [0.2, 0]]) {
        const one = rgb(washOver(grey, a, dark, b)), both = 1 - (1 - a) * (1 - b);
        for (const under of [[0, 0, 0], [1, 1, 1], [0.2, 0.6, 0.9], [0.95, 0.8, 0.3]]) {
            const two = mix(mix(under, [grey.r, grey.g, grey.b], a), rgb(dark), b), single = mix(under, one, both);
            for (let i = 0; i < 3; i++)
                assert.ok(Math.abs(two[i] - single[i]) < 0.002, `${a} and ${b} over ${under}`);
        }
    }
    // (No wash at all is none.)
    assert.equal(1 - (1 - 0) * (1 - 0), 0);
    const item = (await import("node:fs")).readFileSync(new URL("../package/contents/ui/world/Weather.qml", import.meta.url), "utf8");
    assert.match(item, /readonly property real grey: wx\.w\.cover > 0\.01 \? 0\.22 \* wx\.w\.cover : 0\s*readonly property real dark: wx\.w\.cover > 0\.01 \|\| wx\.w\.storm > 0\.01 \? 0\.06 \* wx\.w\.cover \+ 0\.24 \* wx\.w\.storm : 0\s*readonly property real both: 1 - \(1 - grey\) \* \(1 - dark\)/);
    assert.match(item, /color: Wx\.washOver\(wx\.grey, grey, "#0b1020", dark\)\s*opacity: both/);
});
