// Guards what the shaders would otherwise leave to the GPU, which differs from one make to the
// next and from one compile to the next; and that the work they skip is exactly work that would
// add nothing to the picture (the bounds of each skip, checked against what it skips).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { moonGlint, smoothstep } from "../package/contents/ui/world/sky.mjs";

const DIR = new URL("../package/contents/ui/shaders/", import.meta.url).pathname;
const SHADERS = readdirSync(DIR).filter(f => /\.(frag|vert|glsl)$/.test(f));
// A shader's code without its comments.
const code = f => readFileSync(join(DIR, f), "utf8").replace(/\/\/.*$/gm, "");

// GLSL leaves pow() of a negative number undefined: squaring a signed distance (the sea's from
// the sun and the moon) with it is right only where a driver happens to turn it into x * x.
test("no shader raises a signed distance to a power", () => {
    for (const f of SHADERS)
        assert.doesNotMatch(code(f), /pow\(\s*\(\s*px\.[xy]\s*-/, f);
});

test("the sea reads a crest's wave beyond only where one can break", () => {
    const sea = code("paintsea.frag");
    assert.match(sea, /float breaks = 0\.0;\s*if \(t > 0\.15 && face < 1\.0\)\s*breaks = [^;]*smoothstep\(0\.15, 0\.35, t\) \* \(1\.0 - face\);/);
    const crest = sea.match(/if \(breaks > 0\.0\)\s*crestLine = ([^;]*);/);
    assert.ok(crest && /WAVES\(waves, wq \+ vec2\(0\.0, 0\.3\)\)\.r\) \* breaks/.test(crest[1]), "the second wave inside the crest's branch");
    // (No slope read in a branch only some pixels take: fw is taken before it.)
    assert.doesNotMatch(crest[1], /fwidth|dFd[xy]/);
});

test("the finish skips the fog's banks where none lie, and the front and the back where the other covers it", () => {
    const fin = code("finishanime.frag");
    assert.match(fin, /float veil = 0\.2;\s*if \(low > 0\.0\) \{[\s\S]*?veil \+= 0\.5 \* smoothstep\(0\.4, 0\.68, bank\) \* low;/);
    // (Behind is mixed in below 0.6 of cover, in front above none.)
    assert.match(fin, /if \(solid < 0\.6\) \{[\s\S]*?\}\s*[\s\S]*?if \(solid > 0\.0\)\s*cel = texture/);
    assert.match(fin, /vec3 c = mix\(wash, cel, smoothstep\(0\.0, 0\.6, solid\)\);/);
});

test("the sky looks for far islands only as high as the tallest it can draw, and for the sun only while it is up", () => {
    const sky = code("paintsky.frag");
    const [, top, base, swing, stretch] = sky.match(/hump \* \(([\d.]+) - [\d.]+ \* fi\) \* size\.y \* \(([\d.]+) \+ ([\d.]+) \* noise\([^;]*\)\) \* ([\d.]+);/).map(Number);
    // (A hump is 1 at most, and noise short of 1.)
    const tallest = top * (base + swing) * stretch;
    const from = Number(sky.match(/px\.y > size\.y \* ([\d.]+) - 2\.0; i\+\+\)/)[1]);
    assert.ok(from <= 1 - tallest, `islands up to ${tallest.toFixed(4)} of the sky, looked for below ${(1 - from).toFixed(4)}`);
    assert.equal((sky.match(/if \(sunUp > 0\.0\) \{/g) || []).length, 3);
});

test("the lighthouse works out a beam only in the layer that draws some of it, and none of its far fringe", () => {
    const beam = code("lampbeam.frag");
    assert.match(beam, /if \(sa > 0\.0\)\s*light \+= beam\(p, c, s\) \* sa;\s*if \(sb > 0\.0\)\s*light \+= beam\(p, -c, -s\) \* sb;/);
    assert.match(beam, /if \(flash > 0\.0\) \{/);
    const [, cut] = beam.match(/if \(abs\(d\) > ([\d.]+)\)\s*return 0\.0;/);
    const [, k] = beam.match(/return exp\(-d \* d \* ([\d.]+)\)/);
    assert.ok(Math.exp(-cut * cut * k) < 1e-10, "what is cut off is none of it");
});

test("the shore works out the surf's strands only within the surf", () => {
    assert.match(code("shore.frag"), /if \(band > 0\.0\) \{[\s\S]*?band \*= 1\.0 - holes;[\s\S]*?band \* up\);\s*\}/);
});

// A slope (dFdx, dFdy, fwidth) is read across a block of four pixels: after some of them have
// left main() it reads nothing sound. The shallows' foam lines, sloped so, would come out notched
// and flecked along the shallows' rim, differently from one compile to the next.
test("no shader reads a slope once a pixel may have left", () => {
    for (const f of SHADERS) {
        const body = code(f).split("void main()")[1];
        if (!body)
            continue;
        const left = body.search(/\breturn\s*;/), slope = Math.max(...[...body.matchAll(/\b(dFdx|dFdy|fwidth)\s*\(/g)].map(m => m.index), -1);
        assert.ok(left < 0 || slope < left, `${f} reads a slope after a return`);
    }
});

test("the shallows work out the surf's lace only between the lines it lies between", () => {
    const sh = code("shallows.frag");
    assert.match(sh, /if \(dpx > 8\.0 \* unit && dpx < 52\.0 \* unit\) \{[\s\S]*?smoothstep\(8\.0 \* unit, 16\.0 \* unit, dpx\) \* \(1\.0 - smoothstep\(34\.0 \* unit, 52\.0 \* unit, dpx\)\)/);
});

// By day the moon has a place in the sky too, though it lays no light on the water: the glints
// must not crowd into a band under it then (lit by the sun, they would bunch up there).
test("the glints crowd only under a sun or a moon that shines on the water", () => {
    assert.equal(moonGlint(30, 20, 0.5), 0, "no moonlight by day");
    assert.match(code("glintmap.frag"), /float few = mix\(0\.84, 0\.32, max\(exp\(-wu \* wu\) \* sunOn, exp\(-mu \* mu\) \* moonOn\)\);/);
    assert.match(LOOK, /property real moonOn: stepped\(0\.7 \* water\.moonGlint\)/);
    assert.equal(smoothstep(0, 0.05, 0), 0);
    assert.equal(smoothstep(0, 0.05, 0.05), 1);
    assert.ok(Math.abs(smoothstep(-0.25, 0.05, -0.1) - 0.5) < 1e-9);
});

// A sine of numbers in the thousands is worked out differently by each make of GPU (a sine
// hash multiplies its error by 43758): the volcano's smoke would have its puffs in other places
// on each.
test("the smoke hashes without a sine", () => {
    assert.doesNotMatch(code("smoke.frag"), /\bsin\([^)]*\)\s*\*\s*43758/);
});

test("no shader hashes with a sine", () => {
    for (const f of SHADERS)
        assert.doesNotMatch(code(f), /\bsin\([^;]*\)\)?\s*\*\s*43758/, f);
});

// What lies still, or changes slowly, is painted once (or now and then) into a texture or a
// layer, rather than worked out at every pixel of every frame.
const LOOK = readFileSync(new URL("../package/contents/ui/looks/FlatLook.qml", import.meta.url), "utf8");

test("the finish looks up the sun's beams, its paint's unevenness and the glow, painted apart", () => {
    const fin = code("finishanime.frag");
    assert.doesNotMatch(fin, /float beam\(|vec3 beamTint\(/, "the beams are worked out in beams.frag");
    assert.doesNotMatch(fin, /\batan\(|\bghost\(/, "nor the sun's angle and the ghosts, in flaremap.frag and lensmap.frag");
    assert.match(fin, /vec4 uneven = texture\(washMap, uv\);/);
    assert.match(fin, /c \+= texture\(glowMap, uv\)\.rgb \* 0\.06 \* bloom \* 3\.0;/);
    assert.doesNotMatch(fin, /for \(int i = 0; i < 12;/, "no twelve reads of the picture at every pixel");
    // (The map holds the noise the finish worked out, the same at every pixel.)
    const wash = code("washmap.frag");
    assert.match(wash, /vec4\(noise\(px \/ \(30\.0 \* scale\)\), noise\(px \/ \(30\.0 \* scale\) \+ 7\.1\), noise\(px \/ \(220\.0 \* scale\) \+ 3\.3\),\s*exp\(-abs\(qt_TexCoord0\.y - horizon\) \* 22\.0\)\)/);
    assert.match(fin, /vec2 bleed = \(uneven\.rg - 0\.5\) \* 2\.4 \* scale;/);
    assert.match(fin, /wash \*= 1\.0 \+ \(uneven\.b - 0\.5\) \* 0\.03;/);
    // (The glow stored as a share of the most twelve reads of 0.06 over white can make.)
    assert.match(code("glow.frag"), /fragColor = vec4\(glow \/ \(12\.0 \* 0\.06\), 1\.0\);/);
    assert.match(LOOK, /id: washTable[\s\S]*?textureSize: Qt\.size\(Math\.max\(1, Math\.ceil\(look\.width \/ 2\)\), Math\.max\(1, Math\.ceil\(look\.height \/ 2\)\)\)/);
    assert.match(LOOK, /id: glowTable[\s\S]*?textureSize: Qt\.size\(Math\.max\(1, Math\.ceil\(finish\.width \/ 4\)\), Math\.max\(1, Math\.ceil\(finish\.height \/ 4\)\)\)/);
    assert.match(LOOK, /id: glowTable\s*visible: false\s*sourceItem: glowSheet\s*hideSource: true/);
    // (The glow's pass reads the picture the finish is given. Named from inside the look, the
    // look would be drawn twice a frame: once more for the pass that changes within it.)
    assert.match(LOOK, /id: glowSheet[\s\S]*?property var source: finish\.source/);
    assert.doesNotMatch(LOOK, /property var source: look\b/);
});

test("the sky is painted again every ten seconds, the sea and the shallows fifteen times a second", () => {
    assert.match(LOOK, /fragmentShader: "\.\.\/shaders\/paintsky\.frag\.qsb"\s*blending: false\s*layer\.enabled: width > 0 && height > 0[^}]*?property real time: Math\.floor\(scene\.animationTime \/ 10\) \* 10\n/);
    assert.match(LOOK, /readonly property real waterTime: Math\.floor\(scene\.animationTime \* 15\) \/ 15/);
    assert.match(LOOK, /fragmentShader: "\.\.\/shaders\/paintsea\.frag\.qsb"\s*blending: false\s*layer\.enabled: width > 0 && height > 0/);
    assert.match(LOOK, /fragmentShader: "\.\.\/shaders\/shallows\.frag\.qsb"\s*layer\.enabled: visible\s*layer\.textureSize: scene\.layerSize\(width, height\)\s*property size size: Qt\.size\(width, height\)\s*property real time: visible \? look\.waterTime : 0\n/);
    // (The nets' cells, which both read, step with the same clock: on another, each step of
    // either would have both painted again.)
    assert.equal((LOOK.match(/property point turn: Qt\.point\([^\n]*look\.waterTime/g) || []).length, 2);
    // (The rain's rings round the island keep time with the sea's.)
    assert.match(LOOK, /property real time: visible \? look\.waterTime : 0/);
});

test("the water is drawn from tables as large as their readers take them to be, and going round", () => {
    const tables = readFileSync(join(DIR, "watertables.glsl"), "utf8"), waves = code("waves.frag");
    const table = id => LOOK.match(new RegExp(`Table \\{\\s*id: ${id}\\n[^}]*\\}`))[0];
    const repeats = /wrapMode: ShaderEffectSource\.Repeat/;
    // Sixteen cells of noise to the tile, each octave going round with it.
    assert.match(tables, /#define WAVES\(table, p\) texture\(table, vec2\([^\n]*\) \/ 16\.0\)/);
    assert.match(waves, /vec2 p = qt_TexCoord0 \* 16\.0;/);
    const octaves = [...waves.matchAll(/noise\(p(?: \* ([\d.]+) \+ vec2\([^)]*\))?, ([\d.]+), /g)].map(m => [parseFloat(m[1] ?? "1"), parseFloat(m[2])]);
    assert.equal(octaves.length, 8);
    for (const [finer, n] of octaves)
        assert.equal(n, 16 * finer, "an octave that does not go round with the tile leaves a seam in the sea");
    assert.match(table("waveTable"), repeats);
    assert.match(table("waveTable"), /format: ShaderEffectSource\.RGBA16F/);
    // Sixty-four cells of the nets, a texel each.
    assert.match(tables, /at = \(i \+ 0\.5\) \/ 64\.0;[\s\S]*g \/ 64\.0/);
    assert.match(code("netcells.frag"), /floor\(qt_TexCoord0 \* 64\.0\)/);
    for (const id of ["seaNetTable", "shallowsNetTable"]) {
        assert.match(table(id), /textureSize: Qt\.size\(64, 64\)/);
        assert.match(table(id), repeats);
    }
    assert.match(code("dice.frag"), /floor\(qt_TexCoord0 \* 256\.0\)/);
    assert.match(table("diceTable"), /textureSize: Qt\.size\(256, 256\)/);
    assert.match(table("diceTable"), repeats);
});

// A glint's texel holds two glints' numbers: read between two texels they would mix into a third's,
// and the glint's rim twinkle to another beat than its middle.
test("the glints' map is read texel for pixel, and painted again only as the sun and the moon move", () => {
    const sheet = LOOK.match(/id: glintSheet[\s\S]*?Table \{[^}]*\}/)[0];
    assert.match(sheet, /textureSize: scene\.layerSize\(glintSheet\.width, glintSheet\.height\)\s*smooth: false/);
    assert.match(sheet, /width: look\.width\s*height: look\.height - look\.horizonY/, "the sea's own size");
    assert.doesNotMatch(sheet, /waterTime|animationTime|clock/, "nothing in it goes by the clock");
    assert.doesNotMatch(code("glintmap.frag"), /\btime\b/);
    assert.match(code("paintsea.frag"), /sin\(time \* \(0\.5 \+ 1\.3 \* fract\(glint\.ga \* 53\.0\)\) \+ glint\.ga \* 61\.0\)/, "the twinkling left to the sea");
});

test("the sun's light and the lens are painted again only as the sun moves", () => {
    for (const [sheet, table] of [["flareSheet", "flareTable"], ["lensSheet", "lensTable"]]) {
        const item = LOOK.match(new RegExp(`id: ${sheet}[\\s\\S]*?id: ${table}[^}]*\\}`))[0];
        assert.match(item, /property point sunPos: Qt\.point\(look\.sunX, look\.sunY\)/);
        assert.doesNotMatch(item, /[tT]ime|clock|sunShaded/, sheet);
    }
});
