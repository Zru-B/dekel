// The real night sky over the islander: catalogue stars placed for the actual time and place,
// plus scheduled shooting stars.
//
// Projection: the view faces the equator (south in the northern hemisphere, north in the
// southern), like the sun's path. Sky positions are degrees from that direction (`across`,
// positive to the right: east is on the left in the north and on the right in the south) and
// altitude, mapped with one scale on both axes so constellations keep their shapes.

import { STARS } from "./stars.mjs";
import { localSiderealDeg, toHorizontal } from "../calendar/sun.mjs";
import { hash } from "./shapes.mjs";

export const STAR_COUNT = STARS.length;

// Pixels per degree: the top of the sky is about 62° up, and the whole row of monitors never
// shows more than 300° of sky, so it does not wrap.
export function skyScale(horizonY, worldWidth) {
    return Math.max(horizonY / 62, worldWidth / 300);
}

// Every catalogue star's place in the sky at `ms`: [across, alt] in degrees. `across` is 0
// straight ahead, negative to the left (east in the northern hemisphere, west in the southern:
// azimuth runs clockwise from north, so facing either way it already grows to the right).
export function starPlaces(ms, lat, lon) {
    const lst = localSiderealDeg(ms, lon);
    const facing = lat >= 0 ? 180 : 0;
    return STARS.map(([ra, dec]) => {
        const { alt, az } = toHorizontal(ra, dec, lat, lst);
        let across = az - facing;
        across = ((across + 540) % 360) - 180;
        return [across, alt];
    });
}

export function starMagnitude(i) { return STARS[i][2]; }

// Display size in pixels for a 1080-pixel-tall screen, and opacity, from magnitude.
export function starSize(i) { return Math.max(1.3, 3.7 - 0.6 * STARS[i][2]); }
export function starAlpha(i) { return Math.max(0.35, Math.min(1, 1.2 - 0.15 * STARS[i][2])); }

// Star colour from its B-V index: blue-white hot stars to orange cool ones.
const COLOR_STOPS = [[-0.3, [170, 191, 255]], [0.0, [202, 215, 255]], [0.5, [255, 244, 234]], [1.0, [255, 214, 165]], [1.6, [255, 184, 112]]];
export function starColor(i) {
    const ci = STARS[i][3];
    let k = 0;
    while (k < COLOR_STOPS.length - 2 && ci > COLOR_STOPS[k + 1][0]) k++;
    const [c0, a] = COLOR_STOPS[k], [c1, b] = COLOR_STOPS[k + 1];
    const t = Math.max(0, Math.min(1, (ci - c0) / (c1 - c0)));
    return "#" + a.map((v, j) => Math.round(v + (b[j] - v) * t).toString(16).padStart(2, "0")).join("");
}

export const METEOR_SLOT = 150;
export const METEOR_DURATION = 0.9;

// A shooting star in about half of all 2.5-minute slots: where it starts (degrees across and
// up), which way it falls, and how long its streak is.
export function meteorAt(t) {
    const k = Math.floor(t / METEOR_SLOT);
    if (hash(k * 3.71) > 0.5) return null;
    const start = k * METEOR_SLOT + 5 + hash(k * 1.13) * (METEOR_SLOT - 10);
    if (t < start || t > start + METEOR_DURATION) return null;
    const angle = (20 + hash(k * 5.9) * 140) * Math.PI / 180;
    return {
        progress: (t - start) / METEOR_DURATION,
        across: (hash(k * 2.3) - 0.5) * 120,
        alt: 25 + hash(k * 7.7) * 30,
        dx: Math.cos(angle),
        dy: Math.sin(angle),
        length: 10 + hash(k * 4.4) * 14,
    };
}

// Where a body at hour angle `ha` and declination `dec` (degrees) sits in the same projection
// as the stars: [across, alt]. The looks put the moon here at night, so it stands among the
// right stars.
export function skyPlace(ha, dec, lat) {
    const { alt, az } = toHorizontal(-ha, dec, lat, 0);
    let across = az - (lat >= 0 ? 180 : 0);
    across = ((across + 540) % 360) - 180;
    return [across, alt];
}
