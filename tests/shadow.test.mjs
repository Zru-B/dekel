// Guards the palm's shadow: it falls away from the sun as drawn (right in the morning, always
// towards the viewer), shortens as the sun climbs, and vanishes when the sun is down.
import { test } from "node:test";
import assert from "node:assert/strict";
import { shadowDirection, palmShadow, blockShadow } from "../package/contents/ui/world/shadow.mjs";
import { sunPosition, arcX } from "../package/contents/ui/calendar/sun.mjs";

const LAT = 31.78, LON = 35.22;
const dirAt = iso => {
    const s = sunPosition(Date.parse(iso), LAT, LON);
    return shadowDirection((arcX(s.hourAngle, s.declination, LAT) - 0.5), s.elevation);
};

test("morning shadows fall to the right, away from the sun drawn on the left; evening ones to the left", () => {
    assert.ok(dirAt("2026-06-21T07:00:00+03:00").su > 0.5);
    assert.ok(dirAt("2026-06-21T18:30:00+03:00").su < -0.5);
});

test("they always fall towards the viewer; a winter noon shadow is longer than a summer one", () => {
    for (const h of ["07", "10", "13", "16", "19"]) {
        const d = dirAt(`2026-06-21T${h}:00:00+03:00`);
        if (d) assert.ok(d.sv > 0);
    }
    const winter = dirAt("2026-12-21T11:40:00+02:00"), summer = dirAt("2026-06-21T12:40:00+03:00");
    assert.ok(winter.sv > 0.9 && Math.abs(winter.su) < 0.3);
    assert.ok(winter.per > summer.per * 3);
});

test("no shadow at night; a palm's shadow is a trunk and eight fronds", () => {
    assert.equal(dirAt("2026-06-21T23:00:00+03:00"), null);
    const polys = palmShadow({ u: -0.19, v: -1.3, height: 1, lean: 0.25, frond: 0.4 }, dirAt("2026-06-21T09:00:00+03:00"));
    assert.equal(polys.length, 9);
    for (const p of polys) for (const q of p) assert.ok(q.v >= -1.3 && q.v <= 1.02 && Math.abs(q.u) <= 1.15);
});

// The hut's shadow: an outline round where its corners' shadows fall, away from the sun; on
// stilts, the sand right under its floor stays in the light.
test("a hut's shadow falls away from the sun, and on stilts leaves the sand under it lit", () => {
    const hut = { u0: 0.3, u1: 0.6, v0: -1, v1: -0.72, lift: 0, top: 0.7 };
    assert.deepEqual(blockShadow(hut, dirAt("2026-06-21T23:00:00+03:00")), []);
    const morning = blockShadow(hut, dirAt("2026-06-21T08:00:00+03:00"))[0];
    const evening = blockShadow(hut, dirAt("2026-06-21T18:00:00+03:00"))[0];
    assert.ok(Math.max(...morning.map(p => p.u)) > 0.75 && Math.min(...morning.map(p => p.u)) >= 0.3 - 1e-9);
    assert.ok(Math.min(...evening.map(p => p.u)) < 0.15 && Math.max(...evening.map(p => p.u)) <= 0.6 + 1e-9);
    const inside = (poly, q) => poly.every((a, i) => {
        const b = poly[(i + 1) % poly.length];
        return (b.u - a.u) * (q.v - a.v) - (b.v - a.v) * (q.u - a.u) >= 0;
    });
    const low = dirAt("2026-06-21T08:00:00+03:00"), under = { u: 0.35, v: -0.95 };
    assert.ok(inside(morning, under));
    assert.ok(!inside(blockShadow(Object.assign({}, hut, { lift: 0.25 }), low)[0], under));
});
