// Reading the tables the water is drawn from. Shared (#include) by the sea (paintsea.frag) and
// the shallows (shallows.frag).

// The noises at `p`, in cells, from their tile (waves.frag). The rows are sheared a little, so
// that going round the tile comes back on other rows: no wave is seen twice along the sea.
#define WAVES(table, p) texture(table, vec2((p).x, (p).y + (p).x * 0.09) / 16.0)

// A function `name`: how near p is to the border between two of a net's drifting cells (0 on
// it), the cells' middles read from `channels` of `table` (netcells.frag). The two nearest are
// found by the squares of their distances, so only those two need a root.
#define NET_BORDER(name, table, channels) float name(vec2 p) { \
    vec2 i = floor(p), f = p - i, at = (i + 0.5) / 64.0; \
    float d1 = 64.0, d2 = 64.0; \
    for (int y = -1; y <= 1; y++) { \
        for (int x = -1; x <= 1; x++) { \
            vec2 g = vec2(float(x), float(y)); \
            vec2 o = g - f + texture(table, at + g / 64.0).channels; \
            float d = dot(o, o); \
            d2 = min(d2, max(d, d1)); \
            d1 = min(d1, d); \
        } \
    } \
    return sqrt(d2) - sqrt(d1); \
}
