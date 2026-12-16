// Keeping objects steady between frames. A QML property holding an object counts as changed
// whenever a new object is put in it, even an equal one, and every binding that reads it
// re-evaluates; the world's objects are worked out from the clock 30 times a second, and
// thousands of bindings read them. So each is handed on only when it has changed.
//
// `memo` is a plain object the caller keeps (one per QML object: `readonly property var memo:
// ({})`); `key` names the value within it.

// The value kept under `key` if `value` is the same (as JSON), else `value`, now kept.
export function keep(memo, key, value) {
    const json = JSON.stringify(value);
    const kept = memo[key];
    if (kept && kept.json === json)
        return kept.value;
    memo[key] = { json, value };
    return value;
}

// What `fresh(...args)` makes, the same object each time for the same arguments (joined as
// text): a Repeater given an identical list keeps its delegates. `made` is a Map the caller
// keeps, one per maker.
export function remembered(made, args, fresh) {
    const key = args.join("|");
    if (!made.has(key)) {
        if (made.size > 64) made.delete(made.keys().next().value);
        made.set(key, fresh(...args));
    }
    return made.get(key);
}
