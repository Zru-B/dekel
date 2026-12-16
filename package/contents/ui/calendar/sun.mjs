// Sun and moon for the sky. Angles are degrees, times are epoch milliseconds.
//
// The sun follows NOAA's solar calculator (good to about a minute for sunrise and sunset).
// The moon is an approximation that is right in the ways a viewer notices: its phase, that a
// full moon rises at sunset, and that a summer full moon rides low. It lags the sun's hour
// angle by its phase, and its declination swings opposite the sun's as it waxes to full.

const RAD = Math.PI / 180;
const DAY_MS = 86400000;
export const SYNODIC_DAYS = 29.530588853;
const NEW_MOON_EPOCH_MS = Date.UTC(2000, 0, 6, 18, 14);
const SUNRISE_ALTITUDE = -0.833;

function solarTerms(ms) {
    const jd = ms / DAY_MS + 2440587.5;
    const t = (jd - 2451545) / 36525;
    const l0 = ((280.46646 + t * (36000.76983 + t * 0.0003032)) % 360 + 360) % 360;
    const m = 357.52911 + t * (35999.05029 - 0.0001537 * t);
    const e = 0.016708634 - t * (0.000042037 + 0.0000001267 * t);
    const c = Math.sin(m * RAD) * (1.914602 - t * (0.004817 + 0.000014 * t))
        + Math.sin(2 * m * RAD) * (0.019993 - 0.000101 * t)
        + Math.sin(3 * m * RAD) * 0.000289;
    const omega = 125.04 - 1934.136 * t;
    const lambda = l0 + c - 0.00569 - 0.00478 * Math.sin(omega * RAD);
    const eps0 = 23 + (26 + (21.448 - t * (46.815 + t * (0.00059 - t * 0.001813))) / 60) / 60;
    const eps = eps0 + 0.00256 * Math.cos(omega * RAD);
    const declination = Math.asin(Math.sin(eps * RAD) * Math.sin(lambda * RAD)) / RAD;
    const y = Math.tan(eps * RAD / 2) ** 2;
    const eqTimeMin = 4 / RAD * (y * Math.sin(2 * l0 * RAD) - 2 * e * Math.sin(m * RAD)
        + 4 * e * y * Math.sin(m * RAD) * Math.cos(2 * l0 * RAD)
        - 0.5 * y * y * Math.sin(4 * l0 * RAD) - 1.25 * e * e * Math.sin(2 * m * RAD));
    return { declination, eqTimeMin };
}

function wrap180(deg) {
    return ((deg + 180) % 360 + 360) % 360 - 180;
}

function elevationOf(lat, declination, hourAngle) {
    const cosZ = Math.sin(lat * RAD) * Math.sin(declination * RAD)
        + Math.cos(lat * RAD) * Math.cos(declination * RAD) * Math.cos(hourAngle * RAD);
    return 90 - Math.acos(Math.max(-1, Math.min(1, cosZ))) / RAD;
}

export function sunPosition(ms, lat, lon) {
    const { declination, eqTimeMin } = solarTerms(ms);
    const minutesUtc = ((ms % DAY_MS) + DAY_MS) % DAY_MS / 60000;
    const hourAngle = wrap180((minutesUtc + eqTimeMin + 4 * lon) / 4 - 180);
    return { elevation: elevationOf(lat, declination, hourAngle), hourAngle, declination };
}

export function moonPhase(ms) {
    const days = (ms - NEW_MOON_EPOCH_MS) / DAY_MS;
    return ((days / SYNODIC_DAYS) % 1 + 1) % 1;
}

export function moonPosition(ms, lat, lon) {
    const sun = sunPosition(ms, lat, lon);
    const phase = moonPhase(ms);
    const hourAngle = wrap180(sun.hourAngle - phase * 360);
    const declination = sun.declination * Math.cos(2 * Math.PI * phase);
    return { elevation: elevationOf(lat, declination, hourAngle), hourAngle, declination, phase };
}

// Half the arc a body spends above the horizon, as an hour angle: 0 in polar night, 180 in
// polar day.
export function semiArc(declination, lat, altitude = 0) {
    const cosH = (Math.sin(altitude * RAD) - Math.sin(lat * RAD) * Math.sin(declination * RAD))
        / (Math.cos(lat * RAD) * Math.cos(declination * RAD));
    if (cosH <= -1) return 180;
    if (cosH >= 1) return 0;
    return Math.acos(cosH) / RAD;
}

