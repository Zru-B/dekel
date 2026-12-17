// Guards the later pastimes and rescue attempts: each fits its slot and keeps to the island or
// its shallows; the sunburn fades within the hour; rain is caught only in a steady downpour; and
// every way a gag can end (fish or boot, crab wins or loses, burnt or not, hammock holds or
// snaps) is reachable.
import { test } from "node:test";
import assert from "node:assert/strict";
import { islanderAt, plan, SLOT } from "../package/contents/ui/actors/choreography.mjs";
import { weatherAt } from "../package/contents/ui/world/weather.mjs";

const CTX = { lat: 31.78, lon: 35.22, weather: false };
const DAY = Date.UTC(2026, 5, 21, 7) / 1000;
const PASTIMES = ["spear", "crab", "chess", "cook", "hammock", "sunbathe", "catchRain", "signalFire", "swimFor", "lookout", "dig"];

test("each pastime, every outcome: no teleporting, on the island or in its shallows, calm by the slot's end", () => {
    for (const kind of PASTIMES) {
        for (const roll of [0.1, 0.6, 0.95]) {
            for (const pace of [0.75, 1, 1.6]) {
                const ctx = Object.assign({ force: `${kind}:${roll}`, pace }, CTX);
                const k0 = Math.floor(DAY / SLOT);
                let prev = islanderAt(k0 * SLOT, ctx);
                for (let t = k0 * SLOT + 0.1; t < (k0 + 3) * SLOT; t += 0.1) {
                    const cur = islanderAt(t, ctx);
                    const moved = Math.hypot(cur.u - prev.u, cur.v - prev.v);
                    assert.ok(moved < 0.06 * pace, `${kind}:${roll} at pace ${pace}: jump of ${moved.toFixed(3)} (${prev.clip} -> ${cur.clip})`);
                    const wet = (cur.sink || 0) > 0 || cur.clip === "swim";
                    assert.ok(Math.abs(cur.u) <= (wet ? 1.4 : 0.95) && cur.v >= -0.95 && cur.v <= (wet ? 1.45 : 1.0),
                              `${kind}:${roll} off the island: ${cur.u.toFixed(2)}, ${cur.v.toFixed(2)} (${cur.clip})`);
                    prev = cur;
                }
                const end = islanderAt((k0 + 1) * SLOT - 0.3, ctx);
                assert.notEqual(end.clip, "walk", `${kind}:${roll} at pace ${pace} still walking at the slot's end`);
            }
        }
    }
});

test("every ending happens", () => {
    const seen = new Set();
    for (const [kind, roll, mark] of [["spear", 0.1, "fish"], ["spear", 0.95, "boot"], ["cook", 0.1, "burntFish"], ["cook", 0.9, "roastFish"]]) {
        const ctx = Object.assign({ force: `${kind}:${roll}` }, CTX), k0 = Math.floor(DAY / SLOT);
        for (let t = k0 * SLOT; t < (k0 + 1) * SLOT; t += 0.5) {
            const p = islanderAt(t, ctx).props || {};
            if ((p.spear && p.spear.on === mark) || p.held === mark) seen.add(mark);
        }
    }
    assert.deepEqual([...seen].sort(), ["boot", "burntFish", "fish", "roastFish"]);
    const flipped = roll => {
        const ctx = Object.assign({ force: `chess:${roll}` }, CTX), k0 = Math.floor(DAY / SLOT);
        for (let t = k0 * SLOT; t < (k0 + 1) * SLOT; t += 0.5) { const c = (islanderAt(t, ctx).props || {}).chess; if (c && c.flipped > 0) return true; }
        return false;
    };
    assert.ok(flipped(0.9) && !flipped(0.1), "he wins and the crab scatters the pieces, or the crab wins");
    const snapped = roll => {
        const ctx = Object.assign({ force: `hammock:${roll}` }, CTX), k0 = Math.floor(DAY / SLOT);
        for (let t = k0 * SLOT; t < (k0 + 1) * SLOT; t += 0.5) { const h = (islanderAt(t, ctx).props || {}).hammock; if (h && h.snap > 0) return true; }
        return false;
    };
    assert.ok(snapped(0.1) && !snapped(0.9), "the hammock usually gives way, not always");
});

