import { redirect } from "next/navigation";
import clsx from "clsx";
import { BadgeCheck, Clock, FileSignature } from "lucide-react";
import { requireUser } from "@/lib/session";
import { connectDB, toPlain } from "@/lib/db";
import { User } from "@/lib/models";
import { PageHeader } from "@/components/dashboard/ui";
import { RealtorAgreementSign, PrintButton } from "@/components/dashboard/realtor-agreement-sign";
import {
  REALTOR_REFERRAL_AGREEMENT_VERSION,
  realtorReferralAgreementSections,
  AGENT_PROMOTER_PCT,
  AGENT_ADMIN_FEE_PCT,
  AGENT_WHT_PCT,
  VAT_PCT,
  AGENT_PAYOUT_DAYS,
} from "@/lib/agreement";
import { formatDate } from "@/lib/format";
import { FOUND_PHONE_DISPLAY } from "@/lib/contact";

export const metadata = { title: "Referral commission agreement" };

type RealtorView = {
  name: string;
  email: string;
  realtorProfile?: {
    company?: string;
    agreement?: { status?: string; version?: string; acceptedAt?: string; signedName?: string; signedIp?: string };
  };
} | null;

export default async function RealtorAgreementPage() {
  const session = await requireUser(["realtor"]);
  await connectDB();
  const user = toPlain<RealtorView>(await User.findById(session.userId).select("name email realtorProfile.company realtorProfile.agreement").lean());
  if (!user) redirect("/dashboard");

  const ag = user.realtorProfile?.agreement ?? {};
  const signed = ag.status === "accepted";
  const outdated = signed && ag.version !== REALTOR_REFERRAL_AGREEMENT_VERSION;
  const canSign = !signed || outdated;
  const sections = realtorReferralAgreementSections({ realtorName: user.name, businessName: user.realtorProfile?.company });

  const banner = outdated
    ? { icon: Clock, tone: "bg-amber-50 text-amber-900 ring-amber-600/20", text: `We've updated the agreement. You signed version ${ag.version}; please review and sign version ${REALTOR_REFERRAL_AGREEMENT_VERSION} to keep receiving your referral share.` }
    : signed
      ? { icon: BadgeCheck, tone: "bg-emerald-50 text-emerald-800 ring-emerald-600/20", text: `Signed by ${ag.signedName} on ${formatDate(ag.acceptedAt, { day: "numeric", month: "long", year: "numeric", hour: "numeric", minute: "2-digit" })}.` }
      : { icon: FileSignature, tone: "bg-brand-50 text-brand-800 ring-brand-600/20", text: "Sign this once to receive your 10% share when a Found agent's referral on your listing leads to a sale or let. You still confirm availability per enquiry over WhatsApp." };

  return (
    <>
      <PageHeader title="Referral commission agreement" description="The terms between you and Found for agent-referred enquiries on your listings. Sign once; confirm availability per enquiry." actions={<PrintButton />} />
      <div className={clsx("mb-6 flex items-start gap-3 rounded-2xl px-4 py-3 text-sm ring-1 ring-inset print:hidden", banner.tone)}>
        <banner.icon className="mt-0.5 size-5 shrink-0" /> {banner.text}
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <article className="card p-6 sm:p-10">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Found Projects &amp; Realty · Version {signed && !outdated ? ag.version : REALTOR_REFERRAL_AGREEMENT_VERSION}</p>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-ink">Realtor Referral Commission Agreement</h2>
          <div className="mt-6 rounded-2xl bg-slate-50 p-4 text-sm">
            <p><span className="text-slate-500">Realtor:</span> <strong>{user.name}</strong>{user.realtorProfile?.company ? ` (${user.realtorProfile.company})` : ""}</p>
            <p className="mt-1"><span className="text-slate-500">Your share:</span> <strong>{AGENT_PROMOTER_PCT}% of the agency fee</strong> on each referred, completed transaction (fee capped at 10% of transaction value)</p>
            <p className="mt-1"><span className="text-slate-500">Deducted from your share:</span> <strong>{AGENT_ADMIN_FEE_PCT}% administrative fee, withholding tax ({AGENT_WHT_PCT}%), VAT ({VAT_PCT}%), stamp duty and other applicable fees</strong></p>
            <p className="mt-1"><span className="text-slate-500">Paid:</span> <strong>within {AGENT_PAYOUT_DAYS} days of the transaction concluding and the agency fee being received</strong></p>
            <p className="mt-1"><span className="text-slate-500">Per enquiry:</span> <strong>confirm availability by WhatsApp to {FOUND_PHONE_DISPLAY}</strong></p>
          </div>
          <div className="mt-8 space-y-6">
            {sections.map((s) => (
              <section key={s.title}>
                <h3 className="font-semibold text-ink">{s.title}</h3>
                <p className="mt-1.5 text-[15px] leading-7 text-slate-700">{s.body}</p>
              </section>
            ))}
          </div>
          {signed && !outdated ? (
            <div className="mt-10 grid gap-6 border-t border-slate-200 pt-6 sm:grid-cols-2">
              <div>
                <p className="text-xs text-slate-500">Signed by the Realtor</p>
                <p className="mt-1 font-serif text-2xl italic text-ink">{ag.signedName}</p>
                <p className="text-xs text-slate-500">{formatDate(ag.acceptedAt, { day: "numeric", month: "long", year: "numeric", hour: "numeric", minute: "2-digit" })}{ag.signedIp ? ` · IP ${ag.signedIp}` : ""}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">For Found Projects &amp; Realty Limited</p>
                <p className="mt-1 font-semibold text-ink">Found Projects &amp; Realty</p>
                <p className="text-xs text-slate-500">Accepted electronically via found.ng</p>
              </div>
            </div>
          ) : null}
        </article>

        <aside className="xl:sticky xl:top-24 xl:self-start">
          <div className="card p-6">
            <h3 className="font-semibold text-ink">{signed && !outdated ? "You're all set" : "Sign the agreement"}</h3>
            <p className="mt-1 text-sm text-slate-500">
              {signed && !outdated
                ? "Your referral share is active. Remember to confirm availability over WhatsApp for each new enquiry."
                : "Signing takes a moment and applies to every agent-referred enquiry on your listings."}
            </p>
            <div className="mt-4">
              {canSign ? <RealtorAgreementSign name={user.name} /> : <p className="text-sm text-emerald-700">Nothing to do — your agreement is signed and up to date.</p>}
            </div>
          </div>
        </aside>
      </div>
    </>
  );
}
