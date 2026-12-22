import QtQuick
import QtQuick.Shapes
import "shelter.mjs" as Shelter
import "../actors/camp.mjs" as CampPlan
import "boat.mjs" as Boat
import "decor.mjs" as Decor
import "shadow.mjs" as Shadow
import "steady.mjs" as Steady
import "inked.mjs" as Inked

// The camp, drawn from the scene's `camp` (choreography.mjs campAt) and the islander's state: the
// shelter at its stage, the tally board, the pile of materials, (part "front", since they lie
// nearer the sea than he stands to fetch them) the logs a storm washed up, and (part "privy", at
// its own depth at the far end of the island) his outhouse and its flowers. Positions come from
// the look's `islandPoint(u, v)`, sizes from `kAt(v)` (pixels per puppet unit at that depth).
Item {
    id: camp

    required property var look
    property var plan: ({ stage: 0, step: 0, days: 0, pile: 0, logs: [] })
    property var st: ({ props: {} })
    property var pal: ({})
    property var kAt: v => 1
    property string part: "back"
    // Night darkens the colours that aren't from the look's palette (which darkens by itself).
    property real night: 0
    property real time: 0
    // The clock (epoch seconds), for what happens when: the sandcastles' fates.
    property real clock: 0
    // Today's holidays (calendar/holidays.mjs), and how long ago the Tu BiShvat palm went in.
    property var holiday: ({ days: [], shabbat: false, hanukkah: 0, hanukiahByShabbat: 0, sinceSunset: -1, eve: [] })
    property real seedlingAge: -1

    // (Kept while unchanged, world/steady.mjs: his state is new every frame, his things
    // seldom change.)
    readonly property var memo: ({})
    readonly property var props: Steady.keep(memo, "props", st.props || {})
    readonly property int renderer: Shape.CurveRenderer
    // How far the shelter's right-hand wall and roof face the light: 0 with the light from the
    // left, when they are in shade, to 1 from the right; and how dark the shade under its eaves.
    readonly property point site: look.islandPoint(CampPlan.SITE.u, CampPlan.SITE.v)
    readonly property real facing: Math.max(0, Math.min(1, 0.5 + 2 * look.lightSide(look.islandX + site.x)))
    readonly property real eaves: (0.28 + 0.3 * look.shadowStrength) * (1 - 0.45 * night)
    // The shelter's shadow on the sand, in island units (world/shadow.mjs), for the look to lay
    // down with the palms' (under the bushes, and one with theirs where they cross). It stands
    // about a quarter of the beach's depth deep.
    readonly property var shadow: {
        if (part !== "back" || !look.shadowDir)
            return []
        const unit = kAt(CampPlan.SITE.v) / (look.islandW * 0.42)
        return Shelter.shelterBlocks(plan.stage, plan.step).reduce((all, b) => all.concat(Shadow.blockShadow({
            u0: CampPlan.SITE.u + b.x0 * unit, u1: CampPlan.SITE.u + b.x1 * unit, v0: CampPlan.SITE.v - 0.26, v1: CampPlan.SITE.v,
            lift: b.lift * unit, top: b.top * unit }, look.shadowDir)), [])
    }

    function color(role) {
        if (role === "eave")
            return Qt.rgba(0.22, 0.12, 0.05, eaves)
        // (A light: as bright by night as by day.)
        if (role === "lamp")
            return "#ffd27a"
        const c = baseColor(role)
        // Palette colours darken with the scene by themselves; the rest are tinted towards the
        // night and dimmed, so nothing glows in the dark.
        return ["wood", "woodDark", "woodMid", "wallSide", "leaf", "leafDark", "leafMid", "leafSide", "leafLit", "leafDeep", "sandLit", "sandShade", "stone", "stoneSide", "stoneDark"].includes(role) ? c
            : Qt.darker(Qt.tint(c, Qt.rgba(0.08, 0.1, 0.2, 0.55 * night)), 1 + 1.6 * night)
    }

    function baseColor(role) {
        switch (role) {
        case "wood": return pal.trunk || "#9a6a45"
        case "woodDark": return pal.trunkDark || "#6e4730"
        case "wallSide": return Qt.tint(pal.trunkDark || "#6e4730", Qt.alpha(Qt.lighter(pal.trunk || "#9a6a45", 1.12), facing))
        case "roofSide": return Qt.tint("#b48943", Qt.alpha("#efcb80", facing))
        case "leaf": return pal.leaf || "#3f8f5a"
        case "leafDark": return pal.leafDark || "#2a6a48"
        case "woodMid": return Qt.tint(pal.trunk || "#9a6a45", Qt.alpha(pal.trunkDark || "#6e4730", 0.4))
        case "leafMid": return Qt.tint(pal.leaf || "#3f8f5a", Qt.alpha(pal.leafDark || "#2a6a48", 0.4))
        case "leafSide": return Qt.tint(pal.leafDark || "#2a6a48", Qt.alpha(pal.leaf || "#3f8f5a", facing))
        case "leafLit": return Qt.lighter(Qt.tint(pal.leaf || "#3f8f5a", Qt.rgba(0.75, 0.85, 0.3, 0.2)), 1.08)
        case "leafDeep": return Qt.darker(pal.leafDark || "#2a6a48", 1.45)
        case "straw": return "#dcb56c"
        case "husk": return "#7d5233"
        case "huskDark": return "#5f3d25"
        case "face": return "#f1e3c4"
        case "strawDark": return "#b48943"
        // (The sailcloth weathered, its stripe faded.)
        case "canvas": return "#e6dcc0"
        case "canvasDark": return "#bdb08f"
        case "stripe": return "#c2805c"
        case "shade": return Qt.rgba(0.16, 0.1, 0.07, 0.78)
        case "rope": return "#cdb98e"
        case "flag": return "#e2493b"
        case "foam": return pal.foam || "white"
        case "sandLit": return pal.sandLit || "#f3d9a4"
        case "sandShade": return pal.sandShade || "#d9b07a"
        // (The stones of a footing: the beach's rocks.)
        case "stone": return Qt.tint(pal.rock || "#8f8a80", Qt.rgba(0.6, 0.59, 0.55, 0.5))
        case "stoneSide": return Qt.darker(Qt.tint(pal.rock || "#8f8a80", Qt.rgba(0.6, 0.59, 0.55, 0.5)), 1.22)
        case "stoneDark": return Qt.darker(pal.rock || "#8f8a80", 1.5)
        case "trunk": return pal.trunk || "#9a6a45"
        case "candle": return "#f4efe0"
        case "white": return "#f7f7f2"
        case "flagBlue": return "#1f5fbf"
        case "steel": return "#6b7179"
        case "wine": return "#8b1e3f"
        case "egg0": return "#f4a7c0"
        case "egg1": return "#9fd3f0"
        case "egg2": return "#f6dc6b"
        case "egg3": return "#a6dd9a"
        }
        return "magenta"
    }

    // Draws a list of shelter.mjs parts at island point (u, v); lit by the look's light
    // (SceneryLight) when given the `box` they lie in, in puppet units round (u, v).
    component Parts: Item {
        id: group
        property var parts: []
        property real u: 0
        property real v: 0
        property rect box: Qt.rect(0, 0, 0, 0)
        readonly property point at: camp.look.islandPoint(u, v)
        readonly property real k: camp.kAt(v)
        x: at.x
        y: at.y

        // (Lit, it is kept as a picture: the light on it turns with the sun, not from frame to
        // frame, and reading its outline for the light is the costly part. Such a group stands
        // where the island point puts it, neither moved nor scaled by anything it is in.)
        Kept {
            on: group.box.width > 0
            grid: camp.look.frontGrid
            pixels: camp.look.frontPixels
            from: Qt.point(camp.look.islandX + group.x, camp.look.islandBase + group.y)
            bounds: Qt.rect(group.box.x * group.k - 2, group.box.y * group.k - 2, group.box.width * group.k + 4, group.box.height * group.k + 4)

            Lit {
                bounds: Qt.rect(group.box.x * group.k, group.box.y * group.k, group.box.width * group.k, group.box.height * group.k)
                layer.effect: SceneryLight {
                    look: camp.look
                    atX: camp.look.islandX + group.x
                    reach: 5 * group.k
                    ground: -group.box.y / group.box.height
                    lift: 14 / group.box.height
                    occlusion: 0.25
                }
                Repeater {
                    // (The same parts worked out again are not drawn again.)
                    readonly property var memo: ({})
                    model: Steady.keep(memo, "parts", group.parts)
                    delegate: Shape {
                        required property var modelData
                        // Solid pieces inked round; lines drawn darker, towards the ink.
                        readonly property bool inkIt: !!modelData.fill && !modelData.fade && !modelData.plain && modelData.fill !== "shade"
                        scale: group.k
                        transformOrigin: Item.TopLeft
                        preferredRendererType: camp.renderer
                        ShapePath {
                            fillColor: modelData.fill ? camp.color(modelData.fill) : "transparent"
                            // Lit from above, deepening towards the ground; or a shade that
                            // fades out (`fade`).
                            fillGradient: modelData.fill ? (modelData.fade ? faded : painted) : null
                            readonly property var painted: LinearGradient {
                                x1: 0; y1: -90; x2: 0; y2: 0
                                GradientStop { position: 0; color: Qt.lighter(camp.color(modelData.fill || "wood"), 1.14) }
                                GradientStop { position: 1; color: Qt.darker(camp.color(modelData.fill || "wood"), 1.12) }
                            }
                            readonly property var faded: LinearGradient {
                                x1: 0; y1: modelData.fade ? modelData.fade[0] : 0; x2: 0; y2: modelData.fade ? modelData.fade[1] : 1
                                GradientStop { position: 0; color: camp.color(modelData.fill || "eave") }
                                GradientStop { position: 0.45; color: Qt.alpha(camp.color(modelData.fill || "eave"), camp.eaves * 0.45) }
                                GradientStop { position: 1; color: Qt.alpha(camp.color(modelData.fill || "eave"), 0) }
                            }
                            strokeColor: inkIt ? camp.look.inkColor
                                : modelData.stroke ? Qt.tint(camp.color(modelData.stroke), Qt.alpha(camp.look.inkColor, 0.55)) : "transparent"
                            strokeWidth: inkIt ? camp.look.inkWidth / group.k : (modelData.stroke ? modelData.width : 0)
                            capStyle: ShapePath.FlatCap
                            joinStyle: inkIt ? ShapePath.RoundJoin : ShapePath.MiterJoin
                            PathSvg { path: modelData.d }
                        }
                        // The grain of the wood in a plank or a post.
                        ShapePath {
                            strokeColor: Qt.alpha(camp.look.inkColor || "black", 0.55)
                            strokeWidth: camp.look.inkWidth * 0.75 / group.k
                            fillColor: "transparent"
                            capStyle: ShapePath.RoundCap
                            PathSvg { path: inkIt && (modelData.fill === "wood" || modelData.fill === "woodDark" || modelData.fill === "wallSide") ? Inked.grain(modelData.d, modelData.d.length) : "" }
                        }
                    }
                }
            }
        }
    }

    // The soft shade on the sand where something of the camp stands, at island point (u, v);
    // x, y, w and d in puppet units.
    component Foot: ContactShadow {
        property real u: 0
        property real v: 0
        property real fx: 0
        property real fy: 0
        readonly property point o: camp.look.islandPoint(u, v)
        readonly property real k: camp.kAt(v)
        look: camp.look
        x: o.x + fx * k
        y: o.y + fy * k
    }

    // ---- privy: the outhouse (its frame, then all of it), its door as far open as he has it,
    // and the flowers that come up round the spot over the weeks ------------------------------
    Item {
        id: privy
        readonly property int stage: camp.plan.privy || 0
        // Somebody is inside while he is shut in it; by night there is a light in there then.
        readonly property bool taken: !!camp.st.indoors && !!camp.st.indoors.shut
        readonly property bool lit: taken && camp.night > 0.35
        readonly property real days: camp.plan.days || 0
        readonly property var blooms: camp.part === "privy" && camp.night < 0.25 ? Shelter.blooms(days) : []
        visible: camp.part === "privy"

        Foot {
            u: CampPlan.PRIVY.u
            v: CampPlan.PRIVY.v
            fx: 3
            w: 60 * k
            d: 7 * k
            amount: privy.stage >= 2 ? 1 : (privy.stage === 1 ? 0.4 : 0)
        }
        // (One list, so one lit layer: the outhouse, then the flowers at its foot.)
        Parts {
            readonly property var mine: camp.part === "privy" ? Shelter.privyAll(privy.stage, camp.props.door || 0, privy.lit, privy.days) : []
            visible: mine.length > 0
            u: CampPlan.PRIVY.u
            v: CampPlan.PRIVY.v
            box: Qt.rect(-66, -126, 132, 146)
            parts: mine
        }
        // The light of it, through the moon in the door.
        Rectangle {
            readonly property point o: camp.look.islandPoint(CampPlan.PRIVY.u, CampPlan.PRIVY.v)
            readonly property real k: camp.kAt(CampPlan.PRIVY.v)
            visible: privy.lit && privy.stage >= 2
            x: o.x - 15 * k
            y: o.y - 68 * k
            width: 30 * k
            height: 30 * k
            radius: width / 2
            gradient: Gradient {
                GradientStop { position: 0; color: Qt.rgba(1, 0.82, 0.48, 0.0) }
                GradientStop { position: 0.5; color: Qt.rgba(1, 0.82, 0.48, 0.34 + (privy.lit ? 0.05 * Math.sin(camp.time * 7) : 0)) }
                GradientStop { position: 1; color: Qt.rgba(1, 0.82, 0.48, 0.0) }
            }
        }
        // And what the flowers bring, on a fine day (docs/SPOILERS.md).
        Repeater {
            model: Math.min(2, privy.blooms.length)
            delegate: Item {
                id: flutter
                required property int index
                readonly property point o: camp.look.islandPoint(CampPlan.PRIVY.u, CampPlan.PRIVY.v)
                readonly property real k: camp.kAt(CampPlan.PRIVY.v)
                // From one flower to the next, every few seconds, bobbing as it goes.
                readonly property real turn: camp.time / (5.5 + 1.5 * index) + index * 0.37
                readonly property var from: privy.blooms[(Math.floor(turn) * (index + 2)) % privy.blooms.length] || ({ x: 0, y: 0 })
                readonly property var to: privy.blooms[((Math.floor(turn) + 1) * (index + 2)) % privy.blooms.length] || ({ x: 0, y: 0 })
                readonly property real f: Math.min(1, (turn - Math.floor(turn)) * 1.6)
                readonly property real e: f * f * (3 - 2 * f)
                readonly property real flap: Math.abs(Math.sin(camp.time * (f < 1 ? 17 : 5) + index))
                x: o.x + (from.x + (to.x - from.x) * e) * k
                y: o.y + (from.y + (to.y - from.y) * e - 9 * Math.sin(Math.PI * f) - 2.5 + 1.2 * Math.sin(camp.time * 6 + index)) * k
                Repeater {
                    model: 2
                    delegate: Rectangle {
                        required property int index
                        width: 3.4 * flutter.k * (0.25 + 0.75 * flutter.flap)
                        height: 4.2 * flutter.k
                        radius: width / 2
                        x: index === 0 ? -width : 0
                        y: -height / 2
                        color: camp.color(flutter.index === 0 ? "egg2" : "white")
                        border.color: Qt.alpha(camp.look.inkColor, 0.7)
                        border.width: 0.6
                    }
                }
            }
        }
    }

    // ---- shelterFront: what of the shelter stands in front of him as he lies asleep inside ----
    // (Drawn again, over him: the lean-to's planks, near post and roof. Only while he is in.)
    Parts {
        readonly property var mine: camp.part === "shelterFront" && camp.st.indoors && camp.st.indoors.front
            ? Shelter.shelterFront(camp.plan.stage, camp.plan.step) : []
        visible: mine.length > 0
        u: CampPlan.SITE.u
        v: CampPlan.SITE.v
        box: Qt.rect(-148, -234, 300, 272)
        parts: mine
    }

    // ---- back: shelter, tally board, pile ---------------------------------------------------
    Item {
        visible: camp.part === "back"

        Repeater {
            model: Shelter.shelterFeet(camp.plan.stage, camp.plan.step)
            delegate: Foot {
                required property var modelData
                u: CampPlan.SITE.u
                v: CampPlan.SITE.v
                fx: modelData.x
                fy: modelData.y
                w: modelData.w * k
                d: modelData.d * k
                amount: modelData.a
            }
        }
        Foot {
            u: CampPlan.TALLY.u
            v: CampPlan.TALLY.v
            w: 7 * k
            d: 2 * k
            amount: camp.plan.days > 0 ? 1 : 0
        }
        Foot {
            u: CampPlan.PILE.u
            v: CampPlan.PILE.v
            fx: 2
            w: 34 * k
            d: 5 * k
            amount: camp.plan.pile + (camp.props.dropped ? 1 : 0) > 0 ? 0.8 : 0
        }

        Parts {
            u: CampPlan.SITE.u
            v: CampPlan.SITE.v
            box: Qt.rect(-148, -234, 300, 272)
            parts: Shelter.shelterParts(camp.plan.stage, camp.plan.step)
        }

        Parts {
            visible: camp.plan.days > 0
            u: CampPlan.TALLY.u
            v: CampPlan.TALLY.v
            box: Qt.rect(-32, -64, 64, 70)
            parts: Shelter.tallyParts(camp.plan.days)
        }

        Parts {
            visible: camp.plan.pile + (camp.props.dropped ? 1 : 0) > 0
            u: CampPlan.PILE.u
            v: CampPlan.PILE.v
            box: Qt.rect(-36, -24, 76, 30)
            parts: Shelter.pileParts(camp.plan.pile + (camp.props.dropped ? 1 : 0))
        }
    }

    // ---- back: his coconut friend on its stump, dozing at night ------------------------------
    Item {
        id: friendSpot
        readonly property var at: camp.plan.friend || null
        readonly property point o: at ? camp.look.islandPoint(at.u, at.v) : Qt.point(0, 0)
        readonly property real k: at ? camp.kAt(at.v) * 1.4 : 1
        visible: camp.part === "back" && !!at
        ContactShadow {
            look: camp.look
            x: friendSpot.o.x
            y: friendSpot.o.y
            w: 10 * friendSpot.k
            d: 2.8 * friendSpot.k
            amount: Math.max(0, 1 - 3 * (camp.plan.friendLift || 0))
        }
        // Lifted up into a pale beam now and then, very late at night, and set down again.
        Lit {
            id: friendLit
            at: Qt.point(friendSpot.o.x, friendSpot.o.y - (camp.plan.friendLift || 0) * 110 * friendSpot.k)
            bounds: Qt.rect(-13 * friendSpot.k, -37 * friendSpot.k, 26 * friendSpot.k, 40 * friendSpot.k)
            layer.effect: SceneryLight {
                look: camp.look
                atX: camp.look.islandX + friendLit.at.x
                reach: 4 * friendSpot.k
                ground: 37 / 40
                lift: 6 / 40
                occlusion: 0.25
            }
            CoconutFriend {
                k: friendSpot.k
                // (Asleep at night, and when it nods off in the middle of a chat.)
                sleepy: !!camp.plan.friendAsleep || (camp.props.friendSays || {}).icon === "zzz"
                wood: camp.color("wood")
                woodDark: camp.color("woodDark")
                leaf: camp.color("leaf")
                husk: camp.color("husk")
                huskDark: camp.color("huskDark")
                face: camp.color("face")
                ink: camp.look.inkColor
                inkWidth: camp.look.inkWidth / friendSpot.k
            }
        }
        // Little z's drifting up from it at night, once he has turned in (it keeps him company
        // through the evening).
        Repeater {
            model: friendSpot.visible && camp.plan.friendAsleep ? 2 : 0
            delegate: Text {
                required property int index
                readonly property real life: (camp.time / 3 + index * 0.5) % 1
                x: friendSpot.o.x + (4 + 8 * life) * friendSpot.k
                y: friendSpot.o.y - (30 + 18 * life) * friendSpot.k
                text: "z"
                antialiasing: true
                font.pixelSize: Math.max(6, (5 + 3 * life) * friendSpot.k)
                font.bold: true
                color: "#dfe6f5"
                opacity: Math.sin(Math.PI * life) * 0.8
                renderType: Text.QtRendering
            }
        }
    }

    // ---- front: the boat ----------------------------------------------------------------------
    // On the beach while he builds it; during the launch the brain says where it is. Afloat, the
    // part below the waterline is cut off, so it sits in the water and can sink out of sight.
    Item {
        id: boat
        readonly property var launched: camp.props.boat || null
        readonly property var scheduled: camp.plan.boat || null
        readonly property var shown: launched ? launched
            : (scheduled && !scheduled.launching && !scheduled.gone
               ? { at: CampPlan.BOAT_SITE, built: scheduled.built, tilt: 0, sink: 0, afloat: false } : null)
        readonly property point at: shown ? camp.look.islandPoint(shown.at.u, shown.at.v) : Qt.point(0, 0)
        readonly property real k: camp.kAt(shown ? shown.at.v : 0)
        visible: camp.part === "front" && shown !== null

        Item {
            x: boat.at.x - 90 * boat.k
            y: boat.at.y - 140 * boat.k
            width: 180 * boat.k
            height: (140 + (boat.shown && boat.shown.afloat ? Boat.DRAFT * 0.3 : 20)) * boat.k
            clip: !!boat.shown && boat.shown.afloat

            Item {
                x: 90 * boat.k
                y: (140 + (boat.shown ? boat.shown.sink : 0)) * boat.k
                rotation: boat.shown ? boat.shown.tilt : 0

                Repeater {
                    model: boat.shown ? Boat.boatParts(boat.shown.built) : []
                    delegate: Shape {
                        required property var modelData
                        scale: boat.k
                        transformOrigin: Item.TopLeft
                        preferredRendererType: camp.renderer
                        ShapePath {
                            fillColor: modelData.fill ? camp.color(modelData.fill) : "transparent"
                            // Lit from above, deepening towards the ground.
                            fillGradient: modelData.fill ? painted : null
                            readonly property var painted: LinearGradient {
                                x1: 0; y1: -90; x2: 0; y2: 0
                                GradientStop { position: 0; color: Qt.lighter(camp.color(modelData.fill || "wood"), 1.14) }
                                GradientStop { position: 1; color: Qt.darker(camp.color(modelData.fill || "wood"), 1.12) }
                            }
                            strokeColor: modelData.stroke ? camp.color(modelData.stroke) : "transparent"
                            strokeWidth: modelData.stroke ? modelData.width : 0
                            capStyle: ShapePath.FlatCap
                            PathSvg { path: modelData.d }
                        }
                    }
                }
            }
        }

        // Foam along its waterline, and air bubbles as it goes down.
        Rectangle {
            visible: !!boat.shown && boat.shown.afloat && boat.shown.sink < 40
            x: boat.at.x - 62 * boat.k
            y: boat.at.y - 1.5 * boat.k
            width: 124 * boat.k
            height: Math.max(1, 3 * boat.k)
            radius: height / 2
            color: camp.color("foam")
            opacity: 0.85
        }
        Repeater {
            model: boat.visible && boat.shown && boat.shown.sink > 4 ? 6 : 0
            delegate: Rectangle {
                required property int index
                readonly property real life: (camp.time * 0.9 + index / 6) % 1
                readonly property real r: (1.5 + index % 3) * boat.k
                x: boat.at.x + (-30 + index * 12) * boat.k - r
                y: boat.at.y - life * 26 * boat.k - r
                width: 2 * r
                height: 2 * r
                radius: r
                color: "transparent"
                border.color: camp.color("foam")
                border.width: Math.max(1, 0.8 * boat.k)
                opacity: 1 - life
            }
        }
    }

    // ---- holidays ---------------------------------------------------------------------------------
    // What stands on the island today, back (behind him) or front: Shabbat's table and candles,
    // the menorah, the Seder table, the sukkah, the flag and mangal, a bonfire, a basket of
    // coconuts, painted eggs, a carved coconut, a birthday cake, and the palm seedling. Each has
    // the points where its flames burn (lit in the evening), or its smoke rises.
    readonly property var decorations: {
        const h = holiday, on = d => (h.days || []).includes(d), out = []
        const evening = h.sinceSunset >= 0
        const add = (spot, item, front, lit, kind) => out.push({ u: spot.u, v: spot.v, parts: item.parts, flames: item.flames,
                                                                 front: front, lit: lit, kind: kind || "flame" })
        if (h.shabbat) {
            add(Decor.TABLE, Decor.shabbatTable(), true, h.candles || (evening && h.sinceSunset < 4 * 3600 && h.weekday === 5))
            // In Hanukkah the hanukiah stands by it: on Friday lit with the candles, for three
            // hours from sunset; on Saturday not until Shabbat is out (then on the table, below).
            if (h.hanukiahByShabbat > 0)
                add(Decor.HANUKIAH_STAND, Decor.menorah(h.hanukiahByShabbat, true), true,
                    h.weekday === 5 && h.sinceSunset < 3 * 3600)
        } else if (h.hanukkah > 0) add(Decor.TABLE, Decor.menorah(h.hanukkah), true, evening && h.sinceSunset < 3 * 3600)
        else if ((h.eve || []).includes("pesach")) add(Decor.TABLE, Decor.sederTable(), true, true)
        else if (on("anniversary")) add(Decor.TABLE, Decor.cake(), true, true)
        if (on("halloween")) add({ u: Decor.TABLE.u + 0.3, v: Decor.TABLE.v + 0.05 }, Decor.carvedCoconut(), true, true, "glow")
        if (on("sukkot")) add(Decor.SUKKAH, Decor.sukkah(), false, false)
        if (on("yomHaatzmaut")) {
            add(Decor.FLAG, Decor.israelFlag(), false, false)
            add(Decor.GRILL, Decor.grill(), true, true, "smoke")
        }
        if (on("lagBaomer") && evening) add(Decor.BONFIRE, Decor.bonfire(), true, true, "fire")
        if (on("shavuot")) add(Decor.BASKET, Decor.basket(), false, false)
        if (on("easter")) Decor.EGGS.forEach((e, i) => add(e, Decor.egg(i), true, false))
        if (seedlingAge >= 0) add(Decor.SEEDLING, Decor.seedling(Math.min(1, seedlingAge / (3 * 365 * 86400))), true, false)
        // (Handed on only when it has changed: the holiday it is worked out from changes every
        // minute, with the hour in it.)
        return Steady.keep(memo, "decorations", out)
    }

    // The ones that stand in front (the table and what is on it, the hanukiah's stand, a bonfire,
    // eggs, the seedling) are drawn one by one by the look, each at the depth it stands (part
    // "decor", `pick`), so he walks in front of them, or sits behind them at the table. The rest
    // (the sukkah, the flag, the basket) once, at the privy's depth, in front of the bushes.
    property int pick: -1
    readonly property var frontDecorations: decorations.filter(d => d.front)
    readonly property int frontCount: frontDecorations.length

    Repeater {
        model: camp.part === "decor" ? (camp.pick >= 0 ? camp.frontDecorations.slice(camp.pick, camp.pick + 1) : [])
             : camp.part === "privy" ? camp.decorations.filter(d => !d.front) : []
        delegate: Parts {
            id: deco
            required property var modelData
            u: modelData.u
            v: modelData.v
            parts: modelData.parts

            // Flames flicker; a fire is three tongues and a glow; smoke puffs rise and spread;
            // a carved coconut glows through its face.
            Repeater {
                model: deco.modelData.lit ? deco.modelData.flames : []
                delegate: Item {
                    required property var modelData
                    required property int index
                    readonly property string kind: deco.modelData.kind
                    readonly property real flicker: 0.85 + 0.15 * Math.sin(camp.time * 13 + index * 2.1) * Math.sin(camp.time * 7.3 + index)
                    x: modelData.x * deco.k
                    y: modelData.y * deco.k

                    Rectangle {
                        visible: parent.kind === "flame"
                        readonly property real h: 4.2 * deco.k * parent.flicker
                        x: -1.3 * deco.k
                        y: -h
                        width: 2.6 * deco.k
                        height: h
                        radius: width / 2
                        color: "#ffcf5a"
                        Rectangle {
                            anchors.horizontalCenter: parent.horizontalCenter
                            y: parent.height * 0.45
                            width: parent.width * 0.5
                            height: parent.height * 0.5
                            radius: width / 2
                            color: "#fff4c4"
                        }
                    }
                    Rectangle {
                        visible: parent.kind === "glow"
                        readonly property real r: 1.6 * deco.k * parent.flicker
                        x: -r
                        y: -r
                        width: 2 * r
                        height: 2 * r
                        radius: r
                        color: "#ff9a2e"
                        opacity: 0.4 + 0.6 * Math.max(camp.night, 0.3)
                    }
                    Repeater {
                        model: parent.kind === "fire" ? 3 : 0
                        delegate: Rectangle {
                            required property int index
                            readonly property real f: 0.75 + 0.25 * Math.sin(camp.time * (9 + index * 3) + index * 1.7)
                            readonly property real h: (13 + 5 * (1 - Math.abs(index - 1))) * deco.k * f
                            x: (-7 + index * 5) * deco.k - width / 2
                            y: -h
                            width: 5.5 * deco.k
                            height: h
                            radius: width / 2
                            color: index === 1 ? "#ffd75e" : "#ff8a3a"
                        }
                    }
                    Rectangle {
                        visible: parent.kind === "fire"
                        readonly property real r: 40 * deco.k
                        x: -r
                        y: -r * 0.8
                        width: 2 * r
                        height: 1.6 * r
                        radius: r
                        color: "#ffb24a"
                        opacity: 0.18 * camp.night * parent.flicker
                    }
                    Repeater {
                        model: parent.kind === "smoke" ? 4 : 0
                        delegate: Rectangle {
                            required property int index
                            readonly property real life: (camp.time / 3 + index / 4) % 1
                            readonly property real r: (2 + life * 6) * deco.k
                            x: Math.sin(life * 4 + index) * 4 * deco.k - r
                            y: -life * 34 * deco.k - r
                            width: 2 * r
                            height: 2 * r
                            radius: r
                            color: "#d8d8d8"
                            opacity: 0.7 * (1 - life)
                        }
                    }
                }
            }
        }
    }

    // ---- sandcastles (part "castles", drawn at the depth they stand) -------------------------------
    // The one he is building (the brain's props), and those standing: each crumbles away over its
    // last twenty minutes, unless he treads it flat first (the ruin lies there a while) or a
    // wave takes it (it slumps as the water reaches it, and leaves a wet lump that soon goes).
    // (Counted Repeaters: their lists are rebuilt every frame, and a Repeater given a new list
    // rebuilds all its delegates.)
    readonly property var castleList: camp.part === "castles"
        ? (camp.plan.castles || []).concat(camp.props.castle ? [camp.props.castle] : []) : []
    Repeater {
        model: camp.castleList.length
        delegate: Parts {
            id: castle
            required property int index
            readonly property var c: camp.castleList[index] || ({ at: { u: 0, v: 0 }, built: 0 })
            readonly property bool building: c.built !== undefined
            readonly property real trod: !building && c.trodAt !== null ? camp.clock - c.trodAt : -1
            readonly property real wash: !building && c.waveAt !== null ? camp.clock - c.waveAt : -1
            // (The water reaches its foot 0.8 seconds into the wave; it has slumped by 2.)
            readonly property real slump: wash >= 0.8 ? Math.min(1, (wash - 0.8) / 1.2) : 0
            readonly property int stage: building ? c.built : (slump >= 1 ? 5 : (trod >= 0 ? 4 : 3))
            readonly property real fade: building ? 1
                : stage === 5 ? (c.gone - camp.clock) / 100
                : stage === 4 ? (c.trodAt + 720 - camp.clock) / 120
                : (c.crumbled - camp.clock) / 1200
            u: c.at.u
            v: c.at.v
            parts: Shelter.castleParts(stage)
            visible: building || (camp.clock < c.gone && fade > 0)
            opacity: Math.max(0, Math.min(1, fade))
            transform: Scale { yScale: castle.stage === 5 ? 1 : 1 - 0.6 * castle.slump; xScale: castle.stage === 5 ? 1 : 1 + 0.15 * castle.slump }
        }
    }

    // ---- back: the wave that takes a sandcastle (on the sand, under everything on it) ----------
    readonly property var castleWaves: camp.part === "back" ? (camp.plan.castles || []).filter(c => c.waveAt !== null) : []
    Repeater {
        model: camp.castleWaves.length
        delegate: SandWriting {
            required property int index
            readonly property var c: camp.castleWaves[index] || ({ at: { u: 0, v: 0 }, waveAt: 0 })
            readonly property real w: camp.clock - c.waveAt
            readonly property bool on: w > -0.5 && w < 12
            visible: on
            look: camp.look
            sos: on ? { figure: "sos", left: c.at.u - 0.36, done: -1, current: -1, s: 0, wave: Math.max(0, w), fade: 1, top: c.at.v - 0.12, span: 0.42 } : null
            pal: camp.pal
            k: camp.kAt(c.at.v)
        }
    }

    // ---- back: the marks crates of supplies leave where they land ------------------------------
    // A square dent in the sand, shallow, its far edge in shade and the sand it threw out heaped
    // in a low rim round the near one; until a wave washes it smooth (the same wave that takes
    // a sandcastle), or far up the beach the wind does.
    readonly property var markList: camp.part === "back" ? (camp.plan.marks || []) : []
    Repeater {
        model: camp.markList.length
        delegate: Shape {
            id: mark
            required property int index
            readonly property var m: camp.markList[index] || ({ at: { u: 0, v: 0 }, madeAt: 0, washAt: 0, wave: false, gone: 0 })
            readonly property point o: camp.look.islandPoint(m.at.u, m.at.v)
            readonly property real k: camp.kAt(m.at.v)
            readonly property real since: camp.clock - m.washAt
            // (The water reaches it 0.8 seconds into the wave, and has smoothed it out by 2.2.)
            readonly property real kept: m.wave ? 1 - Math.max(0, Math.min(1, (since - 0.8) / 1.4))
                                                : 1 - Math.max(0, Math.min(1, since / 240))
            visible: camp.clock >= m.madeAt && camp.clock < m.gone && kept > 0
            opacity: kept
            x: o.x
            y: o.y
            scale: k
            transformOrigin: Item.TopLeft
            preferredRendererType: camp.renderer
            // The sand thrown out, a paler rim round its near side.
            ShapePath {
                strokeColor: "transparent"
                fillColor: Qt.alpha(Qt.lighter(camp.color("sandLit"), 1.05), 0.75)
                PathSvg { path: "M -19 0 Q -20 4.6 -11 5.8 Q 0 7.2 12 5.8 Q 20 4.6 19 0 Q 12 3.6 0 3.8 Q -12 3.6 -19 0 Z" }
            }
            // The dent: the crate's foot, seen from above the beach.
            ShapePath {
                strokeColor: "transparent"
                fillGradient: LinearGradient {
                    x1: 0; y1: -4.5; x2: 0; y2: 3.5
                    GradientStop { position: 0; color: Qt.alpha(Qt.darker(camp.color("sandShade"), 1.32), 0.85) }
                    GradientStop { position: 0.45; color: Qt.alpha(Qt.darker(camp.color("sandShade"), 1.1), 0.7) }
                    GradientStop { position: 1; color: Qt.alpha(camp.color("sandShade"), 0.55) }
                }
                PathSvg { path: "M -14.5 -3.6 L 13.5 -4.2 Q 15.6 -4.1 15.8 -2.6 L 16.6 2.2 Q 16.6 3.6 14.8 3.6 L -15 3.4 Q -16.8 3.3 -16.6 1.8 L -15.9 -2.4 Q -15.7 -3.5 -14.5 -3.6 Z" }
            }
            // (And a few clods of it lying about.)
            ShapePath {
                strokeColor: "transparent"
                fillColor: Qt.alpha(Qt.darker(camp.color("sandShade"), 1.12), 0.7)
                PathSvg { path: "M -23 2 l 2.4 -0.4 l 0.6 1.2 l -2.2 0.5 Z M 21 4.4 l 2 -0.6 l 1 1.1 l -2.4 0.6 Z M 9 8.4 l 1.8 -0.3 l 0.4 1 l -1.8 0.3 Z M -8 8 l 1.6 -0.4 l 0.6 0.9 l -1.6 0.4 Z" }
            }
        }
    }
    readonly property var markWaves: camp.part === "back" ? (camp.plan.marks || []).filter(m => m.wave) : []
    Repeater {
        model: camp.markWaves.length
        delegate: SandWriting {
            required property int index
            readonly property var m: camp.markWaves[index] || ({ at: { u: 0, v: 0 }, washAt: 0 })
            readonly property real w: camp.clock - m.washAt
            readonly property bool on: w > -0.5 && w < 12
            visible: on
            look: camp.look
            sos: on ? { figure: "sos", left: m.at.u - 0.36, done: -1, current: -1, s: 0, wave: Math.max(0, w), fade: 1, top: m.at.v - 0.12, span: 0.42 } : null
            pal: camp.pal
            k: camp.kAt(m.at.v)
        }
    }

    // ---- front: washed-up logs ---------------------------------------------------------------
    readonly property var logList: camp.part === "front"
        ? CampPlan.LOGS.map((l, j) => j).filter(j => (camp.plan.logs || []).includes(j) || camp.props.log === j) : []
    Repeater {
        model: camp.logList.length
        delegate: Foot {
            required property int index
            readonly property var modelData: camp.logList[index] ?? 0
            u: CampPlan.LOGS[modelData].u
            v: CampPlan.LOGS[modelData].v
            fy: 2
            w: 21 * k
            d: 3.5 * k
            amount: 0.8
        }
    }
    Repeater {
        model: camp.logList.length
        delegate: Parts {
            required property int index
            readonly property var modelData: camp.logList[index] ?? 0
            u: CampPlan.LOGS[modelData].u
            v: CampPlan.LOGS[modelData].v
            box: Qt.rect(-24, -9, 48, 16)
            parts: Shelter.LOG_PARTS
        }
    }
}
