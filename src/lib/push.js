// Web Push (VAPID) sender. Mirrors email.js: a thin service object with a
// graceful no-op when the VAPID keys aren't configured, so local dev and the
// build never fail for want of keys. Dead subscriptions (410 Gone / 404) are
// pruned as we send.
import * as webpush from 'web-push';
import { connectDB } from './db';
import { PushSubscription } from './models';
import { siteUrl } from './seo';

const PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || process.env.VAPID_PUBLIC_KEY || '';
const PRIVATE_KEY = process.env.VAPID_PRIVATE_KEY || '';
const SUBJECT = process.env.VAPID_SUBJECT || 'mailto:admin@found.ng';

let configured = false;
function configure() {
    if (configured) return true;
    if (!PUBLIC_KEY || !PRIVATE_KEY) return false;
    try {
        webpush.setVapidDetails(SUBJECT, PUBLIC_KEY, PRIVATE_KEY);
        configured = true;
        return true;
    } catch (e) {
        console.error('⚠️ [Push] Invalid VAPID keys:', e?.message || e);
        return false;
    }
}

export function pushConfigured() {
    return !!(PUBLIC_KEY && PRIVATE_KEY);
}

/** Normalise a notification payload and fill in brand defaults. */
function buildPayload({ title, body, url, tag, icon } = {}) {
    return JSON.stringify({
        title: title || 'Found',
        body: body || '',
        url: url || '/',
        tag: tag || 'found',
        icon: icon || '/icons/icon-192.png',
        badge: '/icons/icon-192.png',
    });
}

/**
 * Send one notification to a list of subscription docs. Returns {sent, failed}.
 * Subscriptions that the push service reports as gone are deleted.
 */
async function sendToSubs(subs, payloadJson) {
    if (!configure() || !subs.length) return { sent: 0, failed: 0 };
    const stale = [];
    let sent = 0;
    let failed = 0;
    await Promise.all(
        subs.map(async (s) => {
            const subscription = { endpoint: s.endpoint, keys: s.keys };
            try {
                await webpush.sendNotification(subscription, payloadJson);
                sent += 1;
            } catch (err) {
                failed += 1;
                const code = err?.statusCode;
                if (code === 404 || code === 410) stale.push(s.endpoint);
            }
        }),
    );
    if (stale.length) {
        try {
            await PushSubscription.deleteMany({ endpoint: { $in: stale } });
        } catch (e) {
            console.error('[Push] Failed pruning stale subscriptions:', e?.message || e);
        }
    }
    return { sent, failed };
}

const pushService = {
    publicKey: PUBLIC_KEY,

    /** Broadcast to every stored subscription (all app users). */
    async sendToAll(notification) {
        if (!pushConfigured()) return { ok: false, sent: 0, failed: 0, total: 0, reason: 'unconfigured' };
        await connectDB();
        const subs = await PushSubscription.find().select('endpoint keys').lean();
        const { sent, failed } = await sendToSubs(subs, buildPayload(notification));
        return { ok: true, sent, failed, total: subs.length };
    },

    /** Send to every device a specific user has subscribed. */
    async sendToUser(userId, notification) {
        if (!userId || !pushConfigured()) return { ok: false, sent: 0, failed: 0 };
        await connectDB();
        const subs = await PushSubscription.find({ user: userId }).select('endpoint keys').lean();
        const { sent, failed } = await sendToSubs(subs, buildPayload(notification));
        return { ok: true, sent, failed };
    },

    /** Send to every device subscribed by users of a given role (e.g. all admins). */
    async sendToUserType(userType, notification) {
        if (!userType || !pushConfigured()) return { ok: false, sent: 0, failed: 0 };
        await connectDB();
        const subs = await PushSubscription.find({ userType }).select('endpoint keys').lean();
        const { sent, failed } = await sendToSubs(subs, buildPayload(notification));
        return { ok: true, sent, failed };
    },

    /** Absolute URL helper for notification links (falls back to a relative path). */
    link(path) {
        try {
            return new URL(path, siteUrl()).toString();
        } catch {
            return path || '/';
        }
    },
};

export default pushService;
