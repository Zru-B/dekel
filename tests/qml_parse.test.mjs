// Guards against a QML file that doesn't parse: the renders and the other tests never load
// main.qml or config.qml, so a stray brace there would only show on the desktop (where the
// wallpaper then fails to load at all). Uses Qt's qmlformat as the parser, when installed.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readdirSync, statSync, existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const QMLFORMAT = ["/usr/lib/qt6/bin/qmlformat", "/usr/bin/qmlformat6", "/usr/bin/qmlformat"].find(existsSync);

function qmlFiles(dir) {
    return readdirSync(dir).flatMap(name => {
        const path = join(dir, name);
        return statSync(path).isDirectory() ? qmlFiles(path) : (name.endsWith(".qml") ? [path] : []);
    });
}

test("every QML file in the package parses", { skip: !QMLFORMAT && "qmlformat not installed" }, () => {
    const files = qmlFiles(new URL("../package", import.meta.url).pathname);
    assert.ok(files.length > 20);
    for (const file of files) {
        try {
            execFileSync(QMLFORMAT, [file], { stdio: ["ignore", "ignore", "pipe"] });
        } catch (e) {
            assert.fail(`${file} does not parse:\n${(e.stderr || "").toString().slice(0, 400)}`);
        }
    }
});

// Item's own properties are FINAL: a component that declares one of its own (say `property
// real top`, which is an anchor line) fails to load, and so does every look that uses it.
// qmlformat parses such a file happily, so it is checked for here.
const FINAL = ["x", "y", "z", "width", "height", "top", "bottom", "left", "right", "horizontalCenter", "verticalCenter",
               "baseline", "parent", "data", "children", "resources", "visible", "enabled", "opacity", "clip", "scale",
               "rotation", "state", "states", "transitions", "anchors", "focus", "activeFocus", "smooth", "antialiasing",
               "implicitWidth", "implicitHeight", "layer", "transform", "transformOrigin", "baselineOffset",
               "childrenRect", "visibleChildren", "containmentMask"];

test("no QML file declares a property Item already has", () => {
    const files = qmlFiles(new URL("../package", import.meta.url).pathname);
    const clashes = [];
    for (const file of files) {
        const lines = readFileSync(file, "utf8").split("\n");
        lines.forEach((line, i) => {
            const m = line.match(/^\s*(?:readonly\s+|required\s+|default\s+)*property\s+[\w.<>]+\s+(\w+)/);
            if (m && FINAL.includes(m[1])) clashes.push(`${file}:${i + 1} ${m[1]}`);
        });
    }
    assert.deepEqual(clashes, []);
});
