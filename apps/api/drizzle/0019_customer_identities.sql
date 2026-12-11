CREATE TABLE "customer_identities" (
 "user_id" text PRIMARY KEY REFERENCES "user"("id") ON DELETE CASCADE,
 "created_at" timestamptz NOT NULL DEFAULT now()
);
