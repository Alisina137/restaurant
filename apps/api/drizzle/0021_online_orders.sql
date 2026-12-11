ALTER TABLE "restaurant_public_profiles" ADD COLUMN "online_orders_enabled" boolean NOT NULL DEFAULT false;
CREATE TABLE "online_orders" (
 "id" text PRIMARY KEY,
 "tenant_id" text NOT NULL REFERENCES "tenants"("id"),
 "location_id" text NOT NULL REFERENCES "locations"("id"),
 "customer_id" text NOT NULL REFERENCES "customer_identities"("user_id"),
 "request_key" text NOT NULL,
 "request_hash" text NOT NULL,
 "restaurant_name" text NOT NULL,
 "status" text NOT NULL DEFAULT 'submitted' CHECK ("status" IN ('submitted','accepted','rejected','cancelled')),
 "version" integer NOT NULL DEFAULT 1 CHECK ("version" > 0),
 "currency" text NOT NULL DEFAULT 'AFN' CHECK ("currency" = 'AFN'),
 "subtotal_minor" integer NOT NULL CHECK ("subtotal_minor" >= 0),
 "lines" jsonb NOT NULL CHECK (jsonb_typeof("lines") = 'array'),
 "created_at" timestamptz NOT NULL DEFAULT now(),
 "updated_at" timestamptz NOT NULL DEFAULT now(),
 CONSTRAINT "online_orders_customer_idem_idx" UNIQUE ("customer_id","request_key")
);
CREATE INDEX "online_orders_customer_recent_idx" ON "online_orders" ("customer_id","created_at","id");
CREATE INDEX "online_orders_restaurant_queue_idx" ON "online_orders" ("tenant_id","status","created_at","id");
CREATE TABLE "online_order_events" (
 "id" text PRIMARY KEY,
 "order_id" text NOT NULL REFERENCES "online_orders"("id"),
 "actor_id" text NOT NULL REFERENCES "user"("id"),
 "status" text NOT NULL CHECK ("status" IN ('submitted','accepted','rejected','cancelled')),
 "created_at" timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX "online_order_events_order_idx" ON "online_order_events" ("order_id","created_at");