// An old boot he fishes out, with the rod or on the spear, goes back into the sea rather than
// vanishing from his hand.
test("a boot he catches is thrown back and comes down out in the water", () => {
    for (const force of ["fishing:0.3", "spear:0.95"]) {
        const ctx = Object.assign({ force }, CTX), k0 = Math.floor(DAY / SLOT);
        let thrown = null, landed = false, caught = false;
        for (let t = k0 * SLOT; t < (k0 + 1) * SLOT; t += 0.05) {
            const p = islanderAt(t, ctx).props || {};
            const holding = p.held === "boot" || (p.spear && p.spear.on === "boot");
            if (holding) caught = true;
            if (p.tossed) {
                thrown = thrown || p.tossed;
                if (p.tossed.splash >= 0) landed = true;
            }
            assert.ok(!(holding && thrown), `${force}: the boot is back in his hand after he threw it`);
        }
        assert.ok(caught, `${force}: no boot caught`);
        assert.ok(thrown && thrown.kind === "boot", `${force}: the boot is never thrown back`);
        assert.ok(thrown.to.v >= 1.4, `${force}: it comes down in the surf (v ${thrown.to.v}), not out in the water`);
        assert.ok(landed, `${force}: it never splashes down`);
    }
});

test("a sunburn reddens him, lasts a while and is gone within the hour", () => {
    const ctx = { lat: 31.78, lon: 35.22, weather: false };
    let k = Math.floor(DAY / SLOT);
    const lone = j => plan(j, ctx).kind === "sunbathe" && [...Array(45).keys()].every(i => plan(j + 1 + i, ctx).kind !== "sunbathe");
    const k0 = k;
    while (!lone(k)) assert.ok(++k < k0 + 1000, "no lone sunbathe within 1000 slots");
    let peak = 0;
    for (let t = k * SLOT; t < (k + 1) * SLOT; t += 1) peak = Math.max(peak, islanderAt(t, ctx).burn || 0);
    assert.ok(peak > 0.95, `peak burn ${peak}`);
    assert.ok((islanderAt((k + 10) * SLOT, ctx).burn || 0) > 0.6, "still red a quarter of an hour later");
    assert.equal(islanderAt((k + 1) * SLOT + 3601, ctx).burn || 0, 0);
});

test("he catches rain only in a steady downpour, never in a storm", () => {
    const ctx = { lat: 31.78, lon: 35.22 };
    let caught = 0;
    for (let k = Math.floor(DAY / SLOT); k < Math.floor((DAY + 20 * 86400) / SLOT); k++) {
        const p = plan(k, ctx);
        if (!p.catchRain) continue;
        caught++;
        for (const s of [10, 45, 80]) {
            const w = weatherAt(k * SLOT + s);
            assert.ok(w.rain > 0.8 && w.storm < 0.05, `slot ${k}: rain ${w.rain}, storm ${w.storm}`);
        }
    }
    assert.ok(caught > 0, "never caught any rain in twenty days");
});

test("held up to catch the rain, the shell is in both his hands, clear above his hat", async () => {
    // The shell is drawn on the point between his hands: they must be close enough to hold it
    // from either side, and high enough that it does not rest on his head.
    const { poseFor, handPosition, BODY } = await import("../package/contents/ui/actors/animation.mjs");
    const ctx = Object.assign({ force: "catchRain" }, CTX), T = Math.ceil((DAY + 3 * 3600) / SLOT) * SLOT;
    let held = 0;
    for (let t = T; t < T + SLOT; t += 0.25) {
        const cur = islanderAt(t, ctx);
        if (!(cur.props && cur.props.shell && cur.props.shell.up)) continue;
        held++;
        const pose = poseFor(cur, "front", 1);
        const r = handPosition(pose, "front", "right"), l = handPosition(pose, "front", "left");
        const apart = Math.abs(r.x - l.x);
        assert.ok(apart > 14 && apart < 22, `+${(t - T).toFixed(2)}: hands ${apart.toFixed(1)} apart (${cur.clip})`);
        assert.ok(Math.max(r.y, l.y) < BODY.headY - 16, `+${(t - T).toFixed(2)}: hands down at ${Math.max(r.y, l.y).toFixed(1)} (${cur.clip})`);
    }
    assert.ok(held > 40, "never held the shell up");
});

