// Guards the islands there are to choose from. The settings page, the look and what is drawn
// must agree on their names (a saved name nobody knows is the lone palm, not an empty sea).
// Palms and landmarks are drawn into boxes of their own, which cut off whatever sticks out of
// them without an error anywhere: a palm could lose the tips of its fronds that way. A
// landmark's painter also draws nothing at all, again silently, from a coordinate that is not a
// number.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ISLANDS, islandNamed } from "../package/contents/ui/world/islands.mjs";
import { LANDMARKS } from "../package/contents/ui/world/landmarks.mjs";
import * as Inked from "../package/contents/ui/world/inked.mjs";
import { islandTop } from "../package/contents/ui/world/shapes.mjs";
import { standingShadow, shadowDirection } from "../package/contents/ui/world/shadow.mjs";

const PACKAGE = new URL("../package/", import.meta.url).pathname;
const read = f => readFileSync(join(PACKAGE, f), "utf8");

test("the settings offer every island there is, by the names they are stored by", () => {
    const choice = read("contents/ui/config.qml").match(/i18n\("Island:"\)[\s\S]*?model: \[([\s\S]*?)\]/)[1];
    assert.deepEqual([...choice.matchAll(/value: "(\w+)"/g)].map(m => m[1]), Object.keys(ISLANDS));
    assert.match(read("contents/config/main.xml"), /<entry name="Look" type="String">[\s\S]*?<default>flat<\/default>/);
    for (const name of Object.keys(ISLANDS)) assert.equal(islandNamed(name), name);
    for (const gone of ["nowhere", "", undefined, "toString", "constructor"]) assert.equal(islandNamed(gone), "flat", String(gone));
});

test("each island but the lone palm's has its landmark", () => {
    assert.deepEqual(Object.keys(LANDMARKS), Object.keys(ISLANDS).filter(n => n !== "flat"));
});

test("no two islands have the same palm", () => {
    const seen = new Set();
    for (const [name, p] of Object.entries(ISLANDS)) {
        for (const part of [JSON.stringify([p.lean, p.low, p.high]), JSON.stringify(p.fronds)]) {
            assert.ok(!seen.has(part), name);
            seen.add(part);
        }
        // (He can climb it: its trunk only ever goes up.)
        assert.ok(p.low[1] < 0 && p.high[1] < p.low[1] && p.high[1] >= -1.001, name);
    }
});

test("a palm's fronds stay in its box as they sway", () => {
    for (const [name, p] of Object.entries(ISLANDS))
        for (const back of [true, false])
            p.fronds.filter(q => q.back === back).forEach((q, i) => {
                // (As PalmTree.qml draws them, for a palm 100 tall.)
                const drawn = (p.leaf === "fan" ? Inked.fan : Inked.frond)(q.length * 62, q.droop + 0.12, i * 7 + (q.side > 0 ? 3 : 0), q.stalk);
                const n = drawn.full.match(/-?[\d.]+/g).map(Number);
                assert.ok(n.length > 20 && n.every(Number.isFinite), name);
                for (const sway of [-2.5, 2.5]) {
                    const a = -(q.angle + sway) * Math.PI / 180;
                    for (let k = 0; k + 1 < n.length; k += 2) {
                        const x = (n[k] * Math.cos(a) - n[k + 1] * Math.sin(a)) * q.side / 100, y = (n[k] * Math.sin(a) + n[k + 1] * Math.cos(a)) / 100;
                        assert.ok(x >= -p.room[0] && x <= p.room[1], `${name}: a frond reaches ${x.toFixed(2)}`);
                        assert.ok(y >= -0.42 && y <= 1, `${name}: a frond reaches ${y.toFixed(2)} down`);
                    }
                }
            });
});

