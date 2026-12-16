// Guards what makes his life harder (actors/woes.mjs and where it hooks in): his hat taken
// by a gull and fetched from the palm, or cast out to sea on his own hook; his fish taken by a
// gull, or swapped for a shell by the crab; a crab where he sits; a rain cloud of his own; a
// roof that drips; seaweed underfoot; his own beard underfoot; a coconut that had turned; and
// a whale that puts his signal fire out. Each plays through without a jump, and leaves him
// where his day expects him.
import { test } from "node:test";
import assert from "node:assert/strict";
import { islanderAt, campAt, plan, slotAt, timeOf, SLOT, PACE, UNMOVED } from "../package/contents/ui/actors/choreography.mjs";
import * as Woes from "../package/contents/ui/actors/woes.mjs";
import * as Privy from "../package/contents/ui/actors/privy.mjs";
import { swapped, cook } from "../package/contents/ui/actors/pastimes.mjs";
import { signalFire } from "../package/contents/ui/actors/rescue.mjs";
import * as Stats from "../package/contents/ui/actors/stats.mjs";
import { weatherAt } from "../package/contents/ui/world/weather.mjs";

const at = iso => Date.parse(iso) / 1000;
const ARRIVAL = at("2026-10-10T10:00:00+02:00"), DAY = 86400, START = at("2026-11-20T00:00:00+02:00");
const ctxOf = (extra = {}) => Object.assign({ lat: 31.78, lon: 35.22, arrival: ARRIVAL, pace: PACE, gagRate: 0.33, weather: false,
    islands: [{ x: 960, unit: 400, gender: "man" }], me: 0, seed: 0,
    calendar: { tz: 120, sets: { jewish: true, israeli: true, christian: true, secular: true }, shabbat: true }, world: { left: 0, width: 1920 } }, extra);
// The slots of `days` days from START whose plan passes `pick`.
function slots(ctx, days, pick) {
    const out = [];
    for (let k = slotAt(START, ctx); k < slotAt(START + days * DAY, ctx); k++) if (pick(plan(k, ctx), k)) out.push(k);
    return out;
}
// No jumps through a slot and the one after it; returns his states through the slot.
function through(ctx, k) {
    const states = [];
    let prev = null;
    for (let t = timeOf(k, ctx); t < timeOf(k + 2, ctx); t += 0.1) {
        const s = islanderAt(t, ctx);
        // (At a run he covers 0.065 in a tenth of a second at his fastest.)
        if (prev) assert.ok(Math.hypot(s.u - prev.u, s.v - prev.v) < 0.075, `jump at +${(t - timeOf(k, ctx)).toFixed(1)} s (${prev.clip} -> ${s.clip})`);
        if (s.clip !== "swim" && !(s.sink > 0)) assert.ok(Math.abs(s.u) <= 0.95 && s.v >= -0.95, `on the island (${s.u.toFixed(2)}, ${s.v.toFixed(2)}, ${s.clip})`);
        if (t < timeOf(k + 1, ctx)) states.push(s);
        prev = s;
    }
    return states;
}

