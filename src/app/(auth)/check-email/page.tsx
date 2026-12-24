import type { Metadata } from "next";
import Link from "next/link";
import { MailCheck } from "lucide-react";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Verify your email - Found Properties",
  absoluteTitle: true,
  description: "A verification link has been sent to your email address.",
  path: "/check-email",
  noIndex: true,
});

export default function CheckEmailPage() {
  return (
    <>
      <div className="flex size-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
        <MailCheck className="size-7" />
      </div>
      <h1 className="mt-5 text-3xl font-bold tracking-tight text-ink">Verify your email address</h1>
      <p className="mt-3 text-slate-600">
        A verification link has been sent to your email address. Please check your inbox and{" "}
        <strong className="font-semibold text-ink">click the link to verify your email address</strong> and
        activate your Found account.
      </p>
      <div className="mt-6 rounded-2xl bg-slate-50 p-4 text-sm text-slate-600">
        <p>Didn&apos;t get it? Check your spam or promotions folder — the link is valid for 24 hours.</p>
        <p className="mt-2">
          Once verified, you can{" "}
          <Link href="/login" className="font-semibold text-brand-600 hover:underline">
            sign in
          </Link>
          . Trying to sign in before verifying will send you a fresh link.
        </p>
      </div>
    </>
  );
}
