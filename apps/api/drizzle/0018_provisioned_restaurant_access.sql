-- Phase 45: Additive provisioned-account and restaurant-session security.
-- Preserve all existing user, membership, sessions, invitations, orders and money.
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "username" text;
CREATE UNIQUE INDEX IF NOT EXISTS "user_username_unique" ON "user" ("username");
CREATE TABLE IF NOT EXISTS "provisioned_accounts" (
  "user_id" text PRIMARY KEY REFERENCES "user"("id") ON DELETE CASCADE,
  "tenant_id" text NOT NULL REFERENCES "tenants"("id"),
  "initial_username" text NOT NULL,
  "rotation_required" boolean NOT NULL DEFAULT true,
  "rotated_at" timestamptz,
  "created_at" timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "provisioned_account_tenant_idx" ON "provisioned_accounts" ("tenant_id");
CREATE TABLE IF NOT EXISTS "restaurant_sessions" (
  "session_id" text PRIMARY KEY REFERENCES "session"("id") ON DELETE CASCADE,
  "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
  "tenant_id" text NOT NULL REFERENCES "tenants"("id"),
  "created_at" timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "restaurant_session_user_idx" ON "restaurant_sessions" ("user_id");