test("a gull takes his hat to the top of the palm; he is bareheaded until he climbs for it", () => {
    const ctx = ctxOf(), thefts = slots(ctx, 30, p => p.kind === "hatThief"), fetches = slots(ctx, 31, p => p.kind === "hatFetch");
    assert.ok(thefts.length >= 6 && thefts.length <= 30, `${thefts.length} thefts in 30 days`);
    assert.ok(UNMOVED.includes("hatThief") && UNMOVED.includes("hatFetch"));
    let pairs = 0;
    for (const S of thefts) {
        const F = fetches.find(k => k > S);
        if (F === undefined) continue;
        pairs++;
        assert.ok(F - S >= 6, "not at once");
        assert.ok(!thefts.some(k => k > S && k < F), "no second theft while it is up there");
        const taking = through(ctx, S);
        assert.ok(taking.some(s => s.props.thief && s.props.thief.carry === "hat"), "the gull has it");
        assert.ok(!taking[5].bareheaded && taking[taking.length - 1].bareheaded && taking[taking.length - 1].props.hatUp, "on his head, then in the palm");
        // In between, whatever he is doing, his head is bare and the hat is up the palm.
        for (let k = S + 1; k < F; k += Math.max(1, Math.floor((F - S) / 7))) {
            assert.equal(islanderAt(timeOf(k + 0.5, ctx), ctx).bareheaded, true, `slot ${k - S} after`);
            assert.equal(campAt(timeOf(k + 0.5, ctx), ctx).hatUp, true);
        }
        const fetching = through(ctx, F);
        assert.ok(fetching.some(s => s.climb > 0.7), "up the palm");
        assert.ok(!fetching[fetching.length - 1].bareheaded && !fetching[fetching.length - 1].props.hatUp, "and it is back on his head");
        assert.ok(!islanderAt(timeOf(F + 1.5, ctx), ctx).bareheaded && !campAt(timeOf(F + 1.5, ctx), ctx).hatUp);
    }
    assert.ok(pairs >= 5);
});

test("fishing: now and then the cast takes his hat, or a gull his fish", () => {
    const ctx = ctxOf({ force: "fishing:0.7" }), fishing = slots(ctx, 1, (p, k) => p.kind === "fishing");
    const hooked = fishing.filter(k => Woes.hooksHat(plan(k, ctx), false)), robbed = fishing.filter(k => !Woes.hooksHat(plan(k, ctx), false) && Woes.gullTakes(plan(k, ctx)));
    assert.ok(hooked.length > 5 && hooked.length < fishing.length * 0.25, `${hooked.length} of ${fishing.length} casts hook his hat`);
    assert.ok(robbed.length > fishing.length * 0.12 && robbed.length < fishing.length * 0.5, `${robbed.length} catches go to a gull`);
    const cast = through(ctx, hooked[0]);
    assert.ok(cast.some(s => s.bareheaded && s.props.hat && s.props.hat.afloat), "his hat out on the water");
    assert.ok(cast.some(s => s.props.held === "hat") && !cast[cast.length - 1].bareheaded, "fished out and back on his head");
    assert.ok(!cast.some(s => s.props.held === "fish" || s.props.held === "bigFish"), "and no fish that time");
    const theft = through(ctx, robbed[0]);
    assert.ok(theft.some(s => s.props.thief && s.props.thief.carry === "fish"), "the gull has his fish");
    assert.ok(theft.some(s => s.clip === "fist") && !theft[theft.length - 1].props.held, "and he has nothing but a grievance");
    // A cast that only hooked his hat is not a catch in his story.
    const p = plan(hooked[0], ctx), c = Stats.tally(Stats.fresh(), hooked[0], hooked[0] + 1, ctx);
    assert.equal(c.fish + c.boots + c.sharkBites, 0);
    assert.ok(Woes.hooksHat(Object.assign({}, p, { plainHat: false }), false) === false, "not on a day he wears a holiday hat");
});

test("cooking: sometimes the crab has the fish and leaves him a shell", () => {
    const tried = [];
    for (let k = 1; k < 400; k++) tried.push({ k: k * 1.37, roll: 0.9, spot: { u: 0.2, v: 0.5 } });
    const taken = tried.filter(swapped);
    assert.ok(taken.length > 100 && taken.length < 250, `${taken.length} of ${tried.length} well-cooked fish`);
    assert.ok(!swapped({ k: taken[0].k, roll: 0.2 }), "a burnt one it leaves him");
    let fish = 0, shell = 0, crab = 0, prev = null;
    for (let t = 20; t < 60; t += 0.1) {
        const s = cook(taken[0], t), d = s.props.dish;
        if (prev) assert.ok(Math.hypot(s.u - prev.u, s.v - prev.v) < 0.03);
        if (d && d.kind === "roastFish") fish++;
        if (d && d.kind === "shell") shell++;
        if (s.props.crab && s.props.crab.carry) crab++;
        assert.ok(s.props.held !== "roastFish", "he never gets to eat it");
        prev = s;
    }
    assert.ok(fish > 10 && shell > 10 && crab > 5, "set down, carried off, a shell in its place");
});

