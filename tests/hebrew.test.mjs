// Guards the Hebrew calendar against known dates: holidays of 5786 and 5787 (a leap year), the
// Gregorian round trip, and Easter.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as H from "../package/contents/ui/calendar/hebrew.mjs";

const g = (y, m, d) => H.fixedFromGregorian(y, m, d);
const iso = f => { const x = H.gregorianFromFixed(f); return `${x.year}-${String(x.month).padStart(2, "0")}-${String(x.day).padStart(2, "0")}`; };

test("Gregorian dates round-trip and weekdays are right", () => {
    for (const [y, m, d] of [[1970, 1, 1], [2000, 2, 29], [2026, 11, 25], [2100, 3, 1]]) assert.deepEqual(H.gregorianFromFixed(g(y, m, d)), { year: y, month: m, day: d });
    assert.equal(g(1970, 1, 1), 719163);
    assert.equal(H.weekday(g(2026, 11, 25)), 3);
});

test("holidays of 5786 and 5787 fall on their known dates", () => {
    const cases = [
        [5786, H.TISHREI, 1, "2025-09-23"], [5786, H.TISHREI, 10, "2025-10-02"], [5786, H.TISHREI, 15, "2025-10-07"],
        [5786, H.KISLEV, 25, "2025-12-15"], [5786, H.SHEVAT, 15, "2026-02-02"], [5786, H.ADAR, 14, "2026-03-03"],
        [5786, H.NISAN, 15, "2026-04-02"], [5786, H.NISAN, 27, "2026-04-14"], [5786, H.IYAR, 5, "2026-04-22"],
        [5786, H.IYAR, 18, "2026-05-05"], [5786, H.SIVAN, 6, "2026-05-22"], [5786, H.AV, 9, "2026-07-23"],
        [5787, H.TISHREI, 1, "2026-09-12"], [5787, H.TISHREI, 10, "2026-09-21"], [5787, H.KISLEV, 25, "2026-12-05"],
        [5787, H.ADAR_II, 14, "2027-03-23"], [5787, H.NISAN, 15, "2027-04-22"],
    ];
    for (const [y, m, d, date] of cases) {
        assert.equal(iso(H.fixedFromHebrew(y, m, d)), date, `${d}/${m}/${y}`);
        assert.deepEqual(H.hebrewFromFixed(H.fixedFromHebrew(y, m, d)), { year: y, month: m, day: d });
    }
    assert.ok(H.isLeapYear(5787) && !H.isLeapYear(5786));
});

test("Western Easter", () => {
    assert.equal(iso(H.easter(2025)), "2025-04-20");
    assert.equal(iso(H.easter(2026)), "2026-04-05");
    assert.equal(iso(H.easter(2027)), "2027-03-28");
});
