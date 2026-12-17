# Dekel

An animated wallpaper for KDE Plasma 6: an accidental islander on a small island in a summer
sea, following real time. Dekel (דקל) is Hebrew for a palm tree.

Status: five islands to choose from (a lone palm, a little volcano, old ruins, a bamboo grove, an
old lighthouse), drawn as an anime background, with sky, sea, sun, moon, stars and weather
following real time, and an islander who lives there: a full day's routine (down to an outhouse
he builds himself), gags, holidays, neighbours on other screens, and supplies you can drop from
the desktop's menu.

![The lone palm island on a sunny morning, the islander's first day there](docs/screenshots/day.png)

![The lighthouse island in the evening, the islander lighting his campfire by the lodge he built](docs/screenshots/evening.png)

## How it works

- **Everything follows the clock.** The islander's day, the weather, the sky and the sea are
  worked out from the time, the place and a few settings (`islanderAt(t, ctx)` in
  `actors/choreography.mjs`), so every screen agrees without talking to the others, the
  preview can jump to any moment, and what happens at a moment happens again every time. Little
  is stored: when he arrived, which screen has which island, and what was done from the
  desktop (supplies dropped, a bottle on its way), in a LocalStorage database every screen
  shares.
- **The brain and the world** are plain JavaScript modules (`.mjs`) with no Qt types, imported
  by the QML and by the Node tests. Qt's JavaScript engine accepts less than Node does (no
  object spread, for one); `tests/qml_compat.test.mjs` keeps to it.
- **Drawing:** `looks/FlatLook.qml` draws every island with `QtQuick.Shapes`, from SVG paths
  built in `world/shapes.mjs` and `world/inked.mjs`, and GLSL shaders for the sky, sea, clouds,
  shore, rain and light, with an anime finish over the whole picture. No QML `Canvas` is shown
  on screen (one painted while shown can hang the GPU); `tests/canvas.test.mjs` keeps it so.
- **Plasma:** `main.qml` brings the clock, the place (from the time zone, or a city or
  coordinates from the settings), whether windows cover the desktop, the music playing and the
  messages arriving, and the shared store. `Scene.qml` is the world without Plasma, which is
  how `tools/preview.qml` and `tools/render.sh` run it.
- **Calendar:** the sun and moon, the Hebrew calendar and the holidays he keeps
  (`calendar/`), from the date and the place alone, tested against known dates.

## Layout

```
package/        the wallpaper (KPackage, Plasma/Wallpaper); installable as is
  contents/ui/main.qml     Plasma glue: clock, location, window coverage, accent colour
  contents/ui/Scene.qml    the world shared by all looks; also runs in the preview
  contents/ui/looks/       the renderer, FlatLook
  contents/ui/actors/      the islander: his brain (choreography and friends) and puppet
  contents/ui/calendar/    sun and moon, time zone coordinates
  contents/ui/world/       the islands (islands.mjs, landmarks.mjs), palettes, shape builders,
                           everything else in the world
  contents/ui/shaders/     GLSL sources and compiled .qsb
tools/          preview, headless renderer, shader and time-zone generators
tests/          node --test
```

## Working on it

```sh
qml6 tools/preview.qml                       # preview window with time, date, speed, look, cover controls
tools/render.sh --look flat --out shots --date 2026-06-21 --times 05:45,12:00,19:30,23:30
                                             # screenshots from a headless KWin, nothing on screen
                                             # (--look volcano|ruins|bamboo|lighthouse, --no-weather, --arrived 2026-06-01T17:20,
                                             #  --island -0.25, --gags 0.6, --covered blur|dim|freeze;
                                             #  as screen I of N side by side: --screens 2 --screen 1 --every
                                             #  --people man,woman --romance)
tools/render.sh --look flat --bench 6        # frame rate when rendering flat out
node --test tests/                           # brain, weather, sun, moon and colour tests
tools/build-shaders.sh                       # after editing a .frag (the .qsb files are committed)
python3 tools/gen-zones.py                   # regenerate time-zone coordinates from the tz database
```

Qt sends log output to the journal when it is not attached to a terminal; set
`QT_FORCE_STDERR_LOGGING=1` to see `console.*` output on stderr.

## Installing

```sh
kpackagetool6 -t Plasma/Wallpaper -i package        # first time
kpackagetool6 -t Plasma/Wallpaper -u package        # after changes, then:
systemctl --user restart plasma-plasmashell         # plasmashell caches the old QML until restarted
```

Then pick "Dekel" in the desktop's wallpaper settings; its Island setting
chooses the island.

## The GPU

Dekel is drawn by the GPU, 15 times a second while things are calm and 30 while something
quick is happening, so it costs something whenever the desktop is in sight. It costs nothing
the rest of the time: while a maximized or full-screen window covers any screen, all of them
freeze, and they stop too while the session is locked or the screens are off. To have it freeze
more often, set "When windows cover the desktop → Counts as covered" to "Any open window"
("Which screens" there chooses whether a covered screen freezes the others with it).

On a laptop running on its battery it keeps to 15 times a second throughout. On a screen bigger
than 3200 × 1800 (4K, say) the picture is painted at that size and scaled up to fill it: all but
as sharp, for over a quarter less work.

## Licence

Dekel is licensed under the GNU General Public License, version 3 only
([LICENSE](LICENSE)): anyone may use, change, share and even sell it, and whoever shares a
version of it must offer its source under the same licence. The star data
(`package/contents/ui/world/stars.mjs`) is CC BY-SA 4.0, and some shaders use David Hoskins'
"Hash without Sine". [package/NOTICE.md](package/NOTICE.md) has the credits and the details,
and `package/LICENSES` the full licence texts, so that they go wherever the package does.
