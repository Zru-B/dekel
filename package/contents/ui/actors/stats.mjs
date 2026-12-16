// His (or her) story so far, for the settings page: what they have been up to since arriving, counted
// from his plans (the same pure functions every screen runs) a stretch of slots at a time, so
// the page stays responsive however long he has been there. Each island's islander has his own
// (`ctx.me` and `ctx.seed` say whose); his slots are his own too (`slotAt`: the one a moment
// falls in).

import { plan, slotAt, SLOT, PACE } from "./choreography.mjs";
import { raidsBetween } from "./visitors.mjs";
import { hooksHat } from "./woes.mjs";

export function fresh() {
    return { slots: 0, sos: 0, bottles: 0, replies: 0, fires: 0, lookouts: 0, tunnels: 0, swims: 0, sharks: 0, dolphins: 0,
             boats: 0, fish: 0, boots: 0, sharkBites: 0, coconuts: 0, cooked: 0, burnt: 0, crabs: 0, chessWon: 0, chessLost: 0,
             hammockFalls: 0, sunburns: 0, castles: 0, swimsForFun: 0, junk: 0, raids: 0 };
}

// Adds slots [from, to) to `c`.
export function tally(c, from, to, ctx) {
    for (let k = from; k < to; k++) {
        const p = plan(k, ctx), r = p.roll;
        c.slots++;
        switch (p.kind) {
        case "sos": c.sos++; break;
        case "bottle": c.bottles++; break;
        case "bottleBack": if (p.journey && p.journey.note !== "own") c.replies++; break;
        case "signalFire": c.fires++; break;
        case "lookout": c.lookouts++; break;
        case "dig": c.tunnels++; break;
        case "swimFor": c.swims++; if (r < 0.65) c.sharks++; else c.dolphins++; break;
        case "launch": c.boats++; break;
        case "fishing":
            // (A cast that only hooked his own hat brought nothing in at all.)
            if (hooksHat(p, r < 0.12)) break;
            if (r < 0.12) c.sharkBites++;
            else if (r < 0.62) c.boots++;
            else c.fish++;
            break;
        case "spear": if (r < 0.5) c.fish++; else if (r >= 0.82) c.boots++; break;
        case "coconut": if (r >= 0.6) c.coconuts++; break;
        case "cook": c.cooked++; if (r < 0.65) c.burnt++; break;
        case "crab": c.crabs++; break;
        case "chess": if (r < 0.7) c.chessLost++; else c.chessWon++; break;
        case "hammock": if (r < 0.75) c.hammockFalls++; break;
        case "sunbathe": c.sunburns++; break;
        case "castle": c.castles++; break;
        case "swim": c.swimsForFun++; break;
        case "junk": c.junk++; break;
        }
    }
    return c;
}

// The pirates' visits between two moments.
export function raids(from, to, ctx) { return raidsBetween(from, to, ctx); }

// The settings page keeps its count in the wallpaper's store as it goes, so each opening counts
// only the time since (counting from his arrival every time would take 22 seconds of
// plasmashell's time for two months, two and a half minutes for a year). `kept` is that count
// as stored, or "": it carries on only if it was a count of this same story (`ctx`, which holds
// all a slot's plan hangs on) and stops between `first` and `last`; null starts afresh.
// (Counts made before an update to how his days are planned stay as they were counted then.)
export function keptCount(kept, ctx, first, last) {
    let k;
    try { k = JSON.parse(kept || "null"); } catch (e) { return null; }
    if (!k || k.of !== JSON.stringify(ctx) || !(k.next >= first && k.next <= last) || typeof k.counts !== "object" || !k.counts)
        return null;
    return { next: k.next, counts: Object.assign(fresh(), k.counts) };
}
export function keepCount(ctx, next, counts) { return JSON.stringify({ of: JSON.stringify(ctx), next, counts }); }

// His story for the settings page: `rescue`, all his tries at getting off the island, and
// `rare`, a row { n, text } for each rare moment that has happened (a bottle's answer, a swim
// cut short by a shark, a boat gone down, a pirate raid). The everyday ones (fish, coconuts,
// sandcastles) are no story.
export function storyHighlights(c) {
    const row = (n, one, many) => n > 0 ? { n, text: n === 1 ? one : many } : null;
    return {
        rescue: c.sos + c.bottles + c.fires + c.lookouts + c.tunnels + c.swims + c.boats,
        rare: [
            row(c.replies, "message in a bottle answered", "messages in bottles answered"),
            row(c.sharks, "swim for it, chased back by a shark", "swims for it, chased back by sharks"),
            row(c.boats, "boat built, and sunk", "boats built, and sunk"),
            row(c.raids, "pirate raid", "pirate raids"),
        ].filter(r => r),
    };
}

export { SLOT, PACE, slotAt };
