import QtQuick
import QtQml.Models
import org.kde.plasma.private.mpris as Mpris
import "music.mjs" as Music

// Whether a media player is playing music (Plasma's own MPRIS model, as the media controls use).
// Every player is looked at, so a silent browser tab that calls itself playing neither starts
// the dancing nor hides a song playing elsewhere. It is a private Plasma module, so main.qml
// loads this file through a Loader: if a Plasma release drops or changes it, he simply doesn't
// dance to the music.
Item {
    id: watcher
    property bool playing: false

    function listen() {
        let any = false;
        for (let i = 0; i < players.count && !any; i++) {
            const player = players.objectAt(i);
            any = !!player && player.tune;
        }
        playing = any;
    }

    Mpris.Mpris2Model { id: mpris }
    Instantiator {
        id: players
        model: mpris
        delegate: QtObject {
            required property var model
            readonly property bool tune: model.playbackStatus === Mpris.PlaybackStatus.Playing && Music.isTune(model.artist, model.length)
            onTuneChanged: watcher.listen()
        }
        onObjectAdded: Qt.callLater(watcher.listen)
        onObjectRemoved: Qt.callLater(watcher.listen)
    }
}
