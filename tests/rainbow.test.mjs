// Guards the rainbow and the sun: a rainbow needs the sun up, so it fades as the sun sinks rather
// than vanishing, and he never sets off for one the look does not show.
import { test } from "node:test";
import assert from "node:assert/strict";
import { rainbowAt } from "../package/contents/ui/world/oddities.mjs";
import { plan, slotAt } from "../package/contents/ui/actors/choreography.mjs";
import { sunPosition } from "../package/contents/ui/calendar/sun.mjs";

const ARRIVAL = Date.UTC(2026, 0, 1) / 1000;
const CTX = { lat: 31.78, lon: 35.22, arrival: ARRIVAL, pace: 1, gagRate: 0.33 };

test("he goes after a rainbow only while the sun is high enough to show it", () => {
    const seen = new Set();
    let chases = 0, low = 0;
    for (let t = ARRIVAL + 30 * 86400; t < ARRIVAL + 395 * 86400; t += 60) {
        const bow = rainbowAt(t);
        if (!bow || seen.has(bow.start)) continue;
        seen.add(bow.start);
        const el = sunPosition((bow.start + 60) * 1000, CTX.lat, CTX.lon).elevation;
        const chased = plan(slotAt(bow.start + 60, CTX), CTX).kind === "rainbow";
        if (el <= 3) { low++; assert.ok(!chased, `a rainbow at ${new Date(bow.start * 1000).toISOString()} with the sun at ${el.toFixed(1)}°`); }
        if (chased) chases++;
    }
    assert.ok(low > 0 && chases > 0, `${low} low, ${chases} chased`);
});
