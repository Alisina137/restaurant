ALTER TABLE restaurant_public_profiles ADD COLUMN reservations_enabled boolean NOT NULL DEFAULT false;
CREATE TABLE table_reservations (
 id text PRIMARY KEY, tenant_id text NOT NULL REFERENCES tenants(id), location_id text NOT NULL REFERENCES locations(id), customer_id text NOT NULL REFERENCES customer_identities(user_id), restaurant_name text NOT NULL,
 starts_at timestamptz NOT NULL, ends_at timestamptz NOT NULL, party_size integer NOT NULL CHECK (party_size BETWEEN 1 AND 20), phone text NOT NULL, note text NOT NULL DEFAULT '',
 status text NOT NULL DEFAULT 'requested' CHECK (status IN ('requested','confirmed','declined','cancelled','completed','no_show')), version integer NOT NULL DEFAULT 1 CHECK(version>0), table_id text REFERENCES dining_tables(id), table_label text,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 CHECK (ends_at=starts_at+interval '90 minutes'), CHECK (status NOT IN ('confirmed','completed','no_show') OR table_id IS NOT NULL)
);
CREATE UNIQUE INDEX reservations_customer_slot_idx ON table_reservations(customer_id,tenant_id,starts_at);
CREATE INDEX reservations_tenant_queue_idx ON table_reservations(tenant_id,starts_at,id);
CREATE INDEX reservations_customer_queue_idx ON table_reservations(customer_id,starts_at,id);
CREATE INDEX reservations_table_slot_idx ON table_reservations(table_id,starts_at,ends_at) WHERE status='confirmed';
CREATE TABLE reservation_events (
 id text PRIMARY KEY, reservation_id text NOT NULL REFERENCES table_reservations(id), actor_id text NOT NULL REFERENCES "user"(id), status text NOT NULL CHECK(status IN ('requested','confirmed','declined','cancelled','completed','no_show')), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX reservation_events_reservation_idx ON reservation_events(reservation_id,created_at);
