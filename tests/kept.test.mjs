// Scenery that holds still is kept as a picture (world/Kept.qml) and only laid down each frame:
// the picture must land on the very pixels the scenery would be painted on, and nothing kept may
// move by the clock, or it would be painted again in every frame, and once more to lay it down.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { box, PAST } from "../package/contents/ui/world/kept.mjs";

const read = path => readFileSync(new URL("../package/contents/ui/" + path, import.meta.url), "utf8");
const code = text => text.replace(/\/\/[^\n]*/g, "");
const look = read("looks/FlatLook.qml"), kept = read("world/Kept.qml"), scene = read("Scene.qml");

// A layer over a 1670 × 940 screen at 115% has 1920 × 1081 pixels: 1920 / 1670 to a logical one
// across, 1.15 down.
const SCREENS = [
    { grid: { width: 1, height: 1 }, pixels: { width: 1920, height: 1080 } },
    { grid: { width: 1920 / 1670, height: 1081 / 940 }, pixels: { width: 1920, height: 1081 } },
    { grid: { width: 1.5, height: 1.5 }, pixels: { width: 1920, height: 1080 } },
    { grid: { width: 5 / 3, height: 5 / 3 }, pixels: { width: 3200, height: 1800 } },
];

test("a kept picture's box is whole pixels, and holds all it is given", () => {
    for (const { grid, pixels } of SCREENS) {
        // (Places well inside the layer, as shares of its size in logical pixels: the island's
        // origin, and others off any pixel.)
        const w = pixels.width / grid.width, h = pixels.height / grid.height;
        for (const from of [{ x: w * 0.5, y: h * 0.693655 }, { x: w * 0.3827, y: h * 0.567 }, { x: w * 0.6113, y: h * 0.51 }]) {
            for (const bounds of [{ x: -0.2301 * w, y: -0.1151 * h, width: 0.4602 * w, height: 0.1695 * h }, { x: -44.5, y: -90.25, width: 89, height: 97.75 }, { x: 3, y: 4, width: 10, height: 12 }]) {
                const b = box(bounds, from, grid, pixels);
                for (const v of Object.values(b))
                    assert.equal(v, Math.round(v));
                const left = (from.x + bounds.x) * grid.width, top = (from.y + bounds.y) * grid.height;
                const right = left + bounds.width * grid.width, bottom = top + bounds.height * grid.height;
                assert.ok(b.x0 <= left + 0.001 && b.y0 <= top + 0.001 && b.x1 >= right - 0.001 && b.y1 >= bottom - 0.001, "it holds its bounds");
                assert.ok(left - b.x0 < 1.001 && top - b.y0 < 1.001 && b.x1 - right < 1.001 && b.y1 - bottom < 1.001, "and no pixel more than it must");
            }
        }
    }
});

// At 115% a screen 1670 logical pixels wide is 1920 real ones and a half: there Qt lays a layer
// that ends exactly on its parent's far edge down a pixel short of it. So a kept picture runs a
// couple of pixels past the far edges of the layer it is drawn into, and its last column and
// row are laid down like the rest.
test("a kept picture is cut to the layer it is drawn into, but for two pixels past its far edges", () => {
    assert.equal(PAST, 2);
    const { grid, pixels } = SCREENS[0];
    const b = box({ x: -500, y: -300, width: 3000, height: 900 }, { x: 200, y: 600 }, grid, pixels);
    assert.deepEqual(b, { x0: 0, y0: 300, x1: 1920 + PAST, y1: 1080 + PAST });
    // (Short of the edges, it ends where it ends.)
    assert.deepEqual(box({ x: -500, y: -300, width: 1000, height: 700 }, { x: 200, y: 600 }, grid, pixels), { x0: 0, y0: 300, x1: 700, y1: 1000 });
    // Wholly outside it, there is none of it.
    const gone = box({ x: 0, y: 0, width: 50, height: 50 }, { x: 2000, y: 100 }, grid, pixels);
    assert.ok(gone.x1 <= gone.x0);
});

test("a box that lies on pixels' edges, to within rounding, stays on them", () => {
    const grid = { width: 1.15, height: 1.15 }, pixels = { width: 1920, height: 1081 };
    // 100 pixels at 1.15 is 86.9565...: times 1.15 again is not 100 exactly.
    const b = box({ x: 0, y: 0, width: 200 / 1.15, height: 100 / 1.15 }, { x: 100 / 1.15, y: 300 / 1.15 }, grid, pixels);
    assert.deepEqual(b, { x0: 100, y0: 300, x1: 300, y1: 400 });
});

