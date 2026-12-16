import QtQuick
import org.kde.plasma.private.mpris as Mpris

// Whether a media player is playing (Plasma's own MPRIS model, as the media controls use). It is
// a private Plasma module, so main.qml loads this file through a Loader: if a Plasma release
// drops or changes it, he simply doesn't dance to the music.
Item {
    readonly property bool playing: !!mpris.currentPlayer && mpris.currentPlayer.playbackStatus === Mpris.PlaybackStatus.Playing
    Mpris.Mpris2Model { id: mpris }
}