// Where a body sits across the sky, as a fraction of the view: 0 where it rises, 1 where it
// sets, so every day's arc spans the whole view whatever the season. The view faces the
// equator, so in the southern hemisphere bodies travel right to left.
export function arcX(hourAngle, declination, lat) {
    const h0 = semiArc(declination, lat);
    const x = h0 === 0 ? 0.5 + hourAngle / 360 : 0.5 + hourAngle / (2 * h0);
    return lat < 0 ? 1 - x : x;
}

// Sunrise, solar noon and sunset for the local solar day containing `ms`. `rise` and `set`
// are null when the sun does not cross the horizon; `polar` then says "day" or "night".
export function sunTimes(ms, lat, lon) {
    const dayStart = Math.floor((ms + lon / 360 * DAY_MS) / DAY_MS) * DAY_MS;
    let noon = dayStart + DAY_MS / 2;
    for (let i = 0; i < 2; i++) {
        const { eqTimeMin } = solarTerms(noon);
        noon = dayStart + (720 - 4 * lon - eqTimeMin) * 60000;
    }
    const { declination } = solarTerms(noon);
    const h0 = semiArc(declination, lat, SUNRISE_ALTITUDE);
    if (h0 === 0 || h0 === 180) {
        return { noon, rise: null, set: null, polar: h0 === 0 ? "night" : "day" };
    }
    const halfMs = h0 * 4 * 60000;
    return { noon, rise: noon - halfMs, set: noon + halfMs, polar: null };
}

// Local sidereal time in degrees: which right ascension is on the meridian right now.
export function localSiderealDeg(ms, lon) {
    const days = ms / DAY_MS + 2440587.5 - 2451545.0;
    return ((280.46061837 + 360.98564736629 * days + lon) % 360 + 360) % 360;
}

// Altitude above the horizon and azimuth (from north, through east) of a star.
export function toHorizontal(raDeg, decDeg, lat, lstDeg) {
    const ha = (lstDeg - raDeg) * RAD, dec = decDeg * RAD, phi = lat * RAD;
    const alt = Math.asin(Math.sin(dec) * Math.sin(phi) + Math.cos(dec) * Math.cos(phi) * Math.cos(ha));
    const x = -Math.cos(dec) * Math.sin(ha);
    const y = Math.sin(dec) * Math.cos(phi) - Math.cos(dec) * Math.cos(ha) * Math.sin(phi);
    return { alt: alt / RAD, az: ((Math.atan2(x, y) / RAD) % 360 + 360) % 360 };
}

// A fixed time of day (the setting): the moment on the solar day containing `ms` when the sky
// looks like `moment`. Named by the sun rather than the clock, so "sunset" is a sunset all
// year round and anywhere; under a midnight sun or a polar night, six hours either side of
// noon stand in for the missing sunrise and sunset. Dawn and dusk stay above -6 degrees, so
// he is up for them (below that it is night for him): 22 minutes from sunrise or sunset, but
// no lower than DUSK_ALTITUDE, which in the tropics, where the sun drops steeply, comes sooner.
export const MOMENTS = ["dawn", "sunrise", "morning", "midday", "afternoon", "golden", "sunset", "dusk", "night"];
const DUSK_ALTITUDE = -5.5;

export function skyMoment(ms, lat, lon, moment) {
    const { noon, rise, set } = sunTimes(ms, lat, lon);
    const H = 3600000, M = 60000, r = rise ?? noon - 6 * H, s = set ?? noon + 6 * H;
    // (How long before or after noon the sun is at DUSK_ALTITUDE; only where it rises and sets.)
    const low = rise === null ? Infinity : semiArc(sunPosition(noon, lat, lon).declination, lat, DUSK_ALTITUDE) * 240000;
    switch (moment) {
    case "dawn": return Math.max(r - 22 * M, noon - low);
    case "sunrise": return r + 6 * M;
    case "morning": return r + (noon - r) * 0.4;
    case "midday": return noon;
    case "afternoon": return noon + (s - noon) * 0.55;
    case "golden": return s - 45 * M;
    case "sunset": return s - 6 * M;
    case "dusk": return Math.min(s + 22 * M, noon + low);
    case "night": return noon + 12 * H;
    }
    return ms;
}
