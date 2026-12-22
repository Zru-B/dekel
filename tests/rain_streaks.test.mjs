// The falling rain is painted only along the thin lines its streaks fall down: a mesh of quads,
// one to a column (world/rain.mjs counts them, shaders/rain.vert lays them out, shaders/rain.frag
// paints along them). A column left out of the count, or a quad joined to the next by anything
// with an area, would show: a strip of the screen with no rain in it, or a pale wedge across it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { WIDTHS, SLANT, MOST, columns } from "../package/contents/ui/world/rain.mjs";

const read = path => readFileSync(new URL("../package/contents/ui/" + path, import.meta.url), "utf8");
const code = text => text.replace(/\/\/[^\n]*/g, "");
const vert = code(read("shaders/rain.vert")), frag = code(read("shaders/rain.frag")), wx = code(read("world/Weather.qml"));

const SCREENS = [[1920, 1080], [1670, 939], [2560, 1440], [3840, 2160], [3440, 1440], [5120, 1440], [1366, 768], [1080, 1920], [3200, 1800]];

test("every column that can show on the screen is counted, however the wind slants them", () => {
    for (const [w, h] of SCREENS) {
        const unit = h / 1080, n = columns(w, h, unit);
        for (let wind = -1; wind <= 1.0001; wind += 0.125) {
            const lean = wind * SLANT * h;
            WIDTHS.forEach((c, layer) => {
                // As the shader has it: from the column the leftmost point of the screen is in
                // to the one its rightmost is in.
                const first = Math.floor(Math.min(0, lean) / (c * unit)), last = Math.floor((w + Math.max(0, lean)) / (c * unit));
                assert.ok(last - first + 1 <= n[layer], `${w}x${h}, wind ${wind}, layer ${layer}: ${last - first + 1} columns, ${n[layer]} counted`);
            });
        }
        // (And not many more than that: a column counted is a quad laid out.)
        WIDTHS.forEach((c, layer) => assert.ok(n[layer] <= (w + SLANT * h) / (c * unit) + 2));
    }
    assert.deepEqual(columns(1920, 1080, 1), [226, 301, 450]);
});

test("the columns fit one mesh, on any screen, and none are counted for no screen", () => {
    // Two vertices to a row and four rows to a column, and one row more: within sixteen bits.
    assert.ok(2 * (4 * MOST + 1) <= 65535);
    for (const [w, h] of [...SCREENS, [15360, 1080], [30000, 600]]) {
        const n = columns(w, h, h / 1080);
        assert.ok(n[0] + n[1] + n[2] <= MOST, `${w}x${h}`);
        assert.ok(n.every(v => Number.isInteger(v) && v > 0));
    }
    for (const none of [[0, 1080, 1], [1920, 0, 1], [1920, 1080, 0], [NaN, 1080, 1]])
        assert.deepEqual(columns(...none), [0, 0, 0]);
});

test("the shader's columns are the ones counted: their widths, and how far they slant", () => {
    // Widths from the nearest layer's to the farthest's, the middle one halfway.
    assert.match(vert, /float cw = mix\(10\.0, 5\.0, f\) \* unit;/);
    assert.deepEqual(WIDTHS, [10, 7.5, 5]);
    assert.match(vert, /float slant = wind \* 0\.3;/);
    assert.equal(SLANT, 0.3);
    // Three layers, `counts` of columns in each, told apart by how far along the mesh a row is.
    assert.match(vert, /float lanes = counts\.x \+ counts\.y \+ counts\.z;/);
    assert.match(vert, /float row = floor\(qt_MultiTexCoord0\.y \* lanes \* 4\.0 \+ 0\.5\);/);
    assert.match(vert, /float i = step\(counts\.x, k\) \+ step\(counts\.x \+ counts\.y, k\);/);
    // The first of a layer's columns is the one the screen's leftmost point is in.
    assert.match(vert, /float col = floor\(min\(0\.0, resolution\.y \* slant\) \/ cw\) \+ k - \(i > 0\.5 \? counts\.x : 0\.0\) - \(i > 1\.5 \? counts\.y : 0\.0\);/);
});