test("idling: now and then what he sits down on is a crab", () => {
    const ctx = ctxOf({ gagRate: 0 });
    let nipped = 0, sat = 0;
    for (const k of slots(ctx, 3, p => p.kind === "idle" && !p.trip)) {
        let on = false, sits = false;
        for (let t = timeOf(k, ctx); t < timeOf(k + 1, ctx); t += 1) { const s = islanderAt(t, ctx); on = on || !!s.props.crabOn; sits = sits || s.clip === "sit"; }
        if (on) {
            nipped++;
            const states = through(ctx, k), p = plan(k, ctx);
            assert.ok(states.some(s => s.props.crabOn && s.clip === "walk"), "running about with it");
            assert.ok(states.some(s => s.props.crab && !s.props.crabOn), "and it lets go");
            // (Unless a ship or a plane then calls him away, he is back on his spot.)
            const after = states.slice(states.findIndex(s => s.props.crab && !s.props.crabOn));
            assert.ok(after.some(s => s.clip === "idle" && Math.hypot(s.u - p.spot.u, s.v - p.spot.v) < 1e-6), "back where he was");
        } else if (sits) sat++;
    }
    assert.ok(nipped >= 2 && nipped < sat * 0.15, `${nipped} crabs in ${sat + nipped} sits`);
});

test("a rain cloud of his own: it comes after him wherever he goes, and he sits it out", () => {
    const ctx = ctxOf(), clouds = slots(ctx, 30, p => p.kind === "rainCloud");
    assert.ok(clouds.length >= 4 && clouds.length <= 30, `${clouds.length} in 30 days`);
    const states = through(ctx, clouds[0]), wet = states.filter(s => s.props.cloudlet && s.props.cloudlet.rain > 0.9);
    assert.ok(wet.length > 100);
    const us = states.map(s => s.u);
    assert.ok(Math.max(...us) - Math.min(...us) > 0.4, "he runs from it, one way and the other");
    // The cloud is never far behind: over where he stood a moment before.
    for (let i = 12; i < states.length; i++) {
        const c = states[i].props.cloudlet;
        if (c && c.rain > 0.9) assert.ok(Math.abs(c.at.u - states[i - 9].u) < 0.05 || Math.abs(c.at.u - states[i].u) < 0.42);
    }
    assert.ok(states.some(s => s.clip === "sit" && s.soaked && s.props.cloudlet), "sitting under it, soaked");
    assert.ok(!states[states.length - 1].props.cloudlet, "and it rains itself out");
    // Never on a day of real cloud, nor in fog (where its own little cloud could not be seen).
    const overcast = ctxOf({ weather: true });
    let clear = 0;
    for (const k of slots(overcast, 120, p => p.kind === "rainCloud")) {
        const w = weatherAt(timeOf(k + 0.5, overcast));
        assert.ok(w.cover < 0.35 && w.fog < 0.3, `a rain cloud of his own under cover ${w.cover.toFixed(2)}, fog ${w.fog.toFixed(2)}`);
        assert.ok(islanderAt(timeOf(k + 0.3, overcast), overcast).clip !== "sleep");
        clear++;
    }
    assert.ok(clear > 0);
});

