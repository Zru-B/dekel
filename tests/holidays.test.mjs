// Guards the holiday rules: Jewish days start at sunset (Hanukkah's first light, Yom Kippur's
// eve), Shabbat runs from candle-lighting to three stars, national days move off Shabbat and
// Monday as the law says, sirens sound on time, sets can be switched off, and solemn days
// outrank everything.
import { test } from "node:test";
import assert from "node:assert/strict";
import { calendarAt } from "../package/contents/ui/calendar/holidays.mjs";
import { readFileSync } from "node:fs";

const IL = (tz, extra) => Object.assign({ lat: 31.78, lon: 35.22, tz, sets: {}, shabbat: true }, extra || {});
const at = (iso, tz, extra) => calendarAt(Date.parse(iso) / 1000, IL(tz, extra));

test("Jewish days begin at sunset", () => {
    assert.equal(at("2026-12-04T12:00:00+02:00", 120).hanukkah, 0);
    assert.equal(at("2026-12-04T18:00:00+02:00", 120).hanukkah, 1);
    assert.equal(at("2026-12-11T18:00:00+02:00", 120).hanukkah, 8);
    const eve = at("2026-09-20T20:00:00+03:00", 180);
    assert.ok(eve.days.includes("yomKippur"));
    assert.equal(eve.rank, "solemn");
    assert.ok(!at("2026-09-20T12:00:00+03:00", 180).days.includes("yomKippur"));
});

test("on Shabbat in Hanukkah the hanukiah stands by the Shabbat table, with the coming night's lights on Friday", () => {
    // (Hanukkah 5787: the first light on Friday 4 December 2026, the eighth on Friday the 11th.)
    const by = (iso, extra) => at(iso, 120, extra).hanukiahByShabbat;
    assert.equal(by("2026-12-04T16:00:00+02:00"), 0);   // before candle-lighting: not Shabbat yet
    assert.equal(by("2026-12-04T16:25:00+02:00"), 1);   // candle-lighting, before sunset
    assert.equal(by("2026-12-04T19:00:00+02:00"), 1);
    assert.equal(by("2026-12-05T12:00:00+02:00"), 1);   // Saturday: Friday night's, unlit
    assert.equal(by("2026-12-05T17:30:00+02:00"), 0);   // Shabbat out: back on the table
    assert.equal(at("2026-12-05T17:30:00+02:00", 120).hanukkah, 2);
    assert.equal(by("2026-12-11T16:25:00+02:00"), 8);
    assert.equal(by("2026-12-12T12:00:00+02:00"), 8);
    assert.equal(by("2026-12-12T17:30:00+02:00"), 0);   // Hanukkah over
    assert.equal(by("2026-11-27T16:30:00+02:00"), 0);   // an ordinary Shabbat
    assert.equal(by("2026-12-11T16:25:00+02:00", { sets: { jewish: false } }), 0);
});

test("Shabbat runs from candle-lighting on Friday to three stars on Saturday", () => {
    assert.equal(at("2026-11-27T16:00:00+02:00", 120).shabbat, false);
    assert.equal(at("2026-11-27T16:30:00+02:00", 120).shabbat, true);
    assert.equal(at("2026-11-27T16:30:00+02:00", 120).candles, true);
    assert.equal(at("2026-11-28T12:00:00+02:00", 120).rank, "ordinary");
    assert.equal(at("2026-11-28T17:30:00+02:00", 120).shabbat, false);
    assert.equal(at("2026-11-28T12:00:00+02:00", 120, { shabbat: false }).shabbat, false);
});

test("national days move as the law says, and the sirens sound", () => {
    assert.ok(at("2026-04-22T12:00:00+03:00", 180).days.includes("yomHaatzmaut"));
    assert.ok(at("2026-04-21T12:00:00+03:00", 180).days.includes("yomHazikaron"));
    assert.ok(at("2024-05-14T12:00:00+03:00", 180).days.includes("yomHaatzmaut"), "Monday's 5 Iyar moves to Tuesday");
    assert.equal(at("2026-04-21T11:00:30+03:00", 180).siren, true);
    assert.equal(at("2026-04-20T20:00:30+03:00", 180).siren, true);
    assert.equal(at("2026-04-14T10:00:30+03:00", 180).siren, true);
    assert.equal(at("2026-04-14T10:05:00+03:00", 180).siren, false);
    // Where the sun sets after 20:00 (Helsinki in April), the eve's siren is still on the eve's
    // date, not a day late at the start of Independence Day.
    const north = { lat: 60.17, lon: 24.94 };
    assert.equal(at("2026-04-20T20:00:30+03:00", 180, north).siren, true, "on the eve");
    assert.equal(at("2026-04-21T20:00:30+03:00", 180, north).siren, false, "not a day late");
    assert.equal(at("2026-04-21T11:00:30+03:00", 180, north).siren, true);
});

test("Christian and secular days, and sets switched off", () => {
    assert.ok(at("2026-12-25T12:00:00+02:00", 120).days.includes("christmas"));
    assert.ok(at("2026-04-05T12:00:00+03:00", 180).days.includes("easter"));
    assert.ok(at("2026-12-31T23:30:00+02:00", 120).days.includes("newYear"));
    assert.ok(at("2026-10-31T20:00:00+02:00", 120).days.includes("halloween"));
    assert.ok(!at("2026-12-25T12:00:00+02:00", 120, { sets: { christian: false } }).days.includes("christmas"));
    assert.ok(!at("2026-12-04T18:00:00+02:00", 120, { sets: { jewish: false } }).days.includes("hanukkah"));
    const a = Date.parse("2026-06-01T17:20:00+03:00") / 1000;
    assert.ok(at("2027-06-01T12:00:00+03:00", 180, { arrival: a }).days.includes("anniversary"));
});

