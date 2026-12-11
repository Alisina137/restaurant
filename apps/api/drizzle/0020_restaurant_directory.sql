CREATE TABLE "restaurant_public_profiles" (
 "tenant_id" text PRIMARY KEY REFERENCES "tenants"("id") ON DELETE CASCADE,
 "published" boolean NOT NULL DEFAULT false,
 "featured" boolean NOT NULL DEFAULT false,
 "province" text NOT NULL DEFAULT '',
 "city" text NOT NULL DEFAULT '',
 "address" text NOT NULL DEFAULT '',
 "cuisine" text NOT NULL DEFAULT 'other',
 "description" jsonb NOT NULL DEFAULT '{}',
 "cover_url" text,
 "logo_url" text,
 "hours" jsonb NOT NULL DEFAULT '[]',
 "updated_at" timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX "restaurant_public_directory_idx" ON "restaurant_public_profiles" ("published","province","cuisine","tenant_id");
