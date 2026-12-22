// Guards how fog is drawn. Laid over the whole look before the finish inks it, it would bleach
// the colours and leave the lines black (a tracing, not fog), and bleach most whatever stands as
// high on the screen as the horizon, near as it is, under sunbeams and a lens flare. So: the
// thick of it lies behind the island, the thin of it over the finished picture, ink and all,
// and the sun's own light goes out with it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const UI = new URL("../package/contents/ui/", import.meta.url).pathname;
const read = f => readFileSync(join(UI, f), "utf8");
const look = read("looks/FlatLook.qml"), finish = read("shaders/finishanime.frag");

test("the thick of the fog lies behind the island, and nothing lays it over everything", () => {
    const wall = look.indexOf("id: fogWall"), island = look.indexOf("id: islandFront"), sea = look.indexOf("paintsea.frag");
    assert.ok(sea > 0 && wall > sea && island > wall, "sea, then fog, then the island");
    assert.doesNotMatch(read("world/Weather.qml"), /w\.fog/, "the weather over everything draws no fog");
});

test("the finish lays the near fog over the picture last, after the ink and the grade", () => {
    const main = finish.slice(finish.indexOf("void main()"));
    const ink = main.indexOf("line * 0.92"), grade = main.lastIndexOf("saturate3("), fog = main.indexOf("mix(c, mist.rgb"), out = main.indexOf("fragColor =");
    assert.ok(ink > 0 && grade > ink && fog > grade && out > fog, "ink, grade, fog, and out");
    assert.match(look, /property real fog: look\.fog/);
    assert.match(look, /property color mist: look\.mist/);
});

test("the sun's beams, glints and shadows go by the light that gets through cloud and fog alike", () => {
    assert.match(look, /readonly property real sunlight: \(1 - cover\) \* \(1 - fog\)/);
    for (const what of ["return look.sunUp * look.sunlight * (1 - look.night) * Sky.smoothstep(", "property real clear: look.sunlight",
                        "property real sunGlint: look.sunUp * look.sunlight", "property real moonGlint: 0.8 * look.sunlight", "sunUp * sunlight * (1 - 0.85 * sunShaded)"])
        assert.ok(look.includes(what), what);
});

// The finish is given how much of the sun a cloud hides, and must read it: else the beams, the
// warm glow and the lens ghosts shine on at full strength with the sun behind a cloud.
test("with the sun behind a cloud, its glow and ghosts go, and the beams fade to faint rays", () => {
    assert.ok(look.includes("property real shaded: look.sunShaded"));
    for (const what of ["light.a * flare * (1.0 - shaded)", "light.rgb * flare * (1.0 - 0.6 * shaded)", "texture(lensMap, uv).rgb / 3.0 * flare * (1.0 - shaded)"])
        assert.ok(finish.includes(what), what);
});
