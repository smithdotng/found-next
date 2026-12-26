// Web Push subscriptions for installed/PWA users. One document per browser
// endpoint. Linked to a user when the subscriber is signed in; anonymous
// visitors are stored with user = null so broadcasts still reach them. Added by
// the Next.js app.
import mongoose from 'mongoose';

const pushSubscriptionSchema = new mongoose.Schema({
    endpoint: { type: String, required: true, unique: true },
    keys: {
        p256dh: { type: String, required: true },
        auth: { type: String, required: true },
    },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    userType: { type: String, default: null },
    userAgent: { type: String, default: '' },
    createdAt: { type: Date, default: Date.now },
    lastSeenAt: { type: Date, default: Date.now },
});

pushSubscriptionSchema.index({ user: 1 });

export default mongoose.models.PushSubscription || mongoose.model('PushSubscription', pushSubscriptionSchema);
