"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { connectDB } from "@/lib/db";
import { User } from "@/lib/models";
import { requireUser } from "@/lib/session";
import { REALTOR_REFERRAL_AGREEMENT_VERSION } from "@/lib/agreement";
import { adminEmail, apartmentEmail, sendMail } from "@/lib/mailer";
import type { FormState } from "./public";

const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

/**
 * The listing realtor signs the Realtor Referral Commission Agreement once.
 * It's a standing agreement covering every agent-referred enquiry on their
 * listings; availability is still confirmed per enquiry over WhatsApp.
 */
export async function acceptRealtorReferralAgreement(_prev: FormState, fd: FormData): Promise<FormState> {
  const session = await requireUser(["realtor"]);
  await connectDB();
  const user = await User.findById(session.userId);
  if (!user) return { ok: false, message: "Account not found" };

  const signedName = s(fd, "signedName");
  if (signedName.toLowerCase().replace(/\s+/g, " ") !== user.name.toLowerCase().replace(/\s+/g, " "))
    return { ok: false, message: `Type your full name exactly as on your account (${user.name}) to sign.`, errors: { signedName: "Name doesn't match" } };
  if (!fd.get("agree")) return { ok: false, message: "Tick the box to confirm you agree.", errors: { agree: "Required" } };

  const h = await headers();
  user.realtorProfile = user.realtorProfile ?? {};
  user.realtorProfile.agreement = {
    ...(user.realtorProfile.agreement?.toObject?.() ?? user.realtorProfile.agreement ?? {}),
    status: "accepted",
    version: REALTOR_REFERRAL_AGREEMENT_VERSION,
    acceptedAt: new Date(),
    signedName,
    signedIp: (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || "",
    signedUserAgent: (h.get("user-agent") ?? "").slice(0, 300),
  };
  await user.save();

  void sendMail(
    adminEmail(),
    `Realtor referral agreement signed: ${user.name}`,
    apartmentEmail({
      brand: "found",
      heading: "A realtor signed the referral commission agreement",
      intro: `${user.name}${user.realtorProfile?.company ? ` (${user.realtorProfile.company})` : ""} signed the Realtor Referral Commission Agreement (version ${REALTOR_REFERRAL_AGREEMENT_VERSION}). They can now be paid their 10% listing-realtor share on referred transactions.`,
      rows: [
        ["Realtor", user.name],
        ["Email", user.email],
        ["Version", REALTOR_REFERRAL_AGREEMENT_VERSION],
      ],
    }),
  );

  revalidatePath("/dashboard", "layout");
  revalidatePath("/dashboard/referral-agreement");
  return { ok: true, message: "Agreement signed. You'll receive your 10% share on referred transactions, net of applicable fees." };
}
