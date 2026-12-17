// Guards the freeze when windows cover the desktop: Peek at Desktop hides the windows without
// minimizing them, so while the desktop is being shown they must not count, or the wallpaper
// stays frozen and blurred in plain sight.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const main = readFileSync(new URL("../package/contents/ui/main.qml", import.meta.url), "utf8");

test("windows don't cover the desktop while it is being shown", () => {
    assert.match(main, /^import org\.kde\.kwindowsystem$/m);
    assert.match(main, /readonly property bool covered: windowsCover && !KWindowSystem\.showingDesktop\b/);
    assert.doesNotMatch(main, /root\.covered = /, "covered is worked out in one place");
});