// Qt lays a layer down half a pixel off when its item's own x or y is not a whole number,
// though its parents' places bring it onto a whole pixel: the kept picture's layer is an item of
// its own at no offset, inside the one that takes up the fraction.
test("the kept picture's layer has no place of its own, and is laid down unsmoothed, a texel to a pixel", () => {
    const body = code(kept);
    assert.match(body, /x: box\.x0 \/ grid\.width - from\.x\s*y: box\.y0 \/ grid\.height - from\.y/);
    const inner = body.match(/\n    Item \{\n([\s\S]*?)\n        Item \{\s*id: origin/)[1];
    assert.doesNotMatch(inner, /^\s*(x|y):/m, "the layer's item sits at its parent's origin");
    assert.match(inner, /width: kept\.any \? \(kept\.box\.x1 - kept\.box\.x0\) \/ kept\.grid\.width : 0/);
    assert.match(inner, /height: kept\.any \? \(kept\.box\.y1 - kept\.box\.y0\) \/ kept\.grid\.height : 0/);
    assert.match(inner, /layer\.textureSize: Qt\.size\(Math\.max\(1, kept\.box\.x1 - kept\.box\.x0\), Math\.max\(1, kept\.box\.y1 - kept\.box\.y0\)\)/);
    // (Unsmoothed, but for a picture that is bent as it is laid down.)
    assert.match(inner, /layer\.smooth: kept\.effect !== null/);
    // What it holds is put back where it would have been drawn.
    assert.match(body, /id: origin\s*x: -kept\.x\s*y: -kept\.y/);
    assert.match(body, /readonly property bool any: on && box\.x1 > box\.x0 && box\.y1 > box\.y0/);
});

// The pixels of the island's layer: what Qt gives a layer by default (the item's size rounded up
// to whole logical pixels, times the pixel ratio, rounded), or what the scene asks for on a big
// screen. The island's layer and the look's are sized by the same rule.
test("the island's layer's pixels are worked out as Qt sizes it", () => {
    assert.match(scene, /function layerPixels\(w, h\) \{\s*return drawScale < 1 \? layerSize\(w, h\) : Qt\.size\(Math\.round\(Math\.ceil\(w\) \* dpr\), Math\.round\(Math\.ceil\(h\) \* dpr\)\)/);
    assert.match(look, /readonly property size frontPixels: scene\.layerPixels\(width, height\)/);
    assert.match(look, /readonly property size frontGrid: Qt\.size\(frontPixels\.width \/ Math\.max\(1, width\), frontPixels\.height \/ Math\.max\(1, height\)\)/);
    assert.match(look, /component KeptOnIsland: Kept \{\s*grid: look\.frontGrid\s*pixels: look\.frontPixels\s*from: Qt\.point\(look\.islandX, look\.islandBase\)/);
    assert.match(look, /id: islandFront[^}]*?layer\.textureSize: scene\.layerSize\(width, height\)/);
});

// Each kept picture in the look, from its opening line to the closing brace at the same depth.
function keptBlocks(text) {
    const out = [];
    for (const m of text.matchAll(/^( *)KeptOnIsland \{\n/gm)) {
        const end = text.indexOf("\n" + m[1] + "}\n", m.index);
        out.push(text.slice(m.index, end));
    }
    return out;
}

test("the sand, what lies on it and the lagoon's colours are kept, and nothing in them goes by the clock", () => {
    const blocks = keptBlocks(look);
    assert.equal(blocks.length, 4);
    const [lagoon, rain, sand, lies] = blocks;
    assert.match(lagoon, /id: shallows\b[\s\S]*id: shelf\b/);
    assert.match(sand, /id: dune\b[\s\S]*id: hollow\b[\s\S]*id: ripple\b/);
    assert.match(lies, /SandShadow \{[\s\S]*ContactShadow \{[\s\S]*id: tuft\b[\s\S]*delegate: Bush \{/);
    for (const block of [lagoon, sand, lies])
        assert.doesNotMatch(code(block), /islandT\b|islandClock|waterTime|animationTime|scene\.clock|\blook\.t\b/, "kept, and so still");
    // The rain's rings on the lagoon are kept from one step of the water's clock to the next
    // (the sea's own, fifteen a second), and only while it rains: on that clock alone.
    assert.match(rain, /visible: scene\.weather\.rain > 0\.01/);
    assert.match(rain, /fragmentShader: "\.\.\/shaders\/lagoonrain\.frag\.qsb"[\s\S]*property real time: visible \? look\.waterTime : 0\n/);
    assert.doesNotMatch(code(rain), /islandT\b|islandClock|animationTime|scene\.clock|\blook\.t\b/);
    assert.match(rain, /bounds: Qt\.rect\(-shallows\.rx, shallows\.y - look\.islandH \* \(1\.55 \+ 0\.6 \* look\.apron\), 2 \* shallows\.rx, 2 \* look\.islandH \* \(1\.55 \+ 0\.6 \* look\.apron\)\)/);
    assert.match(rain, /x: -rx\s*y: shallows\.y - ry\s*width: 2 \* rx\s*height: 2 \* ry/);
    // The shore's wet sand, which laps, lies between the sand and what lies on it.
    const at = what => look.indexOf(what);
    assert.ok(at(sand.slice(0, 200)) < at('fragmentShader: "../shaders/shore.frag.qsb"') && at('fragmentShader: "../shaders/shore.frag.qsb"') < at(lies.slice(0, 200)));
});

test("the kept pictures' boxes hold what is in them", () => {
    const [lagoon, , sand, lies] = keptBlocks(look);
    // The dune's outline runs half the island's width either way, up to its height and down the apron.
    assert.match(sand, /bounds: Qt\.rect\(-look\.islandW \* 0\.5 - 3, -look\.islandH - 3, look\.islandW \+ 6, look\.islandH \* \(1 \+ look\.apron\) \+ 6\)/);
    // The lagoon's wash is an ellipse 0.9 of the island's width either way.
    assert.match(lagoon, /readonly property real rx: look\.islandW \* 0\.9\b/);
    assert.match(lagoon, /bounds: Qt\.rect\(-look\.islandW \* 0\.9 - 2, look\.islandH \* \(look\.apron \* 0\.45 - 1\.55 - 0\.6 \* look\.apron\) - 2,\s*look\.islandW \* 1\.8 \+ 4, look\.islandH \* \(3\.1 \+ 1\.2 \* look\.apron\) \+ 4\)/);
    assert.match(lagoon, /y: look\.islandH \* look\.apron \* 0\.45\s*transform: Scale \{ yScale: look\.islandH \* \(1\.55 \+ 0\.6 \* look\.apron\) \/ shallows\.rx \}/);
    // What lies on the sand: as far as the shadows' own room, and above it for the bushes.
    const room = lies.match(/area: Qt\.rect\(-look\.islandW \* ([\d.]+), -look\.islandH \* ([\d.]+), look\.islandW \* ([\d.]+), look\.islandH \* ([\d.]+)\)/).slice(1).map(parseFloat);
    const mine = lies.match(/bounds: Qt\.rect\(-look\.islandW \* ([\d.]+), -look\.islandH \* ([\d.]+), look\.islandW \* ([\d.]+), look\.islandH \* ([\d.]+)\)/).slice(1).map(parseFloat);
    assert.ok(mine[0] >= room[0] && mine[1] >= room[1] && mine[2] - mine[0] >= room[2] - room[0] && mine[3] - mine[1] >= room[3] - room[1]);
});

// Scenery lit by the look's light (SceneryLight) has its outline read at twenty places for every
// pixel of it: once lit, it is kept. What the Kept is given as its place must be where its parent
// stands in the island's layer: the island's origin and the thing's own.
test("what stands lit on the island is kept once lit", () => {
    const camp = code(read("world/Camp.qml")), rock = code(read("world/BeachRock.qml")), mark = code(read("world/Landmark.qml"));
    assert.match(camp, /Kept \{\s*on: group\.box\.width > 0\s*grid: camp\.look\.frontGrid\s*pixels: camp\.look\.frontPixels\s*from: Qt\.point\(camp\.look\.islandX \+ group\.x, camp\.look\.islandBase \+ group\.y\)\s*bounds: Qt\.rect\(group\.box\.x \* group\.k - 2, group\.box\.y \* group\.k - 2, group\.box\.width \* group\.k \+ 4, group\.box\.height \* group\.k \+ 4\)\s*Lit \{\s*bounds: Qt\.rect\(group\.box\.x \* group\.k, group\.box\.y \* group\.k, group\.box\.width \* group\.k, group\.box\.height \* group\.k\)/);
    assert.match(rock, /Kept \{\s*grid: rock\.look\.frontGrid\s*pixels: rock\.look\.frontPixels\s*from: Qt\.point\(rock\.look\.islandX \+ rock\.x, rock\.look\.islandBase \+ rock\.y\)\s*bounds: Qt\.rect\(-rock\.w \* 0\.75 - 2, -rock\.h \* 1\.5 - 2, rock\.w \* 1\.5 \+ 4, rock\.h \* 1\.95 \+ 4\)\s*Lit \{\s*bounds: Qt\.rect\(-rock\.w \* 0\.75, -rock\.h \* 1\.5, rock\.w \* 1\.5, rock\.h \* 1\.95\)/);
    assert.match(mark, /Kept \{\s*id: litMark\s*grid: mark\.look\.frontGrid\s*pixels: mark\.look\.frontPixels\s*from: Qt\.point\(mark\.look\.islandX, mark\.look\.islandBase\)\s*bounds: Qt\.rect\(mark\.area\.x - 2, mark\.area\.y - 2, mark\.area\.width \+ 4, mark\.area\.height \+ 4\)\s*effect: mark\.what && mark\.what\.sway \? bent : null\s*Lit \{\s*bounds: mark\.area/);
    // (The palm sways, and is not kept.)
    assert.doesNotMatch(look, /Kept[A-Za-z]* \{[^}]*id: palmLit/);
});

// A landmark that sways in the breeze (the bamboo) is lit once and kept like the rest: the
// bending is done to the kept picture as it is laid down, one read a pixel, in place of the
// twenty the light takes.
test("what sways in the breeze is bent after it is lit, not lit anew in every frame", () => {
    const mark = code(read("world/Landmark.qml")), light = code(read("shaders/scenerylight.frag")), sway = code(read("shaders/sway.frag"));
    assert.doesNotMatch(light, /sway|breeze/, "the light itself bends nothing");
    assert.doesNotMatch(code(read("world/SceneryLight.qml")), /sway|breeze/);
    assert.match(code(kept), /property Component effect: null/);
    assert.match(code(kept), /layer\.smooth: kept\.effect !== null\s*layer\.effect: kept\.effect/);
    // It bends by its place in the landmark's own box, which lies a little inside the kept
    // picture: most at its top, not at all on the ground.
    assert.match(sway, /vec2 uv = \(qt_TexCoord0 - inner\.xy\) \/ inner\.zw;\s*float up = clamp\(\(ground - uv\.y\) \/ max\(ground, 0\.001\), 0\.0, 1\.0\);\s*uv\.x \+= sway \* up \* up \* \(0\.7 \* sin\(breeze \+ uv\.x \* 6\.0\) \+ 0\.3 \* sin\(2\.0 \* breeze \+ uv\.x \* 15\.0\)\);\s*fragColor = texture\(source, uv \* inner\.zw \+ inner\.xy\) \* qt_Opacity;/);
    assert.match(mark, /property vector4d inner: Qt\.vector4d\(\(\(litMark\.from\.x \+ mark\.area\.x\) \* litMark\.grid\.width - litMark\.box\.x0\) \/ across,\s*\(\(litMark\.from\.y \+ mark\.area\.y\) \* litMark\.grid\.height - litMark\.box\.y0\) \/ down,\s*mark\.area\.width \* litMark\.grid\.width \/ across, mark\.area\.height \* litMark\.grid\.height \/ down\)/);
    assert.match(mark, /property real ground: \(mark\.ground - mark\.area\.y\) \/ Math\.max\(1, mark\.area\.height\)\s*property real sway: mark\.what && mark\.what\.sway \? mark\.what\.sway \* mark\.h \/ mark\.area\.width : 0\s*property real breeze: mark\.look\.islandT % \(200 \* Math\.PI\)/);
});

// Overcast: the cloud deck is two rows of billows under a wide blur. It drifts a whole pixel at
// a time (blurred so soft, unseen), and between two steps the blurred picture is kept.
test("the overcast's cloud deck is kept, blur and all, and drifts by whole pixels", () => {
    const wx = code(read("world/Weather.qml"));
    assert.match(wx, /x: Math\.round\(\(\(\(drift % pattern\) \+ pattern\) % pattern - pattern\) \* wx\.grid\.width\) \/ wx\.grid\.width/);
    assert.match(wx, /Kept \{\s*visible: wx\.part === "sky" && wx\.w\.cover > 0\.01\s*grid: wx\.grid\s*pixels: wx\.pixels\s*bounds: Qt\.rect\(-64, -64, wx\.width \+ 128, wx\.horizonY \+ 128\)\s*Item \{\s*id: deck/);
    // (With the grey laid over the whole sky under cover, which holds as still.)
    assert.match(wx, /Rectangle \{\s*width: wx\.width\s*height: wx\.horizonY\s*gradient: Gradient \{\s*GradientStop \{ position: 0\.0; color: Qt\.alpha\(wx\.stormGrey, 0\.5 \* wx\.w\.cover\) \}/);
    // (Room for the blur's reach all round.)
    const reach = parseFloat(wx.match(/blurMax: (\d+)/)[1]);
    assert.ok(reach <= 64);
    assert.match(look, /part: "sky"\s*horizonY: look\.horizonY\s*toLocalX: [^\n]*\n\s*grid: look\.frontGrid\s*pixels: look\.frontPixels/);
});

