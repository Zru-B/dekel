// Guards the shaders' bookkeeping: every one a look loads is compiled from its source as it
// stands (and from what the source includes: a stale .qsb draws the old picture with no error
// anywhere); and the rain's rings on the sea and on the lagoon come from the one shared file,
// since two copies drifting apart would draw two sets of rings that no longer coincide.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";

const UI = new URL("../package/contents/ui/", import.meta.url).pathname, DIR = join(UI, "shaders");
const sources = readdirSync(DIR).filter(f => f.endsWith(".frag") || f.endsWith(".vert"));
const includesOf = f => [...readFileSync(join(DIR, f), "utf8").matchAll(/^#include "([^"]+)"/gm)].map(m => m[1]);

// What tools/build-shaders.sh last built from: each source's hash. (Not file times: a fresh
// clone or a pull stamps files in whatever order it likes, so they prove nothing either way.)
const BUILT = new URL("../tools/shaders.sha256", import.meta.url).pathname;
const builtFrom = new Map(readFileSync(BUILT, "utf8").trim().split("\n").map(l => l.split(/\s+\*?/).reverse()));
const sha256 = f => createHash("sha256").update(readFileSync(join(DIR, f))).digest("hex");

test("every shader is compiled, from its source and what that includes as they are now", () => {
    assert.ok(sources.length >= 10);
    for (const f of sources) {
        assert.ok(existsSync(join(DIR, f + ".qsb")), `${f}.qsb (tools/build-shaders.sh)`);
        for (const dep of [f, ...includesOf(f)]) {
            assert.ok(existsSync(join(DIR, dep)), `${f} includes ${dep}`);
            assert.equal(sha256(dep), builtFrom.get(dep), `${dep} changed since ${f}.qsb was built: run tools/build-shaders.sh`);
        }
    }
});

test("every shader a QML file names is there", () => {
    const walk = d => readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(join(d, e.name)) : e.name.endsWith(".qml") ? [join(d, e.name)] : []);
    let named = 0;
    for (const qml of walk(UI))
        for (const m of readFileSync(qml, "utf8").matchAll(/(?:fragment|vertex)Shader: "([^"]+\.qsb)"/g)) {
            named++;
            assert.ok(existsSync(join(qml, "..", m[1])), `${qml} names ${m[1]}`);
        }
    assert.ok(named >= 9, `${named} shaders named`);
});

test("the sea and the lagoon draw the rain's rings from the same file, asked the same way", () => {
    const sea = readFileSync(join(DIR, "paintsea.frag"), "utf8"), lagoon = readFileSync(join(DIR, "lagoonrain.frag"), "utf8");
    for (const [name, src] of [["paintsea", sea], ["lagoonrain", lagoon]]) {
        assert.ok(includesOf(name + ".frag").includes("rainrings.glsl"), `${name} includes the rings`);
        assert.ok(!/float rainRings\s*\(/.test(src), `${name} has no copy of its own`);
        assert.equal((src.match(/rainOnWater\(/g) || []).length, 1, `${name} asks once`);
        assert.ok(/ringCover\(/.test(src) && /RING_COLOUR/.test(src), `${name} lays them on as the other does`);
    }
    // Both measure the distance alike: nine times the log of (how far down the sea, plus 0.04).
    assert.ok(/float depth = t \+ 0\.04;/.test(sea) && /log\(depth\) \* 9\.0/.test(sea));
    assert.ok(/log\(t \+ 0\.04\) \* 9\.0/.test(lagoon));
});
