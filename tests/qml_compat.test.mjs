// Guards against JavaScript that Node accepts but Plasma's QML engine (V4) rejects: object
// spread makes a whole module "unavailable" and the wallpaper renders nothing.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

function files(dir) {
    return readdirSync(dir).flatMap(n => {
        const p = join(dir, n);
        return statSync(p).isDirectory() ? files(p) : (/\.(mjs|qml|js)$/.test(n) ? [p] : []);
    });
}

// The text with comments and strings blanked out, kept the same length line for line.
function code(text) {
    return text.replace(/\/\*[\s\S]*?\*\/|\/\/.*$|(["'`])(?:\\.|(?!\1)[^\\])*\1/gm, m => m.replace(/[^\n]/g, " "));
}

// The lines where `...` stands directly inside braces: an object spread or rest wherever it
// comes in the object (`{ kind: "x", ...a }` too), not only first.
function objectSpreads(text) {
    const s = code(text), lines = [];
    for (let i = s.indexOf("..."); i >= 0; i = s.indexOf("...", i + 3)) {
        let depth = 0, j = i - 1;
        for (; j >= 0; j--) {
            const c = s[j];
            if (c === ")" || c === "]" || c === "}") depth++;
            else if (c === "(" || c === "[" || c === "{") { if (depth === 0) break; depth--; }
        }
        if (j >= 0 && s[j] === "{") lines.push(s.slice(0, i).split("\n").length);
    }
    return lines;
}

test("no object spread in code QML loads", () => {
    const found = [];
    for (const f of files("package/contents/ui"))
        for (const line of objectSpreads(readFileSync(f, "utf8"))) found.push(`${f}:${line}`);
    assert.deepEqual(found, [], "object spread");
    // (The check itself: a spread anywhere in an object, but not an array's or a call's.)
    assert.deepEqual(objectSpreads('f({ kind: "x", ...a });\nconst b = [...c], d = g(...e);\n// { ...h }'), [1]);
});

// A WeakMap keyed on an object that came from QML (a `property var`'s) brings the engine down
// outright, a crash rather than an error, the first time it is asked for the key. Keep what is
// remembered in a Map, keyed on what the object says.
test("no weak collections in code QML loads", () => {
    for (const f of files("package/contents/ui")) {
        const code = readFileSync(f, "utf8").split("\n").filter(l => !/^\s*\/\//.test(l)).join("\n");
        assert.ok(!/\bWeak(Map|Set|Ref)\b/.test(code), `${f} uses a weak collection`);
    }
});

// V4 warns ("Variable X is used before its declaration") for a top-level const or let that
// code earlier in the module refers to, even from inside a function that only runs later.
// Declare module constants before anything that uses them.
// Every name a top-level `const` or `let` declares, with its line: all of `const A = 1, B = 2`,
// over as many lines as the declaration takes.
function moduleConstants(text) {
    const s = code(text), out = [];
    const start = /^(?:export\s+)?(?:const|let)\s+/gm;
    for (let m; (m = start.exec(s));) {
        let depth = 0, from = m.index + m[0].length;
        const piece = to => {
            const d = s.slice(from, to).match(/^\s*([A-Za-z_$][\w$]*)\s*=/);
            if (d) out.push({ name: d[1], line: s.slice(0, from + d.index + d[0].indexOf(d[1])).split("\n").length });
        };
        for (let i = from; i <= s.length; i++) {
            const c = s[i];
            if (c === "(" || c === "[" || c === "{") depth++;
            else if (c === ")" || c === "]" || c === "}") depth--;
            else if (depth === 0 && c === ",") { piece(i); from = i + 1; }
            // (A line break ends it, unless it comes straight after a comma.)
            else if (depth === 0 && (c === ";" || c === undefined || (c === "\n" && /\S/.test(s.slice(from, i))))) { piece(i); break; }
        }
    }
    return out;
}

function lateConstants(text) {
    const lines = code(text).split("\n"), late = [];
    for (const { name, line } of moduleConstants(text)) {
        const word = new RegExp(`\\b${name.replace(/\$/g, "\\$")}\\b`);
        const before = lines.slice(0, line - 1).findIndex(l => word.test(l));
        if (before >= 0) late.push(`${before + 1} uses ${name} (declared at ${line})`);
    }
    return late;
}

test("module constants are declared before code that uses them", () => {
    const late = [];
    for (const f of files("package/contents/ui").filter(f => f.endsWith(".mjs")))
        for (const l of lateConstants(readFileSync(f, "utf8"))) late.push(`${f}:${l}`);
    assert.deepEqual(late, []);
    // (The check itself: every name of a declaration counts, the second as much as the first.)
    assert.deepEqual(lateConstants("export function f() { return B + D; }\nconst A = 1, B = 2;\nlet C = [1,\n    2],\n    D = 3;"),
                     ["1 uses B (declared at 2)", "1 uses D (declared at 5)"]);
});

// An Item's own `left`, `top`, `right`, `bottom`, its two centres and its baseline (the lines its
// anchors hold on to) are final: a QML file that declares a property by one of those names does
// not load at all ("Cannot override FINAL property"), and whatever uses it draws nothing.
test("no QML file names a property of its own after one of an Item's anchor lines", () => {
    const found = [];
    for (const f of files("package/contents/ui").concat(files("tools")).filter(f => f.endsWith(".qml")))
        code(readFileSync(f, "utf8")).split("\n").forEach((line, i) => {
            if (/^\s*(?:readonly\s+|required\s+|default\s+)*property\s+[\w.<>]+\s+(left|top|right|bottom|horizontalCenter|verticalCenter|baseline)\b/.test(line))
                found.push(`${f}:${i + 1}`);
        });
    assert.deepEqual(found, []);
});
