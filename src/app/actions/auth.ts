"use server";

import { randomBytes, randomInt, createHash } from "crypto";
import { redirect } from "next/navigation";
import { connectDB } from "@/lib/db";
import { User } from "@/lib/models";
import { DAY, getSession, passwordStamp, sessionOptions, superAdminEmail } from "@/lib/session";
import { EMAIL_RE, NG_PHONE } from "@/lib/format";
import emailService from "@/lib/email";
import type { FormState } from "./public";

const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

function safeNext(n: string) {
  return n.startsWith("/") && !n.startsWith("//") ? n : "";
}

// Admin sign-in second factor: a 6-digit code emailed after the password step.
const OTP_TTL_MS = 10 * 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;
const sixDigitCode = () => String(randomInt(0, 1_000_000)).padStart(6, "0");
const hashCode = (code: string, salt: string) => createHash("sha256").update(`${code}.${salt}`).digest("hex");

export async function login(_prev: FormState, fd: FormData): Promise<FormState> {
  const email = s(fd, "email").toLowerCase();
  const password = String(fd.get("password") ?? "");
  const next = safeNext(s(fd, "next"));
  if (!email || !password) return { ok: false, message: "Enter your email and password." };

  await connectDB();
  const user = await User.findOne({ email });
  if (!user || !(await user.comparePassword(password))) return { ok: false, message: "Invalid email or password" };
  if (user.isSuspended) return { ok: false, message: "This account has been suspended. Contact hello@found.ng for help." };

  // Agents and realtors must verify their email before signing in. Accounts
  // created before this requirement have emailVerified unset and are let
  // through; only a newly-registered, still-unverified account (emailVerified
  // === false) is held.
  if ((user.userType === "agent" || user.userType === "realtor") && user.emailVerified === false) {
    const token = randomBytes(32).toString("hex");
    user.emailVerifyToken = token;
    user.emailVerifyExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await user.save();
    await emailService.sendVerificationEmail(user, token);
    return { ok: false, message: `Please verify your email first — we've just sent a fresh verification link to ${user.email}.` };
  }

  // The super admin account takes a second step: a one-time code emailed to it.
  // The full session is withheld until the code is verified, so the super admin
  // is never signed in on password alone. All other accounts sign in as before.
  if (user.userType === "admin" && user.email.toLowerCase() === superAdminEmail()) {
    const code = sixDigitCode();
    const sent = await emailService.sendAdminLoginOtp(user, code);
    if (!sent) return { ok: false, message: "We couldn't send your verification code. Please try again shortly." };
    const pending = await getSession();
    pending.userId = undefined;
    pending.userType = undefined;
    pending.userName = undefined;
    pending.userEmail = undefined;
    pending.pendingAdmin = {
      userId: String(user._id),
      email: user.email,
      name: user.name,
      codeHash: hashCode(code, String(user._id)),
      expires: Date.now() + OTP_TTL_MS,
      attempts: 0,
      remember: !!fd.get("remember"),
      next,
      pwStamp: passwordStamp(user.password),
    };
    await pending.save();
    redirect("/login/verify");
  }

  const session = await getSession();
  session.userId = String(user._id);
  session.userType = user.userType;
  session.userName = user.name;
  session.userEmail = user.email;
  session.pwStamp = passwordStamp(user.password);
  // "Remember me" keeps the cookie for 30 days, otherwise 24 hours (same as the Express app).
  session.updateConfig(sessionOptions(fd.get("remember") ? DAY * 30 : DAY));
  await session.save();

  redirect(next || "/dashboard");
}