test("a roof that drips: the drip finds his nose, he shuffles along, and it follows", () => {
    let on = 0, off = 0, prev = Woes.leak(0, 12);
    for (let t = 0.1; t < 90; t += 0.1) {
        const d = Woes.leak(t, 12);
        assert.ok(Math.abs(d.shift - prev.shift) < 1.5 && Math.abs(d.at - prev.at) < 1.5, "nothing jumps");
        assert.ok(d.shift >= -1e-9 && d.shift <= 12 + 1e-9, "within reach");
        if (d.on) on++; else off++;
        prev = d;
    }
    assert.ok(on > 150 && off > 300, `on his nose ${on / 10} s of 90, off it ${off / 10} s`);
    assert.ok(Woes.leak(1, 12).on && !Woes.leak(8, 12).on && Woes.leak(8, 12).shift > 11, "he has moved off it");
    assert.ok(Woes.leak(16, 12).on && Woes.leak(16, 12).at > 11, "and it has come after him");
});

test("beachcombing: wet seaweed, and he is on his back with a wave coming", () => {
    const ctx = ctxOf({ force: "comb" }), all = slots(ctx, 1, p => p.kind === "comb"), slipping = all.filter(k => Woes.slips(plan(k, ctx)));
    assert.ok(slipping.length > all.length * 0.1 && slipping.length < all.length * 0.35, `${slipping.length} of ${all.length}`);
    const states = through(ctx, slipping[0]);
    assert.ok(states.some(s => s.clip === "walk" && s.props.seaweed), "it lies there as he walks down to it");
    assert.ok(states.some(s => s.clip === "slip" && s.props.spray), "down, and the wave over him");
    assert.ok(states.some(s => s.props.held === "plank") && states[states.length - 1].props.dropped === "plank", "then on with what he came for");
    assert.ok(states.some(s => s.soaked));
});

test("a long beard gets under his feet (and only then, and only his)", () => {
    const old = ctxOf({ arrival: at("2026-10-16T10:00:00+02:00"), gagRate: 0 });
    const trips = slots(old, 2, p => p.kind === "idle" && p.trip);
    assert.ok(trips.length >= 3 && trips.length < 60, `${trips.length} in two days`);
    // (One of them that no ship or plane cuts short.)
    const flat = trips.map(k => ({ k, states: through(old, k) })).filter(x => x.states.some(s => s.clip === "tripped"));
    assert.ok(flat.length >= trips.length / 2, `${flat.length} of ${trips.length} go flat`);
    const states = flat[0].states, p = plan(flat[0].k, old);
    assert.ok(states.some(s => s.clip === "ponder"), "flat on his face, then a long look at it");
    assert.ok(states.slice(-60).some(s => s.clip === "idle" && Math.hypot(s.u - p.spot.u, s.v - p.spot.v) < 1e-6), "and back to where he was standing");
    const fresh = ctxOf({ arrival: at("2026-11-12T10:00:00+02:00"), gagRate: 0 });
    assert.equal(slots(fresh, 2, p => p.kind === "idle" && p.trip).length, 0, "not with a week's stubble");
    const hers = ctxOf({ arrival: at("2026-10-16T10:00:00+02:00"), gagRate: 0, islands: [{ x: 960, unit: 400, gender: "woman" }] });
    assert.equal(slots(hers, 2, p => p.kind === "idle" && p.trip).length, 0, "she has no beard");
});

test("a coconut that had turned: green, a dash for the privy, and two more before it passes", () => {
    const ctx = ctxOf(), bad = slots(ctx, 40, p => p.kind === "coconut" && p.bad);
    assert.ok(bad.length >= 3 && bad.length <= 40, `${bad.length} in 40 days`);
    const S = bad[0], states = through(ctx, S);
    assert.ok(states.some(s => s.clip === "drink") && states.some(s => s.queasy === 1 && s.clip === "walk"), "down it goes, and he runs");
    assert.ok(states.some(s => s.private && s.queasy === 1), "to the privy");
    assert.deepEqual({ u: states[states.length - 1].u, v: states[states.length - 1].v }, Privy.endSpot(plan(S, ctx)));
    let runs = 0;
    for (const k of [S + 4, S + 9]) {
        const p = plan(k, ctx);
        if (p.kind !== "privy") continue;
        runs++;
        assert.ok(p.urgent);
        through(ctx, k);
        assert.ok(islanderAt(timeOf(k, ctx) + 1.5, ctx).queasy > 0.5, "still green");
    }
    assert.ok(runs >= 1);
    assert.equal(islanderAt(timeOf(S + 14, ctx), ctx).queasy || 0, 0, "and it passes");
    assert.equal(Stats.tally(Stats.fresh(), S, S + 1, ctx).coconuts, 0, "not one worth drinking");
});

