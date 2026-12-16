// Guards the holiday decorations' own details.
import { test } from "node:test";
import assert from "node:assert/strict";
import { sukkah } from "../package/contents/ui/world/decor.mjs";

// Taken by a remainder on their places, the fruit's colours could come out red, gold, red, red.
test("the sukkah's hanging fruit is red and gold by turns", () => {
    assert.deepEqual(sukkah().parts.slice(-4).map(p => p.fill), ["flag", "straw", "flag", "straw"]);
});
