import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { pageMetadata } from "@/lib/seo";
import { getSession } from "@/lib/session";
import { VerifyForm } from "./verify-form";

export const metadata: Metadata = pageMetadata({
  title: "Verify sign-in - Found Properties",
  absoluteTitle: true,
  description: "Enter the one-time code sent to your email to finish signing in.",
  path: "/login/verify",
  noIndex: true,
});

function maskEmail(email: string) {
  const [local, domain] = email.split("@");
  if (!domain) return email;
  const shown = local.length <= 2 ? `${local[0]}***` : `${local[0]}***${local[local.length - 1]}`;
  return `${shown}@${domain}`;
}

export default async function VerifyPage() {
  const session = await getSession();
  if (session.userId) redirect("/dashboard");
  if (!session.pendingAdmin) redirect("/login");
  return (
    <>
      <h1 className="text-3xl font-bold tracking-tight text-ink">Verify it&apos;s you</h1>
      <p className="mt-2 text-slate-600">
        For extra security on admin accounts, enter the 6-digit code we just emailed to{" "}
        <strong>{maskEmail(session.pendingAdmin.email)}</strong>. It expires in 10 minutes.
      </p>
      <div className="mt-8">
        <VerifyForm />
      </div>
    </>
  );
}