test("the signal fire: some days a whale comes up beside the island and blows it out", () => {
    const p = { spot: { u: 0.4, v: 0.58 }, roll: 0.4, k: 3 };
    let whale = 0, spray = 0, prev = null;
    for (let t = 0; t < 60; t += 0.1) {
        const s = signalFire(p, t);
        if (prev) assert.ok(Math.hypot(s.u - prev.u, s.v - prev.v) < 0.03);
        if (s.props.whale) { whale++; assert.ok(s.props.whale.near && Math.abs(s.props.whale.u) > 1.2, "beside the island"); }
        if (s.props.spray) { spray++; assert.deepEqual(s.props.spray.to, s.props.beacon.at); }
        if (t > 30.5) assert.equal(s.props.beacon.flame, 0, "out");
        if (t > 20 && t < 28) assert.equal(s.props.beacon.flame, 1, "burning well until then");
        prev = s;
    }
    assert.ok(whale > 100 && spray > 15);
    assert.ok(signalFire(p, 31).soaked && signalFire(p, 45).clip === "sit");
    // The other days: no whale, and the fire burns.
    assert.ok(!signalFire({ spot: p.spot, roll: 0.1, k: 3 }, 30).props.whale && !signalFire({ spot: p.spot, roll: 0.8, k: 3 }, 30).props.whale);
    assert.equal(signalFire({ spot: p.spot, roll: 0.1, k: 3 }, 45).props.beacon.flame, 1);
});

// The bottle's journey starts in its slot whatever he does there, so nothing else may take that
// slot (a hat thief, a day's call of nature, a rain cloud), or a bottle sets off to sea that
// nobody has thrown. The moments below are ones where one of them could take it.
test("a bottle at sea is one he threw: the hat thief, nature and troubles leave its slot alone", async () => {
    const C = await import("../package/contents/ui/actors/choreography.mjs");
    const start = Date.parse("2026-03-01T00:00:00Z") / 1000;
    const islands = [{ x: 960, unit: 330, gender: "man" }, { x: 2880, unit: 330, gender: "woman" }];
    const cases = [[0, "2026-06-09T14:30:30Z"], [0, "2026-09-30T08:18:30Z"], [0, "2026-11-04T03:35:00Z"], [0, "2026-11-17T11:38:00Z"],
                   [1, "2026-08-06T04:41:56Z"], [1, "2026-09-15T08:59:56Z"]];
    for (const [me, when] of cases) {
        const ctx = { lat: 31.78, lon: 35.22, gagRate: 0.33, weather: true, arrival: start - 30 * 86400, pace: C.PACE, islands: islands.slice(0, me + 1),
            me, seed: me, romance: false, calendar: { tz: 120, sets: { jewish: true, israeli: true, christian: true, secular: true }, shabbat: true },
            force: "", pokes: [], music: false, lowBattery: false, fog: 0, sky: 0, world: { left: 0, width: 1920 * (me + 1) } };
        const t = Date.parse(when) / 1000, sea = s => C.bottlesAt(s, ctx).filter(b => b.phase === "sea" && !b.kind).length;
        if (sea(t + 0.5) > sea(t - 0.5)) assert.equal(C.plan(C.slotAt(t - 30, ctx), ctx).kind, "bottle", `island ${me} at ${when}`);
    }
});