/** Second step of admin sign-in: verify the emailed one-time code. */
export async function verifyAdminOtp(_prev: FormState, fd: FormData): Promise<FormState> {
  const code = s(fd, "code").replace(/\D/g, "");
  const session = await getSession();
  const pending = session.pendingAdmin;
  if (!pending) return { ok: false, message: "Your sign-in session has expired. Please sign in again." };

  if (Date.now() > pending.expires) {
    session.pendingAdmin = undefined;
    await session.save();
    return { ok: false, message: "That code has expired. Please sign in again to get a new one." };
  }
  if (!/^\d{6}$/.test(code)) return { ok: false, message: "Enter the 6-digit code from your email." };

  if (hashCode(code, pending.userId) !== pending.codeHash) {
    pending.attempts += 1;
    if (pending.attempts >= OTP_MAX_ATTEMPTS) {
      session.pendingAdmin = undefined;
      await session.save();
      return { ok: false, message: "Too many incorrect attempts. Please sign in again." };
    }
    await session.save();
    const left = OTP_MAX_ATTEMPTS - pending.attempts;
    return { ok: false, message: `Incorrect code. ${left} attempt${left === 1 ? "" : "s"} left.` };
  }

  // Correct code — grant the full admin session.
  const next = safeNext(pending.next);
  const remember = pending.remember;
  session.pendingAdmin = undefined;
  session.userId = pending.userId;
  session.userType = "admin";
  session.userName = pending.name;
  session.userEmail = pending.email;
  session.pwStamp = pending.pwStamp;
  session.updateConfig(sessionOptions(remember ? DAY * 30 : DAY));
  await session.save();
  redirect(next || "/dashboard");
}

/** Email a fresh admin sign-in code, replacing the pending one. */
export async function resendAdminOtp(_prev: FormState, _fd: FormData): Promise<FormState> {
  const session = await getSession();
  const pending = session.pendingAdmin;
  if (!pending) return { ok: false, message: "Your sign-in session has expired. Please sign in again." };

  await connectDB();
  const user = await User.findById(pending.userId);
  const code = sixDigitCode();
  const sent = user ? await emailService.sendAdminLoginOtp(user, code) : false;
  if (!sent) return { ok: false, message: "We couldn't send a new code. Please try again shortly." };

  pending.codeHash = hashCode(code, pending.userId);
  pending.expires = Date.now() + OTP_TTL_MS;
  pending.attempts = 0;
  await session.save();
  return { ok: true, message: "A new code is on its way to your email." };
}

function validateAccount(fd: FormData) {
  const errors: Record<string, string> = {};
  const name = s(fd, "name");
  const email = s(fd, "email").toLowerCase();
  const phone = s(fd, "phone").replace(/\s/g, "");
  const password = String(fd.get("password") ?? "");
  if (!name) errors.name = "Enter your full name";
  if (!EMAIL_RE.test(email)) errors.email = "Enter a valid email address";
  if (!NG_PHONE.test(phone)) errors.phone = "Enter a valid Nigerian phone number (e.g. 08031234567 or +2348031234567)";
  if (password.length < 8) errors.password = "Password must be at least 8 characters long";
  if (fd.has("confirmPassword") && password !== String(fd.get("confirmPassword"))) errors.confirmPassword = "Passwords do not match";
  if (!fd.get("terms")) errors.terms = "Please accept the terms to continue";
  return { errors, name, email, phone, password };
}

export async function registerRealtor(_prev: FormState, fd: FormData): Promise<FormState> {
  const { errors, name, email, phone, password } = validateAccount(fd);
  if (Object.keys(errors).length) return { ok: false, message: "Please fix the highlighted fields.", errors };

  await connectDB();
  if (await User.findOne({ email })) return { ok: false, message: "Email already registered", errors: { email: "Email already registered — try signing in." } };

  const optIn = fd.get("newsletter") === "on";
  const user = new User({
    name,
    email,
    phone,
    password,
    userType: "realtor",
    newsletter: optIn,
    realtorProfile: { company: s(fd, "company"), rcNumber: s(fd, "rcNumber"), verified: false },
    preferences: { emailInquiries: true, emailTransactions: true, weeklyNewsletter: optIn, marketingEmails: optIn },
  });
  // Require email verification before the account is active: no session is
  // granted until the emailed link is used.
  user.emailVerified = false;
  const token = randomBytes(32).toString("hex");
  user.emailVerifyToken = token;
  user.emailVerifyExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);
  await user.save();

  const sent = await emailService.sendVerificationEmail(user, token);
  emailService.sendAdminNewAccountNotification(user).catch((e: unknown) => console.error("Admin notify error:", e));
  if (!sent) {
    return { ok: true, message: "Your account was created, but we couldn't send the verification email. Try signing in and we'll resend the link." };
  }
  redirect("/login?notice=" + encodeURIComponent("Almost there — check your email for a link to verify your account, then sign in."));
}

