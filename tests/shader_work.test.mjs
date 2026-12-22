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
    const fin = code("finishanime.frag"), banks = code("fogmap.frag");
    assert.match(banks, /float banks = 0\.0;\s*if \(low > 0\.0\) \{[\s\S]*?banks = smoothstep\(0\.4, 0\.68, bank\) \* low;\s*\}/);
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
    assert.match(beam, /if \(gain\.x > 0\.0\)\s*light \+= beam\(p, beamA\) \* gain\.x;\s*if \(gain\.y > 0\.0\)\s*light \+= beam\(p, beamB\) \* gain\.y;/);
    assert.match(beam, /if \(flash > 0\.0\) \{/);
    // (Nor anything more where there is no light at all: most of a layer wider than the screen.)
    assert.match(beam, /if \(light <= 0\.0\) \{\s*fragColor = vec4\(0\.0\);\s*return;\s*\}\s*vec2 e = min\(qt_TexCoord0, 1\.0 - qt_TexCoord0\);/);
    // What is the same for every pixel (which way the beams point, how bright each is) comes
    // worked out: no turning of the lamp at each pixel.
    assert.doesNotMatch(beam, /\bcos\(|\bsin\(|\basin\(|\bturn\b|float phase\(/);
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
    assert.match(fin, /c \+= texture\(glowMap, uv\)\.rgb \* 0\.06 \* bloom \* 3\.0;/);
    assert.doesNotMatch(fin, /for \(int i = 0; i < 12;/, "no twelve reads of the picture at every pixel");
    // (The map holds the noise the finish worked out, the same at every pixel.)
    const wash = code("washmap.frag");
    assert.match(wash, /vec4\(noise\(px \/ \(30\.0 \* scale\)\), noise\(px \/ \(30\.0 \* scale\) \+ 7\.1\), noise\(px \/ \(220\.0 \* scale\) \+ 3\.3\), 1\.0\)/);
    assert.match(LOOK, /id: washTable[\s\S]*?textureSize: Qt\.size\(Math\.max\(1, Math\.ceil\(look\.width \/ 2\)\), Math\.max\(1, Math\.ceil\(look\.height \/ 2\)\)\)/);
    assert.match(fin, /wash \*= 1\.0 \+ \(uneven\.b - 0\.5\) \* 0\.03;/);
    // (The glow's passes read the picture the finish is given. Named from inside the look, the
    // look would be drawn twice a frame: once more for the pass that changes within it.)
    assert.match(LOOK, /id: brightSheet[\s\S]*?property var source: finish\.source/);
    assert.doesNotMatch(LOOK, /property var source: look\b/);
});

// What the finish lays on each pixel as it paints it comes in one read, from a map as large as
// the picture: how far the paint bleeds (in whole pixels: it reads the picture that far off,
// unsmoothed, so a pixel either bleeds or does not), its unevenness and the grain.
test("the finish reads the paint's bleed, its unevenness and the grain in one go, pixel for pixel", () => {
    const fin = code("finishanime.frag"), paper = code("papermap.frag");
    assert.match(fin, /vec4 uneven = texture\(paper, uv\);/);
    assert.equal((fin.match(/texture\(paper,/g) || []).length, 1);
    assert.doesNotMatch(fin, /sampler2D dice|sampler2D washMap/, "neither the dice nor the wash's own map: the one read holds what it needs of both");
    // The bleed goes into the map as 8 more than its whole pixels, a 255th each, and comes out so.
    assert.match(paper, /vec2 bleed = \(uneven\.rg - 0\.5\) \* 2\.4 \* scale;/);
    assert.match(paper, /vec2 reach = floor\(uv \* pixels \+ bleed \* pixels \/ size\) - floor\(uv \* pixels\);/);
    assert.match(paper, /\(clamp\(reach, -8\.0, 8\.0\) \+ 8\.0\) \/ 255\.0, uneven\.b, texture\(dice, uv \* pixels \/ 256\.0\)\.r\)/);
    assert.match(fin, /vec2 bleed = floor\(uneven\.rg \* 255\.0 \+ 0\.5\) - 8\.0;\s*wash = texture\(source, uv \+ bleed \/ pixels\)\.rgb;/);
    assert.match(fin, /mix\(c, vec3\(0\.14 \+ 0\.72 \* uneven\.a\), grain\)/);
    assert.match(LOOK, /id: paperSheet[\s\S]*?property var washMap: washTable\s*property var dice: diceTable/);
    // The haze along the horizon and the vignette are plain sums: worked out, not looked up.
    assert.match(fin, /float hz = exp\(-abs\(uv\.y - horizon\) \* 22\.0\) \* \(0\.45 - 0\.25 \* night\);/);
    assert.match(fin, /float vr = length\(px - size \* vec2\(0\.5, 0\.55\)\) \/ \(length\(size\) \* 0\.62\);\s*c = mix\(c, vignette\.rgb, 0\.08 \* clamp\(\(vr - 0\.55\) \/ 0\.45, 0\.0, 1\.0\)\);/);
    // The flare's ghosts are read only in the box they lie in, which holds all four of them.
    assert.match(fin, /if \(uv\.x > ghostBox\.x && uv\.x < ghostBox\.z && uv\.y > ghostBox\.y && uv\.y < ghostBox\.w\)\s*c \+= texture\(lensMap, uv\)/);
    const lens = code("lensmap.frag");
    const along = [...lens.matchAll(/sunPos \+ axis \* ([\d.]+), ([\d.]+) \* scale\)/g)].map(m => [parseFloat(m[1]), parseFloat(m[2])]);
    assert.equal(along.length, 4);
    const box = LOOK.match(/const r = ([\d.]+) \* 1\.06 \* h \/ 1080 \+ 3\s*const xa = look\.sunX \+ ax \* ([\d.]+), xb = look\.sunX \+ ax \* ([\d.]+)/);
    assert.ok(box, "the ghosts' box");
    assert.equal(parseFloat(box[1]), Math.max(...along.map(g => g[1])), "as wide as the widest ghost (whose red rim lies 1.06 of that out)");
    assert.equal(parseFloat(box[2]), Math.min(...along.map(g => g[0])));
    assert.equal(parseFloat(box[3]), Math.max(...along.map(g => g[0])));
});

// The glow reads what is bright from a map a quarter of the screen's size, made in a pass of its
// own: twelve reads of that, not of the whole picture, which they would have to fetch from all
// over it.
test("the glow is spread from a small map of what is bright, read fairly", () => {
    const bright = code("bright.frag"), glow = code("glow.frag");
    assert.doesNotMatch(glow, /sampler2D source|sampler2D fg/, "the glow's own pass reads neither the picture nor the island");
    assert.match(glow, /glow \+= texture\(bright, uv \+ vec2\(cos\(a\), sin\(a\)\) \* r \/ size\)\.rgb;/);
    // (Stored as a share of the most 0.06 over white can make: bright.frag's four reads, the
    // glow's twelve.)
    assert.match(bright, /fragColor = vec4\(light \/ \(4\.0 \* 0\.06\), 1\.0\);/);
    assert.match(glow, /fragColor = vec4\(glow \/ 12\.0, 1\.0\);/);
    // Four points of each block, one in each quarter of its rows and of its columns.
    const points = [...bright.matchAll(/lightAt\(uv \+ vec2\((-?[\d.]+), (-?[\d.]+)\) \* block\)/g)].map(m => [parseFloat(m[1]), parseFloat(m[2])]);
    assert.equal(points.length, 4);
    for (const axis of [0, 1])
        assert.deepEqual(points.map(p => p[axis]).sort((a, b) => a - b), [-1.5, -0.5, 0.5, 1.5]);
    assert.match(LOOK, /property size block: Qt\.size\(0\.25 \/ finish\.quarter\.width, 0\.25 \/ finish\.quarter\.height\)/);
    assert.match(LOOK, /readonly property size quarter: Qt\.size\(Math\.max\(1, Math\.ceil\(finish\.width \/ 4\)\), Math\.max\(1, Math\.ceil\(finish\.height \/ 4\)\)\)/);
    for (const id of ["brightTable", "glowTable"])
        assert.match(LOOK, new RegExp(`id: ${id}\\s*visible: false\\s*sourceItem: ${id.replace("Table", "Sheet")}\\s*hideSource: true\\s*textureSize: finish\\.quarter`));
    // (The small map is read between its texels: smoothed.)
    assert.match(LOOK, /id: brightTable[^}]*smooth: true/);
    assert.match(LOOK, /id: glowSheet[\s\S]*?property var bright: brightTable/);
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

// The lagoon's own colour lies over the middle of the sea round the island and lets none of it
// through: the sea is not painted there. The ellipse it leaves out must lie inside the part of
// the lagoon's wash that is solid, and both slopes the sea reads must be taken before a pixel
// leaves for it (the test above holds it to that).
test("the sea is not painted where the lagoon's solid middle hides it", () => {
    const sea = code("paintsea.frag");
    assert.match(sea, /vec2 inLagoon = \(px - hidden\.xy\) \/ max\(hidden\.zw, vec2\(1\.0\)\);\s*if \(hidden\.z > 0\.0 && dot\(inLagoon, inLagoon\) < 1\.0\) \{\s*fragColor = vec4\(c, 1\.0\) \* qt_Opacity;\s*return;/);
    const leave = sea.indexOf("dot(inLagoon, inLagoon) < 1.0");
    for (const slope of ["float fw = max(fwidth(wn), 0.005);", "float hw = max(fwidth(hn), 0.008);"])
        assert.ok(sea.indexOf(slope) >= 0 && sea.indexOf(slope) < leave, slope);
    // The wash: solid out to its second stop, an ellipse 0.9 of the island's width either way and
    // 1.55 + 0.6 apron of its height, its middle 0.45 of the apron below the island's base.
    const wash = LOOK.match(/id: shallows\b[\s\S]*?PathAngleArc/)[0];
    const stops = [...wash.matchAll(/GradientStop \{ position: ([\d.]+); color: ([^}]*) \}/g)].map(m => [parseFloat(m[1]), m[2].trim()]);
    assert.deepEqual(stops.slice(0, 2).map(s => s[1]), ["Qt.lighter(look.lagoon, 1.12)", "look.lagoon"], "solid colours");
    const solidTo = stops[1][0];
    assert.match(LOOK, /readonly property color lagoon: dulled\(Qt\.tint\(pal\.lagoon, Qt\.rgba\(/, "with no alpha of its own");
    const hidden = LOOK.match(/property vector4d hidden: scene\.showIsland\s*\? Qt\.vector4d\(look\.islandX, look\.islandBase \+ look\.islandH \* look\.apron \* 0\.45 - look\.horizonY,\s*Math\.max\(0, ([\d.]+) \* look\.islandW \* 0\.9 - 3\), Math\.max\(0, ([\d.]+) \* look\.islandH \* \(1\.55 \+ 0\.6 \* look\.apron\) - 3\)\)\s*: Qt\.vector4d\(0, 0, 0, 0\)/);
    assert.ok(hidden, "the ellipse: the wash's own middle and radii, drawn in");
    assert.ok(parseFloat(hidden[1]) < solidTo && parseFloat(hidden[2]) < solidTo, "inside the solid part");
    assert.match(wash, /readonly property real rx: look\.islandW \* 0\.9\b[\s\S]*y: look\.islandH \* look\.apron \* 0\.45\s*transform: Scale \{ yScale: look\.islandH \* \(1\.55 \+ 0\.6 \* look\.apron\) \/ shallows\.rx \}/);
});

// Nine of the shore's noises go by the place along it alone: they are worked out for its whole
// length in a strip, once a frame, and read there.
test("the shore reads what varies along its length from a strip", () => {
    const shore = code("shore.frag"), strip = code("shorestrip.frag");
    const noises = [...strip.matchAll(/noise\(vec2\(s \/ ([\d.]+), ([^()]*?)\)\)/g)].map(m => m[1] + "|" + m[2].trim());
    assert.deepEqual(noises, ["46.0|3.0", "9.0|1.0", "30.0|time * 0.25", "7.0|time * 0.3", "11.0|time * 0.15 + 5.0", "44.0|time * 0.18", "13.0|time * 0.3", "17.0|7.0 + time * 0.1", "21.0|13.0"]);
    // Three rows, each read at its middle; across, the strip's span, the same in both.
    const span = parseFloat(strip.match(/const float SPAN = ([\d.]+);/)[1]);
    assert.match(strip, /float s = \(qt_TexCoord0\.x - 0\.5\) \* SPAN;/);
    assert.match(shore, new RegExp(`float su = s / ${span.toFixed(1)} \\+ 0\\.5;`));
    assert.match(shore, /vec4 first = texture\(strip, vec2\(su, 1\.0 \/ 6\.0\)\), second = texture\(strip, vec2\(su, 0\.5\)\);/);
    assert.match(shore, /texture\(strip, vec2\(su, 5\.0 \/ 6\.0\)\)\.r/);
    assert.match(strip, /if \(qt_TexCoord0\.y < 1\.0 \/ 3\.0\)[\s\S]*else if \(qt_TexCoord0\.y < 2\.0 \/ 3\.0\)/);
    // The shore's length in scaled pixels, either way from the middle of the front shore: a
    // quarter turn round an ellipse half the island's width across (times 0.75), and on up the
    // dune's end by 0.17 of its height; the island is 0.16 as high as it is wide, and a scaled
    // pixel a 160th of its height.
    assert.match(shore, /along = atan\(p\.x \/ rx, p\.y \/ ry\) \* rx \* 0\.75;/);
    assert.match(shore, /float up = smoothstep\(-0\.17 \* h, -0\.02 \* h, p\.y\);/);
    assert.match(LOOK, /readonly property real islandH: islandW \* 0\.16\b/);
    const reach = (Math.PI / 2 * 0.5 * 0.75 / 0.16 + 0.17) * 160;
    assert.ok(span / 2 > reach, `the strip spans ${span / 2} either way, the shore ${reach.toFixed(0)}`);
    // Only what also goes by the distance from the shore is still worked out per pixel.
    assert.equal((shore.match(/\bnoise\(/g) || []).length, 4, "its own noise(), and three uses of it within the surf");
    assert.match(LOOK, /id: shoreStrip\s*width: 2048\s*height: 3\s*fragmentShader: "\.\.\/shaders\/shorestrip\.frag\.qsb"\s*blending: false\s*property real time: look\.islandClock % 86400/);
    assert.match(LOOK, /id: shoreTable\s*sourceItem: shoreStrip\s*textureSize: Qt\.size\(2048, 3\)\s*format: ShaderEffectSource\.RGBA16F/);
    assert.match(LOOK, /fragmentShader: "\.\.\/shaders\/shore\.frag\.qsb"\s*property var strip: shoreTable[\s\S]*?property real time: look\.islandClock % 86400/);
});

test("the lava's flow is worked out only where there is lava", () => {
    const lava = code("lava.frag");
    assert.match(lava, /float hot = smoothstep\(0\.35, 0\.8, c\.r\);\s*if \(hot > 0\.0\) \{[\s\S]*float flow = [\s\S]*c\.rgb = min\(c\.rgb \* \(1\.0 \+ 0\.14 \* flow \* hot\), vec3\(c\.a\)\);\s*\}\s*fragColor = c \* qt_Opacity;/);
});

// The fog's banks are two noises of four octaves each: worked out in a small map of their own,
// which the finish reads, and only while there is fog.
test("the fog's banks are painted small, apart, and only in fog", () => {
    const fin = code("finishanime.frag"), banks = code("fogmap.frag");
    assert.doesNotMatch(fin, /\bfbm\(|\bnoise\(|\bhash\(/, "the finish works no noise out");
    assert.match(fin, /if \(fog > 0\.003\) \{\s*float veil = 0\.2 \+ 0\.5 \* texture\(fogMap, uv\)\.r;\s*c = mix\(c, mist\.rgb, clamp\(veil, 0\.0, 0\.7\) \* fog\);\s*\}/);
    assert.match(banks, /float low = smoothstep\(horizon - 0\.16, horizon \+ 0\.12, uv\.y\) \* \(1\.0 - 0\.5 \* smoothstep\(0\.8, 1\.0, uv\.y\)\);/);
    assert.match(banks, /vec2 q = vec2\(\(px\.x \+ worldOffset\) \/ 620\.0, px\.y \/ 150\.0\) \/ scale;\s*float bank = fbm\(q \* vec2\(1\.0, 1\.0\) \+ vec2\(time \* 0\.022, 0\.0\)\) \* 0\.6 \+ fbm\(q \* 1\.9 \+ vec2\(time \* 0\.037, 4\.7\)\) \* 0\.4;/);
    // A quarter of the screen across, half of it down; its clock still without fog, so that it
    // is not painted again then.
    assert.match(LOOK, /id: fogTable\s*sourceItem: fogSheet\s*textureSize: Qt\.size\(Math\.max\(1, Math\.ceil\(look\.width \/ 4\)\), Math\.max\(1, Math\.ceil\(look\.height \/ 2\)\)\)/);
    assert.match(LOOK, /id: fogSheet[\s\S]*?property real time: look\.fog > 0\.003 \? scene\.animationTime : 0\n/);
    assert.match(LOOK, /property var fogMap: fogTable/);
    // (The finish itself goes by no clock: nothing in it drifts.)
    assert.doesNotMatch(fin, /\btime\b|worldOffset/);
});

