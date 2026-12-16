// Where the islands are, worked out the same way by the wallpaper, its settings page (the story
// counts) and the preview: the time zone's city; or, with the location set by hand (a city from
// the settings page's list, or coordinates typed in), the stored place. A zone the table does not
// know (UTC, Etc/GMT+3, none at all) gives Null Island, 0° 0°, where maps put what has no
// location: moved along the equator to the meridian of the zone's offset in January (minutes east
// of UTC; January, so summer time does not move it), so that the sun still rises at about six by
// the clock.

import { locate } from "./zones.mjs";
import { CITIES } from "./cities.mjs";

export function placeFor(zone, auto, latitude, longitude, januaryOffset) {
    const zoned = locate(zone);
    if (auto && zoned) return zoned;
    if (auto) return { latitude: 0, longitude: januaryOffset / 4 };
    return { latitude: latitude, longitude: longitude };
}

// This machine's offset from UTC in January, in minutes east.
export function januaryOffset() {
    return -new Date(new Date().getFullYear(), 0, 1).getTimezoneOffset();
}

// The city of the settings page's list that a time zone stands for, by its name or, for an alias
// (Asia/Tel_Aviv, Israel), by its coordinates; null for a zone that is no place.
export function cityOfZone(zone) {
    const own = CITIES.find(c => c.zone === zone);
    if (own) return own;
    const at = locate(zone);
    return at ? CITIES.find(c => c.lat === at.latitude && c.lon === at.longitude) || null : null;
}

// The index of the city nearest a place (by the angle between them).
export function nearest(latitude, longitude) {
    const r = Math.PI / 180, p = latitude * r, sinP = Math.sin(p), cosP = Math.cos(p);
    let best = 0, bestCos = -2;
    CITIES.forEach((c, i) => {
        const q = c.lat * r;
        const cos = sinP * Math.sin(q) + cosP * Math.cos(q) * Math.cos((c.lon - longitude) * r);
        if (cos > bestCos) { bestCos = cos; best = i; }
    });
    return best;
}
