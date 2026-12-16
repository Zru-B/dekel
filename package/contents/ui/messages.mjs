// Which of the computer's notifications are messages, the ones that wash a bottle ashore (not
// every notification: an editor's, an update's, a screenshot's would be too many): tagged as chat
// or mail, offering an inline reply (a messenger's, or a phone's message through KDE Connect), or
// from a chat or mail app, or a chat or mail website in a browser. `n` is what Plasma's
// notification model says of one: { category, hasReply, desktopEntry, notifyRcName, appName,
// origin }. And how far apart their bottles come, at least, in seconds: a chat sends a burst of
// them.

export const MAIL_GAP = 600;

// Parts of the app's or website's names, lower case.
const MESSENGERS = [
    "telegram", "slack", "whatsapp", "signal", "discord", "element", "neochat", "fractal", "nheko",
    "thunderbird", "betterbird", "kmail", "evolution", "geary", "mailspring", "kdeconnect.sms",
    "teams", "mattermost", "rocket.chat", "skype", "beeper", "ferdium", "franz", "caprine", "gajim",
    "pidgin", "konversation", "quassel", "hexchat", "polari", "im.dino", "messenger", "zoom",
    "gmail", "mail.google", "outlook", "mail.proton", "chat.google", "messages.google",
];

export function isMessage(n) {
    const category = String(n.category || "").toLowerCase();
    if (/^(im|email)(\.|$)/.test(category))
        return category !== "im.error" && category !== "email.bounced";
    if (n.hasReply)
        return true;
    const names = [n.desktopEntry, n.notifyRcName, n.appName, n.origin].map(s => String(s || "").toLowerCase()).join(" ");
    return MESSENGERS.some(m => names.includes(m));
}
