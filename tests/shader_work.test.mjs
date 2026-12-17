// Guards what the shaders would otherwise leave to the GPU, which differs from one make to the
// next and from one compile to the next; and that the work they skip is exactly work that would
// add nothing to the picture (the bounds of each skip, checked against what it skips).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { moonGlint } from "../package/contents/ui/world/sky.mjs";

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

test("the sea works out a crest's wave beyond only where one can break, and a big glint's cross only on a big one", () => {
    const sea = code("paintsea.frag");
    const crest = sea.match(/if \(breaks \* \(1\.0 - face\) > 0\.0\) \{([^}]*)\}/);
    assert.ok(crest && /float wn2 =/.test(crest[1]), "the second wave inside the crest's branch");
    // (No slope read in a branch only some pixels take: fw is taken before it.)
    assert.doesNotMatch(crest[1], /fwidth|dFd[xy]/);
    assert.match(sea, /float big = step\(0\.955, h\);[\s\S]*if \(h >= 0\.955\)\s*glow \+=/);
});

test("the finish skips a flare's ghost beyond its outermost rim, and the fog's banks where none lie", () => {
    const fin = code("finishanime.frag");
    const iris = fin.match(/vec3 iris\(vec2 px, vec2 at, float r\) \{([\s\S]*?)\n\}/)[1];
    const widest = Math.max(...[...iris.matchAll(/ghost\(px, at, r(?: \* ([\d.]+))?\)/g)].map(m => parseFloat(m[1] ?? "1")));
    assert.equal(widest, 1.06);
    assert.match(iris, /if \(length\(px - at\) >= r \* 1\.06\)\s*return vec3\(0\.0\);/, "skipped only beyond the widest disc");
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
    assert.match(code("paintsea.frag"), /float few = mix\(0\.84, 0\.32, max\(wide \* smoothstep\(0\.0, 0\.05, sunAmp\), mwide \* smoothstep\(0\.0, 0\.05, moonAmp\)\)\);/);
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
    assert.match(fin, /vec3 uneven = texture\(washMap, uv\)\.rgb;/);
    assert.match(fin, /c \+= texture\(glowMap, uv\)\.rgb \* 0\.06 \* bloom \* 3\.0;/);
    assert.doesNotMatch(fin, /for \(int i = 0; i < 12;/, "no twelve reads of the picture at every pixel");
    // (The map holds the noise the finish worked out, the same at every pixel.)
    const wash = code("washmap.frag");
    assert.match(wash, /vec4\(noise\(px \/ \(30\.0 \* scale\)\), noise\(px \/ \(30\.0 \* scale\) \+ 7\.1\), noise\(px \/ \(220\.0 \* scale\) \+ 3\.3\), 1\.0\)/);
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
    assert.match(LOOK, /fragmentShader: "\.\.\/shaders\/shallows\.frag\.qsb"\s*layer\.enabled: visible\s*layer\.textureSize: scene\.layerSize\(width, height\)\s*property size size: Qt\.size\(width, height\)\s*property real time: visible \? Math\.floor\(\(look\.islandClock % 86400\) \* 15\) \/ 15 : 0/);
    // (The rain's rings round the island keep time with the sea's.)
    assert.match(LOOK, /property real time: visible \? look\.waterTime : 0/);
});