// Only a Jewish day has an eve: taken from every day, Christmas, Halloween and Easter after
// sunset would count as a holiday's eve and call off the neighbours' visit.
test("an eve is a Jewish day's, begun at sunset", () => {
    assert.deepEqual(at("2026-12-24T18:00:00+02:00", 120).eve, []);
    assert.ok(at("2026-12-24T18:00:00+02:00", 120).days.includes("christmas"));
    assert.deepEqual(at("2026-10-31T18:30:00+02:00", 120).eve, []);
    assert.ok(at("2027-04-21T20:00:00+03:00", 180).eve.includes("pesach"));
    assert.deepEqual(at("2027-04-21T12:00:00+03:00", 180).eve, []);
});

// Arrived on 29 February, he would otherwise have an anniversary only in leap years.
test("arrived on 29 February: the anniversary falls on the 28th in other years", () => {
    const a = Date.parse("2028-02-29T10:00:00+02:00") / 1000;
    const on = iso => at(iso, 120, { arrival: a }).days.includes("anniversary");
    assert.ok(on("2029-02-28T12:00:00+02:00"));
    assert.ok(!on("2029-03-01T12:00:00+02:00"));
    assert.ok(on("2032-02-29T12:00:00+02:00"));
    assert.ok(!on("2032-02-28T12:00:00+02:00"));
});

// The calendars the settings page offers: Jewish brings its holidays, Shabbat and Israel's
// national days with their sirens; Christian, Christmas and Easter. New Year's Eve, Halloween
// and his arrival day are no religion's, and stay.
test("a calendar left out takes all of its days, rites and sirens with it", async () => {
    const { calendarsFrom, CALENDARS } = await import("../package/contents/ui/calendar/holidays.mjs");
    const { seedlingPlanted } = await import("../package/contents/ui/calendar/holidays.mjs");
    const on = (iso, tz, list) => calendarAt(Date.parse(iso) / 1000, Object.assign({ lat: 31.78, lon: 35.22, tz }, calendarsFrom(list)));
    assert.equal(CALENDARS, "jewish,christian");
    // Friday 4 December 2026, after sunset: Shabbat and Hanukkah's first light.
    const both = on("2026-12-04T18:00:00+02:00", 120, CALENDARS), christian = on("2026-12-04T18:00:00+02:00", 120, "christian");
    assert.ok(both.shabbat && both.candles && both.hanukkah === 1 && both.hanukiahByShabbat === 1);
    assert.ok(!christian.shabbat && !christian.candles && christian.hanukkah === 0 && christian.hanukiahByShabbat === 0);
    assert.deepEqual(christian.days, []);
    // Memorial Day's siren, Independence Day and Yom Kippur go with the Jewish calendar.
    assert.equal(on("2026-04-21T11:00:30+03:00", 180, "jewish").siren, true);
    assert.equal(on("2026-04-21T11:00:30+03:00", 180, "christian").siren, false);
    assert.ok(!on("2026-04-22T12:00:00+03:00", 180, "christian").days.includes("yomHaatzmaut"));
    assert.equal(on("2026-09-21T12:00:00+03:00", 180, "christian").rank, "ordinary");
    // Christmas and Easter go with the Christian one.
    assert.ok(on("2026-12-25T12:00:00+02:00", 120, "christian").days.includes("christmas"));
    assert.ok(!on("2026-12-25T12:00:00+02:00", 120, "jewish").days.includes("christmas"));
    assert.ok(!on("2026-04-05T12:00:00+03:00", 180, "jewish").days.includes("easter"));
    // With neither, the days that are no religion's are still kept.
    assert.ok(on("2026-12-31T23:30:00+02:00", 120, "").days.includes("newYear"));
    assert.ok(on("2026-10-31T20:00:00+02:00", 120, "").days.includes("halloween"));
    assert.ok(!on("2026-12-05T12:00:00+02:00", 120, "").shabbat);
    // The palm seedling he plants on Tu BiShvat is the Jewish calendar's.
    const arrival = Date.parse("2026-10-10T10:00:00+03:00") / 1000, later = Date.parse("2027-03-01T12:00:00+02:00") / 1000;
    assert.ok(seedlingPlanted(later, Object.assign({ arrival, tz: 120 }, calendarsFrom(CALENDARS))) > 0);
    assert.equal(seedlingPlanted(later, Object.assign({ arrival, tz: 120 }, calendarsFrom("christian"))), null);
});

// The choice belongs to the whole row of screens, like romance: one screen's change reaches the
// others, through the islands' shared store; the scene and the settings page's story counts
// both go by it.
test("the calendars chosen reach the scene, every screen and the story counts", () => {
    const read = f => readFileSync(new URL("../package/" + f, import.meta.url), "utf8");
    assert.match(read("contents/config/main.xml"), /<entry name="Calendars" type="String">[\s\S]*?<default>jewish,christian<\/default>/);
    const main = read("contents/ui/main.qml");
    assert.match(main, /onConfigCalendarsChanged: if \(ready && configCalendars !== shared\.calendars\) syncShared\(\{ calendars: configCalendars \}\)/);
    assert.match(main, /own\.Calendars = root\.shared\.calendars/);
    assert.match(main, /holidaySets: Holidays\.calendarsFrom\(root\.shared\.calendars\)\.sets/);
    assert.match(main, /keepShabbat: Holidays\.calendarsFrom\(root\.shared\.calendars\)\.shabbat/);
    assert.match(read("contents/ui/config.qml"), /calendar: Object\.assign\(\{ tz: [^}]*\}, Holidays\.calendarsFrom\(root\.cfg_Calendars\)\)/);
});
