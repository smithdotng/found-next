import "server-only";
import { createHash } from "crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getIronSession, type SessionOptions } from "iron-session";
import type { UserType } from "./types";

export interface SessionData {
  userId?: string;
  userType?: UserType;
  userName?: string;
  userEmail?: string;
  /**
   * Fingerprint of the user's password hash at sign-in time. Used to end a
   * super-admin session automatically once the password changes (the hash, and
   * therefore this fingerprint, no longer matches), forcing a fresh sign-in.
   */
  pwStamp?: string;
  /** Set when a visitor arrives through an agent's /r/:code link, used to credit inquiries. */
  referringAgent?: { id: string; promotionId: string; propertyId: string; referralCode: string };
  /**
   * Set after an admin passes the password step but before the one-time code is
   * verified. The full session (userId/userType) is withheld until then, so an
   * admin is not signed in on password alone.
   */
  pendingAdmin?: {
    userId: string;
    email: string;
    name: string;
    codeHash: string;
    expires: number;
    attempts: number;
    remember: boolean;
    next: string;
    pwStamp: string;
  };
}

/** A short fingerprint of a password hash — changes whenever the password changes. */
export function passwordStamp(passwordHash: string) {
  return createHash("sha256").update(passwordHash || "").digest("hex").slice(0, 16);
}

// iron-session needs a 32+ char password; derive one from SESSION_SECRET so the
// existing .env value works unchanged.
function sessionPassword() {
  const secret = process.env.SESSION_SECRET || "found-dev-secret-change-me";
  return createHash("sha256").update(secret).digest("hex");
}

export const DAY = 60 * 60 * 24;

export const sessionOptions = (ttl = DAY * 30): SessionOptions => ({
  password: sessionPassword(),
  cookieName: "found_session",
  ttl,
  cookieOptions: {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && process.env.INSECURE_COOKIES !== "1",
  },
});

export async function getSession() {
  return getIronSession<SessionData>(await cookies(), sessionOptions());
}

export function superAdminEmail() {
  return (process.env.SUPERADMIN_EMAIL || "admin@found.ng").toLowerCase();
}

export function isSuperAdmin(s: Pick<SessionData, "userType" | "userEmail">) {
  return s.userType === "admin" && !!s.userEmail && s.userEmail.toLowerCase() === superAdminEmail();
}

export type AuthedSession = SessionData & Required<Pick<SessionData, "userId" | "userType" | "userName" | "userEmail">>;

/** Server-side guard for dashboard pages and server actions. */
export async function requireUser(roles?: UserType[]): Promise<AuthedSession> {
  const session = await getSession();
  if (!session.userId || !session.userType) redirect("/login?next=/dashboard");
  if (roles && !roles.includes(session.userType)) redirect("/dashboard?notice=Access+denied");

  // End the super-admin session if the password has changed since sign-in
  // (e.g. a password reset). Only the super admin pays for this DB check.
  if (isSuperAdmin(session)) {
    const { connectDB } = await import("./db");
    const { User } = await import("./models");
    await connectDB();
    const u = await User.findById(session.userId).select("password").lean<{ password?: string } | null>();
    if (!u || session.pwStamp !== passwordStamp(u.password ?? "")) {
      // Clear the cookie via the /logout route handler — cookies can't be
      // mutated during a Server Component render, only in an action/handler.
      redirect("/logout");
    }
  }

  return session as unknown as AuthedSession;
}
