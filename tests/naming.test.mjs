// Guards the names Plasma finds things by. It finds a saved choice by its name: a name that
// differs between the three files, or changes from one version to the next, puts the choice back
// to its default without an error anywhere. The same goes for the package's id, which Plasma finds
// the whole wallpaper's settings by, and the database's name, which the islands' progress is
// kept under: a new one starts every island over from its first day.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const PACKAGE = new URL("../package/", import.meta.url).pathname;
const read = f => readFileSync(join(PACKAGE, f), "utf8");

test("the saved choice of a man or a woman has one name, and keeps it", () => {
    assert.match(read("contents/config/main.xml"), /<entry name="Islander" type="String">/);
    assert.match(read("contents/ui/config.qml"), /property string cfg_Islander\b/);
    assert.match(read("contents/ui/main.qml"), /configuration\.Islander\b/);
});

test("the wallpaper is Dekel, and its id and database go by its name", () => {
    const plugin = JSON.parse(read("metadata.json")).KPlugin;
    assert.equal(plugin.Name, "Dekel");
    assert.equal(plugin.Id, "dekel.wallpaper");
    for (const f of ["contents/ui/main.qml", "contents/ui/config.qml"]) {
        const names = [...read(f).matchAll(/openDatabaseSync\("([^"]+)"/g)].map(m => m[1]);
        assert.deepEqual(names, ["dekel.wallpaper"], f);
    }
});

// Plasma saves only what the schema names: a setting the page edits without an entry there is
// lost when the page closes, without an error anywhere.
test("every setting the page edits is one Plasma saves", () => {
    const schema = new Set([...read("contents/config/main.xml").matchAll(/<entry name="(\w+)"/g)].map(m => m[1]));
    const edited = [...read("contents/ui/config.qml").matchAll(/property \w+ cfg_(\w+)/g)].map(m => m[1]);
    assert.ok(edited.includes("Place") && edited.includes("AutoLocation"));
    for (const name of edited) assert.ok(schema.has(name), `cfg_${name} has no entry in main.xml`);
});
