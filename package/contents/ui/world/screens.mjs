// Which screens have an island, worked out alike by the wallpaper and its settings page: every
// one; or, with open sea on the others, one alone: the one chosen on its settings page ("Island:
// on this screen"), while it is connected, else the first. `screens` as Qt.application.screens
// lists them (anything with a `name`), in its order.
export function islandScreens(screens, everyScreen, chosen) {
    const all = Array.prototype.slice.call(screens);
    if (everyScreen) return all;
    const here = all.find(s => s.name === chosen);
    return here ? [here] : all.slice(0, 1);
}

// The picture each screen shows a part of. Screens side by side share one, spanning their row
// from its highest top edge to its lowest bottom one, each showing its own part as it sits in
// the layout, so the horizon, the clouds and the sun run on across the seam where heights
// differ (with a picture of its own height each, the horizon would step there and the clouds
// match in nothing). A row stops at a quarter taller than its shortest screen: past that,
// sharing, the short one would show mostly sky and its island off the bottom edge, so it keeps
// a picture of its own. Rows are made up the same way whichever screen asks (left to right, so
// all agree).
//
// For the screen named `name` (or one of its own, unknown): how far the picture reaches above
// its top edge (`above`) and below its bottom one (`below`), the picture's height, and how far
// down the picture the lowest of the row's top edges is (`clear`: sky things keep below it, so
// every screen of the row sees them). Logical pixels, as `screens` (Qt.application.screens).
export const ROW_STRETCH = 1.25;
export function frames(screens) {
    const all = Array.prototype.slice.call(screens).sort((a, b) =>
        a.virtualX - b.virtualX || a.virtualY - b.virtualY || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    const top = s => s.virtualY, bottom = s => s.virtualY + s.height;
    const out = {}, placed = new Set();
    for (const first of all) {
        if (placed.has(first)) continue;
        const row = [first];
        placed.add(first);
        let t = top(first), b = bottom(first), shortest = first.height;
        for (let grown = true; grown; ) {
            grown = false;
            for (const s of all) {
                if (placed.has(s) || !row.some(r => Math.min(bottom(r), bottom(s)) > Math.max(top(r), top(s))))
                    continue;
                const t2 = Math.min(t, top(s)), b2 = Math.max(b, bottom(s)), short2 = Math.min(shortest, s.height);
                if (b2 - t2 > ROW_STRETCH * short2)
                    continue;
                row.push(s);
                placed.add(s);
                t = t2; b = b2; shortest = short2;
                grown = true;
            }
        }
        const clear = row.reduce((m, s) => Math.max(m, top(s)), -Infinity) - t;
        for (const s of row)
            out[s.name] = { above: top(s) - t, below: b - bottom(s), height: b - t, clear };
    }
    return out;
}
export function frameOf(table, name, height) {
    return table[name] || { above: 0, below: 0, height, clear: 0 };
}

// A screen with more pixels than MOST_PIXELS (3200 × 1800) has its picture painted with that
// many and scaled up to fill it: the share of its pixels across (and down) that the picture is
// painted with, given its size in physical pixels; 1 on any smaller screen. (At 4K the picture
// takes over a quarter less work this way, and looks all but as sharp.)
export const MOST_PIXELS = 3200 * 1800;
export function drawScale(physicalWidth, physicalHeight) {
    const n = physicalWidth * physicalHeight;
    return n > MOST_PIXELS ? Math.sqrt(MOST_PIXELS / n) : 1;
}
