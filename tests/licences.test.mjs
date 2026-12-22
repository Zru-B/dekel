// Guards the licences and credits the wallpaper has to carry wherever it goes. The package is
// what people get, so everything must be inside it; and some of it is other people's: a credit
// lost in a rewrite, or a tenth shader borrowing the same functions, breaks their terms with no
// error anywhere.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const ROOT = new URL("../", import.meta.url).pathname, PACKAGE = join(ROOT, "package");
const read = f => readFileSync(join(ROOT, f), "utf8");

test("the licence is the same everywhere, and its text is in the package", () => {
    assert.equal(JSON.parse(read("package/metadata.json")).KPlugin.License, "GPL-3.0-only");
    const gpl = read("package/LICENSES/GPL-3.0-only.txt");
    assert.match(gpl, /GNU GENERAL PUBLIC LICENSE\s+Version 3, 29 June 2007/);
    assert.match(gpl, /END OF TERMS AND CONDITIONS/);
    assert.equal(read("LICENSE"), gpl);
    assert.match(read("package/NOTICE.md"), /\*\*version 3 only\*\*/);
    for (const f of ["README.md", "package/NOTICE.md", "package/metadata.json"]) assert.doesNotMatch(read(f), /GPL-2|version 2|or[- ]later/i, f);
});

test("every licence the notice names is there", () => {
    const notice = read("package/NOTICE.md"), files = readdirSync(join(PACKAGE, "LICENSES")).sort();
    assert.deepEqual([...new Set([...notice.matchAll(/LICENSES\/([\w.-]+\.txt)/g)].map(m => m[1]))].sort(), files);
    assert.match(read("package/LICENSES/CC-BY-SA-4.0.txt"), /Attribution-ShareAlike 4\.0 International[\s\S]*Disclaimer of Warranties/);
    const mit = read("package/LICENSES/MIT.txt");
    assert.match(mit, /Copyright \(c\) 2014 David Hoskins/);
    assert.match(mit, /The above copyright notice and this permission notice shall be included/);
});

test("the stars say whose they are, under what licence and what was changed, and would again if made anew", () => {
    const stars = read("package/contents/ui/world/stars.mjs").split("\n").filter(l => l.startsWith("//"));
    const says = stars.join("\n");
    for (const part of [/SPDX-License-Identifier: CC-BY-SA-4\.0/, /David Nash/, /github\.com\/astronexus\/HYG-Database/, /Stellarium's team/, /github\.com\/Stellarium\/stellarium/,
                        /https:\/\/creativecommons\.org\/licenses\/by-sa\/4\.0\//, /no warranties/, /Changed from them:/])
        assert.match(says, part);
    const made = [...read("tools/gen-stars.py").matchAll(/^\s+"(\/\/ .*)\\n"$/gm)].map(m => m[1].replace(/\\"/g, '"'));
    assert.deepEqual(made, stars);
});

test("every shader with David Hoskins' functions credits them, and the notice lists it", () => {
    const dir = join(PACKAGE, "contents/ui/shaders"), notice = read("package/NOTICE.md");
    const section = notice.slice(notice.indexOf("## Hash without Sine"), notice.indexOf("## Time zones"));
    const using = readdirSync(dir).filter(f => /\.(frag|vert|glsl)$/.test(f) && /0?\.1031|33\.33/.test(readFileSync(join(dir, f), "utf8")));
    assert.ok(using.length > 0);
    // (Its page says MIT, checked by hand: the notice says so, and nothing else.)
    assert.match(section, /MIT licence[\s\S]*LICENSES\/MIT\.txt/);
    assert.doesNotMatch(section, /CC BY-SA|CC-BY-SA/);
    for (const f of using) {
        assert.match(readFileSync(join(dir, f), "utf8"), /"Hash without Sine" by David Hoskins \(NOTICE\.md\)/, f);
        assert.ok(section.includes("`" + f + "`"), `${f} is not in the notice`);
    }
    const listed = [...section.slice(0, section.indexOf("`lagoonrain.frag`")).matchAll(/`([\w]+\.(?:frag|vert|glsl))`/g)].map(m => m[1]);
    assert.deepEqual(listed.sort(), using.sort());
});

test("every file made from the tz database is in the notice", () => {
    const dir = join(PACKAGE, "contents/ui/calendar"), notice = read("package/NOTICE.md");
    const section = notice.slice(notice.indexOf("## Time zones"));
    const made = readdirSync(dir).filter(f => /from the tz database/.test(readFileSync(join(dir, f), "utf8").split("\n")[0]));
    assert.deepEqual(made.sort(), ["cities.mjs", "zones.mjs"]);
    for (const f of made) assert.ok(section.includes("`contents/ui/calendar/" + f + "`"), `${f} is not in the notice`);
    assert.match(section, /public domain/);
});
