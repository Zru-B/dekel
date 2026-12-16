#!/usr/bin/env bash
# Renders preview screenshots inside a headless KWin, so nothing appears on the desktop.
#
#   tools/render.sh --out shots --date 2026-06-21 --times 05:30,12:00,19:40,23:00
#
# All arguments go to tools/preview.qml (see its header), or to RENDER_QML if set. The virtual screen defaults to
# 1920x1080 physical at 115% (KWin takes the logical size: 1670x939); override with
# RENDER_WIDTH, RENDER_HEIGHT (logical) and RENDER_SCALE. A preview that hangs is stopped after
# RENDER_TIMEOUT seconds (300). Exits with the preview's own status (124 if it timed out), or 1
# if KWin never ran it, so a failed render does not pass for a good one.
# KWin runs on its own D-Bus session so it cannot touch the real desktop's services.
set -euo pipefail
# (An exported CDPATH would send the relative cds below elsewhere, and make them print.)
unset CDPATH
ROOT="$(cd -- "$(dirname -- "$0")/.." && pwd)"
W="${RENDER_WIDTH:-1670}"
H="${RENDER_HEIGHT:-939}"
S="${RENDER_SCALE:-1.15}"

args=("$@")
for ((i = 0; i < ${#args[@]}; i++)); do
    if [ "${args[$i]}" = "--out" ]; then
        if [ $((i + 1)) -ge ${#args[@]} ]; then
            echo "render.sh: --out needs a directory" >&2
            exit 2
        fi
        mkdir -p -- "${args[$((i + 1))]}"
        args[$((i + 1))]="$(cd -- "${args[$((i + 1))]}" && pwd)"
    fi
done

inner="$(mktemp)"
status="$(mktemp)"
trap 'rm -f "$inner" "$status"' EXIT
# (KWin's own exit status says nothing about the session it ran, so the preview's is written
# to a file.)
{
    echo '#!/usr/bin/env bash'
    echo 'export QT_FORCE_STDERR_LOGGING=1 QT_QPA_PLATFORM=wayland'
    printf 'timeout %q qml6 %q -- --bare' "${RENDER_TIMEOUT:-300}" "${RENDER_QML:-$ROOT/tools/preview.qml}"
    [ ${#args[@]} -eq 0 ] || printf ' %q' "${args[@]}"
    printf '\necho $? > %q\n' "$status"
} > "$inner"
chmod +x "$inner"

env -u DISPLAY -u WAYLAND_DISPLAY dbus-run-session -- \
    kwin_wayland --virtual --width "$W" --height "$H" --scale "$S" --socket "island-render-$$" \
    --no-lockscreen --no-global-shortcuts --exit-with-session "$inner" 2>&1 \
    | { grep -E "^qml:|\.qml:[0-9]+|rror" | grep -vE "xdg-desktop-portal|host portal" || true; } || true

rc="$(cat "$status")"
if [ -z "$rc" ]; then
    echo "render.sh: the preview never ran (KWin did not start?)" >&2
    exit 1
fi
[ "$rc" -eq 0 ] || echo "render.sh: the preview exited with status $rc$([ "$rc" -eq 124 ] && echo ", timed out")" >&2
exit "$rc"
