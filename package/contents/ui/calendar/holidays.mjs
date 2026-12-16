// Holidays and Shabbat at a moment, from the clock and the place, for the four holiday sets
// and the weekly Shabbat.
//
// Jewish days, holidays and Shabbat run from sunset to sunset (Israel schedule); Christian and
// secular days follow the local clock. `ctx` is { lat, lon, tz (local offset from UTC, minutes),
// sets: { jewish, israeli, christian, secular }, shabbat, arrival }.
//
// The result says which days are on (decorations stack), and how he should behave: the
// highest-ranking day wins, solemn > festive > ordinary. (Shabbat is no rank of its own: he
// lights its candles on Friday evening, and goes about the day as on any other.)

import * as H from "./hebrew.mjs";
import { sunPosition, sunTimes, semiArc } from "./sun.mjs";

// The calendars the settings page offers, stored as a list: Jewish brings its holidays, Shabbat
// and Israel's national days; Christian, Christmas and Easter. The days that are no religion's
// (New Year's Eve, Halloween, his arrival day) are kept whatever is chosen. Gives the `sets` and
// `shabbat` of a ctx.
export const CALENDARS = "jewish,christian";
export function calendarsFrom(list) {
    const chosen = String(list ?? CALENDARS).split(",").map(s => s.trim());
    const jewish = chosen.includes("jewish");
    return { sets: { jewish, israeli: jewish, christian: chosen.includes("christian"), secular: true }, shabbat: jewish };
}

const UNIX_FIXED = 719163;
const CANDLES_BEFORE_SUNSET = 18 * 60;

const SOLEMN = ["yomKippur", "tishaBav", "yomHashoah", "yomHazikaron"];

// The civil (local clock) date of t as a fixed day, and the seconds since its midnight.
function civil(t, tz) {
    const local = t + tz * 60;
    return { fixed: Math.floor(local / 86400) + UNIX_FIXED, seconds: local - Math.floor(local / 86400) * 86400 };
}

function middayOf(fixed, tz) { return ((fixed - UNIX_FIXED) * 86400 + 43200 - tz * 60) * 1000; }

const sunCache = new Map();

// Sunset, and nightfall (the sun 8.5 degrees down: three stars), of a civil date, epoch seconds.
function evening(fixed, ctx) {
    const key = fixed + "|" + ctx.lat + "|" + ctx.lon + "|" + ctx.tz;
    let e = sunCache.get(key);
    if (e) return e;
    const lat = ctx.lat ?? 31.78, lon = ctx.lon ?? 35.22;
    const times = sunTimes(middayOf(fixed, ctx.tz ?? 0), lat, lon);
    const dec = sunPosition(times.noon, lat, lon).declination;
    const set = times.set !== null ? times.set / 1000 : (times.noon / 1000 + 6 * 3600);
    e = { sunset: set, nightfall: times.noon / 1000 + semiArc(dec, lat, -8.5) * 240 };
    if (sunCache.size > 64) sunCache.delete(sunCache.keys().next().value);
    sunCache.set(key, e);
    return e;
}

// The Jewish day at t: the civil date's, or tomorrow's from sunset.
function jewishFixed(t, ctx) {
    const c = civil(t, ctx.tz ?? 0);
    return t >= evening(c.fixed, ctx).sunset ? c.fixed + 1 : c.fixed;
}

function moved(base, rules) {
    const w = H.weekday(base);
    return base + (rules[w] || 0);
}

// The Jewish and Israeli days on the Jewish (sunset-to-sunset) day `f`.
function jewishDays(f, ctx, out) {
    const { year, month, day } = H.hebrewFromFixed(f);
    const on = (m, from, to = from) => month === m && day >= from && day <= to;
    if (ctx.sets.jewish !== false) {
        if (on(H.TISHREI, 1, 2)) out.push("roshHashanah");
        if (on(H.TISHREI, 10)) out.push("yomKippur");
        if (on(H.TISHREI, 15, 21)) out.push("sukkot");
        if (on(H.TISHREI, 22)) out.push("simchatTorah");
        const hanukkah = f - H.fixedFromHebrew(year, H.KISLEV, 25);
        if (hanukkah >= 0 && hanukkah < 8) out.push("hanukkah");
        if (on(H.SHEVAT, 15)) out.push("tuBishvat");
        if (on(H.isLeapYear(year) ? H.ADAR_II : H.ADAR, 14)) out.push("purim");
        if (on(H.NISAN, 15, 21)) out.push("pesach");
        if (on(H.IYAR, 18)) out.push("lagBaomer");
        if (on(H.SIVAN, 6)) out.push("shavuot");
        const av9 = H.fixedFromHebrew(year, H.AV, 9);
        if (f === (H.weekday(av9) === 6 ? av9 + 1 : av9)) out.push("tishaBav");
        if (on(H.AV, 15)) out.push("tuBav");
    }
    if (ctx.sets.israeli !== false) {
        const atzmaut = moved(H.fixedFromHebrew(year, H.IYAR, 5), { 5: -1, 6: -2, 1: 1 });
        if (f === atzmaut) out.push("yomHaatzmaut");
        if (f === atzmaut - 1) out.push("yomHazikaron");
        if (f === moved(H.fixedFromHebrew(year, H.NISAN, 27), { 5: -1, 0: 1 })) out.push("yomHashoah");
    }
}

// How many Hanukkah lights burn on the Jewish day f (1 to 8), else 0.
export function hanukkahNight(f) {
    const { year } = H.hebrewFromFixed(f);
    const n = f - H.fixedFromHebrew(year, H.KISLEV, 25) + 1;
    return n >= 1 && n <= 8 ? n : 0;
}

