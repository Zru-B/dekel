// Guards the palm's reflection against being drawn in shapes. A second palm of shapes, flipped
// upside down in the water, can hang the GPU (the desktop frozen) in the curve renderer drawing
// its fronds. The reflection is the palm's own picture (its layer), mirrored.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const look = readFileSync(new URL("../package/contents/ui/looks/FlatLook.qml", import.meta.url), "utf8");

// The body of the object whose `id:` is `id`: from the "{" before it to the matching "}".
function block(src, id) {
    const at = src.indexOf(`id: ${id}\n`);
    assert.ok(at > 0, `no object with id ${id}`);
    const open = src.lastIndexOf("{", at);
    let depth = 0;
    for (let i = open; i < src.length; i++) {
        if (src[i] === "{") depth++;
        else if (src[i] === "}" && --depth === 0) return src.slice(open, i + 1);
    }
    throw new Error(`${id} is not closed`);
}

test("the palm's reflection is the palm's own picture, not a second palm of shapes", () => {
    const reflection = block(look, "reflection");
    assert.doesNotMatch(reflection, /\b(PalmTree|Shape|ShapePath)\s*\{/);
    assert.match(reflection, /property var source: palmLit\b/);
    assert.match(reflection, /fragmentShader: "\.\.\/shaders\/reflection\.frag\.qsb"/);
    // (Still flipped about the waterline, and faint.)
    assert.match(reflection, /yScale: -0\.85/);
    assert.match(reflection, /opacity: 0\.16 \*/);
    // The palm it mirrors is drawn into a layer of its own: that layer is the picture.
    assert.match(block(look, "palmLit"), /PalmTree\s*\{/);
});
