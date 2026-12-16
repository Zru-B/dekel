// Guards the sky's clock: wrong sunrise/sunset times would put night on the wrong hours,
// and Shabbat and the holidays will start from these times.
import { test } from "node:test";
import assert from "node:assert/strict";
import { sunPosition, sunTimes, moonPhase, moonPosition, arcX, SYNODIC_DAYS } from "../package/contents/ui/calendar/sun.mjs";

const MIN = 60000;
const JERUSALEM = [31.7806, 35.2239];
const GREENWICH = [51.4779, 0];

function near(actual, expected, tolerance, label) {
    assert.ok(Math.abs(actual - expected) <= tolerance, `${label}: ${actual} not within ${tolerance} of ${expected}`);
}

test("Jerusalem summer solstice sunrise and sunset", () => {
    const t = sunTimes(Date.UTC(2026, 5, 21, 12), ...JERUSALEM);
    near(t.rise, Date.UTC(2026, 5, 21, 2, 33), 4 * MIN, "sunrise 05:33 IDT");
    near(t.set, Date.UTC(2026, 5, 21, 16, 47), 4 * MIN, "sunset 19:47 IDT");
});

test("Greenwich equinox sunrise and sunset", () => {
    const t = sunTimes(Date.UTC(2024, 2, 20, 12), ...GREENWICH);
    near(t.rise, Date.UTC(2024, 2, 20, 6, 3), 4 * MIN, "sunrise");
    near(t.set, Date.UTC(2024, 2, 20, 18, 13), 4 * MIN, "sunset");
});

test("the day is the local solar day, not the UTC day", () => {
    const late = sunTimes(Date.UTC(2026, 5, 21, 21, 30), ...JERUSALEM);
    const early = sunTimes(Date.UTC(2026, 5, 21, 3, 0), ...JERUSALEM);
    near(late.noon, early.noon, MIN, "same solar noon for 06:00 and 00:30 local");
});

test("noon elevation is 90 - |latitude - declination|", () => {
    const t = sunTimes(Date.UTC(2026, 11, 21, 12), ...JERUSALEM);
    const p = sunPosition(t.noon, ...JERUSALEM);
    near(p.elevation, 90 - Math.abs(JERUSALEM[0] - p.declination), 0.1, "noon elevation");
    near(p.hourAngle, 0, 0.3, "hour angle at noon");
});

test("day length at 60°N on the June solstice is about 18h50m", () => {
    const t = sunTimes(Date.UTC(2026, 5, 21, 12), 60, 25);
    near(t.set - t.rise, (18 * 60 + 50) * MIN, 15 * MIN, "day length");
});

test("polar day and polar night have no sunrise", () => {
    const summer = sunTimes(Date.UTC(2026, 5, 21, 12), 78.2, 15.6);
    assert.equal(summer.polar, "day");
    assert.equal(summer.rise, null);
    const winter = sunTimes(Date.UTC(2026, 11, 21, 12), 78.2, 15.6);
    assert.equal(winter.polar, "night");
    assert.equal(winter.set, null);
});

test("moon phase: the 2024-04-08 eclipse was a new moon, 2024-04-23 a full moon", () => {
    const n = moonPhase(Date.UTC(2024, 3, 8, 18, 21));
    assert.ok(n < 0.03 || n > 0.97, `new moon phase ${n}`);
    near(moonPhase(Date.UTC(2024, 3, 23, 23, 49)), 0.5, 0.03, "full moon phase");
});

test("moon phase completes one cycle per synodic month", () => {
    const t0 = Date.UTC(2026, 0, 1);
    near(moonPhase(t0 + SYNODIC_DAYS * 86400000), moonPhase(t0), 1e-9, "phase after one month");
});

test("a full moon rises as the sun sets (evening of 2024-04-23, full at 23:49 UTC)", () => {
    const set = sunTimes(Date.UTC(2024, 3, 23, 12), ...JERUSALEM).set;
    const m = moonPosition(set, ...JERUSALEM);
    near(m.elevation, 0, 6, "moon elevation at sunset on full moon");
});

test("arc position runs from 0 at sunrise to 1 at sunset, mirrored in the south", () => {
    for (const [lat, lon] of [JERUSALEM, [-33.87, 151.21]]) {
        const t = sunTimes(Date.UTC(2026, 2, 10, 12), lat, lon);
        const at = ms => { const p = sunPosition(ms, lat, lon); return arcX(p.hourAngle, p.declination, lat); };
        const [rise, noon, set] = [at(t.rise), at(t.noon), at(t.set)];
        near(noon, 0.5, 0.01, "noon is mid-sky");
        if (lat > 0) { near(rise, 0, 0.02, "rise at left"); near(set, 1, 0.02, "set at right"); }
        else { near(rise, 1, 0.02, "rise at right"); near(set, 0, 0.02, "set at left"); }
    }
});
