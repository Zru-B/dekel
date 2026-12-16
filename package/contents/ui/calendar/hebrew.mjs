// The Hebrew calendar, by the standard arithmetic (molad and the postponement rules), after
// Reingold & Dershowitz, "Calendrical Calculations". Dates are "fixed" day numbers (R.D.: day 1
// is 1 January of year 1, proleptic Gregorian). Months count from Nisan (1) to Adar (12), with
// Adar II (13) in leap years; the year begins at Tishrei (7).

export const NISAN = 1, IYAR = 2, SIVAN = 3, TAMMUZ = 4, AV = 5, ELUL = 6, TISHREI = 7,
    MARHESHVAN = 8, KISLEV = 9, TEVET = 10, SHEVAT = 11, ADAR = 12, ADAR_II = 13;

const EPOCH = -1373427;

const floor = Math.floor;
const mod = (a, b) => a - b * floor(a / b);

export function fixedFromGregorian(year, month, day) {
    const y = year - 1;
    return 365 * y + floor(y / 4) - floor(y / 100) + floor(y / 400)
        + floor((367 * month - 362) / 12)
        + (month <= 2 ? 0 : (isGregorianLeap(year) ? -1 : -2)) + day;
}

function isGregorianLeap(year) {
    return mod(year, 4) === 0 && ![100, 200, 300].includes(mod(year, 400));
}

export function gregorianFromFixed(date) {
    const d0 = date - 1, n400 = floor(d0 / 146097), d1 = mod(d0, 146097);
    const n100 = floor(d1 / 36524), d2 = mod(d1, 36524), n4 = floor(d2 / 1461), d3 = mod(d2, 1461);
    const n1 = floor(d3 / 365);
    let year = 400 * n400 + 100 * n100 + 4 * n4 + n1;
    if (!(n100 === 4 || n1 === 4)) year += 1;
    const prior = date - fixedFromGregorian(year, 1, 1);
    const correction = date < fixedFromGregorian(year, 3, 1) ? 0 : (isGregorianLeap(year) ? 1 : 2);
    const month = floor((12 * (prior + correction) + 373) / 367);
    return { year, month, day: date - fixedFromGregorian(year, month, 1) + 1 };
}

// 0 Sunday ... 6 Saturday.
export function weekday(date) { return mod(date, 7); }

export function isLeapYear(y) { return mod(7 * y + 1, 19) < 7; }

function lastMonth(y) { return isLeapYear(y) ? ADAR_II : ADAR; }

function elapsedDays(y) {
    const months = floor((235 * y - 234) / 19);
    const parts = 12084 + 13753 * months;
    const days = 29 * months + floor(parts / 25920);
    return mod(3 * (days + 1), 7) < 3 ? days + 1 : days;
}

function yearLengthCorrection(y) {
    const ny0 = elapsedDays(y - 1), ny1 = elapsedDays(y), ny2 = elapsedDays(y + 1);
    if (ny2 - ny1 === 356) return 2;
    if (ny1 - ny0 === 382) return 1;
    return 0;
}

const newYears = new Map();

export function newYear(y) {
    let d = newYears.get(y);
    if (d === undefined) {
        d = EPOCH + elapsedDays(y) + yearLengthCorrection(y);
        if (newYears.size > 64) newYears.delete(newYears.keys().next().value);
        newYears.set(y, d);
    }
    return d;
}

function daysInYear(y) { return newYear(y + 1) - newYear(y); }
const COMPLETE_YEARS = [355, 385], DEFICIENT_YEARS = [353, 383];
function longMarheshvan(y) { return COMPLETE_YEARS.includes(daysInYear(y)); }
function shortKislev(y) { return DEFICIENT_YEARS.includes(daysInYear(y)); }

const SHORT_MONTHS = [IYAR, TAMMUZ, ELUL, TEVET, ADAR_II];
export function daysInMonth(m, y) {
    if (SHORT_MONTHS.includes(m)) return 29;
    if (m === ADAR && !isLeapYear(y)) return 29;
    if (m === MARHESHVAN && !longMarheshvan(y)) return 29;
    if (m === KISLEV && shortKislev(y)) return 29;
    return 30;
}

export function fixedFromHebrew(y, m, d) {
    let days = newYear(y) + d - 1;
    if (m < TISHREI) {
        for (let i = TISHREI; i <= lastMonth(y); i++) days += daysInMonth(i, y);
        for (let i = NISAN; i < m; i++) days += daysInMonth(i, y);
    } else {
        for (let i = TISHREI; i < m; i++) days += daysInMonth(i, y);
    }
    return days;
}

export function hebrewFromFixed(date) {
    const approx = floor((date - EPOCH) / (35975351 / 98496)) + 1;
    let year = approx - 1;
    while (newYear(year + 1) <= date) year++;
    const start = date < fixedFromHebrew(year, NISAN, 1) ? TISHREI : NISAN;
    let month = start;
    while (date > fixedFromHebrew(year, month, daysInMonth(month, year))) month++;
    return { year, month, day: date - fixedFromHebrew(year, month, 1) + 1 };
}

// Western Easter Sunday (the anonymous Gregorian algorithm), as a fixed date.
export function easter(year) {
    const a = mod(year, 19), b = floor(year / 100), c = mod(year, 100), d = floor(b / 4), e = mod(b, 4);
    const f = floor((b + 8) / 25), g = floor((b - f + 1) / 3), h = mod(19 * a + b - d - g + 15, 30);
    const i = floor(c / 4), k = mod(c, 4), l = mod(32 + 2 * e + 2 * i - h - k, 7), m = floor((a + 11 * h + 22 * l) / 451);
    const month = floor((h + l - 7 * m + 114) / 31), day = mod(h + l - 7 * m + 114, 31) + 1;
    return fixedFromGregorian(year, month, day);
}
