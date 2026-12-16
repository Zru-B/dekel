// Guards what stands on the island against its slope. The island is a dune that falls away
// towards its ends; set out as if on level ground, the camp would have the hut's far corner and
// the lodge's tower out over the sea behind the island, the outhouse as good as on top of the
// thicket, and the volcano's foot and its trees coming up under the stilts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as G from "../package/contents/ui/world/ground.mjs";
import * as Shelter from "../package/contents/ui/world/shelter.mjs";
import { SITE, PRIVY, THICKET, THICKET_BUSHES } from "../package/contents/ui/actors/camp.mjs";
import { LANDMARKS } from "../package/contents/ui/world/landmarks.mjs";

const UI = new URL("../package/contents/ui/", import.meta.url).pathname;

// The points of a part's path (straight lines and curves; paths with arcs are left out).
const points = part => {
    if (!part.d || part.d.includes("A")) return [];
    const n = part.d.match(/-?\d+(\.\d+)?/g).map(Number), out = [];
    for (let i = 0; i + 1 < n.length; i += 2) out.push([n[i], n[i + 1]]);
    return out;
};
// Whether a point x across and y down (his units) from island point (u, v) lies on the sand:
// below the dune's far edge, with the sea behind it, and above the front shore.
const onSand = (u, v, x, y) => {
    const k = G.unit(v), o = G.point(u, v), sx = o.x + x * k, sy = o.y + y * k, e = G.edges(sx);
    return sy > e.top + 0.3 * k && sy < e.shore;
};

test("the look places things on the island with the same sums as world/ground.mjs", () => {
    const look = readFileSync(UI + "looks/FlatLook.qml", "utf8"), ground = readFileSync(UI + "world/ground.mjs", "utf8");
    for (const sum of ["height * 0.52 * zoom", "islandW * 0.16", "apron: 0.46", "u * islandW * 0.42", "shoreY(xc) - islandH * 0.05",
                       "0.12 + 0.88 * (Math.min(v, 1) + 1) / 2", "(v - 1) * islandH * 1.4", "0.11 / 106 * (0.88 + 0.16 * (Math.min(v, 1) + 1) / 2)"])
        assert.ok(look.includes(sum), `the look: ${sum}`);
    for (const sum of ["W = 0.52", "H = W * 0.16", "APRON = 0.46", "u * W * 0.42", "H * 0.05",
                       "0.12 + 0.88 * (Math.min(v, 1) + 1) / 2", "(v - 1) * H * 1.4", "0.11 / 106 * (0.88 + 0.16 * (Math.min(v, 1) + 1) / 2)"])
        assert.ok(ground.includes(sum), `ground.mjs: ${sum}`);
});

test("every stage of the shelter stands on sand, reaching down to it where it falls away", () => {
    for (let stage = 1; stage <= 5; stage++)
        for (let step = 1; step <= 3; step++) {
            const pts = Shelter.shelterParts(stage, step).flatMap(points);
            for (const foot of Shelter.shelterFeet(stage, step)) {
                assert.ok(onSand(SITE.u, SITE.v, foot.x, foot.y), `stage ${stage}/${step}: the foot at ${foot.x} is off the sand`);
                const back = Math.max(0, -Math.min(0, foot.y)), fall = G.drop(SITE.u, SITE.v, foot.x, back);
                // (Where the sand lies well below the floor, something is drawn down to it.)
                if (fall > 2 && foot.w < 10)
                    assert.ok(pts.some(([x, y]) => Math.abs(x - foot.x) < 7 && y >= foot.y - 2.5), `stage ${stage}/${step}: nothing reaches down to the sand at ${foot.x}`);
            }
        }
});

