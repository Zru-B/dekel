import QtQuick
import QtQuick.Window
import QtQuick.LocalStorage
import org.kde.plasma.plasmoid
import org.kde.plasma.core as PlasmaCore
import org.kde.plasma.plasma5support as P5
import org.kde.taskmanager as TaskManager
import org.kde.kwindowsystem
import "calendar/place.mjs" as Place
import "calendar/holidays.mjs" as Holidays
import "messages.mjs" as Messages
import "world/screens.mjs" as Screens
import "world/sky.mjs" as Sky
import "calendar/sun.mjs" as Sun
import "shared.mjs" as Shared

// Plasma glue only: clock, location, window coverage and accent colour. The world is
// Scene.qml, which also runs in tools/preview.qml.
WallpaperItem {
    id: root

    readonly property real dpr: Window.window && Window.window.devicePixelRatio
        ? Window.window.devicePixelRatio : Screen.devicePixelRatio
    // Read Screen here: inside a non-visual object such as TasksModel it silently resolves
    // to the primary screen.
    readonly property rect screenRect: Qt.rect(Screen.virtualX, Screen.virtualY, Screen.width, Screen.height)
    // Where this screen's panels are: the desktop containment (our parent) knows the part of the
    // screen they leave free. Sky things (clouds, sun, moon, the plane, gulls) keep below a top
    // panel and the like, so none hides behind one. Logical pixels in from each edge.
    readonly property var panelInsets: {
        for (let it = root.parent; it; it = it.parent) {
            const r = it.availableScreenRect
            if (r !== undefined && r.width > 0 && r.height > 0)
                return { top: Math.max(0, r.y), left: Math.max(0, r.x),
                         bottom: Math.max(0, root.height - r.y - r.height), right: Math.max(0, root.width - r.x - r.width) }
        }
        return { top: 0, left: 0, bottom: 0, right: 0 }
    }

    property string timeZone: ""
    readonly property var location: Place.placeFor(timeZone, root.configuration.AutoLocation, root.configuration.Latitude,
                                                   root.configuration.Longitude, Place.januaryOffset())

    readonly property var world: {
        const screens = Qt.application.screens
        let left = Infinity, right = -Infinity
        for (let i = 0; i < screens.length; i++) {
            left = Math.min(left, screens[i].virtualX)
            right = Math.max(right, screens[i].virtualX + screens[i].width)
        }
        return screens.length ? { left: left, width: right - left } : { left: 0, width: width }
    }
    // The picture this screen shows a part of: beside a screen of another height, one shared
    // over their row, so the horizon and the sky run on across the seam (world/screens.mjs).
    // (screenRect: so a screen moved in the layout is followed.)
    readonly property var frames: { root.screenRect; return Screens.frames(Qt.application.screens) }
    readonly property var frame: Screens.frameOf(frames, Screen.name, root.height)

    // What the screens share, in the engine's offline storage (all wallpapers share plasmashell's
    // QML engine, and so one database):
    //  - when he arrived, the install date: "Start over" in the settings stores a request time,
    //    and each request resets it once;
    //  - each screen's island: who lives there and where it sits, so neighbours agree on where
    //    a visitor swims to;
    //  - the "other screens", "romance" and "calendars" settings, which belong to the whole row of monitors:
    //    whichever screen they were last changed on wins, and every screen's own copy of them
    //    then follows (`followShared`), so each screen's settings page shows what is in force;
    //  - what came from the desktop in the last hour (supplies asked for in the right-click
    //    menu, a notification's bottle), with when and for which island (supplies come down on
    //    the island of the screen they were asked for on; a bottle washes up on one island or
    //    another), so every screen plays it the same way.
    // Re-read every few seconds, so a change made on one screen reaches the others.
    property real arrival: 0
    property var shared: ({ islands: ({}), otherScreens: 0, islandScreen: "", romance: false, calendars: Holidays.CALENDARS, pokes: [] })
    readonly property string resetRequest: root.configuration.ResetProgress || ""
    readonly property int configOtherScreens: root.configuration.OtherScreens
    readonly property string configIslandScreen: root.configuration.IslandScreen || ""
    readonly property bool configRomance: root.configuration.Romance
    readonly property string configCalendars: root.configuration.Calendars !== undefined ? String(root.configuration.Calendars) : Holidays.CALENDARS
    onResetRequestChanged: syncShared()
    // Changed in this screen's settings: to the store, for all the screens. (Only once this
    // screen has read the store, `ready`: what its own copy says as it loads is no change, and
    // may be out of date, left from before another screen changed it. And not when the copy
    // has just been brought in line with the store, below.)
    property bool ready: false
    onConfigOtherScreensChanged: if (ready && configOtherScreens !== shared.otherScreens) syncShared({ otherScreens: String(configOtherScreens) })
    onConfigIslandScreenChanged: if (ready && configIslandScreen !== shared.islandScreen) syncShared({ islandScreen: configIslandScreen })
    onConfigRomanceChanged: if (ready && configRomance !== shared.romance) syncShared({ romance: configRomance ? "1" : "0" })
    onConfigCalendarsChanged: if (ready && configCalendars !== shared.calendars) syncShared({ calendars: configCalendars })
    function followShared() {
        const own = root.configuration
        let changed = false
        if (own.OtherScreens !== root.shared.otherScreens) {
            own.OtherScreens = root.shared.otherScreens
            changed = true
        }
        if ((own.IslandScreen || "") !== root.shared.islandScreen) {
            own.IslandScreen = root.shared.islandScreen
            changed = true
        }
        if (own.Romance !== root.shared.romance) {
            own.Romance = root.shared.romance
            changed = true
        }
        if (own.Calendars !== undefined && String(own.Calendars) !== root.shared.calendars) {
            own.Calendars = root.shared.calendars
            changed = true
        }
        // (And which screen this is, for its settings page: it tells that island's story.)
        if (own.ScreenName !== Screen.name) {
            own.ScreenName = Screen.name
            changed = true
        }
        if (changed)
            own.writeConfig()
    }

    function syncShared(changed) {
        const db = LocalStorage.openDatabaseSync("dekel.wallpaper", "", "Dekel progress", 10000)
        db.transaction(tx => {
            tx.executeSql("CREATE TABLE IF NOT EXISTS state (key TEXT PRIMARY KEY, value TEXT)")
            // (Each island's size, so every screen draws its neighbours' edges where they are.)
            tx.executeSql("CREATE TABLE IF NOT EXISTS islands (name TEXT PRIMARY KEY, gender TEXT, offset REAL, seen REAL, size REAL)")
            tx.executeSql("CREATE TABLE IF NOT EXISTS desk (t REAL, kind TEXT, island TEXT)")
            tx.executeSql("CREATE TABLE IF NOT EXISTS places (name TEXT PRIMARY KEY, x REAL, seen REAL)")
            const read = key => {
                const r = tx.executeSql("SELECT value FROM state WHERE key = ?", [key])
                return r.rows.length ? r.rows.item(0).value : null
            }
            const write = (key, value) => tx.executeSql("INSERT OR REPLACE INTO state VALUES (?, ?)", [key, value])
            let arrival = Number(read("arrival")) || 0
            const request = Number(root.resetRequest) || 0
            if (!arrival || request > (Number(read("resetSeen")) || 0)) {
                arrival = Date.now() / 1000
                write("arrival", String(arrival))
                write("resetSeen", String(request))
            }
            for (const key in (changed || {}))
                if (key !== "poke")
                    write(key, changed[key])
            if (read("otherScreens") === null)
                write("otherScreens", String(root.configOtherScreens))
            if (read("islandScreen") === null)
                write("islandScreen", root.configIslandScreen)
            if (read("romance") === null)
                write("romance", root.configRomance ? "1" : "0")
            if (read("calendars") === null)
                write("calendars", root.configCalendars)
            const now = Date.now() / 1000
            // (Each poll writes only what has changed, and the "last seen" times hourly, so the
            // disk isn't written every few seconds.)
            const rows = tx.executeSql("SELECT name, gender, offset, seen, size FROM islands")
            const islands = {}
            let mine = null
            for (let i = 0; i < rows.rows.length; i++) {
                const r = rows.rows.item(i)
                islands[r.name] = { gender: r.gender, offset: Number(r.offset) || 0, size: Number(r.size) || 0 }
                if (r.name === Screen.name) mine = r
            }
            const gender = root.configuration.Islander || "man", offset = root.configuration.IslandOffset || 0, size = root.islandSize
            if (!mine || mine.gender !== gender || Number(mine.offset) !== offset || Number(mine.size) !== size || !(Number(mine.seen) > now - 3600)) {
                tx.executeSql("INSERT OR REPLACE INTO islands (name, gender, offset, seen, size) VALUES (?, ?, ?, ?, ?)", [Screen.name, gender, offset, now, size])
                islands[Screen.name] = { gender: gender, offset: offset, size: size }
            }
            // Where each screen sits in the row, remembered while there is a row (with one screen
            // left, its position says nothing about where the others were).
            const place = tx.executeSql("SELECT x, seen FROM places WHERE name = ?", [Screen.name])
            const known = place.rows.length ? place.rows.item(0) : null
            if (!known || (Qt.application.screens.length > 1 && Number(known.x) !== Screen.virtualX))
                tx.executeSql("INSERT OR REPLACE INTO places VALUES (?, ?, ?)", [Screen.name, Screen.virtualX, now])
            else if (!(Number(known.seen) > now - 3600))
                tx.executeSql("UPDATE places SET seen = ? WHERE name = ?", [now, Screen.name])
            const placeRows = tx.executeSql("SELECT name, x FROM places WHERE seen > ?", [now - 30 * 86400])
            const places = []
            for (let i = 0; i < placeRows.rows.length; i++)
                places.push({ name: String(placeRows.rows.item(i).name), x: Number(placeRows.rows.item(i).x) })
            // Supplies are for the island of the screen they were asked for on (everyone's, asked
            // for over open sea); a notification's bottle is for one island or another, whichever
            // screen hears of it first choosing. One crate a minute to an island (more would only
            // queue up behind it), and one bottle in ten minutes in all (messages.mjs MAIL_GAP: a
            // chat sends them in bursts).
            if (changed && changed.poke) {
                const names = root.islandList.map(i => i.name)
                const to = changed.poke === "crate" ? (names.includes(Screen.name) ? Screen.name : "")
                                                    : (names.length ? names[Math.floor(Math.random() * names.length)] : "")
                const same = changed.poke === "crate"
                    ? tx.executeSql("SELECT COUNT(*) AS n FROM desk WHERE kind = ? AND island = ? AND t > ?", [changed.poke, to, now - 60])
                    : tx.executeSql("SELECT COUNT(*) AS n FROM desk WHERE kind = ? AND t > ?", [changed.poke, now - (changed.poke === "mail" ? Messages.MAIL_GAP : 60)])
                if (Number(same.rows.item(0).n) === 0)
                    tx.executeSql("INSERT INTO desk VALUES (?, ?, ?)", [now + 1, changed.poke, to])
            }
            tx.executeSql("DELETE FROM desk WHERE t < ?", [now - 86400])
            const recent = tx.executeSql("SELECT t, kind, island FROM desk WHERE t > ? ORDER BY t", [now - 3600])
            const pokes = []
            for (let i = 0; i < recent.rows.length; i++)
                pokes.push({ t: Number(recent.rows.item(i).t), kind: String(recent.rows.item(i).kind), to: String(recent.rows.item(i).island || "") })
            root.arrival = arrival
            // Kept as it was when nothing has changed: a new object would set the whole scene
            // recomputing.
            const calendars = read("calendars")
            const next = { islands: islands, otherScreens: Number(read("otherScreens")) || 0, islandScreen: read("islandScreen") || "",
                           romance: read("romance") === "1", calendars: calendars === null ? Holidays.CALENDARS : String(calendars),
                           pokes: pokes, places: places }
            if (JSON.stringify(next) !== JSON.stringify(root.shared))
                root.shared = next
        })
        followShared()
        // Tell the other screens at once (a poke starts a second from now, as every screen sees).
        if (changed && changed.poke)
            Shared.ping(root.onPing)
    }
    function onPing() { Qt.callLater(root.syncShared) }
    property var unlisten: null
    Component.onDestruction: if (unlisten) unlisten()

    Timer {
        interval: 5000
        running: !root.paused
        repeat: true
        onTriggered: root.syncShared()
    }
    onPausedChanged: {
        if (root.paused)
            return
        root.lastFrame = Date.now()
        root.syncShared(root.heldMail ? { poke: "mail" } : undefined)
        root.heldMail = false
    }
    // A notification that came while the desktop was covered or unseen: its bottle washes up
    // once you can see it, not while nobody can.
    property bool heldMail: false

    // The right-click menu on the desktop. A second after it is chosen it starts, on this
    // screen's island (as every screen sees).
    contextualActions: [
        PlasmaCore.Action {
            text: i18n("Drop supplies")
            icon.name: "package-x-generic"
            onTriggered: root.syncShared({ poke: "crate" })
        }
    ]

    // Music playing on the computer makes him dance (see MusicWatcher.qml).
    Loader {
        id: music
        source: "MusicWatcher.qml"
    }

    // A new message on the computer washes a bottle ashore on one of the islands (the first
    // island's screen listens, for all of them: one with this wallpaper on it).
    Loader {
        id: notifier
        source: root.islandList.length > 0 && root.islandList[0].name === Screen.name ? "NotificationWatcher.qml" : ""
    }
    Connections {
        target: notifier.item
        ignoreUnknownSignals: true
        function onArrived() {
            if (root.paused)
                root.heldMail = true
            else
                root.syncShared({ poke: "mail" })
        }
    }

    // A laptop running out of battery: he flags too. (The computer's own battery, "Has
    // Cumulative": a wireless mouse or keyboard has a battery as well, and with only that
    // Plasma says "Has Battery", 0 percent, state unknown, which would have a desktop computer
    // with such a mouse running out for good.)
    property bool lowBattery: false
    // Running on that battery, unplugged: then the picture moves at its calm pace throughout.
    property bool onBattery: false
    P5.DataSource {
        engine: "powermanagement"
        connectedSources: ["Battery"]
        onNewData: (sourceName, data) => {
            root.lowBattery = !!data["Has Cumulative"] && Number(data.Percent) < 15 && data.State !== "Charging" && data.State !== "FullyCharged"
            root.onBattery = !!data["Has Cumulative"] && data.State === "Discharging"
        }
    }

    // Where the mouse is (local logical pixels, or null off this screen's desktop): he waves
    // when it rests on him. Read by a hover handler, which hover reaches under the desktop's
    // own layer (clicks don't: the desktop takes them), seven times a second while it is on the
    // desktop.
    // (Plasma's "mouse" data source would do it too, but merely loaded it keeps plasmashell at
    // a whole core.)
    property var mouse: null
    HoverHandler {
        id: pointer
        enabled: !root.paused && root.configuration.MouseReactions
        onHoveredChanged: if (!hovered) root.mouse = null
        onEnabledChanged: if (!enabled) root.mouse = null
    }
    Timer {
        interval: 150
        repeat: true
        triggeredOnStart: true
        running: pointer.enabled && pointer.hovered
        onTriggered: {
            const p = pointer.point.position
            if (!root.mouse || root.mouse.x !== p.x || root.mouse.y !== p.y)
                root.mouse = Qt.point(p.x, p.y)
        }
    }

    // The islands, left to right: on the first screen only (open sea elsewhere), or one on
    // every screen. Each sits at its screen's centre plus that screen's offset; `unit` is one
    // island unit there in logical pixels, which depends on the height of its picture (the screen's,
    // or its row's: `frames`) and the island size.
    // A fixed time of day (the setting): that moment of today's sky, in epoch seconds; 0 follows
    // the clock. It moves on once a day, with the date.
    readonly property real fixedSky: Sun.MOMENTS.includes(root.configuration.TimeOfDay)
        ? Sun.skyMoment(root.now, root.location.latitude, root.location.longitude, root.configuration.TimeOfDay) / 1000 : 0
    readonly property real islandSize: ({ small: 1, medium: 1.35, large: 1.75 })[root.configuration.IslandSize] || 1.35
    // An island's unit on `screen`, at its own size setting (`size`: this screen's, or what
    // another screen has published of its own).
    function unitFor(screen, size) {
        return Screens.frameOf(root.frames, screen.name, screen.height).height * 0.52 * 0.42 * (size || root.islandSize)
    }
    readonly property var islandList: {
        const chosen = Screens.islandScreens(Qt.application.screens, root.shared.otherScreens === 1, root.shared.islandScreen)
            .sort((a, b) => a.virtualX - b.virtualX)
        return chosen.map((s, i) => {
            const mine = s.name === Screen.name, published = root.shared.islands[s.name] || {}
            const offset = mine ? (root.configuration.IslandOffset || 0) : (published.offset || 0)
            return { name: s.name, x: s.virtualX + s.width * (0.5 + offset), unit: root.unitFor(s, mine ? root.islandSize : published.size),
                     gender: mine ? (root.configuration.Islander || "man") : (published.gender || "man"), variant: i % 3 }
        })
    }
    readonly property int myIsland: islandList.findIndex(i => i.name === Screen.name)

    // With an island on every screen, a neighbour whose screen has been unplugged is lost in a
    // fog bank on that side (-1 left, 1 right, 0 none), until it comes back.
    readonly property int fogSide: {
        if (root.shared.otherScreens !== 1)
            return 0
        const present = Array.prototype.slice.call(Qt.application.screens).map(s => s.name)
        const places = root.shared.places || [], mine = places.find(p => p.name === Screen.name)
        if (!mine)
            return 0
        let side = 0
        for (const p of places) {
            if (present.includes(p.name))
                continue
            const between = places.some(q => q.name !== Screen.name && present.includes(q.name)
                                         && (p.x < mine.x ? q.x > p.x && q.x < mine.x : q.x < p.x && q.x > mine.x))
            if (!between)
                side = p.x < mine.x ? -1 : 1
        }
        return side
    }

    // Windows cover it unless the desktop is being shown (Peek at Desktop hides them without
    // minimizing them).
    property bool windowsCover: false
    readonly property bool covered: windowsCover && !KWindowSystem.showingDesktop
    // Nobody can see it: the session locked or the screens off. The compositor then asks for
    // no frames, so when none has been drawn for three seconds while the clock runs, it stops as
    // when covered (but with no blur or dimming, which would be seen fading as the screen comes
    // back); once a second it asks for one frame, and when one is drawn again it picks up from
    // the clock. (Under the lock, the clock alone would otherwise keep plasmashell busy for
    // nothing.)
    property bool unseen: false
    readonly property bool paused: covered || unseen
    property real lastFrame: Date.now()
    Connections {
        target: root.Window.window
        function onFrameSwapped() {
            root.lastFrame = Date.now()
            if (root.unseen)
                root.unseen = false
        }
    }
    Timer {
        interval: 1000
        repeat: true
        running: root.unseen && !root.covered
        onTriggered: if (root.Window.window) root.Window.window.update()
    }
    property real now: Date.now()
    property real animationTime: 0
    property real clock: Date.now() / 1000
    readonly property string accentBand: Sky.accentBand(scene.sun.elevation)

    onAccentBandChanged: root.accentColor = Sky.ACCENTS[accentBand]
    Component.onCompleted: {
        root.accentColor = Sky.ACCENTS[accentBand]
        root.unlisten = Shared.listen(root.onPing)
        syncShared()
        root.ready = true
    }

    P5.DataSource {
        engine: "time"
        connectedSources: ["Local"]
        interval: 3600000
        onNewData: (sourceName, data) => {
            if (data.Timezone)
                root.timeZone = data.Timezone
        }
    }

    // 30 updates a second while anything quick is happening on this screen, for smooth movement;
    // else 15, which calm water and someone idling or asleep need no more of (Scene.lively).
    // On battery, 15 throughout: quick things move a little less smoothly, for half the work.
    Timer {
        interval: scene.lively && !root.onBattery ? 33 : 66
        repeat: true
        running: !root.paused
        triggeredOnStart: true
        onTriggered: {
            root.clock = Date.now() / 1000
            root.animationTime = root.clock % 86400
            if (Date.now() - root.lastFrame > 3000)
                root.unseen = true
        }
    }

    Timer {
        interval: 10000
        repeat: true
        running: !root.paused
        triggeredOnStart: true
        onTriggered: root.now = Date.now()
    }

    // The picture, finished, kept in a layer of its own. Qt draws the window once more after every
    // frame in which a layer within it changed, with nothing new to show: kept, the picture is
    // only copied then, not finished all over again (a fifth of the GPU's work). And on a screen
    // with more pixels than 3200 × 1800 it is painted at the scene's drawScale and scaled up to
    // fill the screen (Scene.drawScale); else laid down pixel for pixel, unsmoothed.
    Item {
        id: picture
        anchors.fill: parent
        layer.enabled: width > 0 && height > 0
        layer.textureSize: scene.pictureSize(width, height)
        layer.smooth: scene.drawScale < 1

        Scene {
            id: scene
            y: -root.frame.above
            width: parent.width
            height: parent.height + root.frame.above + root.frame.below
            now: root.now
            animationTime: root.animationTime
            clock: root.clock
            latitude: root.location.latitude
            longitude: root.location.longitude
            dpr: root.dpr
            live: !root.paused
            showIsland: root.myIsland >= 0
            islands: root.islandList
            myIsland: root.myIsland
            romance: root.shared.romance
            holidaySets: Holidays.calendarsFrom(root.shared.calendars).sets
            keepShabbat: Holidays.calendarsFrom(root.shared.calendars).shabbat
            style: root.configuration.Look
            weatherEnabled: root.configuration.Weather
            arrival: root.arrival
            islandOffset: root.configuration.IslandOffset
            islandSize: root.islandSize
            fixedSky: root.fixedSky
            // (In the picture's measure: the sky keeps below this screen's top panel, and below
            // the lowest top edge of the row.)
            insets: ({ top: Math.max(root.frame.clear, root.frame.above + root.panelInsets.top), left: root.panelInsets.left,
                       bottom: root.panelInsets.bottom + root.frame.below, right: root.panelInsets.right })
            pokes: root.shared.pokes || []
            music: !!music.item && music.item.playing
            lowBattery: root.lowBattery
            fogSide: root.fogSide
            mouse: root.configuration.MouseReactions && root.mouse ? Qt.point(root.mouse.x, root.mouse.y + root.frame.above) : null
            worldLeft: root.world.left
            worldWidth: root.world.width
            screenLeft: root.screenRect.x
        }

        CoverEffect {
            anchors.fill: scene
            source: scene
            mode: root.configuration.CoveredMode
            active: root.covered
        }
    }

    TaskManager.ActivityInfo { id: activityInfo }

    // By default windows on every screen count, so all monitors freeze and blur together when
    // the desktop is covered anywhere; with CoverScope 1 only windows on this screen do.
    TaskManager.TasksModel {
        id: tasksModel
        groupMode: TaskManager.TasksModel.GroupDisabled
        filterByScreen: root.configuration.CoverScope === 1
        screenGeometry: root.screenRect
        filterByCurrentVirtualDesktop: true
        activity: activityInfo.currentActivity
        filterByActivity: true
    }

    Item {
        visible: false
        Repeater {
            id: windows
            model: tasksModel
            delegate: Item {
                required property var model
                readonly property bool coversScreen: model.IsWindow === true && model.IsMinimized !== true
                    && (root.configuration.CoverTrigger === 1 || model.IsMaximized === true || model.IsFullScreen === true)
                onCoversScreenChanged: root.updateCovered()
                Component.onCompleted: root.updateCovered()
                Component.onDestruction: root.updateCovered()
            }
        }
    }

    function updateCovered() {
        Qt.callLater(root.recountCovered)
    }

    function recountCovered() {
        let any = false
        for (let i = 0; i < windows.count; i++) {
            const w = windows.itemAt(i)
            if (w && w.coversScreen) {
                any = true
                break
            }
        }
        root.windowsCover = any
    }
}
