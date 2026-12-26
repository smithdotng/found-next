import { redirect } from "next/navigation";
import { requireUser, isSuperAdmin } from "@/lib/session";
import { connectDB } from "@/lib/db";
import { PushSubscription } from "@/lib/models";
import { pushConfigured } from "@/lib/push";
import { PageHeader } from "@/components/dashboard/ui";
import { PushComposer } from "@/components/dashboard/push-composer";

export const metadata = { title: "Push notifications" };
// Sending fans out to every subscription inside the server action; give it room.
export const maxDuration = 60;

export default async function NotificationsPage() {
  const session = await requireUser(["admin"]);
  if (!isSuperAdmin(session)) redirect("/dashboard?notice=Only+the+super+admin+can+send+notifications");
  await connectDB();
  const reach = await PushSubscription.estimatedDocumentCount();
  const configured = pushConfigured();

  return (
    <>
      <PageHeader
        title="Push notifications"
        description="Send a push notification to every app user who has turned notifications on. It reaches their phone or desktop even when the app is closed."
      />
      {!configured ? (
        <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          Push isn&apos;t configured yet. Set <code className="font-mono">NEXT_PUBLIC_VAPID_PUBLIC_KEY</code> and{" "}
          <code className="font-mono">VAPID_PRIVATE_KEY</code> in the environment, then redeploy.
        </div>
      ) : null}
      <PushComposer reach={reach} />
    </>
  );
}
