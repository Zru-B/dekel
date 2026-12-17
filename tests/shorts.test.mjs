// Guards his shorts seen from the side: each thigh wears a leg of the shorts, moving with it, and
// the seat is drawn again over the near one, or in profile they look like a skirt over bare legs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const rig = readFileSync(new URL("../package/contents/ui/actors/Islander.qml", import.meta.url), "utf8");

test("in profile, each leg wears its leg of the shorts under one seat", () => {
    const leg = rig.slice(rig.indexOf("component SideLeg:"), rig.indexOf("component SideLeg:") + 2000);
    assert.match(leg, /required property color cloth/);
    assert.match(leg, /color: sideLeg\.cloth/);
    assert.match(rig, /SideLeg \{ side: "left";[^}\n]*cloth: rig\.shade\(rig\.shorts\)/);
    assert.match(rig, /SideLeg \{ side: "right";[^}\n]*cloth: rig\.shorts;/);
    const near = rig.indexOf('SideLeg { side: "right"'), seat = rig.indexOf("M -7.2 -49.4 L 7.8 -49.4", near);
    assert.ok(near > 0 && seat > near, "the seat is drawn after (over) the near leg");
});
