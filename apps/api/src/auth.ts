import "dotenv/config";
import { betterAuth } from "better-auth";
import { username } from "better-auth/plugins";
import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { expo } from "@better-auth/expo";
import { db } from "./db";
import * as schema from "./schema";
import { sendEmail } from "./email";

if (!process.env.BETTER_AUTH_SECRET || process.env.BETTER_AUTH_SECRET.length < 32) {
  throw new Error("BETTER_AUTH_SECRET must be at least 32 characters");
}
const origins = (process.env.TRUSTED_ORIGINS ?? "http://localhost:3000")
  .split(",").map((entry) => entry.trim()).filter(Boolean);
// The validated public web origin is additive; retain every existing trusted origin.
if (process.env.PUBLIC_WEB_URL) origins.push(new URL(process.env.PUBLIC_WEB_URL).origin);
export const auth = betterAuth({
  baseURL: process.env.BETTER_AUTH_URL ?? "http://localhost:4000",
  secret: process.env.BETTER_AUTH_SECRET,
  trustedOrigins: [...origins, "dineflow://", ...(process.env.NODE_ENV === "production" ? [] : ["exp://", "exp://**"])],
  database: drizzleAdapter(db, { provider: "pg", schema }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 12,
    requireEmailVerification: true,
    resetPasswordTokenExpiresIn: 3600,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => {
      // Better Auth issues single-use, expiring tokens. Never log token-bearing links.
      // Deliver through the same production-configured provider as verification emails.
      // A missing provider is an operational error, not a mock successful delivery.
      await sendEmail(user.email, "Reset your DineFlow password",
        "A password reset was requested for your DineFlow account.\n\n" +
        "Use the following link within 60 minutes:\n" + url + "\n\n" +
        "If you did not request this change, ignore this email.\n" +
        "Never share this link with anyone.");
    }
  },
  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }) => {
      // The callback goes to the public web entry. No account is promoted without verified email.
      await sendEmail(user.email, "Verify your DineFlow email",
        "Use this one-time link to verify your email:\n" + url +
        "\n\nAfter verifying, return to your DineFlow application."
      );
    }
  },
  plugins: [expo(),username({displayUsername:false,immutableUsername:true,
    minUsernameLength:3,maxUsernameLength:100,
    usernameValidator:(name)=>/^[a-z0-9_-]{3,100}$/.test(name)})],
  rateLimit: { enabled: true, window: 60, max: 30 }
});
