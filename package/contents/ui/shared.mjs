// Every screen's wallpaper runs in the same QML engine, so they share this module: a screen
// that changes the shared state (a poke from the desktop menu) can tell the others at once,
// instead of their finding out at their next poll.

const listeners = new Set();

export function listen(callback) {
    listeners.add(callback);
    return () => listeners.delete(callback);
}

export function ping(except) {
    for (const callback of [...listeners])
        if (callback !== except)
            try { callback(); } catch (e) { listeners.delete(callback); }
}
