// Guards against a Canvas on screen. A shown QML Canvas can hang the GPU (the desktop frozen for
// up to a minute) within minutes once Plasma has moved the wallpaper into a new window, as it
// does whenever a monitor comes back; hidden, painting on the CPU, and shown as a plain Image it
// does not. A Canvas added the ordinary way would bring the hang back with no error anywhere.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const UI = new URL("../package/contents/ui/", import.meta.url).pathname;

function qmlFiles(dir) {
    return readdirSync(dir).flatMap(n => {
        const p = join(dir, n);
        return statSync(p).isDirectory() ? qmlFiles(p) : n.endsWith(".qml") ? [p] : [];
    });
}

// The body of the object opened at `at` (the index of its "{"), up to its matching "}".
function body(text, at) {
    let depth = 0;
    for (let i = at; i < text.length; i++) {
        if (text[i] === "{") depth++;
        else if (text[i] === "}" && --depth === 0) return text.slice(at + 1, i);
    }
    return text.slice(at + 1);
}

test("every Canvas is hidden, and what it paints is shown as an Image", () => {
    let canvases = 0;
    for (const file of qmlFiles(UI)) {
        const text = readFileSync(file, "utf8");
        for (const m of text.matchAll(/\bCanvas\s*\{/g)) {
            canvases++;
            const all = body(text, m.index + m[0].length - 1);
            // (Its own lines, without the blocks nested in it.)
            let own = all;
            while (/\{[^{}]*\}/.test(own)) own = own.replace(/\{[^{}]*\}/g, "");
            assert.match(own, /^\s*visible:\s*false\s*$/m, `${file}: a Canvas that can be shown`);
            assert.match(all, /toDataURL\(/, `${file}: a Canvas whose painting never leaves it`);
        }
        assert.doesNotMatch(text, /component\s+\w+\s*:\s*Canvas\b/, `${file}: a component that is a Canvas`);
    }
    assert.ok(canvases > 0, "no Canvas left to check: drop this test with the last one");
});
