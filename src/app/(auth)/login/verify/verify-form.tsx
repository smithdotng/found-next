"use client";

import Link from "next/link";
import { useActionState } from "react";
import { resendAdminOtp, verifyAdminOtp } from "@/app/actions/auth";
import { FormMessage, SubmitButton, TextField } from "@/components/ui/form-bits";

export function VerifyForm() {
  const [state, action] = useActionState(verifyAdminOtp, null);
  const [resendState, resendAction] = useActionState(resendAdminOtp, null);
  return (
    <div className="space-y-5">
      <form action={action} className="space-y-4">
        <FormMessage state={state} />
        <TextField
          label="6-digit code"
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          pattern="\d{6}"
          placeholder="------"
          className="[&_input]:text-center [&_input]:text-2xl [&_input]:tracking-[0.5em]"
          required
          autoFocus
        />
        <SubmitButton pendingText="Verifying…">Verify &amp; sign in</SubmitButton>
      </form>
      <form action={resendAction} className="text-center text-sm">
        {resendState ? (
          <p className={`mb-1 ${resendState.ok ? "text-emerald-600" : "text-rose-600"}`}>{resendState.message}</p>
        ) : null}
        <button type="submit" className="font-medium text-brand-600 hover:underline">
          Didn&apos;t get it? Resend code
        </button>
      </form>
      <p className="text-center text-sm text-slate-500">
        <Link href="/login" className="hover:underline">Back to sign in</Link>
      </p>
    </div>
  );
}
