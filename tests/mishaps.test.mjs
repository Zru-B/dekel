// Guards the supplies' landings and the splash from the sea: a crate leaves a mark in the sand
// where it comes down, which a wave washes out within the hour; now and then it comes down on a
// sandcastle of his (which it flattens) or on his head; and a wave's splash wakes him from a
// nap on the sand, wet, and he settles down again, all without a jump.
import { test } from "node:test";
import assert from "node:assert/strict";
import { islanderAt, campAt, marksAt, MARK_WASHED, SLOT } from "../package/contents/ui/actors/choreography.mjs";

const DAY = Date.parse("2026-11-22T00:00:00+02:00") / 1000;
const CTX = { lat: 31.78, lon: 35.22, arrival: Date.parse("2026-10-31T10:00:00+02:00") / 1000, pace: 1.3, gagRate: 0.33, weather: false, seed: 0, me: 0,
              islands: [{ x: 0, unit: 1, gender: "man" }], calendar: { tz: 120, sets: {}, shabbat: false } };
const smooth = (ctx, from, to, label) => {
    let prev = islanderAt(from, ctx);
    for (let t = from + 0.1; t < to; t += 0.1) {
        const s = islanderAt(t, ctx);
        assert.ok(Math.hypot(s.u - prev.u, s.v - prev.v) < 0.06, `${label}: jump at +${(t - from).toFixed(1)} (${prev.clip} -> ${s.clip})`);
        prev = s;
    }
};

// One crate of each kind: asked for at moments through a day until all three have come up.
function crates() {
    const found = {};
    for (let t = DAY + 8 * 3600; t < DAY + 16.4 * 3600 && Object.keys(found).length < 3; t += 11) {
        const ctx = Object.assign({}, CTX, { pokes: [{ t, kind: "crate" }] });
        const marks = marksAt(t + 30, ctx);
        if (!marks.length) continue;
        const kind = islanderAt(t + 8.6, ctx).clip === "bonk" ? "head"
            : campAt(t + 30, ctx).castles.some(c => c.trodAt !== null && Math.abs(c.trodAt - marks[0].madeAt) < 1e-6) ? "castle" : "beside";
        if (!found[kind]) found[kind] = { t, ctx, mark: marks[0] };
    }
    return found;
}

test("a crate leaves a mark where it lands, and a wave washes it out within the hour", () => {
    const found = crates();
    assert.deepEqual(Object.keys(found).sort(), ["beside", "castle", "head"]);
    for (const [kind, { t, ctx, mark }] of Object.entries(found)) {
        const drop = islanderAt(mark.madeAt + 0.3, ctx).props.drop;
        assert.ok(drop && drop.f >= 1 && Math.abs(drop.at.u - mark.at.u) < 1e-9 && Math.abs(drop.at.v - mark.at.v) < 1e-9, `${kind}: where the crate lies`);
        assert.ok(mark.madeAt > t && mark.madeAt < t + 20 && mark.washAt >= mark.madeAt + 300 && mark.gone <= t + 3600, `${kind}: its times`);
        assert.equal(marksAt(mark.madeAt - 30, ctx).filter(m => m.madeAt <= mark.madeAt - 30).length, 0);
        assert.equal(marksAt(mark.washAt - 1, ctx).length, 1, `${kind}: still there before the wave`);
        assert.equal(marksAt(mark.gone + SLOT, ctx).length, 0, `${kind}: gone after it`);
        if (mark.wave) assert.equal(mark.gone, mark.washAt + MARK_WASHED);
        assert.deepEqual(campAt(mark.madeAt + 1, ctx).marks, marksAt(mark.madeAt + 1, ctx));
        smooth(ctx, t - 2, t + 85, kind);
    }
});

test("on his castle it flattens it; on his head it knocks him silly and tumbles off", () => {
    const { castle, head } = crates();
    const before = campAt(castle.t - 1, Object.assign({}, CTX, { pokes: [] })).castles;
    const stood = before.find(c => c.at.u === castle.mark.at.u && c.at.v === castle.mark.at.v);
    assert.ok(stood && stood.trodAt === null, "a castle stood there");
    const after = campAt(castle.mark.madeAt + 1, castle.ctx).castles.find(c => c.at.u === castle.mark.at.u && c.at.v === castle.mark.at.v);
    assert.equal(after.trodAt, castle.mark.madeAt);
    const hit = islanderAt(head.t + 8.6, head.ctx);
    assert.equal(hit.clip, "bonk");
    assert.equal(hit.bubble.icon, "stars");
    assert.ok(hit.props.drop.f < 1, "the crate is tumbling off him");
    assert.equal(islanderAt(head.t + 9.5, head.ctx).props.drop.f, 1);
});

test("a splash from the sea wakes him from a nap, wet, and he settles again", () => {
    for (const force of ["siesta", "sunbathe"]) {
        const ctx = Object.assign({}, CTX, { force });
        let hits = 0;
        for (let t = DAY + 9 * 3600; t < DAY + 15 * 3600; t += 0.5) {
            const s = islanderAt(t, ctx);
            if (!(s.props && s.props.spray) || s.soaked) continue;
            hits++;
            assert.equal(s.clip, "sleep", "it flies while he sleeps");
            const land = t + (1 - s.props.spray.f) * 1.3 + 0.05;
            const woken = islanderAt(land + 0.2, ctx);
            assert.ok(woken.soaked && woken.bubble.icon === "exclaim" && woken.props.spray.burst >= 0, `${force}: woken`);
            assert.equal(islanderAt(land + 2.5, ctx).clip, "fist");
            assert.ok(!islanderAt(land + 14, ctx).soaked);
            if (force === "siesta") assert.ok(["sleep", "crouch", "celebrate", "idle", "walk"].includes(islanderAt(land + 12.5, ctx).clip));
            smooth(ctx, t - 3, land + 16, force);
            t = land + 20;
        }
        assert.ok(hits >= 3, `${force}: ${hits} splashes in six hours of it`);
    }
    // (None while he sleeps indoors.)
    const night = Object.assign({}, CTX);
    for (let t = DAY + 23.5 * 3600; t < DAY + 28 * 3600; t += 7) assert.ok(!(islanderAt(t, night).props || {}).spray);
});
