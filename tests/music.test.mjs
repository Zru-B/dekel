// What counts as music on the computer: a song, not a page that only says it is playing.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { isTune } from "../package/contents/ui/music.mjs";

test("a song counts: it names an artist or has a length", () => {
    assert.ok(isTune("Some Band", 215000000));
    assert.ok(isTune("Some Band", 0), "a stream that names who plays");
    assert.ok(isTune("", 215000000), "a file with no tags");
});

test("a page that only holds a sound channel open doesn't", () => {
    assert.ok(!isTune("", 0));
    assert.ok(!isTune(undefined, undefined));
    assert.ok(!isTune("  ", -1));
});

test("the watcher asks it of every player that is playing", () => {
    const qml = readFileSync(new URL("../package/contents/ui/MusicWatcher.qml", import.meta.url), "utf8");
    assert.match(qml, /model: mpris/);
    assert.match(qml, /PlaybackStatus\.Playing && Music\.isTune\(model\.artist, model\.length\)/);
    assert.doesNotMatch(qml, /currentPlayer/);
});
