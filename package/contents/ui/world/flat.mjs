// Hand-picked palettes for the look, one per light situation, keyed by the sun's elevation.
// Curated colours, not computed gradients: restraint is what reads as designed. The extremes
// stay dark and calm where panels sit (sky top, near sea).

import { interpolatePalette } from "./sky.mjs";

export const FLAT_KEYS = ["skyTop", "skyMid", "skyBottom", "sun", "halo", "cloudLit", "cloudShade",
    "seaFar", "seaMid", "seaNear", "waveLine", "lagoon", "foam", "sandLit", "sandShade", "sandWet",
    "rock", "leaf", "leafDark", "trunk", "trunkDark", "star"];

export const FLAT_FRAMES = [
    { elevation: -18, skyTop: "#070d24", skyMid: "#0e1c3d", skyBottom: "#1b3358", sun: "#ff8a5c", halo: "#9fb8e8",
      cloudLit: "#3b4d73", cloudShade: "#18233f", seaFar: "#1f3a5c", seaMid: "#10264a", seaNear: "#081631",
      waveLine: "#6f8fbf", lagoon: "#173f5c", foam: "#8fb3d9", sandLit: "#4b5875", sandShade: "#2c3550",
      sandWet: "#222a44", rock: "#161c30", leaf: "#13283a", leafDark: "#0b1828", trunk: "#1f2233",
      trunkDark: "#141624", star: "#fdf7e3" },
    { elevation: -6, skyTop: "#1d2459", skyMid: "#4b3a7d", skyBottom: "#b0607a", sun: "#ff8a5c", halo: "#ff9c7a",
      cloudLit: "#c27b94", cloudShade: "#3f3566", seaFar: "#8d5f86", seaMid: "#3b3d74", seaNear: "#1b2350",
      waveLine: "#c592b0", lagoon: "#44598c", foam: "#c9b6d6", sandLit: "#a77a83", sandShade: "#6e5170",
      sandWet: "#574362", rock: "#2e2a45", leaf: "#22394a", leafDark: "#172538", trunk: "#3e3045",
      trunkDark: "#2a2033", star: "#fff6e8" },
    { elevation: 0, skyTop: "#3b3f8f", skyMid: "#c0619a", skyBottom: "#ff9a5c", sun: "#ffb35c", halo: "#ffd2a0",
      cloudLit: "#ffb38a", cloudShade: "#8e5b8f", seaFar: "#ff9f6b", seaMid: "#8a5a96", seaNear: "#2f3f7d",
      waveLine: "#ffc79a", lagoon: "#9683b4", foam: "#ffe1c8", sandLit: "#f2a46f", sandShade: "#b8705a",
      sandWet: "#94594c", rock: "#4d4560", leaf: "#3c6b4f", leafDark: "#23434a", trunk: "#7a4a3c",
      trunkDark: "#4b2e33", star: "#fff3e0" },
    { elevation: 8, skyTop: "#3466c7", skyMid: "#8fb6e6", skyBottom: "#ffd9a0", sun: "#ffd77a", halo: "#fff0c0",
      cloudLit: "#fff1d6", cloudShade: "#e9b9a3", seaFar: "#e8c9a2", seaMid: "#4f9fc4", seaNear: "#23649e",
      waveLine: "#fff1d6", lagoon: "#78cdc0", foam: "#fff7e6", sandLit: "#ffd28a", sandShade: "#e0a564",
      sandWet: "#c78b56", rock: "#6a6478", leaf: "#3fa45f", leafDark: "#23704a", trunk: "#a86f44",
      trunkDark: "#6e4730", star: "#ffffff" },
    { elevation: 25, skyTop: "#2d6bd6", skyMid: "#63aef0", skyBottom: "#b5e2f8", sun: "#fff2c9", halo: "#ffffff",
      cloudLit: "#ffffff", cloudShade: "#cadff3", seaFar: "#86d5e5", seaMid: "#31a5cc", seaNear: "#1b6aa8",
      waveLine: "#e9fbff", lagoon: "#66ebd6", foam: "#ffffff", sandLit: "#ffe0a0", sandShade: "#eebb75",
      sandWet: "#d6a36a", rock: "#6b7a8a", leaf: "#2fb36b", leafDark: "#1d7f55", trunk: "#b07a4a",
      trunkDark: "#7d5233", star: "#ffffff" },
    { elevation: 60, skyTop: "#2a6fdb", skyMid: "#5aa9f0", skyBottom: "#a8dcf7", sun: "#fff6d6", halo: "#ffffff",
      cloudLit: "#ffffff", cloudShade: "#cfe3f5", seaFar: "#7fd3e6", seaMid: "#2fa7cf", seaNear: "#1a6fae",
      waveLine: "#e9fbff", lagoon: "#6ff0dc", foam: "#ffffff", sandLit: "#ffe3a8", sandShade: "#f0c27f",
      sandWet: "#d9a66a", rock: "#6b7a8a", leaf: "#2fb36b", leafDark: "#1d7f55", trunk: "#b07a4a",
      trunkDark: "#7d5233", star: "#ffffff" },
];

export function flatPalette(elevation) {
    return interpolatePalette(FLAT_FRAMES, FLAT_KEYS, elevation);
}
