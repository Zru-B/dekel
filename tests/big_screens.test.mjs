// Guards the work the picture takes where it is heaviest: on a big screen it is painted with no
// more pixels than a 3200 × 1800 one and scaled up (every large layer at the same scale, or one
// left at full size costs as much as before and is blurred anyway), and on battery it keeps to
// its calm pace.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { drawScale, MOST_PIXELS } from "../package/contents/ui/world/screens.mjs";

const read = path => readFileSync(new URL("../package/contents/ui/" + path, import.meta.url), "utf8");
const main = read("main.qml"), scene = read("Scene.qml"), look = read("looks/FlatLook.qml");
const lit = read("world/Lit.qml"), nightSky = read("world/NightSky.qml");
const preview = readFileSync(new URL("../tools/preview.qml", import.meta.url), "utf8");

test("a screen up to 3200 × 1800 is painted at its own size", () => {
    for (const [w, h] of [[1920, 1080], [2208, 1242], [2560, 1440], [3440, 1440], [2880, 1800], [3200, 1800], [1800, 3200]])
        assert.equal(drawScale(w, h), 1, `${w} × ${h}`);
});

test("a bigger screen is painted with no more pixels than 3200 × 1800", () => {
    assert.equal(MOST_PIXELS, 3200 * 1800);
    for (const [w, h] of [[3840, 2160], [5120, 1440], [5120, 2880], [3840, 1600], [7680, 4320]]) {
        const s = drawScale(w, h);
        assert.ok(s > 0 && s < 1, `${w} × ${h}`);
        assert.ok(Math.abs(w * s * h * s - MOST_PIXELS) < 1, `${w} × ${h} painted with ${w * s * h * s}`);
    }
    assert.ok(Math.abs(drawScale(3840, 2160) - 5 / 6) < 1e-9);
});

test("the scene's draw scale sizes its layers, and leaves them alone at full size", () => {
    assert.match(scene, /readonly property real drawScale: Screens\.drawScale\(physicalWidth, physicalHeight\)/);
    assert.match(scene, /function layerSize\(w, h\) \{\s*return drawScale < 1 \? Qt\.size\(Math\.max\(1, Math\.ceil\(w \* dpr \* drawScale\)\), Math\.max\(1, Math\.ceil\(h \* dpr \* drawScale\)\)\)\s*: Qt\.size\(0, 0\)/);
});

test("every large layer is painted at the draw scale", () => {
    // (The look itself, the sky, the sea, the shallows, the island and the palm, which sways.)
    const sized = look.match(/textureSize: scene\.layerSize\(width, height\)/g) || [];
    assert.equal(sized.length, 6);
    assert.match(look, /^    layer\.enabled: width > 0 && height > 0\n    layer\.textureSize: scene\.layerSize\(width, height\)\n    layer\.effect: ShaderEffect \{/m);
    assert.match(look, /id: islandFront[^}]*?layer\.textureSize: scene\.layerSize\(width, height\)/);
    for (const shader of ["paintsky", "paintsea", "shallows"])
        assert.match(look, new RegExp(`fragmentShader: "\\.\\./shaders/${shader}\\.frag\\.qsb"\\n[^}]*?layer\\.textureSize: scene\\.layerSize\\(width, height\\)`), shader);
    assert.match(look, /id: palmLit[^}]*?textureSize: scene\.layerSize\(width, height\)/);
    assert.match(lit, /property size textureSize: Qt\.size\(0, 0\)/);
    assert.match(lit, /layer\.textureSize: textureSize\n/);
    assert.match(nightSky, /layer\.textureSize: sky\.scene\.layerSize\(width, height\)/);
    // (The finish's grain, and what else it lays on each pixel, one texel to a pixel of the
    // picture as it is painted.)
    assert.match(look, /readonly property size paintedPixels: Qt\.size\(Math\.max\(1, Math\.round\(scene\.physicalWidth \* scene\.drawScale\)\), Math\.max\(1, Math\.round\(scene\.physicalHeight \* scene\.drawScale\)\)\)/);
    assert.match(look, /property size pixels: look\.paintedPixels/);
    assert.match(look, /id: paperTable\s*sourceItem: paperSheet\s*textureSize: look\.paintedPixels\s*smooth: false/);
});

// Kept, finished, in a layer of its own, whatever the screen: the window is drawn once more after
// every frame, and without it that draws the whole finish again. At the screen's own size it must
// land pixel for pixel: so its texture is exactly the screen's, and is not smoothed.
test("the whole picture is kept in one more layer, scaled up only on a big screen", () => {
    for (const [name, qml] of [["main.qml", main], ["preview.qml", preview]]) {
        assert.match(qml, /layer\.enabled: width > 0 && height > 0\n\s*layer\.textureSize: scene\.pictureSize\(width, height\)\n\s*layer\.smooth: scene\.drawScale < 1/, name);
    }
    assert.match(scene, /function pictureSize\(w, h\) \{\s*return Qt\.size\(Math\.max\(1, Math\.round\(w \* dpr \* drawScale\)\), Math\.max\(1, Math\.round\(h \* dpr \* drawScale\)\)\)/);
    // (The scene and the cover over it, inside it.)
    assert.match(main, /id: picture[\s\S]*?Scene \{\s*id: scene[\s\S]*?CoverEffect \{\s*anchors\.fill: scene/);
});

test("on battery the picture keeps to its calm pace", () => {
    assert.match(main, /root\.onBattery = !!data\["Has Cumulative"\] && data\.State === "Discharging"/);
    assert.match(main, /interval: scene\.lively && !root\.onBattery \? 33 : 66/);
});
