// Guards the automatic location: a time zone's coordinates are its own country's reference city.
// Not from zone1970.tab alone, where many countries' zones are links to another country's: by it
// Iceland would live by the sun of the Ivory Coast and Sweden by Berlin's.
import { test } from "node:test";
import assert from "node:assert/strict";
import { locate } from "../package/contents/ui/calendar/zones.mjs";

const near = (zone, lat, lon) => {
    const at = locate(zone);
    assert.ok(at, `${zone} is not in the table`);
    assert.ok(Math.abs(at.latitude - lat) < 1 && Math.abs(at.longitude - lon) < 1,
        `${zone} is at ${at.latitude}, ${at.longitude}, not near ${lat}, ${lon}`);
};

test("linked zones keep their own country's coordinates", () => {
    near("Atlantic/Reykjavik", 64.15, -21.85);
    near("Iceland", 64.15, -21.85);
    near("Europe/Stockholm", 59.33, 18.05);
    near("Europe/Oslo", 59.92, 10.75);
    near("Europe/Copenhagen", 55.67, 12.58);
    near("Indian/Reunion", -20.87, 55.47);
    near("America/Nassau", 25.08, -77.35);
    near("Africa/Kigali", -1.95, 30.07);
});

test("the other zones are where they belong", () => {
    near("Asia/Jerusalem", 31.78, 35.22);
    near("Asia/Tel_Aviv", 31.78, 35.22);
    near("Europe/Berlin", 52.5, 13.37);
    near("Africa/Abidjan", 5.32, -4.03);
    near("America/New_York", 40.71, -74.01);
    near("Australia/Sydney", -33.87, 151.22);
});

// The wallpaper, its settings page and the preview share one fallback for a zone the table does
// not know, so that the story counts on the settings page are worked out for the same place as
// the islands. With no place in the time zone (UTC, an Etc/ zone, none at all) the islands are on
// Null Island, 0° 0°, where maps put what has no location, moved along the equator to the
// clock's meridian so that the sun still rises at about six by the clock.
test("one place for an unknown zone, the time zone's city, or the place set by hand", async () => {
    const { placeFor } = await import("../package/contents/ui/calendar/place.mjs");
    assert.deepEqual(placeFor("Asia/Jerusalem", true, 10, 20, 120), locate("Asia/Jerusalem"));
    assert.deepEqual(placeFor("Etc/UTC", true, 10, 20, 0), { latitude: 0, longitude: 0 });
    assert.deepEqual(placeFor("", true, 10, 20, 0), { latitude: 0, longitude: 0 });
    assert.deepEqual(placeFor("Etc/GMT-3", true, 10, 20, 180), { latitude: 0, longitude: 45 });
    assert.deepEqual(placeFor("Asia/Jerusalem", false, 10, 20, 120), { latitude: 10, longitude: 20 });
});

// The cities the settings page offers. Each must be a real place with its own coordinates: the
// zone table also holds aliases that carry another place's (Africa/Timbuktu is Abidjan's,
// Antarctica/South_Pole Auckland's), and names that are no place at all (CET, US/Eastern).
test("the cities to choose from are real ones, each named with its country", async () => {
    const { CITIES } = await import("../package/contents/ui/calendar/cities.mjs");
    const { cityOfZone, nearest } = await import("../package/contents/ui/calendar/place.mjs");
    const by = Object.fromEntries(CITIES.map(c => [c.zone, c]));
    assert.equal(by["Asia/Tokyo"].name, "Tokyo, Japan");
    assert.ok(Math.abs(by["Asia/Tokyo"].lat - 35.65) < 0.1 && Math.abs(by["Asia/Tokyo"].lon - 139.74) < 0.1);
    assert.equal(by["America/Argentina/Buenos_Aires"].name, "Buenos Aires, Argentina");
    assert.ok(Math.abs(by["Atlantic/Reykjavik"].lat - 64.15) < 0.1);
    for (const alias of ["Africa/Timbuktu", "Antarctica/South_Pole", "Asia/Tel_Aviv", "CET", "US/Eastern", "Etc/UTC"])
        assert.equal(by[alias], undefined, alias);
    // One of each name, in order, so the list can be searched by typing.
    const names = CITIES.map(c => c.name);
    assert.equal(new Set(names).size, names.length);
    assert.deepEqual(names, names.slice().sort((a, b) => a.toLowerCase() < b.toLowerCase() ? -1 : a.toLowerCase() > b.toLowerCase() ? 1 : 0));
    assert.ok(CITIES.length > 300, `${CITIES.length} cities`);
    // The time zone's own city, by name or by an alias of it; and the city nearest a place.
    assert.equal(cityOfZone("Asia/Jerusalem").name, "Jerusalem, Israel");
    assert.equal(cityOfZone("Asia/Tel_Aviv").name, "Jerusalem, Israel");
    assert.equal(cityOfZone("Etc/UTC"), null);
    assert.equal(CITIES[nearest(35.6, 139.8)].zone, "Asia/Tokyo");
});

// Choosing a city or coordinates on the settings page starts from where the islands are, so
// nothing moves until one is picked or typed. The page's place is worked out from the automatic
// switch: read once the switch is off, it is already the stored place (the default, or whatever
// was last kept), and a city or coordinates taken from that would move the islands there at once.
test("choosing a city or coordinates starts from where the islands are", async () => {
    const { readFileSync } = await import("node:fs");
    const page = readFileSync(new URL("../package/contents/ui/config.qml", import.meta.url), "utf8");
    const from = page.indexOf('i18n("Location:")');
    const handler = page.slice(page.indexOf("onActivated:", from), page.indexOf('i18n("City:")', from));
    assert.ok(handler.indexOf("const here = story.place") >= 0, "the handler reads the place");
    assert.ok(handler.indexOf("const here = story.place") < handler.indexOf("cfg_AutoLocation ="),
        "the place is read before the switch changes it");
    assert.match(handler, /index === 2\)[^}]*cfg_Latitude = [^\n]*here\.latitude[^}]*cfg_Longitude = [^\n]*here\.longitude/);
    assert.match(handler, /Place\.nearest\(here\.latitude, here\.longitude\)/);
});