test("the hut's footing and the outhouse's go down to the sand under their corners", () => {
    const stones = parts => parts.filter(p => p.fill === "stone" || p.fill === "stoneSide").flatMap(points);
    const hut = stones(Shelter.shelterParts(3, 3));
    for (const [x, back] of [[62, 0], [80, 8]]) {
        const sand = G.drop(SITE.u, SITE.v, x, back) - back;
        assert.ok(sand > 3, `the hut's corner at ${x} hangs over the slope (or the test lost its point)`);
        assert.ok(hut.some(([px, py]) => Math.abs(px - x) < 2.5 && py >= sand - 0.6), `the hut's footing at ${x} stops short of the sand`);
        assert.ok(onSand(SITE.u, SITE.v, x, sand), `the sand under the hut's corner at ${x} is the sea`);
    }
    const privy = stones(Shelter.privyParts(2));
    const sand = G.drop(PRIVY.u, PRIVY.v, -23);
    assert.ok(privy.some(([px, py]) => Math.abs(px + 23) < 2.5 && py >= sand - 0.6), "the outhouse's footing stops short of the sand");
    for (const x of [-23, 31]) assert.ok(onSand(PRIVY.u, PRIVY.v, x, x > 0 ? -5 : 0), `the outhouse's corner at ${x} is off the sand`);
});

test("the lean-to's roof and the tent come down to the sand", () => {
    const low = (parts, x0) => parts.flatMap(points).filter(([x]) => x > x0).reduce((a, p) => p[1] - Math.max(0, G.drop(SITE.u, SITE.v, p[0])) > a[1] - Math.max(0, G.drop(SITE.u, SITE.v, a[0])) ? p : a, [x0, -999]);
    for (const [stage, x0] of [[1, 90], [2, 55]]) {
        const [x, y] = low(Shelter.shelterParts(stage, 3), x0);
        assert.ok(y >= G.drop(SITE.u, SITE.v, x) - 0.5, `stage ${stage}: its low end at ${x.toFixed(0)} stops short of the sand`);
        assert.ok(onSand(SITE.u, SITE.v, x, y - 3), `stage ${stage}: its low end is off the sand`);
    }
});

test("the outhouse stands in front of the thicket: none of a bush's foot shows below its floor", () => {
    const k = G.unit(PRIVY.v), floor = G.point(PRIVY.u, PRIVY.v), kt = G.unit(THICKET.v);
    for (const [off, , , , tone] of THICKET_BUSHES) {
        const g = G.point(G.across(THICKET.u, THICKET.v, off), THICKET.v), x = (g.x - floor.x) / k;
        const below = (g.y + (tone === 0 ? -2 : 1) * kt - floor.y) / k;
        assert.ok(below <= -0.5, `the bush at ${off} (${x.toFixed(0)} across) has its foot ${below.toFixed(1)} units below the floor`);
    }
});

test("nothing of a landmark stands on the camp's ground", () => {
    // The camp's ground: across the lodge from its room to its tower's far leg, and back from the front of
    // the shelter past its back posts (8 units back) and a little more.
    const k = G.unit(SITE.v), perV = (G.point(SITE.u, SITE.v).y - G.point(SITE.u, SITE.v - 0.1).y) / 0.1;
    const u0 = G.across(SITE.u, SITE.v, -150), u1 = G.across(SITE.u, SITE.v, 132), back = SITE.v - 8 * k / perV - 0.02;
    const grad = { addColorStop() {} };
    const ctx = new Proxy({}, { get: (_, key) => key.startsWith("create") ? () => grad : () => {}, set: () => true });
    for (const [name, mark] of Object.entries(LANDMARKS)) {
        const on = [];
        const P = (u, v) => { if (u > u0 && u < u1 && v > back && v < SITE.v + 0.12) on.push(`${u.toFixed(2)}, ${v.toFixed(2)}`); const p = G.point(u, v); return [p.x * 1000, p.y * 1000]; };
        for (const part of ["body", "fire", "lamps"]) if (mark[part]) mark[part]({ ctx, h: 1000, iw: 1.4, P });
        assert.deepEqual(on, [], `${name} stands on the camp's ground`);
    }
});
