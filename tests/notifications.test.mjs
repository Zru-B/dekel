// Guards which of the computer's notifications wash a bottle ashore: messages alone, as every
// notification (an editor's, an update's, a screenshot's) would bring a bottle a minute through a
// busy afternoon; and a chat's burst of messages would still bring one a minute, so they come at
// least ten minutes apart.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { isMessage, MAIL_GAP } from "../package/contents/ui/messages.mjs";

const read = f => readFileSync(new URL("../package/contents/ui/" + f, import.meta.url), "utf8");

test("chat and mail are messages, by tag, by a reply box, or by the app or website", () => {
    assert.ok(isMessage({ desktopEntry: "org.telegram.desktop", appName: "Telegram Desktop" }));
    assert.ok(isMessage({ desktopEntry: "slack", appName: "Slack" }));
    assert.ok(isMessage({ appName: "WhatsApp Web" }));
    assert.ok(isMessage({ appName: "Firefox", desktopEntry: "firefox", origin: "web.whatsapp.com" }));
    assert.ok(isMessage({ appName: "Chromium", origin: "mail.google.com" }));
    assert.ok(isMessage({ notifyRcName: "kmail2", desktopEntry: "org.kde.kmail2" }));
    assert.ok(isMessage({ category: "im.received", appName: "Some Chat" }));
    assert.ok(isMessage({ category: "email.arrived", appName: "Some Mail" }));
    // A phone's message through KDE Connect offers a reply; its other notifications don't.
    assert.ok(isMessage({ desktopEntry: "org.kde.kdeconnect.daemon", hasReply: true }));
    assert.ok(!isMessage({ desktopEntry: "org.kde.kdeconnect.daemon", hasReply: false }));
});

test("the rest are not: editors, updates, screenshots, devices, downloads, a chat's errors", () => {
    for (const n of [
        { desktopEntry: "code-oss", appName: "Code - OSS" },
        { desktopEntry: "antigravity", appName: "Antigravity" },
        { desktopEntry: "org.manjaro.pamac.manager", appName: "Pamac" },
        { desktopEntry: "org.kde.spectacle", appName: "Spectacle" },
        { category: "device.added", appName: "Plasma Workspace" },
        { desktopEntry: "firefox", appName: "Firefox", origin: "" },
        { desktopEntry: "chromium", appName: "Chromium", category: "transfer.complete" },
        { category: "im.error", appName: "Some Chat" },
        { category: "email.bounced", appName: "Some Mail" },
        {},
    ]) assert.ok(!isMessage(n), JSON.stringify(n));
});

test("a message is seen as it comes, never one from before or under do-not-disturb, ten minutes apart", () => {
    assert.equal(MAIL_GAP, 600);
    const watcher = read("NotificationWatcher.qml");
    assert.match(watcher, /Messages\.isMessage\(/);
    assert.match(watcher, /onRowsInserted:/);
    assert.match(watcher, /WasAddedDuringInhibitionRole/);
    assert.match(watcher, /CreatedRole/);
    assert.match(watcher, /groupMode: NotificationManager\.Notifications\.GroupDisabled/);
    const main = read("main.qml");
    assert.match(main, /now - \(changed\.poke === "mail" \? Messages\.MAIL_GAP : 60\)/);
});
