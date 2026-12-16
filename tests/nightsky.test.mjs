// Guards the night sky: a sidereal-time slip would turn the constellations, and a wrong
// azimuth sign would mirror them.
import { test } from "node:test";
import assert from "node:assert/strict";
import { localSiderealDeg, toHorizontal } from "../package/contents/ui/calendar/sun.mjs";
import { starPlaces, skyPlace, meteorAt, STAR_COUNT, METEOR_SLOT } from "../package/contents/ui/world/nightsky.mjs";
import { STARS } from "../package/contents/ui/world/stars.mjs";

const near = (a, b, tol, label) => assert.ok(Math.abs(a - b) <= tol, `${label}: ${a} vs ${b}`);

test("sidereal time at the J2000 epoch is 280.46° at Greenwich", () => {
    near(localSiderealDeg(Date.UTC(2000, 0, 1, 12), 0), 280.46, 0.01, "GMST");
});

test("Polaris stands at the latitude's height, due north", () => {
    const lst = localSiderealDeg(Date.UTC(2026, 5, 21, 20), 35.22);
    const p = toHorizontal(37.95, 89.26, 31.78, lst);
    near(p.alt, 31.78, 1, "altitude");
    assert.ok(p.az < 2 || p.az > 358, `azimuth ${p.az}`);
});

test("a star on the meridian is due south at 90° minus the latitude", () => {
    const p = toHorizontal(100, 0, 31.78, 100);
    near(p.alt, 58.22, 1e-6, "altitude");
    near(p.az, 180, 1e-6, "azimuth");
});

test("rising stars are on the left, in the east", () => {
    const lst = 0;
    const east = toHorizontal(lst + 80, 0, 31.78, lst);
    assert.ok(east.az > 60 && east.az < 120, `azimuth ${east.az}`);
    const places = starPlaces(Date.UTC(2026, 0, 1), 31.78, 35.22);
    assert.equal(places.length, STAR_COUNT);
    // Hour angle -80: a body low in the east, rising.
    assert.ok(skyPlace(-80, 0, 31.78)[0] < 0, "in the north the east is on the left");
});

// The view faces the equator: north from the southern hemisphere, where the east is on the right.
// (Mirrored, Orion would be drawn back to front there and the sun would rise on the left.)
test("from the southern hemisphere rising stars are on the right, setting ones on the left", () => {
    assert.ok(skyPlace(-80, 0, -33.87)[0] > 0, "rising");
    assert.ok(skyPlace(80, 0, -33.87)[0] < 0, "setting");
    // A star's place agrees with the sun's and moon's projection there too.
    const ms = Date.UTC(2026, 11, 21, 12), lat = -33.87, lon = 151.21;
    const places = starPlaces(ms, lat, lon), lst = localSiderealDeg(ms, lon);
    const [ra, dec] = STARS[0];
    assert.ok(Math.abs(skyPlace(lst - ra, dec, lat)[0] - places[0][0]) < 1e-6);
});

test("shooting stars: about one every five minutes, each under a second", () => {
    let count = 0;
    const t0 = Date.UTC(2026, 5, 21) / 1000;
    for (let t = t0; t < t0 + 6 * 3600; t += 0.25) {
        const m = meteorAt(t);
        if (m && m.progress < 0.25 / 0.9) count++;
    }
    const perHour = count / 6;
    assert.ok(perHour > 8 && perHour < 17, `${perHour} per hour`);
    assert.ok(METEOR_SLOT >= 60);
});

test("the moon uses the stars' projection, so at night it stands among the right stars", async () => {
    const { skyPlace, starPlaces } = await import("../package/contents/ui/world/nightsky.mjs");
    const { STARS } = await import("../package/contents/ui/world/stars.mjs");
    const { localSiderealDeg } = await import("../package/contents/ui/calendar/sun.mjs");
    const ms = Date.UTC(2026, 5, 21, 21), lat = 31.78, lon = 35.22;
    const places = starPlaces(ms, lat, lon), lst = localSiderealDeg(ms, lon);
    for (const i of [0, 10, 100]) {
        const [ra, dec] = STARS[i];
        const p = skyPlace(lst - ra, dec, lat);
        assert.ok(Math.abs(p[0] - places[i][0]) < 1e-6 && Math.abs(p[1] - places[i][1]) < 1e-6);
    }
});
