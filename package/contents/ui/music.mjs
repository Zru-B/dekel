// Whether something a media player says it is playing is music to dance to. A song names its
// artist or has a length; a web page that merely holds a sound channel open has neither.
export function isTune(artist, length) {
    return String(artist || "").trim() !== "" || Number(length) > 0;
}
