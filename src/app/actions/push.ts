"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { connectDB } from "@/lib/db";
import { PushSubscription } from "@/lib/models";
import { getSession, requireUser, isSuperAdmin } from "@/lib/session";
import pushService from "@/lib/push";

type SubJson = { endpoint?: string; keys?: { p256dh?: string; auth?: string } };
type State = { ok: boolean; message: string } | null;

/** Store (or refresh) a browser's push subscription. Links it to the signed-in user when there is one. */
export async function savePushSubscription(sub: SubJson): Promise<{ ok: boolean }> {
  if (!sub?.endpoint || !sub.keys?.p256dh || !sub.keys?.auth) return { ok: false };
  await connectDB();
  const session = await getSession();
  const ua = (await headers()).get("user-agent") || "";
  await PushSubscription.findOneAndUpdate(
    { endpoint: sub.endpoint },
    {
      $set: {
        endpoint: sub.endpoint,
        keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth },
        user: session.userId || null,
        userType: session.userType || null,
        userAgent: ua.slice(0, 300),
        lastSeenAt: new Date(),
      },
    },
    { upsert: true, new: true },
  );
  return { ok: true };
}

/** Remove a subscription (user turned notifications off, or the browser rotated its endpoint). */
export async function removePushSubscription(endpoint: string): Promise<{ ok: boolean }> {
  if (!endpoint) return { ok: false };
  await connectDB();
  await PushSubscription.deleteOne({ endpoint });
  return { ok: true };
}

/** Super-admin broadcast to every subscribed device. */
export async function broadcastPush(_prev: State, fd: FormData): Promise<State> {
  const session = await requireUser(["admin"]);
  if (!isSuperAdmin(session)) return { ok: false, message: "Only the super admin can send notifications" };

  const title = String(fd.get("title") || "").trim();
  const body = String(fd.get("body") || "").trim();
  const urlRaw = String(fd.get("url") || "").trim();
  if (!title) return { ok: false, message: "Add a title for the notification" };
  if (title.length > 80) return { ok: false, message: "Keep the title under 80 characters" };
  if (body.length > 300) return { ok: false, message: "Keep the message under 300 characters" };

  // Only allow same-site paths or absolute links to our own site.
  const url = urlRaw && /^https?:\/\//.test(urlRaw) ? urlRaw : urlRaw ? (urlRaw.startsWith("/") ? urlRaw : `/${urlRaw}`) : "/";

  const res = await pushService.sendToAll({ title, body, url, tag: "found-announcement" });
  if (!res.ok && res.reason === "unconfigured") {
    return { ok: false, message: "Push isn't configured yet — set the VAPID keys in the environment first." };
  }
  if (!res.total) return { ok: false, message: "No one has enabled notifications yet, so nothing was sent." };

  revalidatePath("/dashboard/notifications");
  return {
    ok: true,
    message: `Sent to ${res.sent} device${res.sent === 1 ? "" : "s"}${res.failed ? ` (${res.failed} could not be reached)` : ""}.`,
  };
}