// A canvas's context that only notes where it is drawn on (each point as it lands, moved and
// turned as the painter has moved and turned the canvas).
function noting() {
    const points = [], stack = [];
    let m = [1, 0, 0, 1, 0, 0], widest = 0;
    const at = (x, y) => points.push([m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]);
    const pairs = (...a) => { for (let i = 0; i < a.length; i += 2) at(a[i], a[i + 1]); };
    const gradient = (...a) => {
        assert.ok(a.every(Number.isFinite), "a gradient's place");
        return { addColorStop(f, c) { assert.ok(f >= 0 && f <= 1); assert.doesNotMatch(c, /NaN|undefined/); } };
    };
    return {
        points, moveTo: at, lineTo: at, bezierCurveTo: pairs, quadraticCurveTo: pairs,
        arc(x, y, r) { pairs(x - r, y - r, x + r, y + r); },
        rect(x, y, w, h) { pairs(x, y, x + w, y + h); },
        translate(x, y) { m = [m[0], m[1], m[2], m[3], m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]; },
        rotate(a) { const c = Math.cos(a), s = Math.sin(a); m = [m[0] * c + m[2] * s, m[1] * c + m[3] * s, m[2] * c - m[0] * s, m[3] * c - m[1] * s, m[4], m[5]]; },
        save() { stack.push(m); }, restore() { assert.ok(stack.length); m = stack.pop(); },
        done() { assert.equal(stack.length, 0, "each save restored"); },
        beginPath() {}, closePath() {}, fill() {}, stroke() {}, clip() {}, createRadialGradient: gradient, createLinearGradient: gradient,
        set fillStyle(c) { if (typeof c === "string") assert.doesNotMatch(c, /NaN|undefined/); },
        set strokeStyle(c) { assert.doesNotMatch(c, /NaN|undefined/); },
        set lineWidth(w) { assert.ok(Number.isFinite(w) && w >= 0); widest = Math.max(widest, w); },
        // The widest line it was asked for.
        get widest() { return widest; },
    };
}
// The look's islandPoint, on a dune sloping either way (it turns over with the sun).
function placer(h, mirrored) {
    const w = 0.52 * h, tall = 0.16 * w;
    return (u, v) => {
        const x = u * w * 0.42, xc = Math.max(-w / 2, Math.min(w / 2, x)), ridge = islandTop(w, tall, mirrored ? -xc : xc);
        const s = 1 - 4 * x * x / (w * w), shore = (s > 0 ? tall * 0.46 * Math.sqrt(s) : 0) - tall * 0.05;
        return [x, ridge + (shore - ridge) * (0.12 + 0.88 * (Math.min(v, 1) + 1) / 2)];
    };
}

test("a landmark is painted, glow and all, inside its canvas, whichever way the dune slopes", () => {
    for (const [name, mark] of Object.entries(LANDMARKS)) {
        const parts = ["body", "fire", "lamps"].filter(p => mark[p]);
        assert.ok(parts.includes("body") && parts.includes("lamps"), name);
        for (const part of parts)
            for (const h of [500, 1600])
                for (const mirrored of [false, true]) {
                    const ctx = noting();
                    mark[part]({ ctx, h, iw: 1.4, P: placer(h, mirrored) });
                    ctx.done();
                    assert.ok(ctx.points.length >= 10, `${name} ${part}`);
                    const [left, top, right, bottom] = mark.area.map(v => v * h);
                    for (const [x, y] of ctx.points) {
                        assert.ok(Number.isFinite(x) && Number.isFinite(y), `${name} ${part}: not a number`);
                        // (What is only a mask, or painted inside one, may run on below or beyond the sides.)
                        if (part !== "body" || y < bottom) assert.ok(x >= left && x <= right && y >= top && y <= bottom, `${name} ${part}: (${(x / h).toFixed(3)}, ${(y / h).toFixed(3)}) is outside`);
                    }
                }
    }
});

