import "dotenv/config";
import { eq, sql } from "drizzle-orm";
import { auth } from "./auth";
import { emailProvider } from "./email";
import { db, pool } from "./db";
import { platformAdmin, user } from "./schema";

/**
 * One-time, operator-only platform identity enrollment.
 *
 * This is a CLI, not an HTTP route. The user is not made an administrator here.
 * Email ownership must be proved with Better Auth's verification link before
 * the existing platform:grant command may assign platform privileges.
 */
async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  const allowed = process.env.PLATFORM_ADMIN_BOOTSTRAP_EMAIL?.trim().toLowerCase();
  const password = process.env.PLATFORM_ADMIN_INITIAL_PASSWORD;
  if (process.env.ALLOW_PLATFORM_BOOTSTRAP !== "true" ||
      process.env.NODE_ENV !== "production" ||
      !email || email !== allowed) {
    throw new Error("Bootstrap denied: require production mode, explicit bootstrap flag, and the authorized exact email.");
  }
  if (!process.env.DATABASE_URL || !process.env.BETTER_AUTH_SECRET ||
      !process.env.BETTER_AUTH_URL?.startsWith("https://")) {
    throw new Error("Bootstrap requires a production DATABASE_URL, BETTER_AUTH_SECRET and HTTPS BETTER_AUTH_URL.");
  }
  if (!["smtp", "resend"].includes(emailProvider()) || !process.env.MAIL_FROM) {
    throw new Error("A real email delivery provider must be configured for account verification.");
  }
  const admins = await db.select({ count: sql<number>`count(*)::int` }).from(platformAdmin);
  if ((admins[0]?.count ?? 0) !== 0) {
    throw new Error("An administrator already exists; initial-operator enrollment is closed.");
  }
  const [existing] = await db.select({ id: user.id, verified: user.emailVerified })
    .from(user).where(eq(user.email, email)).limit(1);
  if (existing) {
    if (existing.verified) {
      console.info("Email is already verified. Use the separately gated platform:grant CLI.");
    } else {
      await auth.api.sendVerificationEmail({ body: { email } });
      console.info("Verification email re-requested. Check the intended mailbox.");
    }
    return;
  }
  if (!password || password.length < 16 || password.length > 128) {
    throw new Error("Set a private PLATFORM_ADMIN_INITIAL_PASSWORD of 16-128 characters. Never commit or print it.");
  }
  await auth.api.signUpEmail({
    body: { email, name: "DineFlow Platform Administrator", password }
  });
  const [created] = await db.select({ verified: user.emailVerified })
    .from(user).where(eq(user.email, email)).limit(1);
  if (!created || created.verified) {
    throw new Error("Expected an unverified enrollment account; privilege grant is blocked.");
  }
  console.info("Initial platform identity created without privileges. Verify the email link, then use platform:grant.");
}

main()
  .then(async () => { await pool.end(); })
  .catch(async (error: unknown) => {
    console.error("Operator bootstrap failed:", error instanceof Error ? error.message : "unknown error");
    await pool.end();
    process.exitCode = 1;
  });
