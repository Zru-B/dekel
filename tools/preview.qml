import QtQuick
import QtQuick.Controls
import QtQuick.Layouts
import org.kde.plasma.plasma5support as P5
import "../package/contents/ui"
import "../package/contents/ui/calendar/place.mjs" as Place
import "../package/contents/ui/calendar/sun.mjs" as Sun
import "../package/contents/ui/world/screens.mjs" as Screens

// Runs the wallpaper's scene outside Plasma, so changes show without restarting plasmashell.
//
//   qml6 tools/preview.qml                    window with time, date, speed and cover controls
//   qml6 tools/preview.qml -- --date 2026-06-21 --times 05:30,12:00,19:40 --out shots
//                                             renders those local times to PNGs and quits
//                                             (tools/render.sh does this in a headless KWin)
//
// Options: --bare (full screen, no controls), --date YYYY-MM-DD, --times HH:MM[:SS[.fff]][,...],
// --out DIR, --lat N --lon N, --covered blur|dim|freeze, --look flat|volcano|ruins|bamboo|lighthouse,
// --bench SECONDS (render as fast as possible, report the frame rate), --quit-after SECONDS (run live,
// as in Plasma, then quit: for measuring CPU use or profiling), --start HH:MM[:SS] (run live from
// that time on --date, so measurements can be repeated), --no-weather,
// --arrived YYYY-MM-DDTHH:MM (when he arrived, local time; default: no progress),
// --island OFFSET (fraction of the width from the centre), --gags RATE (share of slots);
// to pretend this window is one of a row of
// monitors: --screens N --screen I, with --every for an island on every screen, --people
// man,woman,... (who lives on each), --romance, --heights H,H,... and --tops Y,Y,... (each
// screen's height and top edge in the layout, window pixels: this one's height is the
// window's); --no-holidays, --no-shabbat; --force
// KIND[:ROLL] (the same gag in every daytime slot, its dice fixed by ROLL, to look at one);
// --mouse X,Y (the mouse there, in window pixels); --poke KIND[@I]:HH:MM:SS[,...] (a crate asked
// for from the menu, or a notification's mail, at that time; for island I alone, 0 the leftmost, or
// for them all); --fog -1|1 (a neighbour's screen unplugged); --low-battery (the computer's battery running low);
// --size small|medium|large (the island size); --panels TOP,BOTTOM (panels that thick, in
// window pixels, along the top and bottom edges); --sky MOMENT (a fixed time of day: dawn,
// sunrise, morning, midday, afternoon, golden, sunset, dusk or night); --sun fitted|sky|arc
// (the sun's path, Scene.sunPath; fitted by default). --times and --out go together; --date
// without --start runs live from this time of day on that date.
// Note: Qt itself swallows any --style argument, hence --look.
ApplicationWindow {
    id: win

    readonly property var opts: parseOptions(Qt.application.arguments)
    readonly property bool rendering: opts.times.length > 0 && opts.out !== ""
    readonly property string date: opts.date || isoDate(new Date())

    property string timeZone: ""
    readonly property var location: {
        if (!isNaN(opts.lat) && !isNaN(opts.lon))
            return { latitude: opts.lat, longitude: opts.lon }
        return Place.placeFor(timeZone, true, 0, 0, Place.januaryOffset())
    }

    property real simNow: opts.start ? localMs(date, opts.start)
                        : opts.date ? localMs(date, "00:00") + Date.now() - startOfDay(Date.now()) : Date.now()
    property real speed: 1
    property real animationTime: 0
    property int coverMode: opts.covered
    property string style: opts.style
    property int shotIndex: 0

    // (One without the other would quietly run live instead of rendering.)
    Component.onCompleted: {
        if ((opts.times.length > 0) !== (opts.out !== "")) {
            console.warn("--times and --out go together")
            Qt.exit(2)
        }
    }

    width: 1280
    height: 800
    visible: true
    visibility: opts.bare ? Window.FullScreen : Window.Windowed
    title: "Island preview"
    color: "black"

    function parseOptions(argv) {
        const o = { bare: false, date: "", times: [], out: "", lat: NaN, lon: NaN, covered: -1, style: "flat", bench: 0 }
        const start = argv.indexOf("--")
        const a = start >= 0 ? argv.slice(start + 1) : []
        for (let i = 0; i < a.length; i++) {
            switch (a[i]) {
            case "--bare": o.bare = true; break
            case "--date": o.date = a[++i]; break
            case "--times": o.times = a[++i].split(","); break
            case "--out": o.out = a[++i]; break
            case "--lat": o.lat = parseFloat(a[++i]); break
            case "--lon": o.lon = parseFloat(a[++i]); break
            case "--covered": o.covered = ["blur", "dim", "freeze"].indexOf(a[++i]); break
            case "--look": o.style = a[++i]; break
            case "--no-weather": o.noWeather = true; break
            case "--arrived": o.arrived = new Date(a[++i]).getTime() / 1000; break
            case "--island": o.island = parseFloat(a[++i]); break
            case "--gags": o.gags = parseFloat(a[++i]); break
            case "--screens": o.screens = parseInt(a[++i]); break
            case "--screen": o.screen = parseInt(a[++i]); break
            case "--every": o.every = true; break
            case "--people": o.people = a[++i].split(","); break
            case "--romance": o.romance = true; break
            case "--no-holidays": o.noHolidays = true; break
            case "--no-shabbat": o.noShabbat = true; break
            case "--bench": o.bench = parseFloat(a[++i]); break
            case "--quit-after": o.quitAfter = parseFloat(a[++i]); break
            case "--start": o.start = a[++i]; break
            case "--force": o.force = a[++i]; break
            case "--mouse": o.mouse = a[++i].split(",").map(Number); break
            case "--sun": o.sun = a[++i]; break
            case "--fog": o.fog = parseInt(a[++i]); break
            case "--low-battery": o.lowBattery = true; break
            case "--size": o.size = ({ small: 1, medium: 1.35, large: 1.75 })[a[++i]] || 1.35; break
            case "--sky": o.sky = a[++i]; break
            case "--panels": o.panels = a[++i].split(",").map(Number); break
            case "--heights": o.heights = a[++i].split(",").map(Number); break
            case "--tops": o.tops = a[++i].split(",").map(Number); break
            case "--poke": o.pokes = a[++i].split(",").map(x => x.split(":")); break
            default: console.warn("unknown option " + a[i])
            }
        }
        return o
    }

    function isoDate(d) {
        return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0")
    }

    function localMs(isoDay, hhmm) {
        const [y, m, d] = isoDay.split("-").map(Number)
        const [hh, mm, ss] = hhmm.split(":").map(Number)
        const seconds = ss || 0
        return new Date(y, m - 1, d, hh, mm, Math.floor(seconds), Math.round((seconds % 1) * 1000)).getTime()
    }

    function startOfDay(ms) {
        const d = new Date(ms)
        return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
    }

    function prepareShot() {
        simNow = localMs(date, opts.times[shotIndex])
        animationTime = (simNow / 1000) % 86400
        shotDelay.start()
    }

    function takeShot() {
        const file = opts.out + "/" + date + "_" + opts.times[shotIndex].replace(/:/g, "") + ".png"
        canvas.grabToImage(result => {
            if (!result.saveToFile(file)) {
                console.warn("could not save " + file)
                Qt.exit(1)
                return
            }
            console.warn("saved " + file + " (" + Math.round(canvas.width * scene.dpr) + "x" + Math.round(canvas.height * scene.dpr) + ", look "
                         + scene.style + ", sun " + scene.sun.elevation.toFixed(1) + "°)")
            shotIndex++
            if (shotIndex < opts.times.length)
                prepareShot()
            else
                Qt.quit()
        })
    }

    P5.DataSource {
        engine: "time"
        connectedSources: ["Local"]
        interval: 3600000
        onNewData: (sourceName, data) => {
            if (data.Timezone)
                win.timeZone = data.Timezone
        }
    }

    Timer {
        interval: 1000
        running: win.rendering
        onTriggered: win.prepareShot()
    }

    property int benchFrames: 0
    FrameAnimation {
        running: win.opts.bench > 0
        onTriggered: {
            win.animationTime += frameTime
            win.benchFrames++
        }
    }
    Timer {
        interval: win.opts.bench * 1000
        running: win.opts.bench > 0
        onTriggered: {
            console.warn("bench " + scene.style + ": " + (win.benchFrames / win.opts.bench).toFixed(1) + " fps over "
                         + win.opts.bench + " s at " + scene.physicalWidth + "x" + scene.physicalHeight)
            Qt.quit()
        }
    }

    // (And says how many frames it drew a second.)
    property int framesDrawn: 0
    onFrameSwapped: framesDrawn++
    Timer {
        interval: (win.opts.quitAfter || 0) * 1000
        running: win.opts.quitAfter > 0
        onTriggered: {
            console.warn("drew " + (win.framesDrawn / win.opts.quitAfter).toFixed(1) + " frames a second")
            Qt.quit()
        }
    }

    Timer {
        id: shotDelay
        interval: 400
        onTriggered: win.takeShot()
    }

    // (30 updates a second while anything quick is happening, else 15, as in Plasma. The clock
    // moves on by the time that really passed: a timer fires late, never early, so adding up its
    // intervals would fall behind the real clock.)
    property real lastTick: Date.now()
    Timer {
        interval: scene.lively ? 33 : 66
        repeat: true
        running: !win.rendering
        onTriggered: {
            const now = Date.now()
            if (win.coverMode < 0) {
                win.animationTime = (now % 86400000) / 1000
                win.simNow += (now - win.lastTick) * win.speed
            }
            win.lastTick = now
            if (!hourSlider.pressed)
                hourSlider.value = (win.simNow - win.startOfDay(win.simNow)) / 3600000
        }
    }

    Item {
        id: canvas
        anchors.fill: parent
        // (Painted small and scaled up on a big screen, as main.qml's `picture`.)
        layer.enabled: width > 0 && height > 0
        layer.textureSize: scene.pictureSize(width, height)
        layer.smooth: scene.drawScale < 1

        // The picture this window shows a part of, as main.qml shares one over a row of screens
        // of different heights.
        readonly property var frame: {
            const n = Math.max(1, win.opts.screens || 1), here = Math.max(0, Math.min(n - 1, win.opts.screen || 0)), out = []
            for (let i = 0; i < n; i++)
                out.push({ name: "screen" + i, virtualX: width * i, virtualY: (win.opts.tops || [])[i] || 0,
                           width: width, height: i === here ? height : (win.opts.heights || [])[i] || height })
            return Screens.frameOf(Screens.frames(out), "screen" + here, height)
        }
        Scene {
            id: scene
            y: -canvas.frame.above
            width: parent.width
            height: parent.height + canvas.frame.above + canvas.frame.below
            // (Live, as in Plasma: the sky moves on every ten seconds, the clock every frame.)
            now: win.rendering ? win.simNow : Math.floor(win.simNow / 10000) * 10000
            animationTime: win.animationTime
            clock: win.simNow / 1000
            latitude: win.location.latitude
            longitude: win.location.longitude
            dpr: win.devicePixelRatio
            live: win.coverMode < 0
            style: win.style
            weatherEnabled: !win.opts.noWeather
            arrival: win.opts.arrived || 0
            islandOffset: win.opts.island || 0
            islandSize: win.opts.size || 1.35
            sunPath: win.opts.sun || "fitted"
            insets: ({ top: Math.max(canvas.frame.clear, canvas.frame.above + (win.opts.panels ? win.opts.panels[0] : 0)),
                       bottom: (win.opts.panels ? win.opts.panels[1] || 0 : 0) + canvas.frame.below, left: 0, right: 0 })
            fixedSky: win.opts.sky ? Sun.skyMoment(win.simNow, win.location.latitude, win.location.longitude, win.opts.sky) / 1000 : 0
            gagRate: win.opts.gags || 0.33
            force: win.opts.force || ""
            mouse: win.opts.mouse ? Qt.point(win.opts.mouse[0], win.opts.mouse[1] + canvas.frame.above) : null
            fogSide: win.opts.fog || 0
            lowBattery: !!win.opts.lowBattery
            // --poke KIND:HH:MM:SS asks for a crate (or brings mail) at that local time, for every
            // island; KIND@I:HH:MM:SS for island I alone (0 the leftmost).
            pokes: (win.opts.pokes || []).map(q => ({ kind: q[0].split("@")[0], t: win.localMs(win.date, q.slice(1).join(":")) / 1000,
                                                      to: q[0].includes("@") ? "screen" + q[0].split("@")[1] : "" }))
            // Pretend to be screen I of N side by side, each the size of this window.
            readonly property int screenCount: Math.max(1, win.opts.screens || 1)
            readonly property int screenIndex: Math.max(0, Math.min(screenCount - 1, win.opts.screen || 0))
            worldLeft: 0
            worldWidth: width * screenCount
            screenLeft: width * screenIndex
            readonly property real unitHere: canvas.frame.height * 0.52 * 0.42 * (win.opts.size || 1.35)
            // (Each where its screen draws it, --island along, as main.qml places them.)
            islands: {
                const n = win.opts.every ? screenCount : 1, out = []
                for (let i = 0; i < n; i++)
                    out.push({ name: "screen" + i, x: width * (i + 0.5 + (win.opts.island || 0)), unit: unitHere, gender: (win.opts.people || [])[i] || "man", variant: i % 3 })
                return out
            }
            myIsland: win.opts.every ? screenIndex : (screenIndex === 0 ? 0 : -1)
            showIsland: myIsland >= 0
            romance: !!win.opts.romance
            holidaySets: win.opts.noHolidays ? ({ jewish: false, israeli: false, christian: false, secular: false })
                                             : ({ jewish: true, israeli: true, christian: true, secular: true })
            keepShabbat: !win.opts.noShabbat
        }

        CoverEffect {
            anchors.fill: scene
            source: scene
            mode: Math.max(0, win.coverMode)
            active: win.coverMode >= 0
        }
    }

    footer: Pane {
        visible: !win.opts.bare
        RowLayout {
            anchors.fill: parent
            spacing: 12

            Label {
                text: new Date(win.simNow).toLocaleString(Qt.locale(), "yyyy-MM-dd HH:mm")
                      + "   sun " + scene.sun.elevation.toFixed(1) + "°   moon phase " + scene.moon.phase.toFixed(2)
                      + "   " + scene.weather.kind + (scene.holiday.days.length ? "   " + scene.holiday.days.join(", ") : "")
                      + (scene.holiday.shabbat ? "   Shabbat" : "") + (scene.arrival > 0 ? "   day " + scene.camp.days : "")
                      + "   " + (win.timeZone || "?") + " " + win.location.latitude.toFixed(2) + "," + win.location.longitude.toFixed(2)

            }
            Slider {
                id: hourSlider
                Layout.fillWidth: true
                from: 0; to: 24
                onMoved: win.simNow = win.startOfDay(win.simNow) + value * 3600000
            }
            Button { text: "−1 day"; onClicked: win.simNow -= 86400000 }
            Button { text: "+1 day"; onClicked: win.simNow += 86400000 }
            Button { text: "+30 days"; onClicked: win.simNow += 30 * 86400000 }
            ComboBox {
                model: ["Paused", "Real time", "1 min/s", "10 min/s", "1 h/s"]
                currentIndex: 1
                onActivated: win.speed = [0, 1, 60, 600, 3600][currentIndex]
            }
            ComboBox {
                model: ["Uncovered", "Covered: blur", "Covered: dim", "Covered: freeze only"]
                currentIndex: win.coverMode + 1
                onActivated: win.coverMode = currentIndex - 1
            }
            ComboBox {
                model: ["flat", "volcano", "ruins", "bamboo", "lighthouse"]
                currentIndex: model.indexOf(win.style)
                onActivated: win.style = currentText
            }
            Button { text: "Now"; onClicked: win.simNow = Date.now() }
        }
    }
}
