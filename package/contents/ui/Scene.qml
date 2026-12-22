import QtQuick
import "calendar/sun.mjs" as Sun
import "world/events.mjs" as Events
import "world/weather.mjs" as Wx
import "world/screens.mjs" as Screens
import "actors/choreography.mjs" as Choreography
import "actors/social.mjs" as Social
import "world/wildlife.mjs" as Wildlife
import "world/oddities.mjs" as Oddities
import "calendar/holidays.mjs" as Holidays
import "world/steady.mjs" as Steady

// The world shared by every look, independent of Plasma so the preview can run it. The caller
// supplies the clock, location, pixel ratio and where this screen sits in the multi-monitor
// world; the look draws it, with the island named by `style` (world/islands.mjs).
//
// `dpr` must be the window's fractional ratio (Window.window.devicePixelRatio); on Wayland
// Screen.devicePixelRatio is the scale rounded up (2 at 150%).
Item {
    id: scene

    property real now: Date.now()
    // Epoch seconds, updated every frame; the islander and scheduled events follow it.
    property real clock: now / 1000
    // The same in whole seconds and whole minutes, for what changes no faster.
    readonly property real second: Math.floor(clock)
    readonly property real minute: Math.floor(clock / 60) * 60
    // What the world is worked out into is kept while it stays the same (world/steady.mjs): a
    // new object every frame, though an equal one, would set every binding that reads it
    // re-evaluating.
    readonly property var memo: ({})
    function steady(key, value) { return Steady.keep(memo, key, value) }
    property real animationTime: 0
    property real latitude: 0
    property real longitude: 0
    property real dpr: 1
    property bool live: true
    property bool showIsland: true
    property real worldLeft: 0
    property real worldWidth: width
    property real screenLeft: 0
    property string style: "flat"

    readonly property int physicalWidth: Math.round(width * dpr)
    readonly property int physicalHeight: Math.round(height * dpr)
    // The share of the screen's pixels across that the picture is painted with (world/
    // screens.mjs): below 1 on a big screen. Every large layer is sized by layerSize(), and the
    // caller keeps the whole picture in one more layer at the same scale (see main.qml), so it is
    // painted small throughout and scaled up only once.
    readonly property real drawScale: Screens.drawScale(physicalWidth, physicalHeight)
    // The texture size of a layer over an item `w` × `h` (logical pixels) at drawScale. (0 × 0,
    // the default, the item's own size in pixels, while drawScale is 1.)
    function layerSize(w, h) {
        return drawScale < 1 ? Qt.size(Math.max(1, Math.ceil(w * dpr * drawScale)), Math.max(1, Math.ceil(h * dpr * drawScale)))
                             : Qt.size(0, 0)
    }
    // The pixels such a layer has: asked for, or, by default, the item's size in whole logical
    // pixels times the window's pixel ratio. (For what must fall on its pixels exactly: Kept.)
    function layerPixels(w, h) {
        return drawScale < 1 ? layerSize(w, h) : Qt.size(Math.round(Math.ceil(w) * dpr), Math.round(Math.ceil(h) * dpr))
    }
    // The pixels the whole picture is painted with, for the layer it is kept in (`w` × `h` its
    // logical size).
    function pictureSize(w, h) {
        return Qt.size(Math.max(1, Math.round(w * dpr * drawScale)), Math.max(1, Math.round(h * dpr * drawScale)))
    }
    // A fixed time of day (the setting): the moment the sky stays at, in epoch seconds, or 0 to
    // follow the clock. The sun, moon and stars and his day and night follow `skyNow`; his
    // routine, the weather and passing ships keep to the clock.
    property real fixedSky: 0
    // The panels round this screen's edges, in logical pixels from each edge (main.qml); sky
    // things keep clear of them.
    property var insets: ({ top: 0, left: 0, bottom: 0, right: 0 })
    readonly property real skyNow: fixedSky > 0 ? fixedSky * 1000 : now
    readonly property var sun: Sun.sunPosition(skyNow, latitude, longitude)
    readonly property var moon: Sun.moonPosition(skyNow, latitude, longitude)
    readonly property real sunArc: Sun.arcX(sun.hourAngle, sun.declination, latitude)
    readonly property real moonArc: Sun.arcX(moon.hourAngle, moon.declination, latitude)
    // How often he does a gag rather than idle: the share of 90-second slots with one.
    property real gagRate: 0.33
    // Where the island sits, as a fraction of the screen width from the centre (negative left).
    property real islandOffset: 0
    // How large the island is drawn (1 small; bigger is closer).
    property real islandSize: 1
    // How fast he walks and acts.
    readonly property real pace: Choreography.PACE
    property bool weatherEnabled: true
    // (The weather changes over minutes: worked out once a second. A flash of lightning is quick.)
    readonly property var weather: steady("weather", weatherEnabled ? Wx.weatherAt(second) : Wx.CALM)
    readonly property var lightning: steady("lightning", weatherEnabled ? Wx.lightningAt(clock) : null)
    // How wet the rain has left the ground (0 to 1; world/weather.mjs), to the minute.
    readonly property real groundWet: weatherEnabled ? Wx.groundWet(minute) : 0
    // When he arrived (epoch seconds; 0 for no progress): the install date, kept by main.qml.
    property real arrival: 0
    // The islands, left to right across the whole row of monitors: { x, unit, gender, variant },
    // the island's centre and the size of one island unit (logical pixels), and who lives there.
    // By default just this screen's own; main.qml lists one per screen in island-on-every-screen
    // mode. `myIsland` is the one on this screen (-1 for open sea).
    property var islands: [{ x: screenLeft + width * (0.5 + islandOffset), unit: 1, gender: "man", variant: 0 }]
    property int myIsland: showIsland ? 0 : -1
    // Whether neighbours may fall in love (the setting).
    property bool romance: false

    // Holidays (the four sets) and Shabbat, the settings; days follow this machine's time zone.
    property var holidaySets: ({ jewish: true, israeli: true, christian: true, secular: true })
    property bool keepShabbat: true
    readonly property int timeZone: -new Date(Math.floor(clock / 3600) * 3600 * 1000).getTimezoneOffset()
    readonly property var calendarSettings: ({ tz: timeZone, sets: holidaySets, shabbat: keepShabbat })
    // The local time of day in hours, to the frame (`holiday` is to the minute).
    readonly property real localHour: ((clock + timeZone * 60) % 86400 + 86400) % 86400 / 3600

    readonly property var islandFrames: islands.map(i => ({ x: i.x, unit: i.unit, gender: i.gender }))
    // Preview only: the same gag all day (tools/preview.qml --force).
    property string force: ""
    // How the sun crosses the sky: "arc" (each day's path from sunrise at the left edge to
    // sunset at the right, its height scaled so noon at 90° would reach the top), "sky" (where
    // it really is, in the stars' projection: its true direction and height, held at the top
    // when higher than the screens show) or "fitted" (its true direction, the height eased so
    // even a summer noon stays in the sky).
    property string sunPath: "fitted"
    // From the desktop: supplies asked for in the right-click menu and notifications' bottles
    // (shared by all screens, each { t, kind, to }: `to` names the screen whose island it is
    // for, and one without is for them all), music playing on the computer, and where the
    // mouse is (local logical pixels, or null when unknown).
    property var pokes: []
    readonly property var pokesFor: islands.map(isl => pokes.filter(q => !q.to || q.to === isl.name))
    property bool music: false
    property bool lowBattery: false
    // A neighbour's screen unplugged: fog on that side (-1, 1, or 0).
    property int fogSide: 0
    property var mouse: null
    function contextFor(i) {
        return { lat: latitude, lon: longitude, gagRate: gagRate, weather: weatherEnabled, arrival: arrival, pace: pace,
                 islands: islandFrames, me: i, seed: i, romance: romance, calendar: calendarSettings, force: force,
                 pokes: pokesFor[i] || [], music: music, lowBattery: lowBattery, fog: fogSide, sky: fixedSky,
                 world: { left: worldLeft, width: worldWidth } }
    }
    // Today's holidays and Shabbat (Jewish days from sunset), for decorations and his hat; to
    // the minute.
    readonly property var holiday: steady("holiday", Choreography.calendarOf(minute, contextFor(focusIsland)))
    // When the seedling is planted (epoch seconds), or null. (Asked of a moment past any day: it
    // stays the same, and the Hebrew calendar need not be worked out every frame.)
    readonly property var seedlingAt: Holidays.seedlingPlanted(Infinity, Object.assign({ arrival: arrival }, calendarSettings))
    // (In whole hours: it only grows the seedling, and a value that changed every frame would
    // rebuild the camp's decorations every frame.)
    readonly property real seedlingAge: seedlingAt !== null && seedlingAt <= clock ? Math.floor((clock - seedlingAt) / 3600) * 3600 : -1
    // What he wears on his head today: a Santa hat, a Purim crown, a party hat, or his straw hat.
    readonly property string hatStyle: holiday.days.includes("christmas") ? "santa"
        : holiday.days.includes("purim") ? "crown" : holiday.days.includes("anniversary") ? "party" : "straw"
    // Every island's islander, wherever they are; and each placed on this screen's island
    // (`u` in its frame), with `onScreen` saying whether they are anywhere near this screen.
    readonly property var islanders: islands.map((isl, i) => Choreography.islanderAt(clock, contextFor(i)))
    readonly property int focusIsland: Math.max(0, Math.min(islands.length - 1, myIsland))
    readonly property var islander: islanders[focusIsland]
    // His camp, worked out once a second (it grows over days), all but `friendLift`, which
    // moves every frame when it moves at all (from `saucer` below; docs/SPOILERS.md).
    readonly property var campNow: Choreography.campAt(second, contextFor(focusIsland))
    readonly property var camp: steady("camp", Object.assign({}, campNow, { friendLift: (saucer || { lift: 0 }).lift }))
    // The log bridges between neighbouring islands, in this island's frame: each { from, to,
    // built } (u at either beach, and how much of it stands, built out from both ends).
    // (In steps of a quarter percent: it takes days to build, and a value that changed every
    // frame would rebuild the bridges every frame.)
    readonly property real bridgeBuilt: islands.length > 1 ? Math.round(Social.bridgeAt(clock, contextFor(0)) * 400) / 400 : 0
    // This screen's island, or null (none shown, or the shared list not caught up with it yet).
    readonly property var hereIsland: myIsland >= 0 ? (islands[myIsland] || null) : null
    readonly property var bridges: {
        if (!hereIsland || bridgeBuilt <= 0)
            return []
        const here = hereIsland, out = []
        for (let i = 0; i + 1 < islands.length; i++) {
            const a = islands[i].x + 1.25 * islands[i].unit, b = islands[i + 1].x - 1.25 * islands[i + 1].unit
            out.push({ from: (a - here.x) / here.unit, to: (b - here.x) / here.unit, built: bridgeBuilt })
        }
        return out
    }
    function localize(c) {
        if (!hereIsland || !c) return null
        const from = islands[c.ref] || islands[focusIsland] || hereIsland, here = hereIsland
        const u = (from.x + c.u * from.unit - here.x) / here.unit
        const reach = (width * (0.5 + Math.abs(islandOffset))) / here.unit + 1
        return Object.assign({}, c, { u: u, onScreen: Math.abs(u) < reach })
    }
    readonly property var people: islanders.map(c => localize(c))
    // Islander i at another moment, placed on this screen's island (for footprints).
    function stateAt(i, t) { return localize(Choreography.islanderAt(t, contextFor(i))) }
    // This island's islander's bottles out in the world (drifting, washing in, beached).
    // And mail in bottles between neighbours, wherever along the row it is.
    readonly property var bottles: steady("bottles", hereIsland
        ? Choreography.bottlesAt(clock, contextFor(myIsland)).concat(Social.mailAt(clock, contextFor(myIsland)).map(m => {
            const here = hereIsland, u = (m.x - here.x) / here.unit
            return m.phase === "sea" ? { phase: "sea", u: u, d: 0.02 + 0.04 * Math.max(0, m.v - 1.3) } : { phase: "beached", at: { u: u, v: m.v } }
        }))
        : [])
    // How they got here (actors/arrival.mjs): the liner, whale or plane of this island's story.
    // The plane is timed to fly over this island as the skydiver jumps, crossing in PLANE_CROSS.
    readonly property var arrivalStory: steady("arrivalStory", hereIsland && arrival > 0 && clock >= arrival && clock < arrival + 90
        ? Choreography.arrivalSceneAt(clock, contextFor(myIsland)) : null)
    readonly property var arrivalPlane: steady("arrivalPlane", (() => {
        const a = arrivalStory ? arrivalStory.plane : null
        if (!a)
            return null
        const here = hereIsland, frac = (here.x - worldLeft) / worldWidth, cross = 18
        const f = a.dir > 0 ? (frac + 0.06) / 1.12 : (1.06 - frac) / 1.12
        const start = a.jumpAt - f * cross
        return { start: start, end: start + cross, dir: a.dir, altitude: 0.1, drop: null, arrival: true }
    })())
    // (Nothing else passes by while his arrival story is told: actors/choreography.mjs
    // clearOfArrival. It also clears away whatever was passing when you start over.)
    readonly property var plane: steady("plane", arrivalPlane || Choreography.clearOfArrival(Events.planeAt(clock), contextFor(focusIsland)))
    readonly property real planeArc: plane ? Events.planeX(plane, clock) : -1
    readonly property var ship: steady("ship", Choreography.clearOfArrival(Events.shipAt(clock), contextFor(focusIsland)))
    readonly property real shipArc: ship ? Events.shipX(ship, clock) : -1
    readonly property real shipProgress: ship ? (clock - ship.start) / ship.duration : 0
    // The passengers, while it passes closest (by day), take his SOS for a friendly wave:
    // "Look!", a photo, "Hi!", delight.
    readonly property var shipSays: steady("shipSays", (() => {
        const from = 0.24, to = 0.76, p = shipProgress
        if (!ship || p < from || p >= to || sun.elevation < -4)
            return null
        const seg = (p - from) / (to - from) * 4, i = Math.floor(seg)
        return { icon: ["exclaim", "camera", "hi", "heart"][i], age: (seg - i) * (to - from) * ship.duration / 4 }
    })())
    // Life around the island (world/wildlife.mjs): gulls in the sky, one now and then on this
    // island's beach, dolphins and a whale out at sea, the tide, and nights the surf glows.
    readonly property var gulls: steady("gulls", Wildlife.gullsAt(clock))
    readonly property var perchedGull: steady("perchedGull", myIsland >= 0 ? Wildlife.perchingGull(clock, myIsland) : null)
    readonly property var dolphins: steady("dolphins", myIsland >= 0 ? Wildlife.dolphinsAt(clock, myIsland) : [])
    // (Or the one that comes up beside the island to put his signal fire out: his props', actors/rescue.mjs.)
    readonly property var whale: steady("whale", arrivalStory && arrivalStory.whale ? arrivalStory.whale
        : (myIsland >= 0 && islander && islander.props && islander.props.whale ? islander.props.whale : (myIsland >= 0 ? Wildlife.whaleAt(clock, myIsland) : null)))
    // (The tide to the minute: it moves less than a pixel in one, and the wet sand's outline
    // follows it; a shape redrawn every frame makes the whole scene's drawing be rebuilt.)
    readonly property real tide: Wildlife.tideAt(minute)
    readonly property real glowingNight: Wildlife.glowingNight(clock, 0, longitude)
    // Rare things (world/oddities.mjs; docs/SPOILERS.md).
    // (A rainbow needs the sun up: it fades out as the sun sinks from 4 to 2 degrees, not at once.)
    readonly property var rainbow: steady("rainbow", weatherEnabled && sun.elevation > 2 ? Oddities.rainbowAt(clock) : null)
    readonly property real rainbowLight: Math.max(0, Math.min(1, (sun.elevation - 2) / 2))
    readonly property var saucer: steady("saucer", myIsland >= 0 ? Oddities.saucerAt(clock, longitude, myIsland) : null)
    // Ships, rowboats and crew visiting this island: pirates, or the rare rescue (actors/visitors.mjs).
    readonly property var visitors: steady("visitors", myIsland >= 0 ? Choreography.visitorsAt(clock, contextFor(myIsland)) : ({ ships: [], boats: [], crew: [] }))
    // A freighter creeping along the horizon, now and then (world/events.mjs).
    readonly property var freighter: steady("freighter", Choreography.clearOfArrival(Events.freighterAt(clock), contextFor(focusIsland)))
    readonly property real freighterArc: freighter ? Events.freighterX(freighter, clock) : -1
    readonly property real daylight: Math.max(0, Math.min(1, (sun.elevation + 6) / 10))

    // Whether anything quick is happening on this screen (the look's `lively`): the caller's
    // clock ticks 30 times a second then, else 15.
    readonly property bool lively: look.item ? !!look.item.lively : true

    // Where a point at `worldFraction` across all monitors lands on this screen, in physical
    // pixels from this screen's left edge.
    function localPhysicalX(worldFraction) {
        return (worldLeft + worldFraction * worldWidth - screenLeft) * dpr
    }

    function loadLook() {
        look.setSource(Qt.resolvedUrl("looks/FlatLook.qml"), { scene: scene })
    }

    // (Not before the scene is complete: the style set while it is created would load the whole
    // look once, and completing it a second time.)
    property bool lookReady: false
    onStyleChanged: if (lookReady) loadLook()
    Component.onCompleted: {
        lookReady = true
        loadLook()
    }
    clip: true

    Loader {
        id: look
        anchors.fill: parent
    }
}
