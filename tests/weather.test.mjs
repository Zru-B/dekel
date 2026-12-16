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