test("pirates and the rescue: he hides (or goes) and comes back without teleporting; the pile is taken", async () => {
    const { campAt, visitorsAt } = await import("../package/contents/ui/actors/choreography.mjs");
    for (const force of ["pirates", "rescue"]) {
        const span = force === "rescue" ? Math.ceil((3 * 3600 + 660) / SLOT) * SLOT : 1440;
        const ctx = Object.assign({ force }, CTX), T = Math.ceil((DAY + 3 * 3600) / span) * span;
        let prev = islanderAt(T, ctx), sawCrew = false, sawShip = false;
        for (let t = T + 0.1; t < T + (force === "rescue" ? 3 * 3600 + 120 : 600); t += 0.1) {
            const cur = islanderAt(t, ctx), v = visitorsAt(t, ctx);
            sawCrew = sawCrew || v.crew.length > 0;
            sawShip = sawShip || v.ships.length > 0;
            const moved = Math.hypot(cur.u - prev.u, cur.v - prev.v);
            if (!cur.away && !prev.away) assert.ok(moved < 0.06, `${force}: jump of ${moved.toFixed(3)} at +${(t - T).toFixed(1)} (${prev.clip} -> ${cur.clip})`);
            const wet = (cur.sink || 0) > 0 || cur.clip === "swim";
            if (!cur.away) assert.ok(Math.abs(cur.u) <= (wet ? 1.4 : 0.95) && cur.v >= -0.95 && cur.v <= (wet ? 1.45 : 1.0), `${force}: off the island at +${(t - T).toFixed(1)}`);
            for (const c of v.crew) assert.ok(Math.abs(c.u) <= 0.95 && c.v >= -0.95 && c.v <= 1.1, `crew off the island at +${(t - T).toFixed(1)}`);
            prev = cur;
        }
        assert.ok(sawShip && (force === "rescue" || sawCrew), `${force}: no ship or crew`);
        if (force === "rescue") assert.ok(!islanderAt(T + 3 * 3600 + 110, ctx).away, "back home by the end");
    }
    // A real raid empties the pile: find one after he has been there a while.
    const ctx = Object.assign({ arrival: DAY - 40 * 86400 }, CTX);
    const { lastLoot } = await import("../package/contents/ui/actors/visitors.mjs");
    let t = DAY;
    while (lastLoot(t, ctx) === -Infinity && t < DAY + 30 * 86400) t += 3600;
    const loot = lastLoot(t, ctx);
    assert.ok(loot > -Infinity, "no raid in a month");
    assert.equal(campAt(loot + 1, ctx).pile, 0);
});

test("from the desktop: a notification's bottle and supplies play out and he gets back to his day", () => {
    for (const kind of ["mail", "crate"]) {
        for (const offset of [0, 1500, 3700]) {
            const T = DAY + 3 * 3600 + offset, ctx = Object.assign({ pokes: [{ t: T, kind }] }, CTX);
            let prev = islanderAt(T - 0.1, ctx), seen = new Set();
            for (let t = T; t < T + 80; t += 0.1) {
                const cur = islanderAt(t, ctx);
                const moved = Math.hypot(cur.u - prev.u, cur.v - prev.v);
                assert.ok(moved < 0.06, `${kind} +${offset}: jump of ${moved.toFixed(3)} at +${(t - T).toFixed(1)} (${prev.clip} -> ${cur.clip})`);
                if (cur.props && cur.props.bottle) seen.add("mail");
                if (cur.props && cur.props.drop) seen.add("crate");
                if (cur.bubble && cur.bubble.icon === "heart") seen.add("heart");
                prev = cur;
            }
            assert.ok(seen.has(kind) || seen.has("heart"), `${kind} +${offset}: nothing happened (${[...seen]})`);
        }
    }
});

test("a few things best not described here (docs/SPOILERS.md) keep him on the island without jumps", () => {
    const T = Math.ceil((DAY + 5 * 3600) / 1440) * 1440;
    const cases = [
        ["delivery", Object.assign({ force: "pizza", arrival: DAY - 40 * 86400 }, CTX), T, 160],
    ];
    for (const [name, ctx, from, length] of cases) {
        let prev = islanderAt(from - 0.1, ctx), boxed = false;
        for (let t = from; t < from + length; t += 0.1) {
            const cur = islanderAt(t, ctx);
            assert.ok(Math.hypot(cur.u - prev.u, cur.v - prev.v) < 0.06, `${name}: jump at +${(t - from).toFixed(1)} (${prev.clip} -> ${cur.clip})`);
            const wet = (cur.sink || 0) > 0 || cur.clip === "swim";
            assert.ok(Math.abs(cur.u) <= (wet ? 1.4 : 0.95) && cur.v <= (wet ? 1.45 : 1.0), `${name}: off the island`);
            if (cur.props && cur.props.held === "pizza") boxed = true;
            prev = cur;
        }
        assert.ok(boxed, `${name}: it didn't happen`);
    }
});
