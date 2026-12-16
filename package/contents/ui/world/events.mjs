// Things that happen in the world on a schedule. Every schedule is a pure function of the
// clock (epoch seconds), so all monitors and the preview's time slider agree without talking.

import { hash } from "./shapes.mjs";

export const PLANE_SLOT = 1500;
export const PLANE_FLIGHT = 46;
export const PLANE_LEAD = 10;
export const PLANE_TAIL = 15;
// Now and then a plane drops a crate on a parachute; he goes to open it, so its event lasts
// longer.
export const DROP_TAIL = 30;
export const DROPS = ["coconut", "flipflop", "duck", "book"];

// The plane of slot k: about one per 25 minutes, at a random moment within its slot, flying
// left-to-right (dir 1) or right-to-left (dir -1) across the whole row of monitors.
export function planeOfSlot(k) {
    const start = k * PLANE_SLOT + 60 + hash(k * 1.37) * (PLANE_SLOT - PLANE_FLIGHT - 180);
    return {
        slot: k,
        start,
        end: start + PLANE_FLIGHT,
        dir: hash(k * 7.1) < 0.5 ? 1 : -1,
        altitude: 0.12 + 0.16 * hash(k * 3.3),
        drop: hash(k * 11.3 + 0.7) < 0.05 ? DROPS[Math.floor(hash(k * 13.9) * DROPS.length)] : null,
    };
}

function planeTail(p) { return p.drop ? PLANE_TAIL + DROP_TAIL : PLANE_TAIL; }

// The plane whose event window (it is about to arrive, is flying, or has just left) contains
// time t, or null.
export function planeAt(t) {
    const k = Math.floor(t / PLANE_SLOT);
    for (const slot of [k - 1, k, k + 1]) {
        const p = planeOfSlot(slot);
        if (t >= p.start - PLANE_LEAD && t <= p.end + planeTail(p)) return p;
    }
    return null;
}

export function nextPlane(t) {
    let k = Math.floor(t / PLANE_SLOT);
    for (;;) {
        const p = planeOfSlot(k++);
        if (p.start >= t) return p;
    }
}

// Where the plane is across the whole row of monitors (0 left edge, 1 right edge); it starts
// and ends just off-screen.
export function planeX(plane, t) {
    const f = (t - plane.start) / (plane.end - plane.start);
    return plane.dir > 0 ? -0.06 + 1.12 * f : 1.06 - 1.12 * f;
}

// The cruise ship: about every two and a half hours it sails slowly across the whole row of
// monitors, behind the island. Its passage is moved later until it doesn't overlap a plane's,
// so the islander never has to react to both at once.
export const SHIP_SLOT = 9000;
export const SHIP_DURATION = 150;
export const SHIP_LEAD = 10;
export const SHIP_TAIL = 15;

// Finding a clear passage scans the plane schedule, so slots are remembered: every frame asks
// for the current one.
const ships = new Map();

export function shipOfSlot(k) {
    let ship = ships.get(k);
    if (!ship) {
        if (ships.size > 16) ships.delete(ships.keys().next().value);
        ship = placeShip(k);
        ships.set(k, ship);
    }
    return ship;
}

function placeShip(k) {
    let start = k * SHIP_SLOT + 300 + hash(k * 2.71) * (SHIP_SLOT - SHIP_DURATION - 900);
    const clear = s => {
        for (let t = s - SHIP_LEAD - PLANE_TAIL - 10; t <= s + SHIP_DURATION + SHIP_TAIL + PLANE_LEAD + 10; t += 5)
            if (planeAt(t)) return false;
        return true;
    };
    while (!clear(start)) start += 60;
    return { slot: k, start, duration: SHIP_DURATION, end: start + SHIP_DURATION, dir: hash(k * 8.3) < 0.5 ? 1 : -1 };
}

export function shipAt(t) {
    const k = Math.floor(t / SHIP_SLOT);
    for (const slot of [k - 1, k]) {
        const s = shipOfSlot(slot);
        if (t >= s.start - SHIP_LEAD && t <= s.end + SHIP_TAIL) return s;
    }
    return null;
}

export function shipX(ship, t) {
    const f = (t - ship.start) / ship.duration;
    return ship.dir > 0 ? -0.08 + 1.16 * f : 1.08 - 1.16 * f;
}

// A freighter far out on the horizon: about every two hours (not every time) a small cargo
// ship creeps across the whole row of monitors, ten minutes end to end. He tries to get its
// attention in its first FREIGHTER_WAVE seconds, which never overlap a plane's or the cruise
// ship's visit.
export const FREIGHTER_SLOT = 7200;
export const FREIGHTER_CROSS = 600;
export const FREIGHTER_WAVE = 40;
export const FREIGHTER_TAIL = 15;

const freighters = new Map();

export function freighterOfSlot(k) {
    if (freighters.has(k)) return freighters.get(k);
    let f = null;
    if (hash(k * 5.37 + 0.2) < 0.75) {
        let start = k * FREIGHTER_SLOT + 200 + hash(k * 3.17) * (FREIGHTER_SLOT - FREIGHTER_CROSS - 600);
        const busy = s => {
            for (let t = s - 20; t <= s + FREIGHTER_WAVE + FREIGHTER_TAIL + 20; t += 5)
                if (planeAt(t) || shipAt(t)) return true;
            return false;
        };
        for (let guard = 0; guard < 60 && busy(start); guard++) start += 60;
        if (!busy(start)) f = { slot: k, start, end: start + FREIGHTER_CROSS, dir: hash(k * 9.4) < 0.5 ? 1 : -1 };
    }
    if (freighters.size > 16) freighters.delete(freighters.keys().next().value);
    freighters.set(k, f);
    return f;
}

// The freighter in sight at t (crossing the horizon), or null.
export function freighterAt(t) {
    const k = Math.floor(t / FREIGHTER_SLOT);
    for (const slot of [k - 1, k]) {
        const f = freighterOfSlot(slot);
        if (f && t >= f.start && t <= f.end) return f;
    }
    return null;
}

// The freighter whose waving window (just before it appears until he gives up) contains t.
export function freighterWaveAt(t) {
    const k = Math.floor(t / FREIGHTER_SLOT);
    for (const slot of [k - 1, k]) {
        const f = freighterOfSlot(slot);
        if (f && t >= f.start - 10 && t <= f.start + FREIGHTER_WAVE + FREIGHTER_TAIL) return f;
    }
    return null;
}

export function freighterX(f, t) {
    const x = (t - f.start) / FREIGHTER_CROSS;
    return f.dir > 0 ? -0.03 + 1.06 * x : 1.03 - 1.06 * x;
}