export async function registerAgent(_prev: FormState, fd: FormData): Promise<FormState> {
  const { errors, name, email, phone, password } = validateAccount(fd);
  if (Object.keys(errors).length) return { ok: false, message: "Please fix the highlighted fields.", errors };

  await connectDB();
  if (await User.findOne({ email })) return { ok: false, message: "Email already registered", errors: { email: "Email already registered — try signing in." } };

  // Free registration, auto-approved (matches the current Express behaviour).
  const user = new User({
    name,
    email,
    phone,
    password,
    userType: "agent",
    agentProfile: {
      isApproved: true,
      registrationPaid: true,
      registrationDate: new Date(),
      socialHandle: s(fd, "socialHandle"),
      experience: s(fd, "experience"),
    },
    preferences: { emailInquiries: true, emailTransactions: true, weeklyNewsletter: false, marketingEmails: false },
  });
  // Require email verification before the account is active: no session is
  // granted until the emailed link is used.
  user.emailVerified = false;
  const token = randomBytes(32).toString("hex");
  user.emailVerifyToken = token;
  user.emailVerifyExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);
  user.generateUniqueLink();
  await user.save();

  const sent = await emailService.sendVerificationEmail(user, token);
  emailService.sendAdminNewAccountNotification(user).catch((e: unknown) => console.error("Admin notify error:", e));
  if (!sent) {
    return { ok: true, message: "Your account was created, but we couldn't send the verification email. Try signing in and we'll resend the link." };
  }
  redirect("/login?notice=" + encodeURIComponent("Almost there — check your email for a link to verify your account, then sign in."));
}

export async function forgotPassword(_prev: FormState, fd: FormData): Promise<FormState> {
  const email = s(fd, "email").toLowerCase();
  if (!EMAIL_RE.test(email)) return { ok: false, message: "Enter a valid email address." };
  await connectDB();
  const user = await User.findOne({ email });
  if (user) {
    const token = randomBytes(32).toString("hex");
    user.resetPasswordToken = token;
    user.resetPasswordExpires = new Date(Date.now() + 60 * 60 * 1000);
    await user.save();
    try {
      await emailService.sendPasswordResetEmail(user, token);
    } catch (e) {
      console.error("Reset email error:", e);
      return { ok: false, message: "We couldn't send the reset email. Please try again shortly." };
    }
  }
  // Same response whether or not the account exists, so emails can't be enumerated.
  return { ok: true, message: "If an account exists for that email, a reset link is on its way. It expires in 1 hour." };
}

export async function resetPassword(_prev: FormState, fd: FormData): Promise<FormState> {
  const token = s(fd, "token");
  const password = String(fd.get("password") ?? "");
  if (password.length < 8) return { ok: false, message: "Password must be at least 8 characters long" };
  if (password !== String(fd.get("confirmPassword") ?? "")) return { ok: false, message: "Passwords do not match" };
  await connectDB();
  const user = await User.findOne({ resetPasswordToken: token, resetPasswordExpires: { $gt: new Date() } });
  if (!user) return { ok: false, message: "This reset link is invalid or has expired. Request a new one." };
  user.password = password;
  user.resetPasswordToken = undefined;
  user.resetPasswordExpires = undefined;
  await user.save();
  redirect("/login?notice=Password+updated.+Sign+in+with+your+new+password.");
}