// The lava and the lamps' glow are laid over the scene in every frame, so each is painted on a
// canvas of its own, no bigger than the room it says it takes up: all of it must lie in that
// room, to the outer edge of its widest line, and the room in the landmark's area.
test("the lava and the lamps' glow lie in the room they are given", () => {
    for (const [name, mark] of Object.entries(LANDMARKS)) {
        assert.ok(mark.lampsBox, name);
        assert.equal(!!mark.fire, !!mark.fireBox, name);
        for (const part of ["fire", "lamps"].filter(p => mark[p]))
            for (const h of [500, 1458, 1890])
                for (const mirrored of [false, true]) {
                    const ctx = noting(), P = placer(h, mirrored);
                    mark[part]({ ctx, h, iw: 1.4 * h / 1458, P });
                    const [left, top, right, bottom] = mark[part + "Box"]({ h, iw: 1.4 * h / 1458, P }), edge = ctx.widest / 2;
                    for (const [x, y] of ctx.points)
                        assert.ok(x - edge >= left && x + edge <= right && y - edge >= top && y + edge <= bottom,
                                  `${name} ${part}: (${(x / h).toFixed(3)}, ${(y / h).toFixed(3)}) lies outside its room`);
                    const area = mark.area.map(v => v * h);
                    assert.ok(right > left && bottom > top && right - left < 0.6 * (area[2] - area[0]), `${name} ${part}: a room smaller than the whole area`);
                    // (It may reach past the area's edge: there it is cut to it.)
                    assert.ok(right > area[0] && left < area[2] && bottom > area[1] && top < area[3], `${name} ${part}`);
                }
    }
    // The painting is set a whole number of pixels in from the area's corner, on the area's own
    // pixels, and the lava flows by its place in the area.
    const mark = readFileSync(new URL("../package/contents/ui/world/Landmark.qml", import.meta.url), "utf8");
    assert.match(mark, /readonly property var own: mark\.what && mark\.what\[part \+ "Box"\] \? mark\.what\[part \+ "Box"\]\(plan\) : null/);
    assert.match(mark, /readonly property real cornerX: own \? mark\.area\.x \+ Math\.max\(0, Math\.floor\(own\[0\] - mark\.area\.x\)\) : mark\.area\.x/);
    assert.match(mark, /readonly property real cornerY: own \? mark\.area\.y \+ Math\.max\(0, Math\.floor\(own\[1\] - mark\.area\.y\)\) : mark\.area\.y/);
    assert.match(mark, /ctx\.translate\(-painting\.cornerX, -painting\.cornerY\)/);
    assert.match(mark, /property point origin: Qt\.point\(fire\.cornerX - mark\.area\.x, fire\.cornerY - mark\.area\.y\)/);
    const lava = readFileSync(new URL("../package/contents/ui/shaders/lava.frag", import.meta.url), "utf8");
    assert.match(lava, /vec2 at = \(qt_TexCoord0 \* size \+ origin\) \/ unit;/);
});

test("a landmark's shadow lies on the sand, and only by day", () => {
    const dir = shadowDirection(0.2, 25);
    for (const [name, mark] of Object.entries(LANDMARKS)) {
        const cast = standingShadow(mark.faces, dir);
        assert.equal(cast.length, mark.faces.length);
        for (const p of cast.flat()) assert.ok(p.u >= -1.15 && p.u <= 1.15 && p.v >= -1.3 && p.v <= 1.02, name);
        // (Towards us and away from the sun, which is on the right.)
        const high = mark.faces[0].reduce((a, b) => b.up > a.up ? b : a), low = mark.faces[0].reduce((a, b) => b.up < a.up ? b : a);
        const [top, foot] = standingShadow([[high, low]], dir)[0];
        assert.ok(top.v > foot.v && foot.v === low.v, name);
        assert.deepEqual(standingShadow(mark.faces, shadowDirection(0.2, -5)), []);
        for (const [u, v, half] of mark.feet) assert.ok(Math.abs(u) <= 1.1 && v >= -1.2 && v <= 1 && half > 0, name);
    }
});

// With open sea on the other screens, the island must not always go to the first screen Qt
// lists: a wallpaper set on another screen alone would never have one. Each screen's page can
// take it.
test("the island's screen: every one, the one chosen while it is connected, else the first", async () => {
    const { islandScreens } = await import("../package/contents/ui/world/screens.mjs");
    const screens = [{ name: "DP-1" }, { name: "HDMI-A-2" }, { name: "DP-3" }];
    const names = list => list.map(s => s.name);
    assert.deepEqual(names(islandScreens(screens, true, "HDMI-A-2")), ["DP-1", "HDMI-A-2", "DP-3"]);
    assert.deepEqual(names(islandScreens(screens, false, "HDMI-A-2")), ["HDMI-A-2"]);
    assert.deepEqual(names(islandScreens(screens, false, "")), ["DP-1"]);
    assert.deepEqual(names(islandScreens(screens, false, "unplugged")), ["DP-1"]);
    assert.deepEqual(islandScreens([], false, "DP-1"), []);
});

