#!/usr/bin/env bash
# Compiles package shaders to .qsb (Qt's shader bundle). The .qsb files are committed so the
# package installs without a build step; rerun this after editing a .frag/.vert/.glsl. It also
# writes tools/shaders.sha256, the hashes of the sources the .qsb files were built from, which
# tests/shaders.test.mjs checks (file times can't tell: a checkout stamps them in any order).
set -euo pipefail
unset CDPATH
QSB="${QSB:-/usr/lib/qt6/bin/qsb}"
TOOLS="$(cd -- "$(dirname -- "$0")" && pwd)"
cd -- "$TOOLS/../package/contents/ui/shaders"
for src in *.frag *.vert; do
    [ -e "$src" ] || continue
    "$QSB" --glsl "100 es,120,150" -o "$src.qsb" "$src"
    echo "built $src.qsb"
done
shopt -s nullglob
sha256sum -- *.frag *.vert *.glsl > "$TOOLS/shaders.sha256"
