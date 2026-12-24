import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { User } from "@/lib/models";
import { getSession, passwordStamp } from "@/lib/session";
import emailService from "@/lib/email";

// Agents click this link from their verification email. A GET handler (not a
// page) so it can sign the user in — cookies can be set in a route handler.
export async function GET(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  await connectDB();
  const user = await User.findOne({ emailVerifyToken: token, emailVerifyExpires: { $gt: new Date() } });
  if (!user) {
    const msg = "That verification link is invalid or has expired. Sign in and we'll send you a new one.";
    return NextResponse.redirect(new URL(`/login?notice=${encodeURIComponent(msg)}`, req.url));
  }

  user.emailVerified = true;
  user.emailVerifyToken = undefined;
  user.emailVerifyExpires = undefined;
  await user.save();
  if (user.userType === "agent") {
    emailService.sendWelcomeEmailToAgent(user).catch((e: unknown) => console.error("Welcome email error:", e));
  } else if (user.userType === "realtor") {
    emailService.sendWelcomeEmailToRealtor(user).catch((e: unknown) => console.error("Welcome email error:", e));
  }

  const session = await getSession();
  session.userId = String(user._id);
  session.userType = user.userType;
  session.userName = user.name;
  session.userEmail = user.email;
  session.pwStamp = passwordStamp(user.password);
  await session.save();

  const agent = user.userType === "agent";
  const dest = agent ? "/dashboard/promote" : "/dashboard";
  const msg = agent ? "Email verified! Pick a property to start promoting." : "Email verified! Add your first listing to get started.";
  return NextResponse.redirect(new URL(`${dest}?notice=${encodeURIComponent(msg)}`, req.url));
}
