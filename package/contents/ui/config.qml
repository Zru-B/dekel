import QtQuick
import QtQuick.Controls as QQC2
import QtQuick.Layouts
import QtQuick.LocalStorage
import org.kde.kirigami as Kirigami
import org.kde.plasma.plasma5support as P5
import "calendar/place.mjs" as Place
import "calendar/cities.mjs" as Cities
import "calendar/holidays.mjs" as Holidays
import "world/screens.mjs" as Screens
import "actors/stats.mjs" as Stats

ColumnLayout {
    id: root

    property var configDialog
    property var wallpaperConfiguration

    property string cfg_Look
    property alias cfg_Weather: weather.checked
    property alias cfg_MouseReactions: mouseReactions.checked
    property real cfg_IslandOffset
    property string cfg_IslandSize
    property string cfg_TimeOfDay
    property alias cfg_OtherScreens: otherScreens.currentIndex
    property string cfg_IslandScreen
    property string cfg_Islander
    property alias cfg_Romance: romance.checked
    property string cfg_Calendars
    property string cfg_ResetProgress
    property bool resetPressed: false
    // What it was before the reset was asked for, so a second press can take it back.
    property string resetWas: ""
    property alias cfg_CoveredMode: coveredMode.currentIndex
    property alias cfg_CoverTrigger: coverTrigger.currentIndex
    property alias cfg_CoverScope: coverScope.currentIndex
    property bool cfg_AutoLocation
    property string cfg_Place
    property real cfg_Latitude
    property real cfg_Longitude
    // How the location is chosen, 0 from the time zone, 1 a city, 2 coordinates: set once from the
    // settings, then by the page (a city not yet picked would otherwise read as coordinates).
    property int locationMode: 0
    Component.onCompleted: locationMode = cfg_AutoLocation ? 0 : (cfg_Place !== "" ? 1 : 2)
    // The calendars ticked, as they are stored.
    function calendarList() { return [jewish.checked ? "jewish" : "", christian.checked ? "christian" : ""].filter(c => c).join(",") }

    // Grouped into sections, in the order you'd think of them: how it looks, who lives there,
    // other screens, the world around them, being covered by windows, their story. (How it is
    // drawn, its colours, how briskly they go about things and how often they get up to
    // something are not settings: there is one of each.)
    Kirigami.FormLayout {
        // Line up with Plasma's own "Wallpaper type" row (as the stock image wallpaper does):
        // the appearance page offers its layout as appearanceRoot.parentLayout.
        Component.onCompleted: {
            if (typeof appearanceRoot !== "undefined" && appearanceRoot.parentLayout)
                twinFormLayouts.push(appearanceRoot.parentLayout)
        }

        component Choice: QQC2.ComboBox {
            property real current
            signal picked(real value)
            textRole: "text"
            valueRole: "value"
            currentIndex: {
                let best = 0
                for (let i = 0; i < model.length; i++)
                    if (Math.abs(model[i].value - current) < Math.abs(model[best].value - current)) best = i
                return best
            }
            onActivated: picked(currentValue)
        }
        // The same for settings stored as words; `fallback` is shown for a value it doesn't know.
        component WordChoice: QQC2.ComboBox {
            property string current
            property string fallback
            signal picked(string value)
            textRole: "text"
            valueRole: "value"
            currentIndex: {
                const i = model.findIndex(m => m.value === current)
                return i >= 0 ? i : Math.max(0, model.findIndex(m => m.value === fallback))
            }
            onActivated: picked(currentValue)
        }
        component Section: Kirigami.Separator {
            Kirigami.FormData.isSection: true
        }
        // The rare moments of the story: a count and what it counts, a row each, the counts lined up.
        component StoryGroup: GridLayout {
            property var rows: []
            visible: rows.length > 0
            Kirigami.FormData.labelAlignment: Qt.AlignTop
            columns: 2
            columnSpacing: Kirigami.Units.smallSpacing * 2
            rowSpacing: 0
            Repeater {
                model: rows.length * 2
                delegate: QQC2.Label {
                    required property int index
                    readonly property var row: rows[Math.floor(index / 2)] || ({ n: 0, text: "" })
                    Layout.alignment: index % 2 ? Qt.AlignLeft : Qt.AlignRight
                    horizontalAlignment: index % 2 ? Text.AlignLeft : Text.AlignRight
                    Layout.maximumWidth: index % 2 ? Kirigami.Units.gridUnit * 22 : -1
                    wrapMode: Text.WordWrap
                    font.bold: index % 2 === 0
                    text: index % 2 ? row.text : row.n
                }
            }
        }

        // ---- appearance ----
        Section { Kirigami.FormData.label: i18n("Appearance") }

        // (Stored by the names in world/islands.mjs.)
        WordChoice {
            Kirigami.FormData.label: i18n("Island:")
            fallback: "flat"
            model: [
                { value: "flat", text: i18n("Lone palm") },
                { value: "volcano", text: i18n("Little volcano") },
                { value: "ruins", text: i18n("Old ruins") },
                { value: "bamboo", text: i18n("Bamboo grove") },
                { value: "lighthouse", text: i18n("Old lighthouse") },
            ]
            current: root.cfg_Look
            onPicked: value => root.cfg_Look = value
        }

        WordChoice {
            Kirigami.FormData.label: i18n("Time of day:")
            fallback: "clock"
            model: [
                { value: "clock", text: i18n("Follow the clock") },
                { value: "dawn", text: i18n("Always dawn") },
                { value: "sunrise", text: i18n("Always sunrise") },
                { value: "morning", text: i18n("Always morning") },
                { value: "midday", text: i18n("Always midday") },
                { value: "afternoon", text: i18n("Always afternoon") },
                { value: "golden", text: i18n("Always golden hour") },
                { value: "sunset", text: i18n("Always sunset") },
                { value: "dusk", text: i18n("Always dusk") },
                { value: "night", text: i18n("Always night") },
            ]
            current: root.cfg_TimeOfDay
            onPicked: value => root.cfg_TimeOfDay = value
        }

        // How far off the island is seen from. (Stored as the size it then has on screen:
        // small, medium, large.)
        WordChoice {
            Kirigami.FormData.label: i18n("Island distance:")
            fallback: "medium"
            model: [
                { value: "small", text: i18n("Far") },
                { value: "medium", text: i18n("Medium") },
                { value: "large", text: i18n("Close") },
            ]
            current: root.cfg_IslandSize
            onPicked: value => root.cfg_IslandSize = value
        }

        Choice {
            Kirigami.FormData.label: i18n("Island position:")
            model: [
                { value: -0.25, text: i18n("Left") },
                { value: -0.12, text: i18n("A little left") },
                { value: 0, text: i18n("Centre") },
                { value: 0.12, text: i18n("A little right") },
                { value: 0.25, text: i18n("Right") },
            ]
            current: root.cfg_IslandOffset
            onPicked: value => root.cfg_IslandOffset = value
        }

        // ---- the islander ----
        Section { Kirigami.FormData.label: i18n("The islander") }

        WordChoice {
            Kirigami.FormData.label: i18n("On this screen:")
            fallback: "man"
            model: [
                { value: "man", text: i18n("A man") },
                { value: "woman", text: i18n("A woman") },
            ]
            current: root.cfg_Islander
            onPicked: value => root.cfg_Islander = value
        }

        QQC2.CheckBox {
            id: mouseReactions
            Kirigami.FormData.label: i18n("Mouse:")
            text: i18n("Reacts to the pointer")
        }

        // ---- more than one screen ----
        Section { Kirigami.FormData.label: i18n("More than one screen") }

        QQC2.ComboBox {
            id: otherScreens
            Kirigami.FormData.label: i18n("Other screens show:")
            model: [i18n("Open sea"), i18n("An island with its own islander")]
        }

        // With open sea on the others, which screen has the island: ticked on the page of the
        // screen that has it; ticked on another's, it moves there. (Not to be unticked: the
        // island has to be somewhere.)
        QQC2.CheckBox {
            id: islandHere
            Kirigami.FormData.label: i18n("Island:")
            text: i18n("On this screen")
            visible: otherScreens.currentIndex === 0 && Qt.application.screens.length > 1 && story.screenName !== ""
            checked: story.islands.length > 0 && story.islands[0].name === story.screenName
            enabled: !checked
            onToggled: if (checked) root.cfg_IslandScreen = story.screenName
        }

        QQC2.CheckBox {
            id: romance
            Kirigami.FormData.label: i18n("Neighbours:")
            text: i18n("May fall in love")
            visible: otherScreens.currentIndex === 1
        }

        // ---- the world ----
        Section { Kirigami.FormData.label: i18n("The world") }

        QQC2.CheckBox {
            id: weather
            Kirigami.FormData.label: i18n("Weather:")
            text: i18n("Clouds, rain, storms and fog")
        }

        // The calendars whose days they keep (calendar/holidays.mjs calendarsFrom), stored as a
        // list; New Year's Eve, Halloween and his arrival day are kept whatever is ticked.
        QQC2.CheckBox {
            id: jewish
            Kirigami.FormData.label: i18n("Holidays:")
            text: i18n("Jewish: holidays, Shabbat and Israel's national days")
            checked: root.cfg_Calendars.split(",").includes("jewish")
            onToggled: root.cfg_Calendars = root.calendarList()
        }
        QQC2.CheckBox {
            id: christian
            text: i18n("Christian: Christmas and Easter")
            checked: root.cfg_Calendars.split(",").includes("christian")
            onToggled: root.cfg_Calendars = root.calendarList()
        }

        // Where the islands are, for the sun, moon and stars and the hours of the Jewish days: the
        // time zone's city, a city from the list (calendar/cities.mjs), or coordinates typed in.
        // A city sets the coordinates: the wallpaper reads only those and AutoLocation.
        QQC2.ComboBox {
            Kirigami.FormData.label: i18n("Location:")
            model: [i18n("From my time zone"), i18n("A city"), i18n("Coordinates")]
            currentIndex: root.locationMode
            onActivated: index => {
                // Where the islands are now, read before the switch below changes it: a city or
                // coordinates start from there, so nothing moves until one is picked or typed.
                const here = story.place
                root.locationMode = index
                root.cfg_AutoLocation = index === 0
                if (index === 1) {
                    // (The city chosen before, if there was one; else the nearest.)
                    const kept = city.indexOfZone(root.cfg_Place)
                    city.choose(kept >= 0 ? kept : Place.nearest(here.latitude, here.longitude))
                } else if (index === 2) {
                    root.cfg_Place = ""
                    root.cfg_Latitude = Math.round(here.latitude * 1e4) / 1e4
                    root.cfg_Longitude = Math.round(here.longitude * 1e4) / 1e4
                }
            }
        }

        QQC2.Label {
            visible: root.locationMode === 0
            Layout.maximumWidth: Kirigami.Units.gridUnit * 22
            wrapMode: Text.WordWrap
            font: Kirigami.Theme.smallFont
            opacity: 0.8
            readonly property var zoned: Place.cityOfZone(story.zone)
            readonly property int offset: Place.januaryOffset()
            text: zoned ? i18n("%1, from your time zone.", zoned.name)
                : offset === 0 ? i18n("Your time zone names no place, so the islands are on Null Island, at 0° 0°, where maps put what has no location. Choose a city to move them.")
                : i18n("Your time zone names no place, so the islands are on the equator, at your clock's longitude (%1°). Choose a city to move them.", offset / 4)
        }

        QQC2.ComboBox {
            id: city
            Kirigami.FormData.label: i18n("City:")
            visible: root.locationMode === 1
            // (Type to search: it completes the name.)
            editable: true
            Layout.minimumWidth: Kirigami.Units.gridUnit * 16
            model: Cities.CITIES.map(c => c.name)
            currentIndex: indexOfZone(root.cfg_Place)
            function choose(i) {
                if (i < 0)
                    return
                const c = Cities.CITIES[i]
                root.cfg_Place = c.zone
                root.cfg_Latitude = c.lat
                root.cfg_Longitude = c.lon
                root.cfg_AutoLocation = false
            }
            function indexOfZone(zone) { return Cities.CITIES.findIndex(c => c.zone === zone) }
            onActivated: index => choose(index)
            onAccepted: {
                const typed = editText.toLowerCase()
                let at = Cities.CITIES.findIndex(c => c.name.toLowerCase() === typed)
                if (at < 0)
                    at = Cities.CITIES.findIndex(c => c.name.toLowerCase().startsWith(typed))
                if (at >= 0)
                    choose(at)
                else
                    editText = currentText
            }
        }

        QQC2.TextField {
            Kirigami.FormData.label: i18n("Latitude:")
            visible: root.locationMode === 2
            // Filled in when shown: re-formatting it from the setting on every keystroke would
            // make typing impossible.
            onVisibleChanged: if (visible) text = root.cfg_Latitude.toFixed(4)
            Component.onCompleted: text = root.cfg_Latitude.toFixed(4)
            validator: DoubleValidator { bottom: -90; top: 90; decimals: 4; locale: "C"; notation: DoubleValidator.StandardNotation }
            onTextEdited: if (acceptableInput) root.cfg_Latitude = parseFloat(text)
        }

        QQC2.TextField {
            Kirigami.FormData.label: i18n("Longitude:")
            visible: root.locationMode === 2
            onVisibleChanged: if (visible) text = root.cfg_Longitude.toFixed(4)
            Component.onCompleted: text = root.cfg_Longitude.toFixed(4)
            validator: DoubleValidator { bottom: -180; top: 180; decimals: 4; locale: "C"; notation: DoubleValidator.StandardNotation }
            onTextEdited: if (acceptableInput) root.cfg_Longitude = parseFloat(text)
        }

        // ---- covered by windows ----
        Section { Kirigami.FormData.label: i18n("When windows cover the desktop") }

        QQC2.ComboBox {
            id: coveredMode
            Kirigami.FormData.label: i18n("The wallpaper:")
            model: [i18n("Freezes and blurs"), i18n("Freezes and dims"), i18n("Just freezes")]
        }

        QQC2.ComboBox {
            id: coverTrigger
            Kirigami.FormData.label: i18n("Counts as covered:")
            model: [i18n("A maximized or full-screen window"), i18n("Any open window")]
        }

        QQC2.ComboBox {
            id: coverScope
            Kirigami.FormData.label: i18n("Which screens:")
            model: [i18n("All screens together, when any is covered"), i18n("Only the screen the window is on")]
        }

        // ---- their story ----
        Section { Kirigami.FormData.label: story.who === "woman" ? i18n("Her story") : i18n("His story") }

        // The story so far of this screen's islander (of the first screen's, here over open sea),
        // counted from the plans since they arrived, a stretch at a time: how long, how often
        // they tried to get away, and the rare moments (actors/stats.mjs storyHighlights).
        QQC2.Label {
            Kirigami.FormData.label: i18n("On the island:")
            text: story.counting ? i18n("Counting…")
                : story.arrival > 0 ? i18np("1 day", "%1 days", Math.floor((story.now - story.arrival) / 86400))
                : i18n("Only just arrived")
        }
        QQC2.Label {
            Kirigami.FormData.label: i18n("Rescue attempts:")
            visible: !story.counting && story.highlights.rescue > 0
            text: story.highlights.rescue
        }
        StoryGroup { Kirigami.FormData.label: i18n("Rare moments:"); rows: story.highlights.rare }

        QQC2.Button {
            text: root.resetPressed ? i18n("Starts over when you apply (press again to keep going)") : i18n("Start over from day one")
            icon.name: root.resetPressed ? "edit-undo" : "view-refresh"
            onClicked: {
                if (root.resetPressed) {
                    root.cfg_ResetProgress = root.resetWas
                    root.resetPressed = false
                } else {
                    root.resetWas = root.cfg_ResetProgress
                    root.cfg_ResetProgress = String(Date.now())
                    root.resetPressed = true
                }
            }
        }
    }

    Item {
        id: story
        property bool counting: true
        property var highlights: ({ rescue: 0, rare: [] })
        property string zone: ""
        property real arrival: 0
        property real now: Date.now() / 1000
        property int next: 0
        property int last: 0
        property var counts: Stats.fresh()
        // Where the count kept in the store has reached (actors/stats.mjs keptCount), under this
        // screen's own key: each opening counts only the time since.
        property int keptAt: 0
        readonly property string keptKey: "story:" + (screenName || "-")
        function store() { return LocalStorage.openDatabaseSync("dekel.wallpaper", "", "Dekel progress", 10000) }
        function recall() {
            let kept = ""
            try {
                story.store().readTransaction(tx => {
                    const r = tx.executeSql("SELECT value FROM state WHERE key = ?", [story.keptKey])
                    kept = r.rows.length ? String(r.rows.item(0).value) : ""
                })
            } catch (e) {
                kept = ""
            }
            return Stats.keptCount(kept, story.context, story.next, story.last)
        }
        function keep() {
            try {
                story.store().transaction(tx => {
                    tx.executeSql("CREATE TABLE IF NOT EXISTS state (key TEXT PRIMARY KEY, value TEXT)")
                    tx.executeSql("INSERT OR REPLACE INTO state VALUES (?, ?)", [story.keptKey, Stats.keepCount(story.context, story.next, story.counts)])
                })
                story.keptAt = story.next
            } catch (e) {
                console.warn("Dekel: could not keep the story's count: " + e)
            }
        }

        // The islands as the wallpaper has them (main.qml islandList): one on every screen, left
        // to right, or one screen's alone (world/screens.mjs); who lives on each (this screen's as chosen on
        // this page, the others' as their screens last said); and which of them is this
        // screen's (the wallpaper notes its screen in its configuration), the first with open
        // sea here. Each islander has his own days (his own dice, hours and likes), so each
        // screen's page tells its own story.
        property var genders: ({})
        readonly property string screenName: root.wallpaperConfiguration ? (root.wallpaperConfiguration.ScreenName || "") : ""
        readonly property var islands: {
            const chosen = Screens.islandScreens(Qt.application.screens, root.cfg_OtherScreens === 1, root.cfg_IslandScreen)
            if (!chosen.length)
                return [{ name: "", gender: root.cfg_Islander || "man" }]
            return chosen.sort((a, b) => a.virtualX - b.virtualX)
                .map(s => ({ name: s.name, gender: s.name === screenName ? (root.cfg_Islander || "man") : (genders[s.name] || "man") }))
        }
        readonly property int me: Math.max(0, islands.findIndex(i => i.name === screenName))
        readonly property string who: (islands[me] || {}).gender || "man"

        // (No `sky`, as Scene's contexts have under a fixed time of day: the story counts his
        // real days, by the clock.)
        readonly property var place: Place.placeFor(zone, root.cfg_AutoLocation, root.cfg_Latitude, root.cfg_Longitude, Place.januaryOffset())
        readonly property var context: {
            return { lat: place.latitude, lon: place.longitude, gagRate: 0.33, weather: root.cfg_Weather, arrival: arrival,
                     pace: Stats.PACE, seed: me, me: me, romance: root.cfg_Romance,
                     islands: islands.map((isl, i) => ({ x: i, unit: 1, gender: isl.gender })),
                     calendar: Object.assign({ tz: -new Date().getTimezoneOffset() }, Holidays.calendarsFrom(root.cfg_Calendars)) }
        }
        onContextChanged: restart.restart()

        P5.DataSource {
            engine: "time"
            connectedSources: ["Local"]
            onNewData: (sourceName, data) => { if (data.Timezone) story.zone = data.Timezone }
        }

        Component.onCompleted: {
            const db = story.store()
            db.readTransaction(tx => {
                try {
                    const r = tx.executeSql("SELECT value FROM state WHERE key = 'arrival'")
                    story.arrival = r.rows.length ? Number(r.rows.item(0).value) || 0 : 0
                } catch (e) {
                    story.arrival = 0
                }
                try {
                    const rows = tx.executeSql("SELECT name, gender FROM islands"), genders = {}
                    for (let i = 0; i < rows.rows.length; i++)
                        genders[rows.rows.item(i).name] = rows.rows.item(i).gender
                    story.genders = genders
                } catch (e) {
                    story.genders = {}
                }
            })
            restart.restart()
        }

        Timer {
            id: restart
            interval: 300
            onTriggered: {
                story.now = Date.now() / 1000
                if (!(story.arrival > 0)) {
                    story.counting = false
                    story.highlights = { rescue: 0, rare: [] }
                    return
                }
                story.counts = Stats.fresh()
                story.next = Stats.slotAt(story.arrival, story.context)
                story.last = Stats.slotAt(story.now, story.context)
                const kept = story.recall()
                if (kept) {
                    story.counts = kept.counts
                    story.next = kept.next
                }
                story.keptAt = story.next
                story.counting = true
                step.start()
            }
        }
        // A few milliseconds at a time: the settings page runs inside plasmashell, so a long
        // count in one go would stall the desktop (panels, the wallpaper) until it finished.
        Timer {
            id: step
            interval: 30
            repeat: true
            onTriggered: {
                const until = Date.now() + 6
                while (story.next < story.last && Date.now() < until) {
                    const to = Math.min(story.last, story.next + 40)
                    Stats.tally(story.counts, story.next, to, story.context)
                    story.next = to
                }
                // (Kept now and then while it counts, so a page closed part way loses little.)
                if (story.next >= story.last || story.next - story.keptAt >= 4000)
                    story.keep()
                if (story.next >= story.last) {
                    stop()
                    story.counts.raids = Stats.raids(story.arrival, story.now, story.context)
                    story.highlights = Stats.storyHighlights(story.counts)
                    story.counting = false
                }
            }
        }
    }
}