function jewishDaysOf(f, ctx, sets) {
    const out = [];
    jewishDays(f, Object.assign({}, ctx, { sets }), out);
    return out;
}

const results = new Map();

export function calendarAt(t, ctx) {
    const sets = ctx.sets || {};
    const key = Math.floor(t / 20) + "|" + [ctx.lat, ctx.lon, ctx.tz, sets.jewish, sets.israeli, sets.christian, sets.secular, ctx.shabbat, ctx.arrival].join("|");
    let r = results.get(key);
    if (r) return r;
    const c = civil(t, ctx.tz ?? 0), ev = evening(c.fixed, ctx), f = jewishFixed(t, ctx);
    const days = jewishDaysOf(f, ctx, sets);
    // Christian and secular days by the local clock.
    const g = H.gregorianFromFixed(c.fixed), hour = c.seconds / 3600;
    if (sets.christian !== false) {
        if (g.month === 12 && g.day >= 24 && g.day <= 26) days.push("christmas");
        if (c.fixed === H.easter(g.year)) days.push("easter");
    }
    if (sets.secular !== false) {
        if ((g.month === 12 && g.day === 31 && hour >= 18) || (g.month === 1 && g.day === 1 && hour < 1)) days.push("newYear");
        if ((g.month === 10 && g.day === 31 && hour >= 12) || (g.month === 11 && g.day === 1 && hour < 1)) days.push("halloween");
        if (ctx.arrival > 0) {
            const a = H.gregorianFromFixed(civil(ctx.arrival, ctx.tz ?? 0).fixed);
            // (Arrived on 29 February: on the 28th in other years.)
            const leap = H.fixedFromGregorian(g.year, 3, 1) - H.fixedFromGregorian(g.year, 2, 28) === 2;
            const day = a.month === 2 && a.day === 29 && !leap ? 28 : a.day;
            if (g.year > a.year && g.month === a.month && g.day === day) days.push("anniversary");
        }
    }
    // Shabbat: Friday's candle-lighting to Saturday's nightfall.
    const wd = H.weekday(c.fixed);
    const shabbat = ctx.shabbat !== false && ((wd === 5 && t >= ev.sunset - CANDLES_BEFORE_SUNSET) || (wd === 6 && t < ev.nightfall));
    const solemn = days.find(d => SOLEMN.includes(d)) || null;
    // Sirens: Yom HaShoah at 10:00, Yom HaZikaron at 20:00 on its eve and 11:00; two minutes. By
    // the clock's date, not the Jewish day: where the sun sets after 20:00, 20:00 on the eve is
    // still the day before, and 20:00 on the day itself not yet the day after.
    const national = sets.israeli !== false ? { jewish: false, israeli: true } : null;
    const today = national ? jewishDaysOf(c.fixed, ctx, national) : [], eve = national ? jewishDaysOf(c.fixed + 1, ctx, national) : [];
    const siren = (today.includes("yomHashoah") && hour >= 10 && hour < 10 + 2 / 60)
        || (today.includes("yomHazikaron") && hour >= 11 && hour < 11 + 2 / 60)
        || (eve.includes("yomHazikaron") && hour >= 20 && hour < 20 + 2 / 60);
    r = {
        days,
        shabbat,
        // Friday night, from candle-lighting until he sleeps.
        candles: shabbat && wd === 5,
        solemn,
        siren,
        hanukkah: days.includes("hanukkah") ? hanukkahNight(f) : 0,
        // On Shabbat in Hanukkah, the lights of the hanukiah that stands by the Shabbat table
        // (else 0): on Friday from candle-lighting, before sunset, the night's that is coming,
        // as it is lit before the Shabbat candles.
        hanukiahByShabbat: !shabbat || sets.jewish === false ? 0
            : wd === 5 && t < ev.sunset ? hanukkahNight(c.fixed + 1)
            : days.includes("hanukkah") ? hanukkahNight(f) : 0,
        // Seconds since sunset (for evening decorations: candles, a bonfire), or -1 by day.
        sinceSunset: t >= ev.sunset ? t - ev.sunset : (t < evening(c.fixed - 1, ctx).nightfall + 4 * 3600 && hour < 6 ? t - evening(c.fixed - 1, ctx).sunset : -1),
        rank: solemn ? "solemn" : (days.length ? "festive" : "ordinary"),
        hour,
        weekday: wd,
        // Jewish days that began at this evening's sunset (the Seder night, a festival's eve).
        // (Jewish ones alone: taken from every day, it would hold Christmas, Halloween and
        // Easter after sunset, and call off the neighbours' visit those evenings.)
        eve: f > c.fixed ? jewishDaysOf(f, ctx, sets).filter(d => !(jewishDaysOf(c.fixed, ctx, sets).includes(d))) : [],
    };
    if (results.size > 32) results.delete(results.keys().next().value);
    results.set(key, r);
    return r;
}

// The palm seedling he plants on his first Tu BiShvat on the island: when it went in (midday
// that day, epoch seconds), or null if that day hasn't come yet.
export function seedlingPlanted(t, ctx) {
    if (!(ctx.arrival > 0) || (ctx.sets && ctx.sets.jewish === false)) return null;
    const tz = ctx.tz ?? 0, start = civil(ctx.arrival, tz).fixed;
    const year = H.hebrewFromFixed(start).year;
    for (const y of [year, year + 1]) {
        const f = H.fixedFromHebrew(y, H.SHEVAT, 15);
        const noon = (f - UNIX_FIXED) * 86400 + 12 * 3600 - tz * 60;
        if (noon >= ctx.arrival) return noon <= t ? noon : null;
    }
    return null;
}
