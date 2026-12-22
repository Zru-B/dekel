# Dekel: licences and credits

Copyright © 2026 Zrubi.

Dekel is free software: you can redistribute it and/or modify it under the terms of the
GNU General Public License, **version 3 only**, as published by the Free Software Foundation.
It comes with **no warranty**, without even the implied warranty of merchantability or fitness
for a particular purpose. The licence is in [LICENSES/GPL-3.0-only.txt](LICENSES/GPL-3.0-only.txt).

The parts below come from elsewhere.

## The stars

`contents/ui/world/stars.mjs` is licensed
[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), not the GPL. The licence, with
its disclaimer of warranties, is in [LICENSES/CC-BY-SA-4.0.txt](LICENSES/CC-BY-SA-4.0.txt). The
file is made from two works under that same licence:

- the [HYG database](https://github.com/astronexus/HYG-Database) v4.1, by David Nash: the stars;
- the "modern" sky culture of [Stellarium](https://github.com/Stellarium/stellarium), by
  Stellarium's team: which faint stars belong to a constellation's figure.

Changes made: only the stars brighter than magnitude 4.6, and the fainter ones in a
constellation's figure, are kept, each once; of what the database says of a star, only its
place, brightness and colour are kept, rounded, with right ascension turned from hours into
degrees, and 0.6 put for a colour it doesn't give. Nothing of the figures themselves is kept.

## Hash without Sine

Thirteen of the files in `contents/ui/shaders` (and the `.qsb` files compiled from them) use
functions from [Hash without Sine](https://www.shadertoy.com/view/4djSRW) by David Hoskins,
some under other names: `beams.frag`, `cumulus.frag`, `dice.frag`, `figurelight.frag`,
`fogmap.frag`, `netcells.frag`, `paintsky.frag`, `rain.vert`, `rainrings.glsl`,
`shore.frag`, `shorestrip.frag`, `smoke.frag`, `washmap.frag` and `waves.frag`.
`lagoonrain.frag` and `paintsea.frag` include `rainrings.glsl`.

It is under the MIT licence, as the top of its code on that page says; the copyright and
permission notice are in [LICENSES/MIT.txt](LICENSES/MIT.txt). Code under the MIT licence can
be part of a work under the GPL.

## Time zones

`contents/ui/calendar/zones.mjs` (each time zone's place) and `contents/ui/calendar/cities.mjs`
(the cities the settings offer) are made from the tz database, which is in the public domain.
