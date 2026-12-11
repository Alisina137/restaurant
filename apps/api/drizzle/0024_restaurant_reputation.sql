CREATE TABLE restaurant_reviews (
 id text PRIMARY KEY, tenant_id text NOT NULL REFERENCES tenants(id), customer_id text NOT NULL REFERENCES customer_identities(user_id),
 rating integer NOT NULL CHECK (rating BETWEEN 1 AND 5), comment text NOT NULL CHECK (char_length(comment)<=1000),
 status text NOT NULL DEFAULT 'published' CHECK (status IN ('published','hidden','withdrawn')),
 version integer NOT NULL DEFAULT 1 CHECK (version>0), created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(tenant_id,customer_id)
);
CREATE INDEX restaurant_reviews_public_idx ON restaurant_reviews(tenant_id,status,updated_at,id);
CREATE TABLE restaurant_favorites (
 customer_id text NOT NULL REFERENCES customer_identities(user_id), tenant_id text NOT NULL REFERENCES tenants(id),
 created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(customer_id,tenant_id)
);
CREATE INDEX restaurant_favorites_customer_idx ON restaurant_favorites(customer_id,created_at,tenant_id);
CREATE TABLE restaurant_review_reports (
 id text PRIMARY KEY, review_id text NOT NULL REFERENCES restaurant_reviews(id), reporter_id text NOT NULL REFERENCES customer_identities(user_id),
 reason text NOT NULL CHECK (char_length(reason) BETWEEN 1 AND 400), created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(review_id,reporter_id)
);
CREATE INDEX restaurant_review_reports_review_idx ON restaurant_review_reports(review_id,created_at);