test("a column's quad is four rows of the mesh, and what joins it to the next has no area", () => {
    assert.match(vert, /float k = floor\(row \/ 4\.0\), role = row - 4\.0 \* k;/);
    // Rows 0 and 1 are on the left edge and 2 and 3 on the right; only rows 1 and 2 run down
    // the screen. So a quad's rows are a point, an edge, the other edge, a point: from an edge
    // to its own end, from one point to another, and from a point to the edge that begins there,
    // every triangle has two corners in one place.
    assert.match(vert, /float edge = role < 1\.5 \? max\(centre - reach, col \* cw\) : min\(centre \+ reach, \(col \+ 1\.0\) \* cw\);/);
    assert.match(vert, /float down = role > 0\.5 && role < 2\.5 \? qt_MultiTexCoord0\.x \* resolution\.y : 0\.0;/);
    assert.match(vert, /vec2 px = vec2\(edge - down \* slant, down\);/);
    // A column with no rain in it, and what is left of the mesh past the last, is one point.
    assert.match(vert, /if \(h1 > amount \* mix\(0\.5, 0\.8, f\) \|\| k >= lanes\)\s*px = vec2\(0\.0\);/);
    // The quad is as wide as a streak's soft edges reach, which is all the painting asks about.
    assert.match(vert, /float reach = 0\.45 \* unit \+ 0\.8;/);
    assert.match(frag, /float across = 1\.0 - smoothstep\(0\.45 \* unit, 0\.45 \* unit \+ 0\.8, abs\(at\.x\)\);/);
});

// Qt fills in one block of uniforms for both shaders, by its layout in each: a member missing
// from one, or in another order, and the other reads its numbers from the wrong places.
test("the two shaders are given their numbers in one and the same block", () => {
    const block = text => text.match(/uniform buf \{([\s\S]*?)\};/)[1].trim().split(/\s*;\s*/).filter(Boolean);
    assert.deepEqual(block(vert), block(frag));
    assert.deepEqual(block(vert).slice(0, 2), ["mat4 qt_Matrix", "float qt_Opacity"]);
    // And the look sets every one of them.
    const item = wx.slice(wx.indexOf("id: rain\n"), wx.indexOf("Rectangle {", wx.indexOf("id: rain\n")));
    for (const member of block(vert).slice(2))
        assert.match(item, new RegExp(`property \\w+ ${member.split(" ")[1]}:`), member);
    // What goes from the one to the other, too.
    const passed = (text, way) => [...text.matchAll(new RegExp(`layout\\(location = (\\d)\\) ${way} (\\w+ \\w+);`, "g"))].map(m => m[1] + " " + m[2]);
    assert.deepEqual(passed(vert, "out"), passed(frag, "in"));
    assert.deepEqual(passed(vert, "out"), ["0 vec2 at", "1 vec4 lane"]);
});

test("the look lays the rain out with as many rows as the shader is told there are columns", () => {
    const item = wx.slice(wx.indexOf("id: rain\n"), wx.indexOf("Rectangle {", wx.indexOf("id: rain\n")));
    assert.match(item, /readonly property var columns: Rain\.columns\(wx\.resolution\.width, wx\.resolution\.height, wx\.unit\)/);
    assert.match(item, /mesh: GridMesh \{ resolution: Qt\.size\(1, Math\.max\(1, 4 \* \(rain\.columns\[0\] \+ rain\.columns\[1\] \+ rain\.columns\[2\]\)\)\) \}/);
    assert.match(item, /property vector3d counts: Qt\.vector3d\(columns\[0\], columns\[1\], columns\[2\]\)/);
    assert.match(item, /vertexShader: "\.\.\/shaders\/rain\.vert\.qsb"\s*fragmentShader: "\.\.\/shaders\/rain\.frag\.qsb"/);
    // Laid out in the screen's own pixels, over an item of the look's size.
    assert.match(item, /property size span: Qt\.size\(width, height\)\s*property size resolution: wx\.resolution/);
    assert.match(item, /visible: wx\.part === "front" && wx\.w\.rain > 0\.01/);
});

// A streak's place down its line is worked out where the line is laid out, and only added to
// here: the same streaks as if every pixel had worked it out, each brightest at its lower end.
test("a streak is painted along its line: as long as it is, fading up from its head", () => {
    assert.match(vert, /lane = vec4\(period, mod\(h2 \* 977\.0 - time \* speed \* \(0\.85 \+ 0\.3 \* h2\), period\), len, mix\(0\.6, 0\.3, f\)\);/);
    assert.match(vert, /at = vec2\(edge - centre, down\);/);
    assert.match(frag, /float y = mod\(at\.y \+ lane\.y, lane\.x\);/);
    assert.match(frag, /float along = step\(y, lane\.z\) \* \(0\.3 \+ 0\.7 \* y \/ lane\.z\);/);
    assert.match(frag, /fragColor = vec4\(color\.rgb \* color\.a, color\.a\) \* \(across \* along \* lane\.w \* qt_Opacity\);/);
    // (Nothing is worked out per pixel that a column has once.)
    assert.doesNotMatch(frag, /hash|for \(/);
});
