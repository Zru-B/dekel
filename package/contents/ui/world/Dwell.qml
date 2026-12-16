import QtQml

// Notices the mouse lingering: `inside` is whether it is over the thing, `clock` the time;
// after `need` seconds inside, `firedAt` becomes the moment (once per visit; moving off and
// back in again re-arms it). Several little surprises hang off these (docs/SPOILERS.md).
QtObject {
    property bool inside: false
    property real clock: 0
    property real need: 1.5
    property real since: -1
    property real firedAt: -1e9
    property bool armed: true

    onInsideChanged: {
        since = inside ? clock : -1
        armed = true
    }
    onClockChanged: {
        // A clock that jumps back (a preview's time slider, the system clock set back) starts the
        // wait again, and forgets a firing that is now in the future: the looks show a surprise
        // while `clock - firedAt` is small, and that would hold it on until the clock caught up.
        if (inside && (since < 0 || clock < since))
            since = clock
        if (clock < firedAt)
            firedAt = -1e9
        if (inside && armed && since >= 0 && clock - since >= need) {
            armed = false
            firedAt = clock
        }
    }
}
