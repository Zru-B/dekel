// The lighthouse's two beams at a moment (shaders/lampbeam.frag draws them): which way each
// points on the screen, how long it is drawn, and how bright; and the flash as one passes over
// us. They are the same for every pixel, so they are worked out here, once a frame, and given to
// the shader, which would otherwise work them out at every pixel of a layer wider than the
// screen.

// How far a beam reaches seen side-on, in h; how far off we are, in beam lengths (the shader's
// DIST, the same).
export const REACH = 0.82;
export const DIST = 2;

function smoothstep(a, b, x) {
    const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
}

// The haze's forward scattering (Henyey-Greenstein), relative to side-on: a beam coming towards
// us (`c` 1) is several times brighter than one going away (-1).
export function phase(c) {
    const g = 0.3, k = 1 + g * g;
    return Math.pow(k / (k - 2 * g * c), 1.5);
}

// How much of a beam pointing `near` towards us (-1 to 1) the layer on `side` draws: 1 the
// beams on our side of the lamp, -1 those beyond it; a beam passing across is shared.
export function share(near, side) {
    const front = smoothstep(-0.2, 0.2, near);
    return side > 0 ? front : 1 - front;
}

// One beam pointing `across` to the right and `near` towards us, the lamp standing `rise` (in
// h) above the horizon: [x, y, length, near], the way its centre line runs on the screen (a
// unit vector, y down), how long that line is before it is magnified by coming nearer, in h,
// and `near` again.
function line(across, near, rise) {
    const x = REACH * across, y = -rise * near / DIST, length = Math.max(Math.hypot(x, y), 1e-4);
    return [x / length, y / length, length, near];
}

// Both beams with one of them pointing `turn` radians round (0 to the right, a quarter turn on
// towards us), for the layer on `side`: { a, b } their lines; `gain` how bright each is drawn
// here ([a's, b's]: its scattering times this layer's share of it, 0 for none of it); `flash`
// how much of the flash there is, as a beam points straight at us (the front layer's alone).
export function beams(turn, rise, side) {
    const c = Math.cos(turn), s = Math.sin(turn);
    const off = Math.abs(Math.asin(Math.max(-1, Math.min(1, c))));
    return {
        a: line(c, s, rise), b: line(-c, -s, rise),
        gain: [phase(s) * share(s, side), phase(-s) * share(-s, side)],
        flash: side > 0 && Math.abs(s) >= 0.5 ? Math.exp(-off * off / 0.0081) : 0,
    };
}
