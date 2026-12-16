import QtQuick
import org.kde.notificationmanager as NotificationManager
import "messages.mjs" as Messages

// Watches the computer's notifications (Plasma's own notification model, as the notifications
// applet uses), so that a new message can wash a bottle ashore: messages alone (messages.mjs),
// not one shown under do-not-disturb, nor one that was there before it started listening. A
// private Plasma module, so main.qml loads this through a Loader: if a Plasma release changes
// it, no bottles, nothing worse.
Item {
    id: watcher
    signal arrived()
    readonly property real since: Date.now()
    NotificationManager.Notifications {
        id: notifications
        showNotifications: true
        showJobs: false
        showExpired: true
        showDismissed: true
        groupMode: NotificationManager.Notifications.GroupDisabled
        onRowsInserted: (parent, first, last) => {
            for (let row = first; row <= last; row++) {
                const at = notifications.index(row, 0)
                const role = r => notifications.data(at, r)
                const created = role(NotificationManager.Notifications.CreatedRole)
                if (!created || created.getTime() < watcher.since - 5000)
                    continue
                if (role(NotificationManager.Notifications.WasAddedDuringInhibitionRole))
                    continue
                const n = {
                    category: role(NotificationManager.Notifications.CategoryRole),
                    hasReply: role(NotificationManager.Notifications.HasReplyActionRole),
                    desktopEntry: role(NotificationManager.Notifications.DesktopEntryRole),
                    notifyRcName: role(NotificationManager.Notifications.NotifyRcNameRole),
                    appName: role(NotificationManager.Notifications.ApplicationNameRole),
                    origin: role(NotificationManager.Notifications.OriginNameRole),
                }
                if (Messages.isMessage(n)) {
                    watcher.arrived()
                    return
                }
            }
        }
    }
}
