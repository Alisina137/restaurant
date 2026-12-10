import "dotenv/config";
import { randomUUID, timingSafeEqual } from "node:crypto";
import { sendEmail, emailProvider } from "./email";
import { loadMenuImage, removeMenuImage, s3Configured, storageProvider, storeMenuImage } from "./media-storage";

/**
 * Operator-initiated, non-destructive live provider check.
 * Does not access business records or change any database table.
 * Only a unique temporary S3 object is created and removed.
 *
 * Usage: pnpm --filter @dineflow/api providers:smoke --email user@example.com
 *        pnpm --filter @dineflow/api providers:smoke --storage
 */
/** Only an error name and numeric HTTP status are safe to print.
 * SDK error messages can contain signed URLs, headers, or sensitive metadata.
 */
export function safeProviderError(error: unknown): string {
  if (!error || typeof error !== "object") return "Unknown";
  const value = error as { name?: unknown; $metadata?: { httpStatusCode?: unknown } };
  const name = typeof value.name === "string" && /^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(value.name)
    ? value.name : "Unknown";
  const status = value.$metadata?.httpStatusCode;
  return typeof status === "number" && Number.isInteger(status) && status >= 100 && status <= 599
    ? name + " (HTTP " + status + ")" : name;
}

async function main() {
  const mode = process.argv[2];
  if (!["--email", "--storage"].includes(mode ?? "")) {
    throw new Error("Specify --email <recipient> or --storage.");
  }
  if (mode === "--email") {
    const recipient = process.argv[3]?.trim().toLowerCase();
    const authorized = process.env.SMTP_USER?.trim().toLowerCase();
    if (!recipient || !authorized || recipient !== authorized || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) {
      throw new Error("Test email must be addressed to the configured SMTP account.");
    }
    if (emailProvider() !== "smtp") {
      throw new Error("SMTP provider is not selected.");
    }
    await sendEmail(recipient, "DineFlow SMTP delivery test",
      "This is an operator-requested DineFlow mail delivery test. No sign-in codes or passwords are included.");
    console.info("SMTP: provider accepted the message. Confirm receipt in the mailbox.");
    return;
  }
  if (storageProvider() !== "s3" || !s3Configured()) {
    throw new Error("S3 provider settings are incomplete.");
  }
  const key = randomUUID() + ".webp";
  const payload = Buffer.from("RIFF0000WEBPVP8  DINEFLOW-PROVIDER-SMOKE-" + randomUUID());
  let uploaded = false;
  let failed = false;
  let stage: "upload" | "readback" = "upload";
  try {
    await storeMenuImage(key, payload);
    uploaded = true;
    stage = "readback";
    const readback = await loadMenuImage(key);
    if (readback.length !== payload.length || !timingSafeEqual(readback, payload)) {
      throw new Error("ReadbackMismatch");
    }
    console.info("S3: temporary upload and authenticated readback passed.");
  } catch (error) {
    failed = true;
    console.error("S3 " + stage + " failed: " + safeProviderError(error)
      + ". Check the configured endpoint, bucket, credential and permissions.");
  } finally {
    if (uploaded) {
      try {
        await removeMenuImage(key);
        console.info("S3: temporary object deletion passed.");
      } catch (error) {
        failed = true;
        console.error("S3 cleanup failed: " + safeProviderError(error)
          + ". Investigate the temporary test object before retrying.");
      }
    }
  }
  if (failed) process.exitCode = 1;
}
main().catch(() => {
  console.error("Provider smoke check failed. Verify provider configuration and network access; secrets are not logged.");
  process.exitCode = 1;
});
