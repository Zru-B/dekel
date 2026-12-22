import QtQuick
import QtQuick.Shapes
import "../world/flat.mjs" as Flat
import "../world/shapes.mjs" as Shapes
import "../world/sky.mjs" as Sky
import "../world/nightsky.mjs" as Night
import "../world/shadow.mjs" as Shadow
import "../world/footprints.mjs" as Footprints
import "../world/art.mjs" as Art
import "../world/inked.mjs" as Inked
import "../world/islands.mjs" as Islands
import "../world/landmarks.mjs" as Landmarks
import "../world/clouds.mjs" as Clouds
import "../world/shelter.mjs" as Shelter
import "../world/steady.mjs" as Steady
import "../world"
import "../actors"
import "../actors/animation.mjs" as Animation
import "../actors/camp.mjs" as Camp
import "../actors/hover.mjs" as Hover
import QtQuick.Effects

// The look: an anime background. Curated palettes, designed vector shapes inked round and lit
// in flat tones, sky, clouds and sea painted by shaders. All geometry is static; animation is
// transforms and opacity only, so nothing is re-tessellated per frame.
Item {
    id: look

    required property Item scene
    // The look itself, for delegates whose own properties are also called `look` and `pal`.
    readonly property var lookRoot: look
    // Sky, clouds and sea are painted by shaders (shaders/paint*.frag, cumulus.frag), the island
    // and all on it drawn as cel-shaded, inked shapes, and the whole finished as one picture
    // (shaders/finishanime.frag).
    layer.enabled: width > 0 && height > 0
    layer.textureSize: scene.layerSize(width, height)
    layer.effect: ShaderEffect {
        id: finish
        fragmentShader: "../shaders/finishanime.frag.qsb"
        // The picture before the finish (the look's layer, which sets it).
        property var source
        // (The finish, the sky and the sea paint every pixel opaque, and nothing fades the look:
        // so they need not blend with what is under them.)
        blending: false
        // The island and all on it alone, and what else the finish needs: the maps it reads, the
        // light's side and height, the haze's colour.
        property var fg: islandFront
        property var flareMap: flareTable
        property var lensMap: lensTable
        property var paper: paperTable
        property var glowMap: glowTable
        property var fogMap: fogTable
        // Fog: the thin veil of it between us and the island (the thick of it lies behind).
        property real fog: look.fog
        property color mist: look.mist
        // How much of the sun's beams, glow and ghosts there is: when the sun is up and on screen,
        // or just off it.
        property real flare: {
            const x = look.sunX / Math.max(1, look.width), y = look.sunY / Math.max(1, look.height)
            return look.sunUp * look.sunlight * (1 - look.night) * Sky.smoothstep(-0.25, 0.05, Math.min(x, 1 - x, y, horizon - y))
        }
        property real horizon: look.horizonY / Math.max(1, look.height)
        property color hazeColor: Qt.tint(look.pal.skyBottom, Qt.alpha(look.pal.halo, 0.35 * look.lowSun))
        property color warm: look.sunWarmth
        property color ink: look.inkColor
        property color foamTone: look.surfFoam
        // (The front shore's arc, its centre and radii, and how wide a band along it is sand,
        // water and foam, which the finish does not ink.)
        property vector4d shore: Qt.vector4d(look.islandX, look.islandBase, look.islandW * 0.5, look.islandH * look.apron)
        property real shoreBand: look.islandH * 0.23
        property size size: Qt.size(look.width, look.height)
        property real night: look.night
        // How much of the sun a cloud in front of it hides (0 to 1).
        property real shaded: look.sunShaded
        property real bloom: 0.7 - 0.3 * look.night
        // The vignette's colour at the corners, and the grain: its strength and the device
        // pixels it is drawn in. (All but none: the colours are flat and clean.)
        property color vignette: Qt.darker(look.pal.seaNear, 1.6)
        property real grain: 0.008 * (1 - 0.8 * look.night)
        property size pixels: look.paintedPixels
        // The box the flare's ghosts lie in (0 to 1 across and down), outside which they need not be read.
        property vector4d ghostBox: {
            const w = Math.max(1, look.width), h = Math.max(1, look.height), ax = w / 2 - look.sunX, ay = h / 2 - look.sunY
            const r = 66 * 1.06 * h / 1080 + 3
            const xa = look.sunX + ax * 0.55, xb = look.sunX + ax * 1.65, ya = look.sunY + ay * 0.55, yb = look.sunY + ay * 1.65
            return Qt.vector4d((Math.min(xa, xb) - r) / w, (Math.min(ya, yb) - r) / h, (Math.max(xa, xb) + r) / w, (Math.max(ya, yb) + r) / h)
        }

        // The glow round the brightest things, worked out from the same picture each frame at a
        // quarter of its resolution (shaders/glow.frag). (Here, reading the layer the finish is
        // given: anything outside it naming the look would have the look drawn again for it.)
        readonly property size quarter: Qt.size(Math.max(1, Math.ceil(finish.width / 4)), Math.max(1, Math.ceil(finish.height / 4)))
        ShaderEffect {
            id: brightSheet
            width: finish.width
            height: finish.height
            fragmentShader: "../shaders/bright.frag.qsb"
            blending: false
            property var source: finish.source
            property var fg: islandFront
            property size block: Qt.size(0.25 / finish.quarter.width, 0.25 / finish.quarter.height)
        }
        ShaderEffectSource {
            id: brightTable
            visible: false
            sourceItem: brightSheet
            hideSource: true
            textureSize: finish.quarter
            smooth: true
        }
        ShaderEffect {
            id: glowSheet
            width: finish.width
            height: finish.height
            fragmentShader: "../shaders/glow.frag.qsb"
            blending: false
            property var bright: brightTable
            property size size: Qt.size(width, height)
        }
        ShaderEffectSource {
            id: glowTable
            visible: false
            sourceItem: glowSheet
            hideSource: true
            textureSize: finish.quarter
        }
    }

    // ---- tables ----------------------------------------------------------------------------
    // What lies still, or changes slowly, or needs few pixels, is painted apart into a texture
    // that the shaders over the whole screen look up, rather than work it out at every pixel of
    // every frame. Each is a sheet, painted again only when something it is given changes, and
    // the table that holds it.
    component Table: ShaderEffectSource {
        visible: false
        hideSource: true
    }

    // Random numbers (shaders/dice.frag).
    ShaderEffect {
        id: diceSheet
        width: 256
        height: 256
        fragmentShader: "../shaders/dice.frag.qsb"
        blending: false
    }
    Table {
        id: diceTable
        sourceItem: diceSheet
        textureSize: Qt.size(256, 256)
        wrapMode: ShaderEffectSource.Repeat
    }
    // The noises the water is drawn with (shaders/waves.frag). (In half floats: the water's
    // shapes are edges cut through them, which eight bits' steps would roughen.)
    ShaderEffect {
        id: waveSheet
        width: 512
        height: 512
        fragmentShader: "../shaders/waves.frag.qsb"
        blending: false
    }
    Table {
        id: waveTable
        sourceItem: waveSheet
        textureSize: Qt.size(512, 512)
        format: ShaderEffectSource.RGBA16F
        wrapMode: ShaderEffectSource.Repeat
    }
    // The cells of the nets on the water (shaders/netcells.frag), which keep time with it: the
    // sea's net of light and the lace of foam round the island; and the shallows' two nets of
    // light. (Their turns kept small, as a sine's argument on the GPU must be.)
    ShaderEffect {
        id: seaNetSheet
        width: 64
        height: 64
        fragmentShader: "../shaders/netcells.frag.qsb"
        blending: false
        property point turn: Qt.point(look.waterTime * 0.5 % (2 * Math.PI), look.waterTime * 0.15 % (2 * Math.PI))
    }
    Table {
        id: seaNetTable
        sourceItem: seaNetSheet
        textureSize: Qt.size(64, 64)
        wrapMode: ShaderEffectSource.Repeat
    }
    ShaderEffect {
        id: shallowsNetSheet
        width: 64
        height: 64
        fragmentShader: "../shaders/netcells.frag.qsb"
        blending: false
        property point turn: Qt.point(look.waterTime * 0.55 % (2 * Math.PI), (look.waterTime * 0.7 + 2) % (2 * Math.PI))
    }
    Table {
        id: shallowsNetTable
        sourceItem: shallowsNetSheet
        textureSize: Qt.size(64, 64)
        wrapMode: ShaderEffectSource.Repeat
    }
    // The fog's banks, drifting (shaders/fogmap.frag): painted anew in every frame while there is
    // fog, and not at all without. (Broad and soft: a quarter of the screen's resolution across
    // holds them, and half of it down, as they are far shallower than they are long.)
    ShaderEffect {
        id: fogSheet
        width: look.width
        height: look.height
        fragmentShader: "../shaders/fogmap.frag.qsb"
        blending: false
        property size size: Qt.size(look.width, look.height)
        property real horizon: look.horizonY / Math.max(1, look.height)
        property real worldOffset: look.worldOffset
        property real time: look.fog > 0.003 ? scene.animationTime : 0
    }
    Table {
        id: fogTable
        sourceItem: fogSheet
        textureSize: Qt.size(Math.max(1, Math.ceil(look.width / 4)), Math.max(1, Math.ceil(look.height / 2)))
    }
    // What varies along the shore's length alone, for the shore to read (shaders/shorestrip.frag):
    // painted anew in every frame, but small. (In half floats: the surf's edges are cut through
    // these numbers, and eight bits' steps would show along them.)
    ShaderEffect {
        id: shoreStrip
        width: 2048
        height: 3
        fragmentShader: "../shaders/shorestrip.frag.qsb"
        blending: false
        property real time: look.islandClock % 86400
    }
    Table {
        id: shoreTable
        sourceItem: shoreStrip
        textureSize: Qt.size(2048, 3)
        format: ShaderEffectSource.RGBA16F
    }
    // Where the sea's glints lie (shaders/glintmap.frag). (Read texel for pixel: between two
    // texels the numbers that set two glints' twinkling would mix into a third's.)
    ShaderEffect {
        id: glintSheet
        width: look.width
        height: look.height - look.horizonY
        fragmentShader: "../shaders/glintmap.frag.qsb"
        blending: false
        property size size: Qt.size(width, height)
        property real sunX: look.sunX
        property real moonX: look.moonX
        // (In steps: a cloud crossing the sun changes these in every frame it takes.)
        function stepped(shine) { return Math.round(Sky.smoothstep(0, 0.05, shine) * 16) / 16 }
        property real sunOn: stepped(Math.max(water.sunGlint, 0.6 * (1 - look.night) * look.sunlight))
        property real moonOn: stepped(0.7 * water.moonGlint)
        property real worldOffset: look.worldOffset
        property var dice: diceTable
    }
    Table {
        id: glintTable
        sourceItem: glintSheet
        textureSize: scene.layerSize(glintSheet.width, glintSheet.height)
        smooth: false
    }
    // The sun's beams all the way round it, as a strip by angle (shaders/beams.frag).
    ShaderEffect {
        id: beamStrip
        width: 2048
        height: 1
        fragmentShader: "../shaders/beams.frag.qsb"
        blending: false
    }
    Table {
        id: beamTable
        sourceItem: beamStrip
        textureSize: Qt.size(2048, 1)
        wrapMode: ShaderEffectSource.Repeat
    }
    // And laid out over the screen, with the glow round the sun (shaders/flaremap.frag). (In half
    // floats: so faint a light in eight bits would fall off in visible steps.)
    readonly property color sunWarmth: Qt.tint(pal.halo, Qt.rgba(1, 0.78, 0.5, 0.5))
    ShaderEffect {
        id: flareSheet
        width: look.width
        height: look.height
        fragmentShader: "../shaders/flaremap.frag.qsb"
        blending: false
        property size size: Qt.size(look.width, look.height)
        property point sunPos: Qt.point(look.sunX, look.sunY)
        property color warm: look.sunWarmth
        property var beams: beamTable
    }
    Table {
        id: flareTable
        sourceItem: flareSheet
        textureSize: Qt.size(Math.max(1, Math.ceil(look.width / 2)), Math.max(1, Math.ceil(look.height / 2)))
        format: ShaderEffectSource.RGBA16F
    }
    // The flare's ghosts (shaders/lensmap.frag).
    ShaderEffect {
        id: lensSheet
        width: look.width
        height: look.height
        fragmentShader: "../shaders/lensmap.frag.qsb"
        blending: false
        property size size: Qt.size(look.width, look.height)
        property point sunPos: Qt.point(look.sunX, look.sunY)
    }
    Table {
        id: lensTable
        sourceItem: lensSheet
        textureSize: Qt.size(Math.max(1, Math.ceil(look.width / 2)), Math.max(1, Math.ceil(look.height / 2)))
    }
    // The unevenness of the paint behind the island (shaders/washmap.frag).
    ShaderEffect {
        id: washSheet
        width: look.width
        height: look.height
        fragmentShader: "../shaders/washmap.frag.qsb"
        blending: false
        property size size: Qt.size(look.width, look.height)
    }
    Table {
        id: washTable
        sourceItem: washSheet
        textureSize: Qt.size(Math.max(1, Math.ceil(look.width / 2)), Math.max(1, Math.ceil(look.height / 2)))
    }
    // And what the finish lays on each pixel, pixel for pixel (shaders/papermap.frag).
    ShaderEffect {
        id: paperSheet
        width: look.width
        height: look.height
        fragmentShader: "../shaders/papermap.frag.qsb"
        blending: false
        property size size: Qt.size(look.width, look.height)
        property size pixels: look.paintedPixels
        property var washMap: washTable
        property var dice: diceTable
    }
    Table {
        id: paperTable
        sourceItem: paperSheet
        textureSize: look.paintedPixels
        smooth: false
    }

    // Scenery on the island that holds still, kept as a picture (world/Kept.qml) in the island's
    // layer: that layer's pixels, and how many of them to a logical pixel.
    readonly property size frontPixels: scene.layerPixels(width, height)
    readonly property size frontGrid: Qt.size(frontPixels.width / Math.max(1, width), frontPixels.height / Math.max(1, height))
    component KeptOnIsland: Kept {
        grid: look.frontGrid
        pixels: look.frontPixels
        from: Qt.point(look.islandX, look.islandBase)
    }

    // The pixels the look is painted with (the finish's, and so the grain's).
    readonly property size paintedPixels: Qt.size(Math.max(1, Math.round(scene.physicalWidth * scene.drawScale)), Math.max(1, Math.round(scene.physicalHeight * scene.drawScale)))

    readonly property var pal: Flat.flatPalette(scene.sun.elevation)
    // Which island this is (the Look setting): "flat", a lone palm, or one with a landmark of
    // its own and its own palm (world/islands.mjs, world/Landmark.qml). The dune's shape and
    // everything that happens on it are shared.
    readonly property string theme: Islands.islandNamed(scene.style)
    readonly property var form: Islands.ISLANDS[theme]
    readonly property var landmark: Landmarks.LANDMARKS[theme] || null
    readonly property color grass: Qt.tint(leafA, Qt.alpha(pal.sandLit, 0.35))
    // (The boulders on the beach: a warm grey.)
    readonly property color rockA: Qt.tint(pal.rock, Qt.rgba(0.6, 0.59, 0.55, 0.85 * (1 - night)))
    // Some nights the plankton lights up the surf and the water round anyone swimming.
    readonly property color surf: Qt.tint(pal.foam, Qt.rgba(0.35, 0.95, 1.0, 0.85 * scene.glowingNight * night))
    // The sky's colours, top to horizon (a deep blue overhead, paling to a warm cream at the
    // horizon by day), and the sky's colour at a height `y` in pixels, as the sky shader paints
    // it (for the clouds to take on).
    // (The style's own daytime colours give way to the palette's as the sun gets low and at
    // night: `animeDay`.)
    readonly property real animeDay: (1 - night) * (1 - 0.7 * lowSun)
    readonly property color skyZenith: Qt.tint(pal.skyTop, Qt.rgba(0.07, 0.44, 0.66, 0.88 * animeDay))
    readonly property color skyMidA: Qt.tint(pal.skyMid, Qt.rgba(0.33, 0.63, 0.76, 0.85 * animeDay))
    readonly property color skyHorizon: Qt.tint(pal.skyBottom, Qt.rgba(0.62, 0.79, 0.77, 0.8 * animeDay * (1 - 0.6 * cover)))
    function skyAt(y) {
        const t = Math.max(0, Math.min(1, y / Math.max(1, horizonY + 2)))
        const e = x => x * x * (3 - 2 * x)
        return settled(t < 0.55 ? Qt.tint(skyZenith, Qt.alpha(skyMidA, e(t / 0.55))) : Qt.tint(skyMidA, Qt.alpha(skyHorizon, e((t - 0.55) / 0.45))))
    }
    // The cumulus: warm cream where the sun catches them, cool blue-grey in their
    // shade and underneath; by night the palette's own dim cloud colours take over.
    // (Rounded, so the clouds painted into layers are repainted only when it would show.)
    // (Through Qt.lighter first: a palette colour may come as a name, with no channels to round.)
    function settled(c) {
        const k = Qt.lighter(c, 1)
        return Qt.rgba(Math.round(k.r * 48) / 48, Math.round(k.g * 48) / 48, Math.round(k.b * 48) / 48, 1)
    }
    readonly property color cumulusLit: settled(overcast(Qt.tint(Qt.tint("#fbf4e3", Qt.alpha(pal.cloudLit, 0.15 + 0.55 * lowSun)), Qt.alpha(pal.cloudLit, 0.92 * night))))
    readonly property color cumulusMid: settled(overcast(Qt.tint(Qt.tint("#e9e1ca", Qt.alpha(pal.cloudLit, 0.12 + 0.38 * lowSun)), Qt.alpha(Qt.tint(pal.cloudLit, Qt.alpha(pal.cloudShade, 0.4)), 0.92 * night))))
    readonly property color cumulusShade: settled(overcast(Qt.tint(Qt.tint(Qt.tint(Qt.tint("#7fa2b9", Qt.alpha(pal.cloudShade, 0.08)), Qt.alpha(pal.skyMid, 0.04)), Qt.alpha(Qt.tint(pal.cloudLit, Qt.alpha(pal.halo, 0.3)), 0.4 * Math.max(0, lowSun - 0.55) / 0.45)), Qt.alpha(pal.cloudShade, 0.92 * night))))
    readonly property color cumulusBase: settled(overcast(Qt.tint(Qt.tint("#6a8ea9", Qt.alpha(pal.cloudShade, 0.1)), Qt.alpha(Qt.darker(pal.cloudShade, 1.1), 0.92 * night))))
    readonly property color cumulusHaze: settled(skyHorizon)
    // The colours for leaves and wood: muted forest greens, yellow-green where lit, and a warm
    // brown wood, as anime backgrounds paint them (by night the palette's own); and the palette
    // for the camp with them in it.
    readonly property color leafA: Qt.tint(pal.leaf, Qt.rgba(0.27, 0.42, 0.27, 0.9 * (1 - night)))
    // (The bushes: a brighter, fresher green than the palm's.)
    readonly property color bushA: Qt.tint(leafA, Qt.rgba(0.3, 0.6, 0.3, 0.6 * (1 - night)))
    readonly property color leafDarkA: Qt.tint(pal.leafDark, Qt.rgba(0.13, 0.24, 0.2, 0.88 * (1 - night)))
    readonly property color woodA: Qt.tint(pal.trunk, Qt.rgba(0.45, 0.35, 0.25, 0.85 * (1 - night)))
    readonly property color woodDarkA: Qt.tint(pal.trunkDark, Qt.rgba(0.29, 0.22, 0.16, 0.8 * (1 - night)))
    readonly property var campPal: Object.assign({}, pal, { leaf: leafA, leafDark: leafDarkA, trunk: woodA, trunkDark: woodDarkA })
    // The ink: the line drawn round things and within them (dark, warm), and how wide, in
    // pixels.
    readonly property color inkColor: Qt.darker(Qt.tint(pal.trunkDark, Qt.alpha(pal.seaNear, 0.3)), 1.55)
    readonly property real inkWidth: Math.max(1, height / 1080 * 1.35)
    // The surf: white, a little blue by night and dimmer.
    // (Still white at dawn and dusk: it darkens only as night comes right down.)
    readonly property color surfFoam: Qt.darker(Qt.tint("#ffffff", Qt.alpha(pal.foam, 0.2 + 0.65 * night * night)), 1 + 1.3 * night * night)
    // The wet sand along the shore: darker and warmer than the dry.
    readonly property color wetSandA: Qt.tint(Qt.darker(pal.sandLit, 1.2), Qt.rgba(0.8, 0.63, 0.43, 0.66 * (1 - night)))
    // The dry sand in the light: a pale cream.
    // (Rain leaves the sand dark and damp, `rainWet` 0 to 1, drying off afterwards: world/weather.mjs.)
    readonly property real rainWet: Math.round((scene.groundWet || 0) * 20) / 20
    function damp(c) { return rainWet > 0 ? Qt.tint(Qt.darker(c, 1 + 0.2 * rainWet), Qt.rgba(0.5, 0.36, 0.24, 0.34 * rainWet)) : c }
    readonly property color sandLitA: damp(Qt.tint(pal.sandLit, Qt.rgba(0.99, 0.91, 0.7, 0.7 * (1 - night))))
    // The sand where the mound turns from the light: a deeper tan.
    readonly property color sandDeepA: Qt.tint(sandShadeA, Qt.rgba(0.78, 0.64, 0.44, 0.7 * (1 - night)))
    // The sand in shade: paler and less orange than the palette's.
    readonly property color sandShadeA: damp(Qt.tint(pal.sandShade, Qt.rgba(0.93, 0.8, 0.56, 0.5 * (1 - night))))
    // The sand seen through the shallowest water: a pale, greyed green-gold.
    readonly property color shelfSand: Qt.tint(wetSandA, Qt.alpha(Qt.tint(lagoon, Qt.rgba(0.8, 0.84, 0.7, 0.5 * (1 - night))), 0.48))
    // The lagoon's colour (a clear, soft turquoise, so the shallows don't glow).
    readonly property color lagoon: dulled(Qt.tint(pal.lagoon, Qt.rgba(0.4, 0.74, 0.73, 0.85 * (1 - night))))
    // The water under cloud: greyer, as the sky over it is.
    function dulled(c) { return Qt.tint(c, Qt.rgba(0.36, 0.45, 0.52, 0.55 * cover)) }
    readonly property real t: scene.animationTime
    // The same for the island and everything on it, still while there is none on this screen
    // (open sea): it is all there, hidden, and would otherwise re-evaluate every frame.
    readonly property real islandT: scene.showIsland ? t : 0
    readonly property real islandClock: scene.showIsland ? scene.clock : 0
    // The clock the sea moves by, in steps of a fifteenth of a second (the rate of the whole
    // picture while he is calm). The sea is painted into a layer of its own, so it is painted
    // again only when this steps, however often the rest is drawn.
    readonly property real waterTime: Math.floor(scene.animationTime * 15) / 15
    readonly property real horizonY: Math.round(height * 0.46)
    // What a delegate of a counted Repeater (below) sees for a moment while its list shrinks:
    // something harmless, off screen. (Counted, not given the list itself, so the delegates
    // live on from frame to frame instead of being rebuilt each time the list is.)
    readonly property var none: ({ x: -1e4, y: 0, u: 0, v: 0, d: 1, f: 1, dir: 1, flap: 0, glide: false, kind: "pirates",
        phase: "anchored", sea: { u: 0, d: 1 }, beach: { u: 0, v: 1 }, from: 0, to: 0, built: 0, costume: "", seated: false,
        rowing: false, cargo: null, parcel: null, roll: 0, spout: -1, clip: "idle", heading: 0, clipTime: 0, rate: 1, props: {},
        onScreen: false })
    // The top of the sky we can see: below a panel along the top of the screen (scene.insets),
    // so the sun, moon, clouds, plane and gulls never pass behind it.
    readonly property real skyTop: Math.min(horizonY * 0.5, (scene.insets || {}).top || 0)
    readonly property real stars: Sky.starAmount(scene.sun.elevation)
    readonly property real sunUp: Math.max(0, Math.min(1, (scene.sun.elevation + 3) / 4))
    readonly property real sunR: height * 0.034
    readonly property var sunSky: Night.skyPlace(scene.sun.hourAngle, scene.sun.declination, scene.latitude)
    readonly property real sunX: scene.sunPath === "arc" ? scene.localPhysicalX(scene.sunArc) / scene.dpr
                                                         : scene.localPhysicalX(0.5) / scene.dpr + sunSky[0] * skyScale
    readonly property real sunY: bodyY(scene.sun.elevation, sunR)
    // How high a body at `elevation` degrees stands (see Scene's sunPath): low down at the stars'
    // scale, easing towards the top of the sky so even a summer noon stays in it.
    function bodyY(elevation, r) {
        const room = horizonY - skyTop - r - 14
        if (scene.sunPath === "sky")
            return Math.max(skyTop + r + 6, horizonY - elevation * skyScale)
        if (scene.sunPath === "fitted")
            return horizonY - room * (1 - Math.exp(-Math.max(0, elevation) * skyScale / room)) + Math.min(0, elevation) * skyScale
        return horizonY - elevation / 90 * room
    }
    readonly property real moonR: height * 0.022
    // By day the moon rides an arc like the sun's; as the stars come out it moves into their
    // projection (NightSky), so at night it stands among the right stars.
    readonly property var moonSky: Night.skyPlace(scene.moon.hourAngle, scene.moon.declination, scene.latitude)
    readonly property real skyScale: Night.skyScale(horizonY, scene.worldWidth)
    readonly property real moonX: {
        const sky = scene.localPhysicalX(0.5) / scene.dpr + moonSky[0] * skyScale
        const arc = scene.sunPath === "arc" ? scene.localPhysicalX(scene.moonArc) / scene.dpr : sky
        return arc + (sky - arc) * stars
    }
    readonly property real moonY: {
        const arc = bodyY(scene.moon.elevation, moonR)
        const sky = Math.max(skyTop + moonR + 6, horizonY - moonSky[1] * skyScale)
        return arc + (sky - arc) * stars
    }
    readonly property real worldOffset: scene.screenLeft - scene.worldLeft

    // How large the island is (the "Island distance" setting): everything on and around it scales
    // with `zoom`; the sky and the open sea don't.
    readonly property real zoom: scene.islandSize || 1
    readonly property real islandW: height * 0.52 * zoom
    readonly property real islandH: islandW * 0.16
    readonly property real islandX: width * (0.5 + scene.islandOffset)
    readonly property real islandBase: horizonY + (height - horizonY) * (0.38 + 0.15 * (zoom - 1))
    // The sand mound is lit from the sun's side: 1 with the sun to its left, -1 to its right,
    // turning over as the sun passes above it (in some 35 minutes, in twentieths, so the mound
    // is redrawn only every minute or two). Its shape stays: drawn mirrored with the sun on its
    // right, it would flip in one frame, and all on it would jump.
    readonly property real duneLight: Math.round(Math.max(-1, Math.min(1, (islandX - sunX) / (islandW * 0.05))) * 10) / 10
    readonly property real night: 1 - scene.daylight
    readonly property real cover: scene.weather.cover
    // Fog, its colour, and how much of the sun's own light gets through it and the cloud: its
    // beams, glints and shadows all go by `sunlight`.
    readonly property real fog: scene.weather.fog
    readonly property color mist: Qt.tint(Qt.rgba(0.17, 0.2, 0.27, 1), Qt.rgba(0.88, 0.9, 0.92, scene.daylight))
    readonly property real sunlight: (1 - cover) * (1 - fog)
    // Where shadows fall (null with the sun too low), and how strongly: the sun must be up and
    // not behind cloud.
    readonly property var shadowDir: Shadow.shadowDirection((sunX - look.islandX) / scene.worldWidth, scene.sun.elevation)
    readonly property real shadowStrength: shadowDir ? sunUp * sunlight * (1 - 0.85 * sunShaded) * Math.min(1, (scene.sun.elevation - 2) / 6) : 0
    // The clouds (world/clouds.mjs; drawn below) and, from where they are, how much of the sun
    // one is hiding (0 to 1), and of the moon: the shadows on the ground fade and the sun's path
    // on the water dims while a cloud passes in front of it, and the moon's path goes out.
    // (Worked out four times a second, and in twentieths: a cloud's edge takes a minute to
    // cross the sun, and a value that changed every frame of it would have the shadows, the
    // shelter's eaves and all that the light falls on redrawn every frame.)
    readonly property var skyDims: ({ height: height, skyTop: skyTop, horizonY: horizonY, worldWidth: scene.worldWidth })
    readonly property real cloudTick: Math.floor(scene.clock * 4) / 4
    readonly property real sunShaded: sunUp > 0 && height > 0
        ? Math.round(Clouds.hidden(cloudTick, skyDims, sunX + worldOffset, sunY, sunR) * 20) / 20 : 0
    readonly property real moonShaded: night > 0 && scene.moon.elevation > -2 && height > 0
        ? Math.round(Clouds.hidden(cloudTick, skyDims, moonX + worldOffset, moonY, moonR) * 20) / 20 : 0
    // Overcast turns the clouds grey.
    readonly property color cloudGrey: Qt.tint(Qt.rgba(0.12, 0.14, 0.2, 1), Qt.rgba(0.6, 0.64, 0.7, scene.daylight))
    function overcast(c) { return Qt.tint(c, Qt.alpha(cloudGrey, 0.7 * cover)) }

    // The island is seen from a little above: its foot is not a straight waterline but the
    // front shore, an arc `apron` island heights deep in front of the dune (the lower half of
    // an ellipse); `shoreY(x)` is how far down it is at x (island pixels).
    readonly property real apron: 0.46
    function shoreY(x) {
        const s = 1 - 4 * x * x / (islandW * islandW)
        return s > 0 ? islandH * apron * Math.sqrt(s) : 0
    }

    // A point on the island in island-local pixels (origin at the island's base centre): u
    // across, v from the ridge (-1) to the front shore (1); beyond 1 is the shallows in front.
    // (world/ground.mjs works the same sums out in screen heights, for what is built on the
    // sand: keep the two together.)
    function islandPoint(u, v) {
        const x = u * islandW * 0.42
        const xc = Math.max(-islandW / 2, Math.min(islandW / 2, x))
        const ridge = Shapes.islandTop(islandW, islandH, xc)
        // (The beach runs on down to the arc of the front shore.)
        const base = shoreY(xc) - islandH * 0.05
        let y = ridge + (base - ridge) * (0.12 + 0.88 * (Math.min(v, 1) + 1) / 2)
        if (v > 1)
            y += (v - 1) * islandH * 1.4
        return Qt.point(x, y)
    }

    // The water behind the island, where he swims round it: lowest at the island's ends, highest
    // (furthest back) behind the middle of the dune, which hides him there.
    function backPoint(u) {
        const c = Math.max(0, 1 - (u / 1.36) * (u / 1.36))
        return Qt.point(u * islandW * 0.42, -islandH * 0.08 - islandH * 0.2 * c)
    }

    // A point on open water in island-local pixels: u across, d from just off the beach (0,
    // where a thrown bottle lands) to the horizon (1); things shrink and close in as they go.
    function seaPoint(u, d) {
        const near = islandPoint(u, 1.45)
        const horizonLocal = horizonY - islandBase + 3
        return { x: u * islandW * 0.42 * (1 - 0.72 * d), y: near.y + (horizonLocal - near.y) * d, scale: 1 - 0.8 * d }
    }

    // Surf: wave k comes about every surfEvery seconds, a little early or late, and is its own:
    // how far in it runs (`reach`, 1 at the waterline: some spend themselves short of it), how
    // long it takes to roll in and to slide back, how thick its foam, how ragged its front
    // (`front`, an arc round the island in island pixels) and the lace it leaves (`trail`,
    // `lace`). Its shape is worked out once per wave, not per frame. (At the waterline the
    // shore's own lapping foam takes over: shaders/shore.frag.)
    readonly property real surfEvery: 6.5
    // Room round the island, in island pixels, for the surf.
    readonly property rect surfBounds: Qt.rect(-islandW * 0.75, -islandH * 0.8, islandW * 1.5, islandH * 1.8)
    function surfWave(k) {
        const h = n => Shapes.hash(k * n + 0.37)
        const big = h(2.93) > 0.8, short = h(2.93) < 0.25, rollIn = 2 + 1.4 * h(3.7)
        const ragged = (scale, o) => {
            const n = 44, rx = islandW * 0.53, ry = islandH * 0.3, pts = []
            for (let i = 0; i <= n; i++) {
                const a = (15 + 150 * i / n) * Math.PI / 180
                const m = scale * (1 + 0.022 * Math.sin(a * 7 + k * 1.7 + o) + 0.014 * Math.sin(a * 13 + k * 0.9) + 0.03 * (h(5.1) - 0.5) * Math.sin(a * 2 + k))
                pts.push([Math.cos(a) * rx * m, Math.sin(a) * ry * m])
            }
            return pts
        }
        const edge = ragged(1, 0)
        const reach = big ? 1.4 + 0.08 * h(6.1) : (short ? 0.7 + 0.25 * h(1.31) : 1.14 + 0.26 * h(1.31))
        return { k: k, start: k * surfEvery + 2.4 * (h(4.1) - 0.5), rollIn: rollIn, life: rollIn + 3.8 + 2.2 * h(5.3),
                 reach: reach, thick: big ? 1.5 : 0.8 + 0.45 * h(7.3),
                 front: linePath(edge), trail: linePath(ragged(1.035, 2.1)), lace: [0.6 + 1.2 * h(8.7), 2 + 4 * h(9.1)] }
    }
    function linePath(edge) { return "M " + edge.map(p => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" L ") }

    // Where the palm stands (whichever island's it is: the brain counts on it), and it: its
    // crown, for what hangs in it and falls from it.
    readonly property point palmFoot: Qt.point(-islandW * 0.08, -islandH * 0.92)
    readonly property var mainPalm: ({ x: palmFoot.x, y: palmFoot.y, crownX: palm.crownX, crownY: palm.crownY, size: palm.size })

    // Where on the palm's trunk someone climbing it is (`climb` 0 at the foot, 1 at the crown),
    // from the foot of the trunk.
    function climbOffset(f) {
        const c = palm.trunkSpine(f)
        return Qt.point(c.x, c.y)
    }

    // ---- little surprises when the mouse lingers (docs/SPOILERS.md) --------------------------
    readonly property point mouse: scene.mouse || Qt.point(-1e4, -1e4)
    function near(x, y, r) { return Math.hypot(mouse.x - x, mouse.y - y) < r }
    readonly property point crownAt: Qt.point(islandX + mainPalm.x + mainPalm.crownX, islandBase + mainPalm.y + mainPalm.crownY)
    Dwell { id: sunDwell; clock: scene.clock; need: 1.2; inside: look.sunUp > 0.5 && look.near(look.sunX, look.sunY, look.sunR * 1.6) }
    Dwell { id: palmDwell; clock: scene.clock; need: 1.5; inside: scene.showIsland && look.near(look.crownAt.x, look.crownAt.y, look.mainPalm.size * 0.3) }
    Dwell { id: planeDwell; clock: scene.clock; need: 0.6; inside: !!scene.plane && look.near(plane.x + 40, plane.y + 25, 60) }
    Dwell {
        id: seaDwell
        clock: scene.clock
        need: 2.5
        inside: look.night < 0.6 && look.mouse.y > look.horizonY + 30
                && Math.hypot((look.mouse.x - look.islandX) / (look.islandW * 0.95), (look.mouse.y - look.islandBase) / (look.islandH * 2.2)) > 1
        onFiredAtChanged: look.fishAt = Qt.point(look.mouse.x, look.mouse.y)
    }
    property point fishAt: Qt.point(0, 0)
    readonly property bool shades: scene.clock - sunDwell.firedAt < 60

    // Whether anything quick is happening on this screen: then the clock ticks 30 times a second
    // (main.qml), else 15, which the water, the clouds, the palms and someone idling, sitting,
    // looking out or asleep need no more of. Everything moves by the clock, so this changes how
    // smooth it is, never how fast.
    readonly property var calmClips: ["idle", "sit", "sleep", "lookOut"]
    // What he may have about him and still be calm: lying still, or changing only now and then.
    readonly property var quietProps: ["book", "sos", "dropped", "chess", "holes", "friendSays", "held", "hammock", "campfire"]
    // The people who want the quick clock just now (Person.quick).
    readonly property var quickOnes: new Set()
    property int quickPeople: 0
    function markQuick(who, on) {
        if (on) quickOnes.add(who); else quickOnes.delete(who)
        quickPeople = quickOnes.size
    }
    readonly property bool lively: {
        if (quickPeople > 0 || !!scene.arrivalStory || !!scene.lightning || scene.weather.rain > 0.01
                || fireworks.on || nightSky.meteorHere || !!scene.saucer || !!scene.whale)
            return true
        // (Gulls fly over every screen in turn: only those over this one, or about to be, count.)
        if (look.night < 0.6 && (scene.dolphins.length > 0 || scene.gulls.some(g => {
                const x = scene.localPhysicalX(g.x) / scene.dpr
                return x > -0.2 * height && x < width + 0.2 * height
            })))
            return true
        if (plane.visible && plane.x > -plane.width && plane.x < width)
            return true
        const v = scene.visitors
        if (v.ships.length || v.boats.length || v.crew.length)
            return true
        for (const p of scene.people)
            if (p && p.onScreen && (!calmClips.includes(p.clip) || Object.keys(p.props || {}).some(k => !quietProps.includes(k))))
                return true
        // A wave taking a sandcastle, or washing out the mark a crate left.
        const c = scene.clock
        for (const castle of scene.camp.castles || [])
            if (castle.waveAt !== null && c - castle.waveAt > -0.5 && c - castle.waveAt < 6)
                return true
        for (const mark of scene.camp.marks || [])
            if (mark.wave && c - mark.washAt > -0.5 && c - mark.washAt < 6)
                return true
        // The mouse's doings: a coconut falling, a fish jumping, the plane looping.
        return c - palmDwell.firedAt < 2.2 || c - seaDwell.firedAt < 2 || c - planeDwell.firedAt < 2.7
    }

    // Pixels per puppet unit at depth v: further back is a little smaller.
    function kAt(v) {
        return height * zoom * 0.11 / 106 * (0.88 + 0.16 * (Math.min(v, 1) + 1) / 2)
    }

    // The tops' stripes for each island's islander (colour scheme 0 to 2), and her hair.
    readonly property var stripes: ({ man: ["#2f4f8f", "#b8443a", "#2f7d57"], woman: ["#d4506f", "#2a9d8f", "#7b5ea7"] })

    // One islander on the island: shadow, the things they use, the puppet (sunk in the water or
    // raised on a deck), rings when swimming, and their thought bubble. `st` is their state in
    // this island's frame (Scene.people).
    component Person: Item {
        id: person
        // Which island's islander this is (for looking up where they were a moment ago).
        property int who: 0
        // A visitor's costume ("pirate"), for the crew of a visiting ship (who is then -1).
        property string costume: ""
        // The look and its palette, named here so the children below can't mistake them for
        // their own `look` and `pal` properties.
        readonly property var stage: look
        readonly property var colours: look.pal
        property var st: null
        property string gender: "man"
        property int variant: 0
        // Drawn behind the dune (swimming round the back of the island), or in front of it.
        property bool behindPart: false
        readonly property bool shown: !!st && st.onScreen && !!st.behind === behindPart
        // (Not shown, the same idle state from frame to frame, so nothing below re-evaluates.)
        readonly property var idle: ({ u: 0, v: 0, heading: 0, clip: "idle", clipTime: 0, rate: 1, props: {} })
        readonly property var raw: shown ? st : idle
        readonly property bool atSea: !!raw.sea
        // Kept while unchanged (world/steady.mjs).
        readonly property var memo: ({})
        // The time, for what moves them frame by frame: still while they aren't shown, so
        // nothing of theirs re-evaluates every frame for nobody.
        readonly property real t: shown ? look.t : 0
        readonly property real clock: shown ? scene.clock : 0
        // Holding or using anything (their state's `props`): their Props layers follow them
        // only then (with no props, nothing in them shows).
        readonly property bool busy: shown && Object.keys(s.props || {}).length > 0
        readonly property var still: ({})
        readonly property point screenFoot: Qt.point(look.islandX + foot.x, look.islandBase + foot.y)
        readonly property real screenTall: 110 * k
        // While the mouse rests on someone standing about, they greet you, and more
        // (actors/hover.mjs; the brain's state, `raw`, is left alone).
        // Asleep (lying down, the body along the ground from the feet), it is a fly bothering him
        // instead (Hover.sleepHoverState).
        readonly property bool asleep: raw.clip === "sleep" && !raw.sink && !raw.indoors
        readonly property real lyingX: screenFoot.x + (Animation.facingOf(raw.heading) === "left" ? 1 : -1) * 0.42 * screenTall
        readonly property bool hovered: who >= 0 && !!scene.mouse && !raw.indoors && !raw.private && (asleep
            ? Math.abs(scene.mouse.x - lyingX) < 0.55 * screenTall && scene.mouse.y > screenFoot.y - 0.5 * screenTall && scene.mouse.y < screenFoot.y + 0.15 * screenTall
            : ["idle", "lookOut", "sit", "dance", "twist", "disco", "hula", "kicks", "jig", "pump", "stepTouch"].includes(raw.clip) && !raw.sink && !raw.lift
              && Math.abs(scene.mouse.x - screenFoot.x) < 0.3 * screenTall && scene.mouse.y > screenFoot.y - screenTall && scene.mouse.y < screenFoot.y + 0.1 * screenTall)
        property real hoverSince: 0
        property real hoverUntil: -1
        onHoveredChanged: if (hovered) hoverSince = scene.clock; else hoverUntil = scene.clock
        // Greeting the mouse or dripping from the sea, they want the quick clock (look.lively).
        // (And while easing from one thing into the next.)
        readonly property bool quick: hovered || dripFrom.length > 0 || scene.clock - doingSince < blend + 0.1
        onQuickChanged: look.markQuick(person, quick)
        Component.onCompleted: look.markQuick(person, quick)
        Component.onDestruction: look.markQuick(person, false)
        // (Should the clock jump back past it, as the preview's does, the hover starts again.)
        // (And should the clock jump, as when the desktop is uncovered, whatever came just before
        // counts as a change: `doingSince` below.)
        property real lastClock: 0
        Connections {
            target: scene
            function onClockChanged() {
                if (person.hovered && scene.clock < person.hoverSince) person.hoverSince = scene.clock
                if (Math.abs(scene.clock - person.lastClock) > 1) person.doingSince = scene.clock
                person.lastClock = scene.clock
            }
        }
        // How far into the current round of the hover (Hover.CYCLE): the looks time the thrown
        // coconut by it.
        readonly property real hoverAge: hovered && !asleep ? (scene.clock - hoverSince) % Hover.CYCLE : -1
        function hoverOver(q, age) {
            if (q.clip === "sleep") {
                const h = Hover.sleepHoverState(age)
                return Object.assign({}, q, h, { props: Object.assign({}, q.props || {}, h.props) })
            }
            return Object.assign({}, q, Hover.hoverState(age, hoverSince, scene.mouse && scene.mouse.x > screenFoot.x ? 90 : -90))
        }
        readonly property var s: !hovered ? raw : hoverOver(raw, scene.clock - hoverSince)
        readonly property string facing: Animation.facingOf(s.heading)
        // v runs from the ridge at the back to the shore at the front: further back is higher on
        // the sand and a little smaller.
        // Out at sea (arriving: actors/arrival.mjs) they are further off, and smaller.
        readonly property var seaAt: raw.sea ? look.seaPoint(raw.sea.u, raw.sea.d) : null
        readonly property real k: seaAt ? look.kAt(1) * seaAt.scale : look.kAt(raw.v)
        readonly property point foot: {
            const p = seaAt ? Qt.point(seaAt.x, seaAt.y) : raw.behind ? look.backPoint(raw.u) : look.islandPoint(raw.u, raw.v)
            if (raw.climb === undefined)
                return p
            // Up the palm: as far along the trunk as he has climbed, from where he stands.
            const a = look.climbOffset(raw.climb), o = look.climbOffset(0)
            return Qt.point(p.x + a.x - o.x, p.y + a.y - o.y)
        }
        // An island unit in puppet units (across, and as deep: see Animation.walkDistance), so a
        // planted foot stays put.
        readonly property real unitsU: look.islandW * 0.42 / k
        // Their state at an earlier moment t, as this screen showed it (the brain's, with the
        // hover greeting laid over it while the mouse was on them).
        function shownAt(t) {
            const q = scene.stateAt(person.who, t)
            if (!q || !(t >= hoverSince && (hovered || t < hoverUntil)))
                return q
            return hoverOver(q, t - hoverSince)
        }
        // From one thing to the next they move into the new pose over BLEND seconds instead of
        // snapping: the pose held as the last thing ended (the brain is a function of time, so
        // it can say when that was), eased into this one. Not across a turn to another view.
        readonly property real blend: 0.3
        // What counts as a change from one thing to the next (as `same` below), and when it
        // last changed: only within `blend` of that is there anything to ease from, so only then
        // is the moment before looked up (otherwise a call to the brain every frame).
        readonly property string doing: s.clip + "|" + !!s.poseAdd + "|" + facing + "|" + !!s.behind
        property real doingSince: -1e9
        onDoingChanged: doingSince = scene.clock
        readonly property var pose: {
            const now = Animation.addPose(Animation.poseFor(s, facing, unitsU), s.poseAdd)
            const since = scene.clock - doingSince
            if (who < 0 || !shown || since > blend + 0.1)
                return now
            const t = scene.clock, before = shownAt(t - blend)
            // (A sleeper's reactions to a fly ending count as a change too: see Hover.)
            const same = q => q.clip === s.clip && !!q.poseAdd === !!s.poseAdd
            if (!before || same(before) || Animation.facingOf(before.heading) !== facing || !!before.behind !== !!s.behind)
                return now
            let lo = t - blend, hi = t, last = before
            for (let i = 0; i < 4; i++) {
                const mid = (lo + hi) / 2, q = shownAt(mid)
                if (q && q.clip === before.clip && !!q.poseAdd === !!before.poseAdd) { lo = mid; last = q } else hi = mid
            }
            const f = (t - hi) / blend, e = f * f * (3 - 2 * f)
            return Animation.mixPose(Animation.addPose(Animation.poseFor(last, facing, unitsU), last.poseAdd), now, e)
        }
        // In the water they sink to the waist or shoulders (cut off at the surface); on a boat's
        // deck they stand a little higher.
        readonly property real sink: s.sink || 0
        readonly property real lift: s.lift || 0
        // Down a tunnel he is out of sight altogether.
        // Down his tunnel only he is hidden: the hole and the heap (his props) stay.
        visible: shown && !s.away
        // In front: in depth order above the sand. Behind: stays in its place in the island's
        // layers, after the water and before the sand that hides it.
        z: behindPart ? 0 : 10 + s.v

        // Footprints: where their feet came down while walking on dry sand, fading.
        property var printCache: ({})
        function trackAt(t) {
            if (person.who < 0)
                return null
            // (Now is their state as it stands: no need to ask the brain again.)
            const q = t === scene.clock && person.st ? person.st : scene.stateAt(person.who, t)
            if (!q || !q.onScreen || q.clip !== "walk" || q.sink > 0 || q.lift > 0 || q.v > 1)
                return null
            return { u: q.u, v: q.v, d: Animation.walkDistance(q, look.islandW * 0.42 / look.kAt(q.v)) }
        }
        readonly property var prints: Steady.keep(memo, "prints", shown ? Footprints.footprints(printCache, scene.clock, trackAt, Animation.GAIT.cycle / 2) : [])
        Repeater {
            model: 40
            delegate: Rectangle {
                required property int index
                readonly property var mark: person.prints[index] || null
                readonly property point at: mark ? look.islandPoint(mark.u, mark.v) : Qt.point(0, 0)
                readonly property real k: mark ? look.kAt(mark.v) : 1
                visible: !!mark
                x: at.x - width / 2
                y: at.y - height / 2
                width: 7 * k
                height: 3 * k
                radius: height / 2
                // (Darker from wet feet.)
                color: Qt.darker(look.pal.sandShade, 1.3 + 0.4 * person.wetness.drip)
                opacity: mark ? Math.min(1, 0.75 + 0.25 * person.wetness.drip) * (1 - mark.age / Footprints.FADE) : 0
            }
        }

        Props {
            look: person.stage
            part: "ground"
            st: person.busy ? person.s : person.idle
            pose: person.busy ? person.pose : person.still
            facing: person.facing
            heroX: person.busy ? person.foot.x : 0
            heroY: person.busy ? person.foot.y : 0
            k: person.busy ? person.k : 1
            pal: person.colours
            time: person.busy ? look.t : 0
            // (His fingers, outside the puppet's light layer, darkened as it darkens him.)
            skin: Qt.darker(person.skin, 1 / (1 - 0.42 * look.night - 0.1 * look.lowSun))
            skinShade: Qt.darker(person.skinShade, 1 / (1 - 0.42 * look.night - 0.1 * look.lowSun))
        }

        // Dripping on dry sand: a damp patch round the feet.
        Rectangle {
            readonly property real w: 34 * person.k
            visible: person.dripFrom.length > 0 && person.s.v <= 1.02
            x: person.foot.x - w / 2
            y: person.foot.y - w * 0.1
            width: w
            height: w * 0.22
            radius: height / 2
            opacity: 0.55 * person.wetness.drip
            gradient: Gradient {
                orientation: Gradient.Horizontal
                GradientStop { position: 0; color: Qt.alpha(Qt.darker(look.pal.sandShade, 1.15), 0) }
                GradientStop { position: 0.3; color: Qt.darker(look.pal.sandShade, 1.15) }
                GradientStop { position: 0.7; color: Qt.darker(look.pal.sandShade, 1.15) }
                GradientStop { position: 1; color: Qt.alpha(Qt.darker(look.pal.sandShade, 1.15), 0) }
            }
        }

        // A small shadow on the sand, falling the same way as the palm's.
        Rectangle {
            readonly property real w: 30 * person.k
            readonly property var dir: look.shadowDir || { su: 0, sv: 0, per: 0 }
            visible: person.s.clip !== "sleep" && look.shadowStrength > 0.01 && person.s.v <= 1.02 && !person.sink && !person.lift
                     && person.s.climb === undefined && !(person.s.fade < 0.5)
            x: person.foot.x - w / 2 + dir.su * Math.min(1.2, dir.per) * 8 * person.k
            y: person.foot.y - w * 0.12 + dir.sv * Math.min(1.2, dir.per) * 2 * person.k
            width: w
            height: w * 0.24
            radius: height / 2
            color: Qt.darker(look.pal.sandShade, 1.25)
            opacity: 0.45 * look.shadowStrength
            gradient: Gradient {
                orientation: Gradient.Horizontal
                GradientStop { position: 0; color: Qt.alpha(Qt.darker(look.pal.sandShade, 1.25), 0) }
                GradientStop { position: 0.3; color: Qt.darker(look.pal.sandShade, 1.25) }
                GradientStop { position: 0.7; color: Qt.darker(look.pal.sandShade, 1.25) }
                GradientStop { position: 1; color: Qt.alpha(Qt.darker(look.pal.sandShade, 1.25), 0) }
            }
        }

        // Their colours: a plain white shirt on Yom Kippur, a pirate's black and red, sunburnt
        // skin after too long in the midday sun.
        // (Soft, light colours: a slate-blue stripe, a pale denim, a light warm skin.)
        readonly property color stripe0: costume === "pirate" ? "#1d1d22"
            : (scene.holiday.days.includes("yomKippur") ? "#f4f1e8" : (look.stripes[gender][variant] || "#2f4f8f"))
        readonly property color stripe: costume !== "pirate" ? Qt.tint(stripe0, Qt.rgba(0.55, 0.66, 0.8, 0.45)) : stripe0
        readonly property color shorts: costume === "pirate" ? "#7a2a2a" : "#5b8fc4"
        // (Sunburnt, redder; only a little, as the finish deepens it.)
        // (Sunburnt, red; queasy, green.)
        readonly property color skin: Qt.tint(Qt.tint("#f0c7a2", Qt.rgba(0.9, 0.3, 0.24, 0.34 * (s.burn || 0))), Qt.rgba(0.42, 0.68, 0.26, 0.5 * (s.queasy || 0)))
        readonly property color skinShade: Qt.tint(Qt.tint("#d4a07b", Qt.rgba(0.76, 0.24, 0.2, 0.34 * (s.burn || 0))), Qt.rgba(0.3, 0.52, 0.2, 0.5 * (s.queasy || 0)))
        readonly property color hair: costume === "pirate" ? "#1d1d22" : (gender === "woman" ? "#7a3f22" : "#5a3d28")
        readonly property color beard: costume === "pirate" ? "#1d1d22" : "#6b4a32"
        // How grown his beard and hair are (a pirate's beard is full, their hair short).
        readonly property var grown: costume === "pirate" ? { fill: 1, beard: 1, hair: 0, tresses: 0 }
            : (s.groom ? Camp.growthLook(s.groom.beard, s.groom.hair) : Camp.growthLook(12))
        readonly property real beardFill: grown.fill
        readonly property real beardGrowth: gender === "woman" ? grown.tresses : grown.beard
        readonly property real hairGrowth: gender === "woman" ? 0 : grown.hair
        readonly property bool swimming: s.clip === "swim"
        // Wet from the sea: how long since they were last in it, swimming (wet all over) or
        // wading (up to `depth`, puppet units), looked back for every two seconds (so it holds
        // across a restart too). Soaked for a little while, drying over four minutes; dripping
        // for the first minute. `all` and `low` run 1 (soaked) to 0 (dry).
        readonly property real wetTick: Math.floor(scene.clock / 2) * 2
        // (From the clock's two-second steps alone, not their state this frame: it looks back
        // over 46 moments.)
        readonly property var wetness: Steady.keep(memo, "wetness", (() => {
            if (who < 0 || !shown || atSea)
                return { all: 0, low: 0, depth: 0, drip: 0 }
            let swam = -1, waded = -1, depth = 0
            for (let i = 0; i <= 45 && swam < 0; i++) {
                const q = scene.stateAt(who, wetTick - i * 6)
                if (!q || q.inHole || q.buried)
                    continue
                // (Swimming, or soaked by a splash from the sea.)
                if (q.clip === "swim" || q.soaked)
                    swam = i * 6
                else if ((q.sink || 0) > 2 && (waded < 0 || i * 6 - waded < 60)) {
                    if (waded < 0)
                        waded = i * 6
                    depth = Math.max(depth, q.sink)
                }
            }
            const dry = since => {
                const f = since < 0 ? 0 : Math.max(0, Math.min(1, 1 - (since - 15) / 240))
                return f * f * (3 - 2 * f)
            }
            const latest = Math.min(swam < 0 ? 1e9 : swam, waded < 0 ? 1e9 : waded)
            return { all: dry(swam), low: dry(waded), depth: depth,
                     drip: latest > 1e8 ? 0 : Math.max(0, 1 - latest / 60) * (latest === swam ? 1 : 0.5) }
        })())
        // Secondary motion (actors/Islander.qml `motion`): how the head and body are moving,
        // from the poses drawn in the frames before, so it follows the eased pose and never sees
        // the jump from one thing to the next (which would throw his hat about); lightly smoothed
        // (over `settle` seconds), and started afresh on a turn to another view. Null while it
        // doesn't apply (not shown, swimming, asleep).
        property var motion: null
        property var drawn: null
        readonly property real settle: 0.05
        onPoseChanged: track()
        function track() {
            if (!shown || swimming || s.clip === "sleep") {
                motion = null
                drawn = null
                return
            }
            const t = scene.clock, h = Animation.headPosition(pose, facing), bob = pose.bob || 0, head = pose.head || 0
            const d = drawn, dt = d ? t - d.t : 0
            if (!d || d.facing !== facing || dt < 0 || dt > 0.25) {
                drawn = { t: t, facing: facing, x: h.x, y: h.y, head: head, bob: bob, vx: 0, vy: 0, spin: 0, bobV: 0, ax: 0, ay: 0, bobA: 0, airAt: -1e9 }
            } else if (dt < 0.001) {
                // (The same frame worked out again: where it now is, the same motion.)
                drawn = Object.assign({}, d, { x: h.x, y: h.y, head: head, bob: bob })
                return
            } else {
                const f = 1 - Math.exp(-dt / settle), ease = (was, now) => was + (now - was) * f
                const vx = ease(d.vx, (h.x - d.x) / dt), vy = ease(d.vy, (h.y - d.y) / dt), bobV = ease(d.bobV, (bob - d.bob) / dt)
                drawn = { t: t, facing: facing, x: h.x, y: h.y, head: head, bob: bob, vx: vx, vy: vy, bobV: bobV,
                          spin: ease(d.spin, (head - d.head) / dt),
                          ax: ease(d.ax, (vx - d.vx) / dt), ay: ease(d.ay, (vy - d.vy) / dt), bobA: ease(d.bobA, (bobV - d.bobV) / dt),
                          airAt: bob < -1 ? t : d.airAt }
            }
            // (Just down from the air: a quarter of a second after he was last a unit up.)
            motion = { vx: drawn.vx, vy: drawn.vy, ax: drawn.ax, ay: drawn.ay, spin: drawn.spin, bob: bob, bobV: drawn.bobV, bobA: drawn.bobA,
                       landing: bob > -1 && t - drawn.airAt < 0.25 }
        }
        readonly property real wetShorts: Math.max(wetness.all, wetness.depth > 36 ? wetness.low : 0)
        // A colour soaked (`w`, 0 to 1): darker and deeper.
        function soaked(c, w, f) { return w > 0.01 ? Qt.darker(c, 1 + f * w) : c }
        // Dripping (on dry land, not lying down): drops fall from the beard's tip, the hem of
        // the shorts, the fingertips and the hat's brim (puppet units from the feet).
        readonly property var dripFrom: Steady.keep(memo, "drips", (() => {
            if (wetness.drip <= 0 || swimming || sink > 1 || lift > 0 || s.clip === "sleep" || s.climb !== undefined)
                return []
            const side = facing === "left" || facing === "right", dir = facing === "left" ? -1 : 1
            const head = Animation.headPosition(pose, facing), bob = pose.bob || 0, pts = []
            if (beardFill > 0.5 && gender !== "woman" && facing !== "back")
                pts.push(Qt.point(head.x + (side ? 5 * dir : 0), head.y + 15.5 + 12.8 * beardGrowth))
            if (side)
                pts.push(Qt.point(dir * 2, -33 + bob))
            else
                pts.push(Qt.point(-8, -33 + bob), Qt.point(8, -33 + bob))
            for (const which of ["right", "left"]) {
                const h = Animation.handPosition(pose, facing, which)
                pts.push(Qt.point(h.x, h.y + 3))
            }
            pts.push(Qt.point(head.x + (side ? 10 * dir : -11), head.y - 5))
            return pts
        })())
        // How their layer is lit: from the sun's side, in two flat tones.
        Component {
            id: figureLight
            ShaderEffect {
                fragmentShader: "../shaders/figurelight.frag.qsb"
                property color key: Qt.tint("#fff4e2", Qt.alpha(look.pal.sun, 0.25 * look.lowSun))
                property color fill: Qt.tint("#a9b8d6", Qt.alpha(look.pal.skyMid, 0.3))
                property color grade: Qt.tint(look.pal.sandLit, Qt.alpha(look.pal.skyMid, look.night))
                property size size: Qt.size(width, height)
                property real side: ((look.night > 0.5 ? look.moonX : look.sunX) > person.screenFoot.x) ? 1 : -1
                property real strength: 0.8 * (1 - 0.6 * look.cover) * (1 - 0.5 * look.night)
                property real rim: (look.sunUp * (0.4 + 0.6 * look.lowSun) + 0.25 * look.night) * look.sunlight
                property real cel: 1
                property real feet: 0.96
                property real night: look.night
                property real gradeAmount: 0.4 * look.night + look.sunUp * (0.08 + 0.24 * look.lowSun)
                property real darken: 0.42 * look.night + 0.1 * look.lowSun
                // Wet: all over (swimming, he is), or below the line they waded to (in the
                // standing figure's layer: its feet `plant` up from the bottom, 130 units tall).
                property real wetAll: person.swimming ? 1 : person.wetness.all
                property real wetLow: person.wetness.low
                property real wetLine: 1 - (person.plant / person.k - person.sink + person.wetness.depth) / 130
            }
        }
        // On dry sand the feet sit a little into it (4 px); wading in, that eases away as the
        // water takes over, so the feet don't jump as he steps in or out.
        readonly property real plant: 4 * Math.max(0, 1 - sink / 3)

        // (Indoors in his shelter he lies asleep where its opening shows him, Camp.bedOf: a
        // window, in which alone he is drawn, lying where `lie` puts him, a little smaller for
        // being further in and a little dimmer for being under a roof. Going in and coming
        // out, he fades.)
        Item {
            id: bedView
            // (In a room that is shut, the privy, he isn't seen at all: `fade` 0.)
            readonly property var bed: !person.swimming && person.s.indoors && !person.s.indoors.shut ? person.s.indoors : null
            readonly property real lieX: bed ? bed.lie.x * person.k : 0
            readonly property real lieY: bed ? bed.lie.y * person.k : 0
            readonly property real size: bed ? bed.lie.scale : 1
            clip: !!bed
            x: bed ? person.foot.x + bed.window.x * person.k : 0
            y: bed ? person.foot.y + (bed.window.y - person.lift) * person.k : 0
            width: bed ? bed.window.w * person.k : 0
            height: bed ? bed.window.h * person.k : 0

        Item {
            visible: !person.swimming && !person.s.buried
            opacity: (person.s.fade === undefined ? 1 : person.s.fade) * (bedView.bed ? 0.86 : 1)
            x: person.foot.x + bedView.lieX - width / 2 - bedView.x
            y: person.foot.y + bedView.lieY - height + person.plant - person.lift * person.k - bedView.y
            width: 240 * person.k
            height: 130 * person.k
            // Head over heels (docs/SPOILERS.md).
            transform: [
                Rotation { origin.x: 120 * person.k; origin.y: 75 * person.k; angle: -360 * (person.s.flip || 0) },
                Scale { origin.x: 120 * person.k; origin.y: 130 * person.k - person.plant; xScale: bedView.size; yScale: bedView.size }
            ]
            clip: person.sink > 0
            layer.enabled: true
            layer.smooth: true
            layer.effect: figureLight

            Islander {
                // Lying down, the puppet pivots at its feet; in a hammock it lies centred.
                x: parent.width / 2 + (person.s.centred && person.s.clip === "sleep" ? (person.facing === "left" ? -46 : 46) * person.k : 0)
                y: parent.height - person.plant + person.sink * person.k
                scale: person.k
                transformOrigin: Item.TopLeft
                facing: person.facing
                pose: person.swimming ? person.still : person.pose
                gender: person.gender
                // Soaked: the clothes dark and clinging, the white shirt showing skin through.
                shirt: person.wetness.all > 0.01 ? Qt.tint("#f4f1e8", Qt.alpha(Qt.lighter(person.skin, 1.04), 0.6 * person.wetness.all)) : "#f4f1e8"
                stripe: person.soaked(person.stripe, person.wetness.all, 0.38)
                shorts: person.soaked(person.shorts, person.wetShorts, 0.4)
                shortsShade: person.soaked(person.costume === "pirate" ? "#5a1d1d" : "#2f6290", person.wetShorts, 0.4)
                // (A pale straw hat.)
                hat: person.soaked("#ecd08e", person.wetness.all, 0.22)
                hatShade: person.soaked("#cfa862", person.wetness.all, 0.22)
                wet: person.wetness.all
                motion: person.motion
                breeze: person.swimming ? 0 : person.t + person.who * 2.3
                wind: scene.weather.wind || 0
                hatStyle: person.s.bareheaded ? "none" : (person.costume === "pirate" ? "tricorn" : scene.hatStyle)
                shades: look.shades && person.who >= 0
                skin: person.skin
                skinShade: person.skinShade
                hair: person.soaked(person.hair, person.wetness.all, 0.3)
                beard: person.soaked(person.beard, person.wetness.all, 0.35)
                beardFill: person.beardFill
                beardGrowth: person.beardGrowth
                hairGrowth: person.hairGrowth
                hatOver: person.s.clip === "sleep" && !person.s.hatOff && !person.s.bareheaded
                // Red in the face, when he is angry enough (his state's `anger`, from 0.3 up).
                flush: Math.max(0, Math.min(1, ((person.s.anger || 0) - 0.3) / 0.7))
                mood: Animation.moodOf(person.s)
                blinkTime: person.swimming ? 0 : person.clock + (person.who + 2) * 1.37
                ink: look.inkColor
                inkWidth: look.inkWidth * 0.85 / Math.max(0.01, person.k)
            }
        }
        }

        // Swimming: low in the water, crawling along or treading water.
        Item {
            visible: person.swimming && !person.s.buried
            x: person.foot.x - width / 2
            y: person.foot.y - height * 0.7
            width: 200 * person.k
            height: 90 * person.k
            layer.enabled: true
            layer.smooth: true
            layer.effect: figureLight
            Swimmer {
                x: parent.width / 2
                y: parent.height * 0.7
                k: person.swimming ? person.k : 1
                facing: person.facing
                moving: (person.s.swimSpeed || 0) > 0.02
                time: person.swimming ? person.t + person.who * 0.37 : 0
                gender: person.gender
                beardFill: person.beardFill
                beardGrowth: person.beardGrowth
                hairGrowth: person.hairGrowth
                hatStyle: person.s.bareheaded ? "none" : (person.costume === "pirate" ? "tricorn" : scene.hatStyle)
                shades: look.shades && person.who >= 0
                mood: Animation.moodOf(person.s)
                blinkTime: person.swimming ? person.clock + (person.who + 2) * 1.37 : 0
                ink: look.inkColor
                inkWidth: look.inkWidth * 0.85 / Math.max(0.01, person.k)
                hat: "#ecd08e"
                hatShade: "#cfa862"
                skin: person.skin
                skinShade: person.skinShade
                hair: person.soaked(person.hair, 1, 0.3)
                beard: person.soaked(person.beard, 1, 0.35)
                stripe: person.stripe
                shorts: person.shorts
                water: person.s.v > 1.3 || person.s.behind ? look.pal.seaMid : look.pal.lagoon
                foam: look.surf
            }
        }

        // Drips: each source lets a drop swell and fall to the sand now and then, fewer as they
        // dry (outside the figure's light layer, so tinted for the night here).
        Repeater {
            model: person.dripFrom
            delegate: Rectangle {
                required property var modelData
                required property int index
                readonly property real period: 0.6 + 0.6 * Shapes.hash(index * 7.3 + person.who * 1.7)
                readonly property real clock: look.t + index * 0.41
                readonly property real p: (clock / period) % 1
                readonly property bool falls: Shapes.hash(index * 3.1 + Math.floor(clock / period) * 0.37) < 0.25 + 0.75 * person.wetness.drip
                readonly property real fall: Math.max(0, (p - 0.4) / 0.6)
                readonly property real yUnits: modelData.y * (1 - fall * fall)
                visible: falls && yUnits < -1
                width: Math.max(1.6, 2.1 * person.k)
                height: width * (1 + 1.2 * fall)
                radius: width / 2
                x: person.foot.x + modelData.x * person.k - width / 2
                y: person.foot.y + (person.sink - person.lift + yUnits) * person.k - height / 2
                color: Qt.tint(Qt.alpha("#eaf6ff", 0.85), Qt.alpha(look.pal.skyMid, 0.6 * look.night))
                opacity: 0.35 + 0.65 * Math.min(1, p / 0.4)
            }
        }

        // Wading (not down a hole in the sand): the water round them stirred lighter, a soft
        // patch that fades away as they come out, never an outline.
        Rectangle {
            visible: person.sink > 0.5 && !person.s.inHole && !person.swimming
            readonly property real w: (40 + 4 * Math.sin((visible ? look.t : 0) * 2.4)) * person.k
            x: person.foot.x - w / 2
            y: person.foot.y - w * 0.11
            width: w
            height: w * 0.22
            radius: height / 2
            opacity: 0.45 * Math.min(1, person.sink / 14)
            gradient: Gradient {
                orientation: Gradient.Horizontal
                GradientStop { position: 0; color: Qt.alpha(look.surf, 0) }
                GradientStop { position: 0.3; color: Qt.alpha(look.surf, 0.7) }
                GradientStop { position: 0.7; color: Qt.alpha(look.surf, 0.7) }
                GradientStop { position: 1; color: Qt.alpha(look.surf, 0) }
            }
        }

        Props {
            look: person.stage
            part: "front"
            st: person.busy ? person.s : person.idle
            pose: person.busy ? person.pose : person.still
            facing: person.facing
            heroX: person.busy ? person.foot.x : 0
            heroY: person.busy ? person.foot.y : 0
            k: person.busy ? person.k : 1
            pal: person.colours
            time: person.busy ? look.t : 0
            // (His fingers, outside the puppet's light layer, darkened as it darkens him.)
            skin: Qt.darker(person.skin, 1 / (1 - 0.42 * look.night - 0.1 * look.lowSun))
            skinShade: Qt.darker(person.skinShade, 1 / (1 - 0.42 * look.night - 0.1 * look.lowSun))
        }

        // The coconut he throws up at a lingering mouse... and down it comes on his own head.
        Rectangle {
            readonly property real f: (person.hoverAge - 10.3) / 1.1
            readonly property real high: Math.min(look.mouse.y - look.islandBase, person.foot.y - 140 * person.k) - 20 * person.k
            readonly property real r: 5 * person.k
            visible: person.hovered && f >= 0 && f < 1
            z: 100
            x: person.foot.x + 6 * person.k - r
            y: (person.foot.y - 100 * person.k) + (high - (person.foot.y - 100 * person.k)) * Math.sin(Math.PI * f) - r
            width: 2 * r
            height: 2 * r
            radius: r
            color: look.pal.trunkDark
        }
        Shape {
            readonly property real g: (person.hoverAge - 10.85) / 0.6
            visible: person.hovered && g >= 0 && g < 1
            z: 100
            x: look.mouse.x - look.islandX
            y: look.mouse.y - look.islandBase
            scale: person.k * (1 + g)
            opacity: 1 - g
            preferredRendererType: Shape.CurveRenderer
            ShapePath {
                strokeColor: "transparent"
                fillColor: "#f2c14e"
                PathSvg { path: "M 0 -12 L 3 -4 L 12 -4 L 5 1 L 8 10 L 0 4 L -8 10 L -5 1 L -12 -4 L -3 -4 Z" }
            }
        }

        // A drip through his roof, on a rainy night (his props' `drip`, actors/woes.mjs): a drop
        // falling from the top of the opening he is seen through to where his head lies (or lay).
        Item {
            id: drip
            readonly property var d: (person.s.props || look.none).drip || null
            readonly property var bed: person.s.indoors || null
            visible: !!d && !!bed && !!bed.window
            readonly property real fall: visible ? (person.t * 0.85) % 1 : 0
            readonly property real px: visible ? person.foot.x + (d.at - 88 * bed.lie.scale) * person.k : 0
            readonly property real roof: visible ? person.foot.y + (bed.window.y - person.lift) * person.k : 0
            readonly property real head: visible ? person.foot.y + (bed.lie.y - 9 * bed.lie.scale - person.lift) * person.k : 0
            Rectangle {
                x: drip.px - width / 2
                // (From under the roof, a little way down the opening, not from the sky above it.)
                y: drip.roof + (drip.head - drip.roof) * (0.45 + 0.55 * drip.fall * drip.fall)
                width: Math.max(2.5, 4 * person.k)
                height: Math.max(3.5, 6.5 * person.k)
                radius: width / 2
                color: "#d9f0ff"
                border.color: Qt.alpha(look.inkColor, 0.6)
                border.width: look.inkWidth * 0.5
                visible: drip.fall < 0.9
            }
            // Its splash.
            Repeater {
                model: 2
                delegate: Rectangle {
                    required property int index
                    readonly property real f: Math.max(0, (drip.fall - 0.9) / 0.1)
                    visible: drip.fall >= 0.9
                    x: drip.px + (index ? 1 : -1) * (2 + 7 * f) * person.k
                    y: drip.head - 4 * f * (1 - f) * 6 * person.k
                    width: Math.max(1.5, 2.4 * person.k)
                    height: width
                    radius: width / 2
                    color: "#d7eefb"
                }
            }
        }

        // Their thought bubble: over their head, standing, swimming, or lying down (where the
        // head is at the far end of them from their feet, or nearer, lying centred); indoors,
        // over the roof they are under.
        ThoughtBubble {
            visible: info !== null && !person.s.buried
            readonly property var indoors: person.s.indoors || null
            readonly property bool lying: person.s.clip === "sleep" && !indoors
            readonly property real headX: (person.facing === "left" ? 1 : -1) * (person.s.centred ? 50 : 92)
            // Upright, just over his hat wherever his head is in the pose (lower sitting or
            // crouching, to one side leaning).
            readonly property var head: visible ? Animation.headPosition(person.pose, person.facing) : person.still
            info: person.s.bubble
            unit: 2.2 * person.k
            x: visible ? person.foot.x + (lying ? headX : indoors ? 10 : head.x + 10) * person.k : 0
            y: visible ? person.foot.y - (person.swimming ? 40 : (indoors ? indoors.top : lying ? 30 : 34 - head.y) - person.sink + person.lift) * person.k - height : 0
        }
    }

    // Night falls on the plane and the ships too: darker, tinted towards the sky.
    component NightTint: MultiEffect {
        brightness: -0.42 * look.night
        colorization: 0.4 * look.night
        colorizationColor: look.pal.skyMid
    }

    // The light on the people, so they sit in the scene rather than on it: the warm light on
    // the sand by day (more of it, and dimmer, as the sun gets low), the night's cool dark by
    // night.
    readonly property real lowSun: sunUp * Math.max(0, Math.min(1, 1 - scene.sun.elevation / 20))
    // Which side the light falls from on scenery standing at x (the look's pixels): -1 left to 1
    // right, turning over gradually as the sun passes overhead; by night the moon's side
    // (`moonlit`: how far dusk has handed the light over to the moon).
    readonly property real moonlit: Math.max(0, Math.min(1, (night - 0.3) / 0.4))
    function lightSide(x) {
        return Math.max(-1, Math.min(1, (sunX + (moonX - sunX) * moonlit - x) / Math.max(1, width * 0.3)))
    }
    // A bush: leaves fanning out from one point at its foot, each a shape of its own. (As one
    // shape, the leaves overlapping where they all meet are more than the curve renderer can
    // sort out, and it fills great bowls between their tips.)
    component Bush: Item {
        id: bush
        property point base
        property real size: 10
        property int count: 6
        property int seed: 0
        property color colour: "green"
        // Broad pointed leaves with toothed edges, darker behind, each lighter on the side of
        // its midrib that takes the light, inked round in dark green.
        readonly property var inkedLeaves: Inked.bush(base.x, base.y, size * 1.15, Math.min(5, count), seed)
        Repeater {
            model: bush.inkedLeaves.length
            delegate: Shape {
                required property int index
                readonly property var leaf: bush.inkedLeaves[index] || ({ d: "", side: "", rib: "", veins: "", back: false })
                readonly property color line: Qt.tint(look.inkColor, Qt.alpha(look.leafDarkA, 0.45))
                preferredRendererType: Shape.CurveRenderer
                ShapePath {
                    strokeColor: line
                    strokeWidth: look.inkWidth
                    joinStyle: ShapePath.RoundJoin
                    fillGradient: LinearGradient {
                        x1: 0; y1: bush.base.y - bush.size; x2: 0; y2: bush.base.y
                        GradientStop { position: 0; color: Qt.darker(bush.colour, leaf.back ? 1.3 : 1.05) }
                        GradientStop { position: 1; color: Qt.darker(bush.colour, leaf.back ? 1.6 : 1.35) }
                    }
                    PathSvg { path: leaf.d }
                }
                ShapePath {
                    strokeColor: "transparent"
                    fillGradient: LinearGradient {
                        x1: 0; y1: bush.base.y - bush.size; x2: 0; y2: bush.base.y
                        GradientStop { position: 0; color: Qt.lighter(bush.colour, leaf.back ? 0.88 : 1.1) }
                        GradientStop { position: 1; color: Qt.darker(bush.colour, leaf.back ? 1.45 : 1.18) }
                    }
                    PathSvg { path: leaf.side }
                }
                ShapePath {
                    strokeColor: Qt.alpha(line, 0.85)
                    strokeWidth: look.inkWidth * 0.75
                    fillColor: "transparent"
                    capStyle: ShapePath.RoundCap
                    PathSvg { path: leaf.rib }
                }
            }
        }
    }

    // ---- sky -------------------------------------------------------------------------------
    // Painted into a layer of its own, so it is painted again only when it changes: with the
    // sun, every ten seconds, and with the weather. (Its wash drifts so slowly that a step every
    // ten seconds is all it needs; painting it every frame would be a tenth of the GPU's work.)
    ShaderEffect {
        width: parent.width
        height: look.horizonY + 2
        fragmentShader: "../shaders/paintsky.frag.qsb"
        blending: false
        layer.enabled: width > 0 && height > 0
        layer.textureSize: scene.layerSize(width, height)
        // (A deep blue overhead, paling to a warm cream at the horizon by day.)
        property color zenith: look.skyZenith
        property color midSky: look.skyMidA
        property color horizonSky: look.skyHorizon
        property color halo: look.pal.halo
        property color sunColor: look.pal.sun
        property size size: Qt.size(width, height)
        property point sunPos: Qt.point(look.sunX, look.sunY)
        property real sunR: look.sunR
        property real sunUp: look.sunUp
        property real lowSun: look.lowSun
        property real cover: look.cover
        property real night: look.night
        property real worldOffset: look.worldOffset
        property real time: Math.floor(scene.animationTime / 10) * 10
        property color seaFar: look.pal.seaFar
        property real sunDisc: look.sunUp * Math.max(0, 1 - 1.2 * look.cover)
    }

    NightSky {
        id: nightSky
        width: parent.width
        height: look.horizonY
        scene: look.scene
        horizonY: look.horizonY
        worldWidth: scene.worldWidth
        toLocalX: f => scene.localPhysicalX(f) / scene.dpr
        amount: look.stars
    }

    Item {
        width: parent.width
        height: look.horizonY
        clip: true

        // (Behind every cloud, the low bank along the horizon too.)
        Shape {
            x: look.moonX
            y: look.moonY
            z: -1
            visible: scene.moon.elevation > -2
            preferredRendererType: Shape.CurveRenderer
            // By day the moon is pale and its dark side invisible, as in the real sky; only at
            // night does the unlit disc show faintly.
            ShapePath {
                strokeColor: "transparent"
                fillColor: Qt.rgba(1, 1, 1, 0.08 * (1 - scene.daylight))
                PathAngleArc { radiusX: look.moonR; radiusY: look.moonR; startAngle: 0; sweepAngle: 360 }
            }
            ShapePath {
                strokeColor: "transparent"
                fillColor: Qt.rgba(0.957, 0.945, 0.902, 1 - 0.5 * scene.daylight)
                PathSvg { path: Shapes.moonPath(look.moonR, scene.moon.phase, scene.latitude < 0) }
            }
        }

        Weather {
            width: parent.width
            height: look.horizonY
            scene: look.scene
            part: "sky"
            horizonY: look.horizonY
            toLocalX: f => scene.localPhysicalX(f) / scene.dpr
            grid: look.frontGrid
            pixels: look.frontPixels
        }

        // A low bank of cumulus far off all along the horizon, just above the distant islands,
        // drifting slowly; and the heaps in two layers: far ones smaller and slower, lower down
        // behind the big near ones, which rise from low over the sea; the top of the sky clear.
        // (In world positions, so they carry across monitors; a near one can pass in front of a
        // far one.)
        Repeater {
            model: Clouds.BANK
            delegate: Cumulus {
                required property int index
                look: lookRoot
                box: Clouds.bankBox(index, look.skyDims)
                x: Clouds.bankX(index, scene.clock, look.skyDims) - look.worldOffset
                z: -0.5
            }
        }
        Repeater {
            model: Clouds.HEAPS
            delegate: Cumulus {
                required property var modelData
                look: lookRoot
                box: Clouds.heapBox(modelData, look.skyDims)
                x: Clouds.heapX(modelData, scene.clock, look.skyDims) - look.worldOffset
                z: modelData.layer
                // (The golden light a low sun rims them with.)
                rimTint: Qt.tint(look.pal.cloudLit, Qt.rgba(1, 0.72, 0.42, 0.75))
                rimAmount: 0.6
            }
        }

        // Gulls crossing the sky, by day.
        Repeater {
            model: look.night < 0.6 ? scene.gulls.length : 0
            delegate: Seagull {
                required property int index
                readonly property var modelData: scene.gulls[index] || look.none
                x: scene.localPhysicalX(modelData.x) / scene.dpr
                y: look.skyTop + modelData.y * (look.height - look.skyTop)
                phase: "fly"
                dir: modelData.dir
                k: look.height * 0.0012
                time: modelData.glide ? modelData.flap : look.t + modelData.flap
            }
        }

        Item {
            id: plane
            readonly property real k: look.height * 0.075 / 68
            readonly property real t: visible ? look.t : 0
            // A loop-the-loop when the mouse catches it.
            readonly property real loop: Math.max(0, Math.min(1, (scene.clock - planeDwell.firedAt) / 2.6))
            readonly property real swing: loop > 0 && loop < 1 ? 2 * Math.PI * loop : 0
            // (Looping down instead of up when up would take it under a panel.)
            readonly property real loopUp: look.skyTop + (scene.plane ? scene.plane.altitude : 0) * (look.height - look.skyTop) - 25 - 110 > look.skyTop ? 1 : -1
            readonly property real dir: scene.plane && scene.plane.dir < 0 ? -1 : 1
            visible: scene.plane !== null
            x: scene.localPhysicalX(scene.planeArc) / scene.dpr - width / 2 + dir * 55 * Math.sin(swing)
            y: look.skyTop + (scene.plane ? scene.plane.altitude : 0) * (look.height - look.skyTop) - height / 2 + 1.5 * Math.sin(plane.t * 1.7) - loopUp * 55 * (1 - Math.cos(swing))
            rotation: -dir * loopUp * swing * 180 / Math.PI
            // The plane is drawn k pixels to the unit round the middle of this item, which is
            // sized to hold it at any screen size: the night tint's layer takes in only what
            // lies inside the item.
            width: 110 * k
            height: 80 * k
            layer.enabled: look.night > 0.01
            layer.effect: NightTint {}

            Item {
                x: plane.width / 2
                y: plane.height / 2
                scale: plane.k
                transform: Scale { xScale: scene.plane && scene.plane.dir < 0 ? -1 : 1 }

                // A light plane in flight, its wheels up: the tail fin and tailplane, the body
                // with a rounded belly and a stripe along it, the cabin's window, the wing
                // across its top (seen edge on), and the nose cone the propeller turns on.
                Shape {
                    preferredRendererType: Shape.CurveRenderer
                    ShapePath { strokeColor: "transparent"; fillColor: "#e2493b"; PathSvg { path: "M -30 -2 L -36 -15.5 L -28 -15.5 L -17 -4 Z" } }
                    ShapePath { strokeColor: "transparent"; fillColor: "#f7f4ee"; PathSvg { path: "M -31.5 -2.2 Q -10 -7 17 -6 Q 28 -5.2 31.5 -1.6 L 31.5 1.8 Q 27 5.2 15 5.6 Q -6 5.6 -25 2.6 Q -31.5 1.6 -31.5 -2.2 Z" } }
                    ShapePath { strokeColor: "transparent"; fillColor: "#e2493b"; PathSvg { path: "M -28.5 0.2 L 31.5 0.2 L 31.5 1.8 Q 29.5 3.4 26.5 4 Q 0 4.6 -25.5 2.2 Q -27.5 1.6 -28.5 0.2 Z" } }
                    ShapePath { strokeColor: "transparent"; fillColor: "#c43c30"; PathSvg { path: "M -35 -4.6 L -24 -5 Q -22.6 -4.2 -24 -3.2 L -35 -3 Q -36.2 -3.8 -35 -4.6 Z" } }
                    ShapePath { strokeColor: "transparent"; fillColor: "#9fd6f0"; PathSvg { path: "M 8 -5.4 L 17 -5.7 Q 21.5 -4.2 23 -1.4 L 8 -1.4 Z" } }
                    ShapePath { strokeColor: "transparent"; fillColor: "#f7f4ee"; PathSvg { path: "M 14.4 -5.6 L 15.6 -5.6 L 16.4 -1.4 L 15.2 -1.4 Z" } }
                    ShapePath { strokeColor: "transparent"; fillColor: "#c43c30"; PathSvg { path: "M -9 -7.8 L 17 -7.8 Q 18.6 -6.6 17 -5.4 L -9 -5.4 Q -10.6 -6.6 -9 -7.8 Z" } }
                    ShapePath { strokeColor: "transparent"; fillColor: "#e2493b"; PathSvg { path: "M 31.5 -1.6 Q 35 -1 35 0.1 Q 35 1.2 31.5 1.8 Z" } }
                }
                Rectangle {
                    x: 33.4
                    y: -height / 2
                    width: 1.6
                    height: 16 * (0.6 + 0.4 * Math.abs(Math.sin(plane.t * 40)))
                    radius: 0.8
                    color: "#8a8f99"
                    opacity: 0.6
                }
                Repeater {
                    model: [{ x: 31, color: "#ff5a4a" }, { x: -34, color: "#7dff9a" }]
                    delegate: Rectangle {
                        required property var modelData
                        x: modelData.x - 1.5
                        y: -2
                        width: 3
                        height: 3
                        radius: 1.5
                        color: modelData.color
                        visible: look.night > 0.3 && Math.sin(plane.t * 6) > 0
                    }
                }
            }
        }
    }

    Fireworks {
        id: fireworks
        width: parent.width
        height: look.horizonY
        horizonY: look.horizonY
        skyTop: look.skyTop
        on: scene.holiday.days.includes("newYear") && (scene.localHour > 23.99 || scene.localHour < 0.07)
        clock: on ? scene.clock : 0
        toLocalX: f => scene.localPhysicalX(f) / scene.dpr
        unit: look.height / 900
    }

    // ---- sea -------------------------------------------------------------------------------
    ShaderEffect {
        id: water
        y: look.horizonY
        width: parent.width
        height: parent.height - look.horizonY
        fragmentShader: "../shaders/paintsea.frag.qsb"
        blending: false
        layer.enabled: width > 0 && height > 0
        layer.textureSize: scene.layerSize(width, height)
        // (Deep blue far off, paling through blue-green to a clear aqua near by; greyer under
        // cloud.)
        property color far: look.dulled(Qt.tint(look.pal.seaFar, Qt.rgba(0.04, 0.24, 0.5, 0.97 * look.animeDay)))
        property color mid: look.dulled(Qt.tint(look.pal.seaMid, Qt.rgba(0.14, 0.5, 0.7, 0.92 * look.animeDay)))
        property color near: look.dulled(Qt.tint(look.pal.seaNear, Qt.rgba(0.43, 0.77, 0.75, 0.9 * look.animeDay)))
        property real clear: look.sunlight
        property color skyColor: look.pal.skyBottom
        property color crestColor: Qt.tint(look.pal.skyBottom, Qt.alpha(look.pal.waveLine, 0.5))
        property color sunColor: look.pal.sun
        property color moonColor: Qt.tint(look.pal.moon || "#eef2ff", Qt.rgba(0.85, 0.9, 1, 0.4))
        property size size: Qt.size(width, height)
        property real sunX: look.sunX
        property real moonX: look.moonX
        property real sunGlint: look.sunUp * look.sunlight * (1 - look.sunShaded) * Sky.sunGlint(scene.sun.elevation)
        property real moonGlint: 0.8 * look.sunlight * (1 - look.moonShaded) * Sky.moonGlint(scene.moon.elevation, scene.sun.elevation, scene.moon.phase)
        property real worldOffset: look.worldOffset
        property real time: look.waterTime
        property real night: look.night
        property var waves: waveTable
        property var netCells: seaNetTable
        property var glints: glintTable
        // (How much rain is falling on it: the rings the drops make.)
        property real rain: scene.weather.rain * (0.65 + 0.35 * scene.weather.storm)
        // The sea under the middle of the lagoon, whose colour there lets none of it through
        // (out to 0.58 of the lagoon's width: see its wash below): an ellipse a little inside
        // that, in this item's pixels, where the sea need not be painted.
        property vector4d hidden: scene.showIsland
            ? Qt.vector4d(look.islandX, look.islandBase + look.islandH * look.apron * 0.45 - look.horizonY,
                          Math.max(0, 0.56 * look.islandW * 0.9 - 3), Math.max(0, 0.56 * look.islandH * (1.55 + 0.6 * look.apron) - 3))
            : Qt.vector4d(0, 0, 0, 0)
    }
    // Haze along the horizon: the far sea and the sky's foot melt together.
    Rectangle {
        y: look.horizonY - look.height * 0.05
        width: look.width
        height: look.height * 0.11
        gradient: Gradient {
            GradientStop { position: 0; color: Qt.alpha(look.pal.skyBottom, 0) }
            GradientStop { position: 0.45; color: Qt.alpha(look.pal.skyBottom, 0.16 * (1 - scene.weather.fog)) }
            GradientStop { position: 1; color: Qt.alpha(look.pal.skyBottom, 0) }
        }
    }

    // Now and then a freighter creeps along the horizon.
    Item {
        readonly property real size: look.height * 0.06
        visible: scene.freighter !== null
        width: size * 1.8
        height: size * 0.5
        x: scene.localPhysicalX(scene.freighterArc) / scene.dpr - width / 2
        y: look.horizonY + 1 - height * 0.8
        layer.enabled: look.night > 0.01
        layer.effect: NightTint {}
        Freighter {
            x: parent.width / 2
            y: parent.height * 0.8
            size: parent.size
            night: look.night > 0.5
            transform: Scale { xScale: scene.freighter && scene.freighter.dir < 0 ? -1 : 1 }
        }
    }

    // The cruise ship passes between the horizon and the island. (It and its bubble reach out
    // all round its point: the night tint's layer must hold all of them, so a Lit, sized to.)
    Lit {
        readonly property real size: look.height * 0.19
        visible: scene.ship !== null
        at: Qt.point(scene.localPhysicalX(scene.shipArc) / scene.dpr, look.horizonY + (look.height - look.horizonY) * 0.14)
        bounds: Qt.rect(-0.65 * size, -0.85 * size, 1.3 * size, 0.95 * size)
        layer.enabled: look.night > 0.01 && visible
        layer.effect: NightTint {}
        CruiseShip {
            size: look.height * 0.19
            time: visible ? look.t : 0
            progress: scene.shipProgress
            night: look.night > 0.5
            transform: Scale { xScale: scene.ship && scene.ship.dir < 0 ? -1 : 1 }
        }
        // What the passengers make of him.
        ThoughtBubble {
            info: scene.shipSays
            unit: look.height * 0.0042
            x: (scene.ship && scene.ship.dir < 0 ? 0.004 : -0.012) * look.height
            y: -look.height * 0.19 * 0.4 - height
        }
    }

    // A fog bank on the side where a neighbour's island was, while their screen is unplugged.
    FogBank {
        visible: scene.fogSide !== 0
        side: scene.fogSide || 1
        fog: Qt.tint(look.pal.skyBottom, Qt.rgba(0.9, 0.92, 0.95, 0.55))
        time: visible ? look.t : 0
        x: side < 0 ? 0 : look.width - width
        y: look.horizonY - look.height * 0.2
        width: look.width * 0.32
        height: look.height - y
    }

    // ---- island ----------------------------------------------------------------------------
    Item {
        x: look.islandX
        y: look.islandBase
        visible: scene.showIsland

        // The lagoon's own colours, kept as one picture (they turn only with the light): two broad
        // washes that every frame would otherwise shade anew, pixel by pixel.
        KeptOnIsland {
            bounds: Qt.rect(-look.islandW * 0.9 - 2, look.islandH * (look.apron * 0.45 - 1.55 - 0.6 * look.apron) - 2,
                            look.islandW * 1.8 + 4, look.islandH * (3.1 + 1.2 * look.apron) + 4)

            // The shallows: brightest by the sand, deepening and fading out into the sea (drawn as
            // circles squashed into the island's ellipse, so the light falls off evenly).
            Shape {
                id: shallows
                readonly property real rx: look.islandW * 0.9
                // (Round the front shore too.)
                y: look.islandH * look.apron * 0.45
                transform: Scale { yScale: look.islandH * (1.55 + 0.6 * look.apron) / shallows.rx }
                preferredRendererType: Shape.CurveRenderer
                ShapePath {
                    strokeColor: "transparent"
                    fillGradient: RadialGradient {
                        centerX: 0; centerY: 0; centerRadius: shallows.rx; focalX: 0; focalY: 0
                        GradientStop { position: 0; color: Qt.lighter(look.lagoon, 1.12) }
                        GradientStop { position: 0.58; color: look.lagoon }
                        GradientStop { position: 0.78; color: Qt.alpha(look.lagoon, 0.55) }
                        GradientStop { position: 1; color: Qt.alpha(look.lagoon, 0) }
                    }
                    PathAngleArc { radiusX: shallows.rx; radiusY: shallows.rx; startAngle: 0; sweepAngle: 360 }
                }
            }

            // The beach going on under the clear water all round the front shore: the sand seen
            // through it, palest by the beach, turning by degrees through a pale green to the
            // lagoon's own colour (no edge anywhere: an ellipse of light falling off evenly).
            Shape {
                id: shelf
                readonly property real rx: look.islandW * 0.86
                y: look.islandH * look.apron * 0.5
                transform: Scale { yScale: look.islandH * (0.62 + look.apron) / shelf.rx }
                preferredRendererType: Shape.CurveRenderer
                ShapePath {
                    strokeColor: "transparent"
                    fillGradient: RadialGradient {
                        centerX: 0; centerY: 0; centerRadius: shelf.rx; focalX: 0; focalY: 0
                        GradientStop { position: 0; color: look.shelfSand }
                        GradientStop { position: 0.6; color: look.shelfSand }
                        GradientStop { position: 0.72; color: Qt.alpha(Qt.tint(look.shelfSand, Qt.alpha(Qt.lighter(look.lagoon, 1.1), 0.55)), 0.85) }
                        GradientStop { position: 0.86; color: Qt.alpha(Qt.lighter(look.lagoon, 1.1), 0.4) }
                        GradientStop { position: 1; color: Qt.alpha(look.lagoon, 0) }
                    }
                    PathAngleArc { radiusX: shelf.rx; radiusY: shelf.rx; startAngle: 0; sweepAngle: 360 }
                }
            }
        }
        // Rain on the lagoon: the sea draws the rings the drops make, and the lagoon's colour
        // hides them; here they are again over it, the same ones (shaders/lagoonrain.frag), in
        // the lagoon's ellipse. (Kept as a picture, on the sea's own pixels: painted again only
        // when the water's clock steps, as the sea is, however often the rest is drawn.)
        KeptOnIsland {
            visible: scene.weather.rain > 0.01
            bounds: Qt.rect(-shallows.rx, shallows.y - look.islandH * (1.55 + 0.6 * look.apron), 2 * shallows.rx, 2 * look.islandH * (1.55 + 0.6 * look.apron))

            ShaderEffect {
                readonly property real rx: shallows.rx
                readonly property real ry: look.islandH * (1.55 + 0.6 * look.apron)
                visible: rain > 0.01
                x: -rx
                y: shallows.y - ry
                width: 2 * rx
                height: 2 * ry
                fragmentShader: "../shaders/lagoonrain.frag.qsb"
                property size size: Qt.size(width, height)
                property point origin: Qt.point(look.islandX + x, look.islandBase + y - look.horizonY)
                property real seaHeight: look.height - look.horizonY
                property real worldOffset: look.worldOffset
                property real time: visible ? look.waterTime : 0
                property real night: look.night
                property real rain: scene.weather.rain * (0.65 + 0.35 * scene.weather.storm)
            }
        }
        // Caustics on the bottom of the clear shallows, and the lines of foam round the island.
        // (Painted into a layer, and painted again only when its clock steps, fifteen times a
        // second, as the sea is.)
        ShaderEffect {
            readonly property real rx: look.islandW * 0.9
            readonly property real ry: look.islandH * 1.55
            visible: strength > 0.01
            x: -rx
            y: -ry
            width: 2 * rx
            height: 2 * ry
            fragmentShader: "../shaders/shallows.frag.qsb"
            layer.enabled: visible
            layer.textureSize: scene.layerSize(width, height)
            property size size: Qt.size(width, height)
            property real time: visible ? look.waterTime : 0
            property var waves: waveTable
            property var lightCells: shallowsNetTable
            property var laceCells: seaNetTable
            property var dice: diceTable
            property real strength: 0.55 * (1 - 0.85 * look.night) * (1 - 0.6 * look.cover) * (1 - 0.8 * look.fog)
            // (A line of foam where the sandy shallows drop off, round the wet sand's edge; its
            // lower half the arc of the front shore, `ringLow`.)
            property point ring: Qt.point(look.islandW * (0.5 - 0.008 * scene.tide) / rx, look.islandH * (0.26 - 0.02 * scene.tide) / ry)
            property real ringLow: look.islandH * look.apron / ry
            property color foam: look.surfFoam
            property color tint: Qt.tint("#ffffff", Qt.rgba(0.7, 1, 0.95, 0.35))
        }
        // Light playing in the shallows: soft wavy bands breathing slowly in and out (their
        // shapes are fixed; only their scale and opacity move).
        Repeater {
            model: 5
            delegate: Shape {
                id: caustic
                required property int index
                readonly property real r: look.islandW * (0.6 + 0.06 * index)
                readonly property real breathe: 1 + 0.025 * Math.sin(look.islandT * 0.4 + index * 1.3)
                transform: Scale { xScale: caustic.breathe; yScale: caustic.breathe * look.islandH * 1.3 / caustic.r }
                opacity: (0.16 + 0.08 * Math.sin(look.islandT * 0.55 + index * 2.1)) * (1 - index / 6) * (1 - look.night * 0.7)
                preferredRendererType: Shape.CurveRenderer
                ShapePath {
                    strokeColor: Qt.lighter(look.pal.lagoon, 1.35)
                    strokeWidth: look.height * look.zoom * 0.004
                    fillColor: "transparent"
                    capStyle: ShapePath.RoundCap
                    PathSvg {
                        path: {
                            const n = 48, r = caustic.r, pts = []
                            for (let i = 0; i <= n; i++) {
                                const a = Math.PI * (0.1 + 0.8 * i / n)
                                const w = 1 + 0.03 * Math.sin(a * 9 + caustic.index * 2)
                                pts.push(`${(Math.cos(a) * r * w).toFixed(1)} ${(Math.sin(a) * r * w).toFixed(1)}`)
                            }
                            return "M " + pts.join(" L ")
                        }
                    }
                }
            }
        }

        // Glints in the lagoon: small bright dashes that wink in and out over the shallows.
        Repeater {
            model: 12
            delegate: Rectangle {
                required property int index
                readonly property real period: 2.5 + Shapes.hash(index * 2.1) * 2
                readonly property real offset: Shapes.hash(index * 6.7)
                readonly property real phase: look.islandT / period + offset
                readonly property real life: phase - Math.floor(phase)
                readonly property real cycle: Math.floor(phase)
                readonly property real a: Shapes.hash(index * 3.9 + cycle * 7.3) * 2 * Math.PI
                readonly property real r: 0.62 + 0.3 * Shapes.hash(index * 5.7 + cycle * 3.1)
                x: Math.cos(a) * look.islandW * 0.68 * r - width / 2
                y: Math.sin(a) * look.islandH * 1.05 * r
                width: look.height * 0.012
                height: Math.max(1.2, look.height * 0.0022)
                radius: height / 2
                color: look.pal.foam
                opacity: 0.55 * Math.sin(Math.PI * life)
                visible: Math.sin(a) > -0.2
            }
        }

        // Surf: no two waves alike (surfWave). Each rolls in, slowing, then slides back thinning
        // out into a lace of foam.
        // (In a layer of their own: their foam lines change from frame to frame, and a curve
        // shape that changes has the drawing of everything round it rebuilt.)
        Lit {
            bounds: look.surfBounds
            Repeater {
                model: 4
                delegate: Item {
                    id: wave
                    required property int index
                    readonly property int k: Math.floor(look.islandClock / look.surfEvery) + 1 - index
                    readonly property var w: look.surfWave(k)
                    readonly property real age: look.islandClock - w.start
                    readonly property real f: age < w.rollIn ? 1 - Math.pow(1 - age / w.rollIn, 2) : 1 - 0.4 * (age - w.rollIn) / (w.life - w.rollIn)
                    // (Held at 1 once it has gone, when it is hidden: past that its foam's alpha
                    // would run over 1.)
                    readonly property real backwash: age < w.rollIn ? 0 : Math.min(1, (age - w.rollIn) / (w.life - w.rollIn))
                    // At the waterline it is gone.
                    readonly property real at: Math.min(1, f * w.reach)
                    readonly property real handedOver: Math.max(0, Math.min(1, (f * w.reach - 1) * 25))
                    visible: age >= 0 && age < w.life && handedOver < 1
                    opacity: (age < 0.7 ? age / 0.7 : 1 - backwash) * (1 - handedOver)
                    y: look.islandH * (0.02 + 0.22 * (1 - at) - 0.03 * scene.tide)
                    scale: 1.1 - 0.1 * at
                    Shape {
                        preferredRendererType: Shape.CurveRenderer
                        ShapePath {
                            strokeColor: Qt.alpha(look.surf, 0.22)
                            strokeWidth: Math.max(4, look.height * look.zoom * 0.009 * wave.w.thick * (1 + wave.backwash))
                            fillColor: "transparent"
                            capStyle: ShapePath.RoundCap
                            PathSvg { path: wave.w.front }
                        }
                        ShapePath {
                            strokeColor: look.surf
                            strokeWidth: Math.max(1.2, look.height * look.zoom * 0.003 * wave.w.thick * (1 - 0.6 * wave.backwash))
                            fillColor: "transparent"
                            capStyle: ShapePath.RoundCap
                            PathSvg { path: wave.w.front }
                        }
                        // The lace of foam it leaves behind as it slides back.
                        ShapePath {
                            strokeColor: Qt.alpha(look.surf, 0.25 + 0.6 * wave.backwash)
                            strokeWidth: Math.max(1, look.height * look.zoom * 0.0022)
                            strokeStyle: ShapePath.DashLine
                            dashPattern: wave.w.lace
                            fillColor: "transparent"
                            capStyle: ShapePath.RoundCap
                            PathSvg { path: wave.w.trail }
                        }
                    }
                }
            }
        }

        // Dolphins leaping far out and a whale near the horizon, by day; behind the island.
        Repeater {
            model: look.night < 0.6 ? scene.dolphins.length : 0
            delegate: Dolphin {
                required property int index
                readonly property var modelData: scene.dolphins[index] || look.none
                readonly property var at: look.seaPoint(modelData.u, modelData.d)
                x: at.x
                y: at.y
                f: modelData.f
                dir: modelData.dir
                // (A dolphin is longer than he is tall: some 2.4 m to his 1.8.)
                k: look.kAt(1) * at.scale * 3.2
                foam: look.pal.foam
            }
        }
        Whale {
            readonly property var w: scene.whale
            readonly property var at: w ? look.seaPoint(w.u, w.d) : ({ x: 0, y: 0, scale: 1 })
            visible: !!w && (look.night < 0.6 || !!w.near)
            x: at.x
            y: at.y
            roll: w ? w.roll : 0
            spout: w ? w.spout : -1
            dir: w ? w.dir : 1
            k: look.kAt(1) * at.scale * (w && w.near ? 6 : 1.6)
            foam: look.pal.foam
        }

        // The liner they fell off, arriving (actors/arrival.mjs): in their scale, its stern where
        // the story puts it.
        Item {
            id: liner
            readonly property var ship: scene.arrivalStory ? scene.arrivalStory.ship : null
            readonly property var at: ship ? look.seaPoint(ship.u, ship.d) : ({ x: 0, y: 0, scale: 1 })
            readonly property real size: ship ? ship.length * look.kAt(1) * at.scale : 0
            visible: !!ship
            x: at.x + (ship ? ship.dir : 1) * 50 * size / 100 - 0.6 * size
            y: at.y - 0.65 * size
            // (Sized to hold the whole ship, drawn round its stern 0.6 and 0.65 sizes in: the
            // night tint's layer takes in only what lies inside the item.)
            width: 1.2 * size
            height: 0.75 * size
            layer.enabled: look.night > 0.01 && visible && size > 0
            layer.effect: NightTint {}
            CruiseShip {
                x: 0.6 * liner.size
                y: 0.65 * liner.size
                size: liner.size
                time: liner.visible ? look.islandT : 0
                progress: 0.5
                night: look.night > 0.5
                transform: Scale { xScale: liner.ship && liner.ship.dir < 0 ? -1 : 1 }
            }
        }

        // Visiting ships beside the island (pirates, or the rescue), and a rowboat while it is out
        // nearer the ship than the beach.
        Repeater {
            model: scene.visitors.ships.length
            delegate: Item {
                id: visiting
                required property int index
                readonly property var modelData: scene.visitors.ships[index] || look.none
                readonly property var at: look.seaPoint(modelData.u, modelData.d)
                x: at.x
                y: at.y
                TallShip {
                    kind: visiting.modelData.kind
                    size: look.height * look.zoom * 0.2 * visiting.at.scale
                    time: look.islandT
                    furled: visiting.modelData.phase === "anchored"
                    transform: Scale { xScale: visiting.modelData.dir < 0 ? -1 : 1 }
                }
            }
        }
        Repeater {
            model: scene.visitors.boats.length
            delegate: Rowboat {
                id: farBoat
                required property int index
                readonly property var modelData: scene.visitors.boats[index] || look.none
                readonly property var sea: look.seaPoint(modelData.sea.u, modelData.sea.d)
                readonly property point beach: look.islandPoint(modelData.beach.u, modelData.beach.v)
                visible: modelData.f < 0.55
                x: sea.x + (beach.x - sea.x) * modelData.f
                y: sea.y + (beach.y - sea.y) * modelData.f
                k: look.kAt(1) * (sea.scale + (1 - sea.scale) * modelData.f)
                seated: modelData.seated
                rowing: modelData.rowing
                cargo: !!modelData.cargo
                parcel: !!modelData.parcel
                time: look.islandT
                transform: Scale { xScale: farBoat.modelData.beach.u > 0 ? -1 : 1 }
            }
        }

        // The lighthouse's beams, those beyond the lamp (those on our side: by the lighthouse).
        LampBeam { look: lookRoot; side: -1 }

        // The palm mirrored in the calm water in front of the island: faint, tinted by the
        // water, swaying with the ripples (flipped about the waterline below it). It is the
        // palm's own picture (its layer, unlit), not a second palm of shapes: drawn upside down
        // in curves, a palm's fronds can hang an Intel GPU and freeze the desktop.
        Item {
            id: reflection
            readonly property real waterline: look.islandPoint(0, 1).y + look.islandH * 0.04
            opacity: 0.16 * (1 - 0.6 * look.night) * (1 - scene.weather.rain * 0.7)
            transform: [
                Scale { origin.y: reflection.waterline; yScale: -0.85 },
                Translate { x: Math.sin(look.islandT * 0.8) * look.islandW * 0.004 }
            ]
            ShaderEffect {
                x: palmLit.x
                y: palmLit.y
                width: palmLit.width
                height: palmLit.height
                visible: palmLit.layer.enabled
                property var source: palmLit
                property color tint: look.pal.lagoon
                property real amount: 0.4
                fragmentShader: "../shaders/reflection.frag.qsb"
            }
        }

        // Someone swimming round the back of the island, hidden by the dune.
        Repeater {
            model: scene.islands.length
            delegate: Person {
                required property int index
                who: index
                behindPart: true
                st: scene.people[index] || null
                gender: (scene.islands[index] || {}).gender || "man"
                variant: (scene.islands[index] || {}).variant || 0
            }
        }

        // A bottle out beyond the island, hidden by it where they overlap.
        Repeater {
            model: scene.bottles.length
            delegate: SeaBottle {
                required property int index
                look: lookRoot
                info: scene.bottles[index] || null
                part: "behind"
                k: lookRoot.kAt(1)
                pal: lookRoot.pal
                time: lookRoot.islandT
            }
        }

    }

    // Fog, the thick of it: a wall across the far sea and up into the sky, no horizon to be
    // seen, thinning over the water towards us. Behind the island, which is near: laid over
    // everything it would bleach whatever stands as high on the screen as the horizon (the trunk,
    // the shelter) as if it were as far off. What little lies in front is the finish's, over the
    // ink (shaders/finishanime.frag).
    Rectangle {
        id: fogWall
        readonly property real h: look.horizonY / Math.max(1, height)
        visible: look.fog > 0.01
        width: look.width
        height: look.height
        gradient: Gradient {
            GradientStop { position: 0; color: Qt.alpha(look.mist, 0.66 * look.fog) }
            GradientStop { position: Math.max(0.01, fogWall.h - 0.24); color: Qt.alpha(look.mist, 0.88 * look.fog) }
            GradientStop { position: Math.max(0.02, fogWall.h - 0.07); color: Qt.alpha(look.mist, 0.97 * look.fog) }
            GradientStop { position: Math.min(0.97, fogWall.h + 0.04); color: Qt.alpha(look.mist, 0.97 * look.fog) }
            GradientStop { position: Math.min(0.98, fogWall.h + 0.16); color: Qt.alpha(look.mist, 0.78 * look.fog) }
            GradientStop { position: Math.min(0.99, fogWall.h + 0.36); color: Qt.alpha(look.mist, 0.46 * look.fog) }
            GradientStop { position: 1; color: Qt.alpha(look.mist, 0.28 * look.fog) }
        }
    }

    // ---- the island itself, and everything on it ------------------------------------------
    // (Apart from the water round it, above: the finish treats solid things apart from sea and
    // sky, inking them, so they are in a layer of their own, `fg`, the whole screen's size so a
    // swimmer or a bridge far out is in it too.)
    Item {
        id: islandFront
        width: look.width
        height: look.height
        // (The layer stays, empty, on a screen of open sea: the finish reads it all the same.)
        layer.enabled: look.width > 0 && look.height > 0
        layer.textureSize: scene.layerSize(width, height)

        Item {
            x: look.islandX
            y: look.islandBase
            visible: scene.showIsland

            // The sand itself and its texture, kept as one picture: nothing in it moves, and the
            // light on it turns only with the sun.
            KeptOnIsland {
                bounds: Qt.rect(-look.islandW * 0.5 - 3, -look.islandH - 3, look.islandW + 6, look.islandH * (1 + look.apron) + 6)

                Item {
                    // The mound is lit from the sun's side and rounds away into shade on the other,
                    // more of it lit the higher the sun.
                    Shape {
                        id: dune
                        preferredRendererType: Shape.CurveRenderer
                        readonly property real high: Math.max(0, Math.min(1, scene.sun.elevation / 60))
                        ShapePath {
                            strokeColor: "transparent"
                            fillGradient: RadialGradient {
                                centerX: -look.islandW * 0.2 * look.duneLight
                                centerY: -look.islandH
                                centerRadius: look.islandW * 0.85
                                focalX: centerX
                                focalY: centerY
                                GradientStop { position: 0; color: Qt.lighter(look.sandLitA, 1.04) }
                                // (Lit and shaded sand meet over a short soft edge.)
                                GradientStop { position: 0.5 + 0.12 * dune.high; color: look.sandLitA }
                                GradientStop { position: 0.555 + 0.12 * dune.high; color: Qt.tint(look.sandLitA, Qt.alpha(look.sandShadeA, 0.4)) }
                                // (Evenly lit: only a little deeper at the far end.)
                                GradientStop { position: 0.8 + 0.1 * dune.high; color: Qt.tint(look.sandLitA, Qt.alpha(look.sandShadeA, 0.7)) }
                                GradientStop { position: 1; color: Qt.tint(look.sandLitA, Qt.alpha(look.sandShadeA, 0.7)) }
                            }
                            PathSvg { path: Shapes.islandRoundPath(look.islandW, look.islandH, look.apron) }
                        }
                        // The mound modelled in soft tones: its far end (away from the sun) and its
                        // lower slope, all along the front, a deeper tan.
                        // (Either end as far as the sun is from it, `a` the right's share: a ramp
                        // from 0.05 of the width left of the middle, 0.3 at a quarter right of it and
                        // 0.62 at the end, and its mirror image, added up.)
                        ShapePath {
                            id: farEnd
                            readonly property real a: (1 + look.duneLight) / 2
                            strokeColor: "transparent"
                            fillGradient: LinearGradient {
                                x1: -look.islandW * 0.5; y1: 0; x2: look.islandW * 0.5; y2: 0
                                GradientStop { position: 0; color: Qt.alpha(look.sandDeepA, 0.62 * (1 - farEnd.a)) }
                                GradientStop { position: 0.2475; color: Qt.alpha(look.sandDeepA, 0.3 * (1 - farEnd.a)) }
                                GradientStop { position: 0.45; color: Qt.alpha(look.sandDeepA, 0.0992 * (1 - farEnd.a)) }
                                GradientStop { position: 0.55; color: Qt.alpha(look.sandDeepA, 0.0992 * farEnd.a) }
                                GradientStop { position: 0.7525; color: Qt.alpha(look.sandDeepA, 0.3 * farEnd.a) }
                                GradientStop { position: 1; color: Qt.alpha(look.sandDeepA, 0.62 * farEnd.a) }
                            }
                            PathSvg { path: Shapes.islandRoundPath(look.islandW, look.islandH, look.apron) }
                        }
                        ShapePath {
                            strokeColor: "transparent"
                            fillGradient: LinearGradient {
                                x1: 0; y1: -look.islandH * 0.25; x2: 0; y2: look.islandH * look.apron
                                GradientStop { position: 0; color: Qt.alpha(look.sandDeepA, 0) }
                                GradientStop { position: 0.6; color: Qt.alpha(look.sandDeepA, 0.2) }
                                GradientStop { position: 1; color: Qt.alpha(look.sandDeepA, 0.5) }
                            }
                            PathSvg { path: Shapes.islandRoundPath(look.islandW, look.islandH, look.apron) }
                        }
                    }
                }

                // Texture in the sand: fine speckles, its gentle hollows, little dots of darker sand
                // and a few wind ripples on the beach.
                Repeater {
                    model: 46
                    delegate: Rectangle {
                        required property int index
                        readonly property point at: look.islandPoint(-0.85 + 1.7 * Shapes.hash(index * 3.3), -0.6 + 1.5 * Shapes.hash(index * 7.1))
                        readonly property real rr: Math.max(0.7, look.height * look.zoom * (0.0008 + 0.0009 * Shapes.hash(index * 5.9)))
                        x: at.x - rr
                        y: at.y - rr
                        width: 2 * rr
                        height: 2 * rr
                        radius: rr
                        color: Shapes.hash(index * 1.3) < 0.7 ? Qt.darker(look.pal.sandShade, 1.15) : Qt.lighter(look.pal.sandLit, 1.08)
                        opacity: 0.45
                    }
                }
                // The hollows, as flat patches a tone darker, long and low.
                Repeater {
                    model: 9
                    delegate: Shape {
                        id: hollow
                        required property int index
                        readonly property point at: look.islandPoint(-0.72 + 1.44 * Shapes.hash(index * 3.7 + 0.6), -0.35 + 1.1 * Shapes.hash(index * 5.3 + 0.2))
                        readonly property real rw: look.islandW * (0.035 + 0.06 * Shapes.hash(index * 2.1 + 0.9))
                        readonly property real rh: rw * (0.16 + 0.1 * Shapes.hash(index * 8.3))
                        preferredRendererType: Shape.CurveRenderer
                        ShapePath {
                            strokeColor: "transparent"
                            fillColor: Qt.alpha(Qt.tint(look.sandShadeA, Qt.alpha(look.wetSandA, 0.3)), 0.5)
                            PathSvg {
                                path: {
                                    const n = 10, pts = []
                                    for (let i = 0; i < n; i++) {
                                        const a = 2 * Math.PI * i / n, m = 0.8 + 0.4 * Shapes.hash(hollow.index * 11 + i * 1.7)
                                        pts.push([hollow.at.x + Math.cos(a) * hollow.rw * m, hollow.at.y + Math.sin(a) * hollow.rh * m])
                                    }
                                    return Art.smoothClosed(pts)
                                }
                            }
                        }
                    }
                }
                Repeater {
                    model: 32
                    delegate: Rectangle {
                        required property int index
                        readonly property real v: -0.55 + 1.45 * Shapes.hash(index * 7.1 + 0.4)
                        readonly property point at: look.islandPoint(-0.88 + 1.76 * Shapes.hash(index * 3.3 + 0.2), v)
                        readonly property real rr: Math.max(0.7, look.height * look.zoom * (0.0008 + 0.0016 * Math.pow(Shapes.hash(index * 5.9 + 0.1), 3)))
                        x: at.x - rr
                        y: at.y - rr * 0.7
                        width: 2 * rr
                        height: 1.4 * rr
                        radius: rr * 0.7
                        // (Little dots of darker sand, and here and there a grey pebble.)
                        // (Faint: any darker and the finish would ink round each.)
                        color: Shapes.hash(index * 1.3) < 0.75 ? Qt.darker(look.sandShadeA, 1.16) : Qt.tint(look.rockA, Qt.alpha(look.sandShadeA, 0.55))
                        antialiasing: true
                        opacity: 0.75
                    }
                }
                Repeater {
                    model: 7
                    delegate: Shape {
                        id: ripple
                        required property int index
                        readonly property point at: look.islandPoint(-0.6 + 1.2 * Shapes.hash(index * 4.7 + 0.3), 0.25 + 0.55 * Shapes.hash(index * 2.3 + 0.1))
                        readonly property real w: look.islandW * (0.05 + 0.04 * Shapes.hash(index * 6.1))
                        preferredRendererType: Shape.CurveRenderer
                        ShapePath {
                            strokeColor: Qt.alpha(look.pal.sandShade, 0.5)
                            strokeWidth: Math.max(1, look.height * look.zoom * 0.0016)
                            fillColor: "transparent"
                            capStyle: ShapePath.RoundCap
                            PathSvg { path: `M ${ripple.at.x - ripple.w} ${ripple.at.y} Q ${ripple.at.x - ripple.w / 2} ${ripple.at.y - ripple.w * 0.12} ${ripple.at.x} ${ripple.at.y} Q ${ripple.at.x + ripple.w / 2} ${ripple.at.y + ripple.w * 0.12} ${ripple.at.x + ripple.w} ${ripple.at.y}` }
                        }
                    }
                }
            }

            // The beach running down into the sea along the front shore and round the dune's ends:
            // wet sand, a thin sheet of clear water lapping over it, and the surf's foam at the
            // water's edge (shaders/shore.frag).
            ShaderEffect {
                x: -look.islandW * 0.62
                y: -look.islandH * 0.7
                width: look.islandW * 1.24
                height: look.islandH * (0.7 + look.apron + 0.3)
                fragmentShader: "../shaders/shore.frag.qsb"
                property var strip: shoreTable
                property size size: Qt.size(width, height)
                property point origin: Qt.point(look.islandW * 0.62, look.islandH * 0.7)
                property real w: look.islandW
                property real h: look.islandH
                property real apron: look.apron
                property real time: look.islandClock % 86400
                property color wetSand: look.wetSandA
                property color water: Qt.tint(Qt.lighter(look.pal.lagoon, 1.15), Qt.alpha(look.pal.sandLit, 0.3))
                property color foam: look.surfFoam
            }

            // What lies on the sand and grows out of it, another: the puddles, the shadows, the
            // grass and the bushes. (Over the shore's wet sand, which moves, and under all that
            // stands on the island.)
            KeptOnIsland {
                bounds: Qt.rect(-look.islandW * 0.85, -look.islandH * 2.1, look.islandW * 1.7, look.islandH * 2.85)

                // Puddles the rain leaves in the sand's hollows while it is wet through, the sky in
                // them; they shrink away as it dries.
                Repeater {
                    model: look.rainWet > 0.5 ? [[0.3, 0.74, 30, 1], [-0.42, 0.34, 22, 0.8], [0.66, 0.16, 18, 0.9], [-0.08, 0.6, 26, 0.7], [0.5, -0.2, 16, 0.85]] : []
                    delegate: Rectangle {
                        id: puddle
                        required property var modelData
                        readonly property point at: look.islandPoint(modelData[0], modelData[1])
                        readonly property real k: look.kAt(modelData[1])
                        readonly property real full: Math.min(1, (look.rainWet - 0.5) / 0.35) * modelData[3]
                        x: at.x - width / 2
                        y: at.y - height / 2
                        width: modelData[2] * 2 * k * (0.55 + 0.45 * full)
                        height: width
                        radius: width / 2
                        antialiasing: true
                        transform: Scale { yScale: 0.2; origin.y: puddle.height / 2 }
                        color: Qt.tint(look.skyAt(look.horizonY * 0.8), Qt.alpha(look.sandShadeA, 0.3))
                        border.color: Qt.alpha(Qt.darker(look.sandShadeA, 1.3), 0.6)
                        border.width: 2
                        opacity: 0.8 * full
                        // (The sky's light in it.)
                        Rectangle {
                            x: parent.width * 0.2; y: parent.height * 0.16; width: parent.width * 0.42; height: parent.height * 0.3
                            radius: height / 2; antialiasing: true; color: Qt.rgba(1, 1, 1, 0.28)
                        }
                    }
                }

                // The palm's, the landmark's and the shelter's shadows on the sand (under the grass and
                // bushes, which stand on it).
                SandShadow {
                    look: look
                    area: Qt.rect(-look.islandW * 0.75, -look.islandH * 1.6, look.islandW * 1.5, look.islandH * 2.3)
                    readonly property real unit: look.islandW * 0.42
                    polys: Shadow.palmShadow({ u: -0.19, v: -1.3, height: palm.size / unit, lean: palm.lean * palm.size / unit, frond: look.form.shade }, look.shadowDir)
                           .concat(Shadow.standingShadow(look.landmark ? look.landmark.faces : [], look.shadowDir), campBack.shadow)
                    // (Light and cool, a soft violet-brown over the sand.)
                    color: Qt.tint(look.sandLitA, Qt.rgba(0.56, 0.44, 0.46, 0.5))
                    strength: 0.6 * look.shadowStrength
                }
                // And the soft shade right round the palm's foot.
                ContactShadow {
                    look: lookRoot
                    x: lookRoot.palmFoot.x
                    y: lookRoot.palmFoot.y
                    w: palm.size * lookRoot.form.foot * 2.6
                }

                // Tufts of beach grass, lit at the tips.
                Repeater {
                    model: look.theme === "flat" ? [[-0.32, -0.75], [-0.05, -0.85], [0.42, -0.6], [-0.62, -0.25], [0.66, -0.15], [-0.22, -0.55]]
                         : [[-0.62, -0.25], [0.66, -0.15], [0.3, 0.1], [-0.4, 0.05]]
                    delegate: Shape {
                        id: tuft
                        required property var modelData
                        required property int index
                        readonly property point at: look.islandPoint(modelData[0], modelData[1])
                        readonly property real h: look.height * look.zoom * (0.02 + 0.012 * Shapes.hash(index * 3.7))
                        preferredRendererType: Shape.CurveRenderer
                        ShapePath {
                            fillRule: ShapePath.WindingFill
                            // (Each blade inked.)
                            strokeColor: Qt.alpha(Qt.tint(look.inkColor, Qt.alpha(look.leafDarkA, 0.6)), 0.75)
                            strokeWidth: look.inkWidth * 0.45
                            joinStyle: ShapePath.RoundJoin
                            fillGradient: LinearGradient {
                                x1: 0; y1: tuft.at.y; x2: 0; y2: tuft.at.y - tuft.h
                                GradientStop { position: 0; color: Qt.darker(look.grass, 1.25) }
                                GradientStop { position: 1; color: Qt.lighter(look.grass, 1.25) }
                            }
                            PathSvg {
                                path: {
                                    const x = tuft.at.x, y = tuft.at.y, h = tuft.h, w = h * 0.16
                                    let d = ""
                                    for (let i = 0; i < 7; i++) {
                                        const lean = (i - 3) * 0.32 + (Shapes.hash(tuft.index * 9 + i) - 0.5) * 0.3
                                        const tall = h * (0.6 + 0.4 * Shapes.hash(tuft.index * 5 + i))
                                        const bx = x + (i - 3) * w * 0.7
                                        d += ` M ${bx - w / 2} ${y} Q ${bx + lean * tall * 0.3} ${y - tall * 0.6} ${bx + lean * tall} ${y - tall} Q ${bx + lean * tall * 0.2} ${y - tall * 0.5} ${bx + w / 2} ${y} Z`
                                    }
                                    return d
                                }
                            }
                        }
                    }
                }

                // The lone palm: a low thicket of bushes either side of its foot.
                Repeater {
                    model: look.theme !== "flat" ? []
                         : [[-0.44, 0.04, 5, 84, 0], [-0.3, 0.05, 5, 81, 1], [0.02, 0.046, 5, 82, 0], [-0.38, 0.034, 5, 85, 2], [-0.2, 0.036, 5, 83, 2], [-0.06, 0.032, 5, 86, 1], [0.1, 0.03, 5, 87, 2]]
                    delegate: Bush {
                        required property var modelData
                        base: look.islandPoint(modelData[0], -1.0)
                        size: look.height * look.zoom * modelData[1]
                        count: modelData[2]
                        seed: modelData[3]
                        colour: [Qt.tint(look.leafDarkA, Qt.alpha(look.leafA, 0.45)), look.bushA, Qt.lighter(look.bushA, 1.18)][modelData[4]]
                    }
                }

                // What stands on this island besides its palm, with the soft shade round its foot.
                Repeater {
                    model: look.landmark ? look.landmark.feet : []
                    delegate: ContactShadow {
                        required property var modelData
                        readonly property point foot: lookRoot.islandPoint(modelData[0], modelData[1])
                        look: lookRoot
                        x: foot.x
                        y: foot.y
                        w: modelData[2] * lookRoot.height * lookRoot.zoom * 1.5
                    }
                }
            }
            Landmark { look: lookRoot }
            // The lighthouse's beams on our side of the lamp, in front of its tower, and its flash.
            LampBeam { look: lookRoot; side: 1 }

            // A rainbow after the rain, one foot on the beach.
            Rainbow {
                visible: !!scene.rainbow
                side: scene.rainbow ? scene.rainbow.side : 1
                foot: scene.rainbow ? look.islandPoint(scene.rainbow.side * 0.66, 0.32) : Qt.point(0, 0)
                radius: look.height * 0.55 * look.zoom
                f: scene.rainbow ? scene.rainbow.f * scene.rainbowLight : 0
            }

            // Rocks resting on the beach: settled into the sand, casting their shadows, in depth
            // order with the people (he can walk behind them).
            Repeater {
                model: [{ u: 0.8, v: 0.55, w: 0.1, h: 0.055, seed: 1 }, { u: 0.94, v: 0.72, w: 0.05, h: 0.028, seed: 2 },
                        { u: -0.85, v: 0.62, w: 0.07, h: 0.038, seed: 3 }]
                delegate: BeachRock {
                    required property var modelData
                    readonly property point at: look.islandPoint(modelData.u, modelData.v)
                    look: lookRoot
                    x: at.x
                    y: at.y
                    z: 10 + modelData.v - 0.01
                    w: look.islandW * modelData.w
                    h: look.islandW * modelData.h
                    seed: modelData.seed
                    stone: look.rockA
                    stoneLit: Qt.lighter(look.rockA, 1.3)
                    stoneDark: Qt.darker(look.rockA, 1.45)
                    sand: look.pal.sandLit
                    sandShade: look.pal.sandShade
                    shadowDir: look.shadowDir
                    shadowStrength: look.shadowStrength
                    ink: look.inkColor
                    inkWidth: look.inkWidth
                }
            }
            // The palm, lit from the sun's side (SceneryLight).
            Lit {
                id: palmLit
                at: look.palmFoot
                bounds: palm.bounds
                // (Drawn with the rest at the scene's drawScale: it sways, so it is painted every frame.)
                textureSize: scene.layerSize(width, height)
                layer.effect: SceneryLight {
                    look: lookRoot
                    atX: lookRoot.islandX + palmLit.at.x
                    reach: palm.size * 0.05
                    ground: -palm.bounds.y / palm.bounds.height
                    lift: palm.size * 0.08 / palm.bounds.height
                }
                PalmTree {
                    id: palm
                    function byDay(c) { return Qt.rgba(c[0], c[1], c[2], c[3] * (1 - look.night)) }
                    island: look.theme
                    sharp: 2 * scene.dpr * scene.drawScale
                    size: look.height * look.form.size * look.zoom
                    time: look.islandT
                    trunkColor: Qt.tint(look.woodA, byDay(look.form.bark))
                    leafColor: Qt.tint(look.leafA, byDay(look.form.green))
                    leafShade: look.leafDarkA
                    ink: look.inkColor
                    inkWidth: look.inkWidth
                    shadeSide: look.lightSide(look.islandX + palmLit.at.x) > 0 ? -1 : 1
                    day: look.animeDay * (1 - 0.6 * look.cover)
                    sunSide: look.lightSide(look.islandX + palmLit.at.x)
                }
            }

            Camp {
                id: campBack
                look: look
                part: "back"
                plan: scene.camp
                st: scene.islander
                pal: look.campPal
                night: look.night
                kAt: look.kAt
                holiday: scene.holiday
                seedlingAge: scene.seedlingAge
                time: look.islandT
                clock: look.islandClock
            }

            // The front of the shelter, over him as he lies asleep inside it (just in front of
            // where he lies; anyone standing at its door is in front of that again).
            Camp {
                z: 10 + Camp.SITE.v + 0.04
                look: look
                part: "shelterFront"
                plan: scene.camp
                st: scene.islander
                pal: look.campPal
                night: look.night
                kAt: look.kAt
                holiday: scene.holiday
                time: look.islandT
                clock: look.islandClock
            }

            // The thicket at the far end of the island, tall enough to squat behind (actors/
            // privy.mjs): it shakes a little while somebody does. In depth order with the people,
            // so he goes round behind it. (Painted once into a layer: thirty leaves drawn afresh
            // every frame would cost half a point of a core.)
            Item {
                id: thicket
                readonly property point foot: look.islandPoint(Camp.THICKET.u, Camp.THICKET.v)
                readonly property real k: look.kAt(Camp.THICKET.v)
                readonly property bool shaken: !!((scene.islander || look.none).props || look.none).rustle
                // (Its box, in puppet units round its foot: 128 either side, 86 up, 30 down: the
                // sand falls away towards the island's end, and each bush stands on it where it is.)
                x: foot.x - 128 * k
                y: foot.y - 86 * k
                width: 256 * k
                height: 116 * k
                z: 10 + Camp.THICKET.v
                layer.enabled: true
                layer.smooth: true
                transform: Rotation {
                    origin.x: 128 * thicket.k
                    origin.y: 86 * thicket.k
                    angle: thicket.shaken ? 1.6 * Math.sin(look.islandT * 13) * Math.max(0, Math.sin(look.islandT * 1.7)) : 0
                }
                Repeater {
                    model: Camp.THICKET_BUSHES
                    delegate: Bush {
                        required property var modelData
                        readonly property point ground: look.islandPoint(Camp.THICKET.u + modelData[0] * thicket.k / (look.islandW * 0.42), Camp.THICKET.v)
                        base: Qt.point(ground.x - thicket.x, ground.y - thicket.y + (modelData[4] === 0 ? -2 : 1) * thicket.k)
                        size: modelData[1] * thicket.k
                        count: modelData[2]
                        seed: modelData[3]
                        colour: [Qt.tint(look.leafDarkA, Qt.alpha(look.leafA, 0.45)), look.bushA, Qt.lighter(look.bushA, 1.18)][modelData[4]]
                    }
                }
            }

            // His outhouse in front of it, once he has built it, and the flowers round the spot.
            Camp {
                z: 10 + Camp.PRIVY.v
                look: look
                part: "privy"
                plan: scene.camp
                st: scene.islander
                pal: look.campPal
                night: look.night
                kAt: look.kAt
                holiday: scene.holiday
                time: look.islandT
                clock: look.islandClock
            }

            // Sandcastles, at the depth they stand on the beach (all of them a little up from the
            // waterline: choreography.mjs castleAt), so he walks in front of or behind them.
            Camp {
                z: 10.72
                look: look
                part: "castles"
                plan: scene.camp
                st: scene.islander
                pal: look.campPal
                night: look.night
                kAt: look.kAt
                holiday: scene.holiday
                time: look.islandT
                clock: look.islandClock
            }

            // Log bridges to the neighbours: logs lashed in a line on the water, built out from both
            // beaches until they meet.
            Repeater {
                model: scene.bridges.length
                delegate: Item {
                    id: bridge
                    required property int index
                    readonly property var modelData: scene.bridges[index] || look.none
                    readonly property real span: modelData.to - modelData.from
                    readonly property int logs: Math.max(0, Math.floor(span / 0.12))
                    z: 5
                    Repeater {
                        model: bridge.logs
                        delegate: Rectangle {
                            required property int index
                            readonly property real f: (index + 0.5) / bridge.logs
                            readonly property real u: bridge.modelData.from + bridge.span * f
                            readonly property point at: look.islandPoint(u, 1.13)
                            readonly property real k: look.kAt(1)
                            visible: f < bridge.modelData.built / 2 || f > 1 - bridge.modelData.built / 2
                            x: at.x - width / 2
                            y: at.y - height / 2 + Math.sin((visible ? look.islandT : 0) * 1.3 + u * 2) * 0.8 * k
                            width: look.islandW * 0.42 * 0.105
                            height: 6 * k
                            radius: height / 2
                            color: index % 2 ? look.pal.trunk : Qt.darker(look.pal.trunk, 1.1)
                            border.color: look.pal.trunkDark
                            border.width: Math.max(1, 0.8 * k)
                        }
                    }
                }
            }

            // A bottle in front: near the beach, washing in, or lying at the waterline.
            Repeater {
                model: scene.bottles.length
                delegate: SeaBottle {
                    required property int index
                    z: 7
                    look: lookRoot
                    info: scene.bottles[index] || null
                    part: "front"
                    k: lookRoot.kAt(1)
                    pal: lookRoot.pal
                    time: lookRoot.islandT
                }
            }

            // Christmas lights strung under the palm's crown, twinkling (and glowing at night).
            Repeater {
                model: scene.holiday.days.includes("christmas") ? 11 : 0
                delegate: Rectangle {
                    required property int index
                    readonly property real a: Math.PI * (0.08 + 0.84 * index / 10)
                    readonly property real r: look.mainPalm.size * (0.012 + 0.008 * look.night)
                    readonly property bool lit: (Math.floor(look.islandT * 1.5) + index) % 3 !== 0
                    x: look.mainPalm.x + look.mainPalm.crownX + Math.cos(a) * look.mainPalm.size * 0.34 - r
                    y: look.mainPalm.y + look.mainPalm.crownY + Math.sin(a) * look.mainPalm.size * 0.16 + look.mainPalm.size * 0.08 - r
                    width: 2 * r
                    height: 2 * r
                    radius: r
                    color: ["#ff5e5e", "#ffd75e", "#7fe0ff", "#7dff9a"][index % 4]
                    opacity: lit ? 1 : 0.35
                }
            }

            // The rowboat near or at the beach, and the crew ashore.
            Repeater {
                model: scene.visitors.boats.length
                delegate: Rowboat {
                    id: nearBoat
                    required property int index
                    readonly property var modelData: scene.visitors.boats[index] || look.none
                    readonly property var sea: look.seaPoint(modelData.sea.u, modelData.sea.d)
                    readonly property point beach: look.islandPoint(modelData.beach.u, modelData.beach.v)
                    visible: modelData.f >= 0.55
                    z: 10 + modelData.beach.v
                    x: sea.x + (beach.x - sea.x) * modelData.f
                    y: sea.y + (beach.y - sea.y) * modelData.f
                    k: look.kAt(1) * (sea.scale + (1 - sea.scale) * modelData.f)
                    seated: modelData.seated
                    rowing: modelData.rowing
                    cargo: !!modelData.cargo
                    parcel: !!modelData.parcel
                    time: look.islandT
                    transform: Scale { xScale: nearBoat.modelData.beach.u > 0 ? -1 : 1 }
                }
            }
            Repeater {
                model: scene.visitors.crew.length
                delegate: Person {
                    required property int index
                    readonly property var modelData: scene.visitors.crew[index] || look.none
                    who: -1
                    costume: modelData.costume || ""
                    st: Object.assign({ onScreen: true }, modelData)
                    gender: "man"
                    variant: 1
                }
            }

            // A gull that has landed on the beach, by day.
            Seagull {
                readonly property var g: scene.perchedGull
                readonly property point at: g ? look.islandPoint(g.at.u, g.at.v) : Qt.point(0, 0)
                visible: !!g && look.night < 0.6
                z: 10 + (g ? g.at.v : 0)
                x: at.x
                y: at.y
                phase: g ? g.phase : "stand"
                f: g ? g.f : 1
                dir: g ? g.dir : 1
                k: look.kAt(0.95) * 0.9
                time: visible ? look.islandT : 0
            }

            // Everyone on or near this screen's island: its own islander, a visiting neighbour, a
            // swimmer crossing between islands. Drawn in depth order.
            Repeater {
                model: scene.islands.length
                delegate: Person {
                    required property int index
                    who: index
                    st: scene.people[index] || null
                    gender: (scene.islands[index] || {}).gender || "man"
                    variant: (scene.islands[index] || {}).variant || 0
                }
            }

            // Firelight after dark: a warm glow round any fire, over everyone near it (Props' "light"
            // part).
            Repeater {
                model: look.night > 0.05 || look.lowSun > 0.3 ? scene.islands.length : 0
                delegate: Props {
                    required property int index
                    readonly property var q: scene.people[index] || null
                    // (Followed only while there is a fire to light: the beacon, his cooking fire.)
                    readonly property bool here: !!q && q.onScreen && !q.behind && !!q.props && !!(q.props.beacon || q.props.cook || q.props.campfire)
                    readonly property point foot: here ? lookRoot.islandPoint(q.u, q.v) : Qt.point(0, 0)
                    readonly property var unlit: ({ props: {} })
                    readonly property var still: ({})
                    z: 30
                    look: lookRoot
                    part: "light"
                    glow: Math.max(lookRoot.night, 0.6 * lookRoot.lowSun)
                    st: here ? q : unlit
                    facing: here ? Animation.facingOf(q.heading) : "front"
                    pose: here ? Animation.poseFor(q, facing, lookRoot.islandW * 0.42 / k) : still
                    heroX: foot.x
                    heroY: foot.y
                    k: lookRoot.kAt(here ? q.v : 0)
                    pal: lookRoot.pal
                    time: here ? lookRoot.islandT : 0
                }
            }

            // A coconut knocked loose from the crown: it drops, bounces, rolls a little and lies there.
            Rectangle {
                // (Held once it is over, like the jumping fish below.)
                readonly property real age: Math.min(46, look.islandClock - palmDwell.firedAt)
                readonly property real fall: Math.min(1, age / 0.7)
                readonly property point from: Qt.point(look.mainPalm.x + look.mainPalm.crownX, look.mainPalm.y + look.mainPalm.crownY + look.mainPalm.size * 0.06)
                readonly property real ground: look.islandPoint((from.x + 30 * look.kAt(-0.6)) / (look.islandW * 0.42), -0.55).y
                // Where it comes to rest: on the sand at the depth it falls to, or, where its way
                // would cross a wall of the shelter, on the sand in front of the shelter. (The
                // shelter stands as one flat front at its own depth, and the sand a little nearer,
                // seen beside it, can lie higher than its foot: a coconut there would show
                // against the wall. It rolls on under a hut on stilts.)
                readonly property real rest: {
                    const site = look.islandPoint(Camp.SITE.u, Camp.SITE.v), unit = look.kAt(Camp.SITE.v)
                    const reach = 30 * look.kAt(-0.6)
                    return Shelter.shelterAcross(scene.camp.stage, scene.camp.step, (from.x - r - site.x) / unit, (from.x + reach + r - site.x) / unit, 2 * r / unit)
                        ? Math.max(ground, site.y + r + 2 * unit) : ground
                }
                readonly property real roll: age < 0.7 ? 0 : Math.min(1, (age - 0.7) / 1.4)
                readonly property real hop: age > 0.7 && age < 1.2 ? Math.sin(Math.PI * (age - 0.7) / 0.5) * 14 * look.kAt(-0.6) : 0
                readonly property real r: 5.5 * look.kAt(-0.6)
                visible: age >= 0 && age < 45
                z: 9.5
                x: from.x + roll * 30 * look.kAt(-0.6) - r
                y: from.y + (rest - from.y) * fall * fall - hop - r * 2
                width: 2 * r
                height: 2 * r
                radius: r
                color: look.pal.trunkDark
            }

            // A gull that makes off with something of his (his state's `thief`: actors/woes.mjs):
            // down out of the sky to his head, off with what it has taken (to the top of the
            // palm, with his hat), and away. And his hat, left up in the palm's crown (`hatUp`,
            // his or the camp's) until he climbs for it.
            Item {
                id: thief
                readonly property var c: scene.islander || look.none
                readonly property var q: (c.props || look.none).thief || null
                // (Where he is matters only while it is about: nothing here follows him otherwise.)
                readonly property real k: q || hatUp ? look.kAt(q ? c.v || 0 : 0) : 1
                readonly property point head: {
                    if (!q)
                        return Qt.point(0, 0)
                    const p = look.islandPoint(c.u || 0, c.v || 0)
                    return Qt.point(p.x, p.y - (q.carry === "fish" ? 118 : 100) * k)
                }
                readonly property point crown: Qt.point(look.mainPalm.x + look.mainPalm.crownX, look.mainPalm.y + look.mainPalm.crownY - look.mainPalm.size * 0.03)
                readonly property real side: q && q.side ? q.side : 1
                readonly property real f: q ? Math.max(0, Math.min(1, q.f === undefined ? 1 : q.f)) : 0
                readonly property real e: f * f * (3 - 2 * f)
                // Where it is: in from the sky on its side, to his head; from there to the palm's
                // crown, or off into the sky the other way; or from the crown away.
                readonly property point sky: Qt.point(head.x + side * 560 * k, head.y - 340 * k)
                readonly property point gone: Qt.point(head.x - side * 620 * k, head.y - 380 * k)
                readonly property point at: !q ? Qt.point(0, 0)
                    : q.phase === "swoop" ? Qt.point(sky.x + (head.x - sky.x) * e, sky.y + (head.y - sky.y) * e)
                    : q.phase === "flee" ? Qt.point(head.x + (crown.x - head.x) * e, head.y + (crown.y - head.y) * e - 60 * k * Math.sin(Math.PI * f))
                    : q.phase === "off" ? Qt.point(head.x + (gone.x - head.x) * e, head.y + (gone.y - head.y) * e)
                    : q.phase === "leave" ? Qt.point(crown.x - side * 620 * k * e, crown.y - 300 * k * e)
                    : crown
                readonly property bool hatUp: !!scene.camp.hatUp || !!(c.props || look.none).hatUp
                z: 55
                StrawHat {
                    visible: thief.hatUp
                    x: thief.crown.x
                    y: thief.crown.y
                    k: thief.k * 1.05
                    tilt: -12
                    ink: look.inkColor
                    inkWidth: look.inkWidth * 0.85
                }
                Seagull {
                    visible: !!thief.q
                    x: thief.at.x
                    y: thief.at.y
                    phase: thief.q && thief.q.phase === "perched" ? "stand" : "fly"
                    dir: !thief.q ? 1 : thief.q.phase === "swoop" ? -thief.side : thief.q.phase === "flee" ? (thief.crown.x >= thief.head.x ? 1 : -1) : -thief.side
                    k: thief.k * 1.5
                    time: thief.q ? look.islandT : 0
                }
                // What it has in its feet.
                StrawHat {
                    visible: !!thief.q && thief.q.carry === "hat"
                    x: thief.at.x
                    y: thief.at.y + (thief.q && thief.q.phase === "perched" ? -4 : 9) * thief.k
                    k: thief.k
                    tilt: !thief.q || !visible ? 0 : thief.q.phase === "perched" ? -8 : 14 * Math.sin(look.islandT * 5)
                    ink: look.inkColor
                    inkWidth: look.inkWidth * 0.85
                }
                Shape {
                    visible: !!thief.q && thief.q.carry === "fish"
                    x: thief.at.x
                    y: thief.at.y + 6 * thief.k
                    scale: thief.k * 1.5
                    transformOrigin: Item.TopLeft
                    preferredRendererType: Shape.CurveRenderer
                    ShapePath {
                        strokeColor: "transparent"
                        fillColor: "#9fb9c9"
                        PathSvg { path: "M -6 3 Q -1 -2 4 2 L 7 0 L 7 6 L 4 4 Q -1 8 -6 3 Z" }
                    }
                }
            }

            // Once in a long while, deep in the night, a visitor takes a look at his friend.
            Saucer {
                readonly property var u: scene.saucer
                readonly property point tgt: {
                    const friend = scene.camp.friend
                    if (!friend)
                        return Qt.point(look.mainPalm.x + look.mainPalm.crownX, look.mainPalm.y + look.mainPalm.crownY + look.mainPalm.size * 0.06)
                    const p = look.islandPoint(friend.u, friend.v)
                    return Qt.point(p.x, p.y - 20 * look.kAt(-0.5))
                }
                readonly property point hover: Qt.point(tgt.x, tgt.y - look.height * 0.24)
                visible: !!u
                z: 60
                x: !u ? 0 : (u.phase === "in" ? hover.x - look.width * 0.5 * (1 - u.f) : (u.phase === "out" ? hover.x + look.width * 0.7 * u.f * u.f : hover.x))
                y: !u ? 0 : (u.phase === "in" ? hover.y - look.height * 0.4 * (1 - u.f) : (u.phase === "out" ? hover.y - look.height * 0.5 * u.f * u.f : hover.y + Math.sin(look.islandT * 2) * 3))
                k: look.kAt(0) * 1.5
                time: visible ? look.islandT : 0
                beam: !!u && u.beam
                target: Qt.point(tgt.x - x, tgt.y - y)
                carry: !scene.camp.friend
                lift: u ? u.lift : 0
            }

            // The holidays' things that stand in front, each at the depth it stands on the sand,
            // like the people: he sits behind the table, and walks in front of it. (Counted: the
            // list is made anew whenever the day's decorations are.)
            Repeater {
                id: frontDecor
                // (Inside the delegate, a Camp, `look` is the Camp's own property.)
                readonly property var theLook: look
                model: campBack.frontCount
                delegate: Camp {
                    required property int index
                    readonly property var mine: campBack.frontDecorations[index]
                    z: 10 + (mine ? mine.v : 0)
                    look: frontDecor.theLook
                    part: "decor"
                    pick: index
                    plan: scene.camp
                    st: scene.islander
                    pal: frontDecor.theLook.campPal
                    night: frontDecor.theLook.night
                    kAt: frontDecor.theLook.kAt
                    holiday: scene.holiday
                    seedlingAge: scene.seedlingAge
                    time: frontDecor.theLook.islandT
                    clock: frontDecor.theLook.islandClock
                }
            }

            Camp {
                z: 50
                look: look
                part: "front"
                plan: scene.camp
                time: look.islandT
                st: scene.islander
                pal: look.campPal
                night: look.night
                kAt: look.kAt
                holiday: scene.holiday
                seedlingAge: scene.seedlingAge
            }
        }
    }

    // A fish jumping where the mouse lingers over the open sea.
    Item {
        // (Held once it is over, so nothing here re-evaluates every frame for nothing.)
        readonly property real age: Math.min(2, scene.clock - seaDwell.firedAt)
        readonly property real f: age / 1.3
        readonly property real k: look.kAt(1) * 0.9
        visible: age >= 0 && age < 1.8
        x: look.fishAt.x
        y: look.fishAt.y
        Shape {
            visible: parent.f < 1
            x: (parent.f - 0.5) * 40 * parent.k
            y: -Math.sin(Math.PI * Math.min(1, parent.f)) * 34 * parent.k
            rotation: -Math.cos(Math.PI * Math.min(1, parent.f)) * 60
            scale: parent.k * 1.3
            transformOrigin: Item.TopLeft
            preferredRendererType: Shape.CurveRenderer
            ShapePath {
                strokeColor: "transparent"
                fillColor: "#9fc3d6"
                PathSvg { path: "M -6 0 Q -1 -5 4 -1 L 7 -3 L 7 3 L 4 1 Q -1 5 -6 0 Z" }
            }
        }
        Repeater {
            model: 10
            delegate: Rectangle {
                required property int index
                readonly property real g: index < 5 ? parent.age / 0.5 : (parent.age - 1.2) / 0.5
                readonly property real a: Math.PI * (0.2 + 0.6 * (index % 5) / 4)
                readonly property real r: 1.4 * parent.k
                visible: g >= 0 && g <= 1
                x: (index < 5 ? -20 : 20) * parent.k + Math.cos(a) * g * 9 * parent.k - r
                y: -(Math.sin(a) * g * 12 - g * g * 8) * parent.k - r
                width: 2 * r
                height: 2 * r
                radius: r
                color: look.surf
                opacity: 1 - g
            }
        }
    }

    // ---- weather ---------------------------------------------------------------------------
    Weather {
        anchors.fill: parent
        scene: look.scene
        part: "front"
        horizonY: look.horizonY
        unit: scene.physicalHeight / 1080
        resolution: Qt.size(scene.physicalWidth, scene.physicalHeight)
    }
}