// With a picture of its own height on each screen, between a 1080 and a 1200 screen the horizon
// would step at the seam and the clouds, placed by the height, would match in nothing.
test("screens side by side share one picture, unless one is far shorter", async () => {
    const { frames, frameOf } = await import("../package/contents/ui/world/screens.mjs");
    const s = (name, x, y, w, h) => ({ name, virtualX: x, virtualY: y, width: w, height: h });
    // Top edges level: the shorter shows the top of the taller's picture.
    let f = frames([s("B", 1920, 0, 1920, 1200), s("A", 0, 0, 1920, 1080)]);
    assert.deepEqual(f.A, { above: 0, below: 120, height: 1200, clear: 0 });
    assert.deepEqual(f.B, { above: 0, below: 0, height: 1200, clear: 0 });
    // Bottom edges level: the sky keeps below the shorter's top edge.
    f = frames([s("A", 0, 120, 1920, 1080), s("B", 1920, 0, 1920, 1200)]);
    assert.deepEqual(f.A, { above: 120, below: 0, height: 1200, clear: 120 });
    assert.deepEqual(f.B, { above: 0, below: 0, height: 1200, clear: 120 });
    // Alike: no change at all.
    f = frames([s("DP-1", 0, 0, 1670, 939), s("HDMI-A-2", 1670, 0, 1670, 939)]);
    assert.deepEqual(f["DP-1"], { above: 0, below: 0, height: 939, clear: 0 });
    // A third taller (1440 by 1080): each its own.
    f = frames([s("A", 0, 0, 1920, 1080), s("B", 1920, 0, 2560, 1440)]);
    assert.deepEqual(f.A, { above: 0, below: 0, height: 1080, clear: 0 });
    assert.deepEqual(f.B, { above: 0, below: 0, height: 1440, clear: 0 });
    // One above the other: not a row.
    f = frames([s("A", 0, 0, 1920, 1080), s("B", 0, 1080, 1920, 1200)]);
    assert.deepEqual(f.B, { above: 0, below: 0, height: 1200, clear: 0 });
    // A chain that would stretch too far: the row takes the first two, the third keeps its own,
    // and every screen works it out alike.
    f = frames([s("C", 3840, 320, 1920, 1080), s("A", 0, 0, 1920, 1080), s("B", 1920, 160, 1920, 1080)]);
    assert.deepEqual(f.A, { above: 0, below: 160, height: 1240, clear: 160 });
    assert.deepEqual(f.B, { above: 160, below: 0, height: 1240, clear: 160 });
    assert.deepEqual(f.C, { above: 0, below: 0, height: 1080, clear: 0 });
    assert.deepEqual(frameOf(f, "gone", 900), { above: 0, below: 0, height: 900, clear: 0 });
});

// Each of the lighthouse's beams is drawn in perspective from the lamp's height above the
// horizon, so that it seems to turn: one coming towards us climbs and widens, one going away
// sinks towards the horizon. It is brighter coming towards us, as haze scatters light forwards,
// and the half on our side of the lamp is drawn in front of the tower.
test("the lighthouse's beams turn in perspective, those on our side in front of the tower", () => {
    // (Which way a beam runs and how bright it is are worked out once a frame: lampbeam.mjs, and
    // tests/lampbeam.test.mjs.)
    const how = read("contents/ui/world/lampbeam.mjs");
    assert.match(how, /const x = REACH \* across, y = -rise \* near \/ DIST,/, "coming towards us, a beam climbs (up is -y)");
    assert.match(how, /gain: \[phase\(s\) \* share\(s, side\), phase\(-s\) \* share\(-s, side\)\]/, "brighter coming towards us");
    const beam = read("contents/ui/world/LampBeam.qml");
    assert.match(beam, /readonly property var now: Beams\.beams\(turn, beam\.rise, beam\.side\)/);
    const look = read("contents/ui/looks/FlatLook.qml");
    const far = look.indexOf("LampBeam { look: lookRoot; side: -1 }"), tower = look.indexOf("Landmark { look: lookRoot }"),
          near = look.indexOf("LampBeam { look: lookRoot; side: 1 }");
    assert.ok(far >= 0 && tower > far && near > tower, "beyond the lamp behind the island, on our side after the tower");
});
