// Time-of-day colours, keyed by the sun's elevation in degrees.
//
// A layout rule lives in these values: the zenith and the deep sea stay dark and calm because a
// top panel and a dock sit on them, and the saturated colours (lagoon, sand, horizon glow) stay
// in the middle of the screen.

export const KEYFRAMES = [
    { elevation: -18, zenith: "#071a2b", skyHorizon: "#123e58", seaHorizon: "#0f3a4f", seaMid: "#0a2a3d", seaDeep: "#04121f",
      lagoon: "#12425a", sand: "#5d6b78", foam: "#2f7f8f", sun: "#ff6a3d", moon: "#e8ecf5" },
    { elevation: -6, zenith: "#14204f", skyHorizon: "#a05a7a", seaHorizon: "#4a4f7a", seaMid: "#2d3a66", seaDeep: "#0b1f3d",
      lagoon: "#44568a", sand: "#9c8a8f", foam: "#8fa8c8", sun: "#ff6a3d", moon: "#e8ecf5" },
    { elevation: 0, zenith: "#2a3c8f", skyHorizon: "#ff9a62", seaHorizon: "#d97c63", seaMid: "#7b4f86", seaDeep: "#143a66",
      lagoon: "#9277a8", sand: "#f0b27a", foam: "#ffd2a8", sun: "#ff7b45", moon: "#f2efe6" },
    { elevation: 8, zenith: "#2563c9", skyHorizon: "#ffd59e", seaHorizon: "#5fc2cf", seaMid: "#2f8fb8", seaDeep: "#0b4a7d",
      lagoon: "#6fcfc2", sand: "#f6d08c", foam: "#fff1cf", sun: "#ffd27a", moon: "#f5f3ee" },
    { elevation: 25, zenith: "#1747b8", skyHorizon: "#9fdcff", seaHorizon: "#2fc5d9", seaMid: "#1590c4", seaDeep: "#073f78",
      lagoon: "#52ead6", sand: "#f8e2a6", foam: "#ffffff", sun: "#fff6d8", moon: "#f5f3ee" },
    { elevation: 60, zenith: "#1a4fc4", skyHorizon: "#b4e6ff", seaHorizon: "#33cde0", seaMid: "#1897cc", seaDeep: "#08467f",
      lagoon: "#5ff0db", sand: "#fbe7b0", foam: "#ffffff", sun: "#fffbe8", moon: "#f5f3ee" },
];

export const COLOR_KEYS = ["zenith", "skyHorizon", "seaHorizon", "seaMid", "seaDeep", "lagoon", "sand", "foam", "sun", "moon"];

export const ACCENTS = { day: "#1fb5a8", dusk: "#f28c5a", night: "#1b6f78" };

function parse(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function format(rgb) {
    return "#" + rgb.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("");
}

// Interpolates a keyframe table (sorted by `elevation`) at the sun's elevation, clamping
// beyond its ends.
export function interpolatePalette(frames, keys, elevation) {
    let i = 0;
    while (i < frames.length - 2 && elevation > frames[i + 1].elevation) i++;
    const a = frames[i], b = frames[i + 1];
    const t = Math.max(0, Math.min(1, (elevation - a.elevation) / (b.elevation - a.elevation)));
    const out = {};
    for (const key of keys) {
        const ca = parse(a[key]), cb = parse(b[key]);
        out[key] = format(ca.map((v, k) => v + (cb[k] - v) * t));
    }
    return out;
}

export function skyPalette(elevation) {
    return interpolatePalette(KEYFRAMES, COLOR_KEYS, elevation);
}

function ramp(value, from, to) {
    return Math.max(0, Math.min(1, (value - from) / (to - from)));
}

// The same, easing in and out, as the shaders' own smoothstep does.
export function smoothstep(from, to, value) {
    const k = ramp(value, from, to);
    return k * k * (3 - 2 * k);
}

export function starAmount(sunElevation) {
    return 1 - ramp(sunElevation, -12, -4);
}

// Strength of the sun's reflection column on the water: strongest when the sun is low.
export function sunGlint(sunElevation) {
    if (sunElevation < -1) return 0;
    return sunElevation < 8 ? ramp(sunElevation, -1, 1) : 1 - ramp(sunElevation, 8, 45);
}

// Moonlight on the water: only at night, and stronger nearer full moon; it comes and goes as
// the moon rises and sets, as the sun's does.
export function moonGlint(moonElevation, sunElevation, phase) {
    return ramp(moonElevation, -1, 1) * (1 - ramp(sunElevation, -10, -4)) * (1 - Math.abs(phase - 0.5) * 2);
}

export function accentBand(sunElevation) {
    if (sunElevation > 6) return "day";
    return sunElevation > -6 ? "dusk" : "night";
}
