// Guards the screens' shared store: the wallpaper makes its tables as they are, so every
// statement it and its settings page run must name only columns those tables have, and fill
// every column of a row it inserts whole. One that doesn't fails on every screen, and the
// shared state with it, with no error but in the journal.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const UI = new URL("../package/contents/ui/", import.meta.url).pathname;
const statements = ["main.qml", "config.qml"].flatMap(f =>
    [...readFileSync(UI + f, "utf8").matchAll(/executeSql\("([^"]+)"/g)].map(m => ({ f, sql: m[1] })));

const tables = {};
for (const { sql } of statements) {
    const made = sql.match(/^CREATE TABLE IF NOT EXISTS (\w+) \((.*)\)$/);
    if (made) tables[made[1]] = made[2].split(",").map(c => c.trim().split(/\s+/)[0]);
}

const WORDS = new Set(["SELECT", "FROM", "WHERE", "AND", "OR", "INSERT", "REPLACE", "INTO", "VALUES",
    "UPDATE", "SET", "DELETE", "ORDER", "BY", "COUNT", "AS", "n"]);

test("every statement names only columns of the tables the wallpaper makes", () => {
    assert.deepEqual(Object.keys(tables).sort(), ["desk", "islands", "places", "state"]);
    const used = statements.filter(s => !s.sql.startsWith("CREATE"));
    assert.ok(used.length > 10);
    for (const { f, sql } of used) {
        const table = sql.match(/\b(?:FROM|INTO|UPDATE) (\w+)/)[1];
        assert.ok(tables[table], `${f}: ${sql}: no table ${table}`);
        const names = sql.replace(/'[^']*'/g, "").match(/[A-Za-z_]\w*/g).filter(w => !WORDS.has(w) && w !== table);
        for (const name of names) assert.ok(tables[table].includes(name), `${f}: ${sql}: ${table} has no ${name}`);
        const whole = sql.match(/INTO \w+ VALUES \(([^)]*)\)/);
        if (whole) assert.equal(whole[1].split(",").length, tables[table].length, `${f}: ${sql}`);
    }
});
