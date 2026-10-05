-- ============================================================
-- Contactless QR Food Ordering & Kitchen Management - Schema
-- ============================================================

CREATE TYPE order_status AS ENUM (
  'placed', 'accepted', 'preparing', 'ready', 'served', 'cancelled'
);

CREATE TYPE item_status AS ENUM (
  'pending', 'preparing', 'ready', 'served', 'cancelled'
);

CREATE TYPE staff_role AS ENUM ('admin', 'kitchen', 'waiter');

-- ------------------------------------------------------------
CREATE TABLE restaurants (
  id            SERIAL PRIMARY KEY,
  name          VARCHAR(150) NOT NULL,
  address       TEXT,
  created_at    TIMESTAMP DEFAULT NOW()
);

-- ------------------------------------------------------------
CREATE TABLE tables (
  id              SERIAL PRIMARY KEY,
  restaurant_id   INTEGER REFERENCES restaurants(id) ON DELETE CASCADE,
  table_number    VARCHAR(20) NOT NULL,
  qr_token        VARCHAR(64) UNIQUE NOT NULL,  -- random token embedded in QR URL
  is_active       BOOLEAN DEFAULT TRUE,
  UNIQUE (restaurant_id, table_number)
);
-- ------------------------------------------------------------
-- Active customer session for a restaurant table
CREATE TABLE table_sessions (
  id             SERIAL PRIMARY KEY,
  table_id       INTEGER REFERENCES tables(id) ON DELETE CASCADE,
  session_token  UUID UNIQUE NOT NULL,
  status         VARCHAR(20) NOT NULL DEFAULT 'active',
  started_at     TIMESTAMP DEFAULT NOW(),
  ended_at       TIMESTAMP,

  CONSTRAINT table_session_status_check
    CHECK (status IN ('active', 'closed'))
);

-- Only one active session is allowed for each table
CREATE UNIQUE INDEX idx_one_active_session_per_table
ON table_sessions(table_id)
WHERE status = 'active';

CREATE INDEX idx_table_sessions_table
ON table_sessions(table_id);

CREATE INDEX idx_table_sessions_token
ON table_sessions(session_token);
-- ------------------------------------------------------------
CREATE TABLE menu_categories (
  id             SERIAL PRIMARY KEY,
  restaurant_id  INTEGER REFERENCES restaurants(id) ON DELETE CASCADE,
  name           VARCHAR(80) NOT NULL,
  display_order  INTEGER DEFAULT 0
);

CREATE TABLE menu_items (
  id             SERIAL PRIMARY KEY,
  restaurant_id  INTEGER REFERENCES restaurants(id) ON DELETE CASCADE,
  category_id    INTEGER REFERENCES menu_categories(id) ON DELETE SET NULL,
  name           VARCHAR(120) NOT NULL,
  description    TEXT,
  price          NUMERIC(10,2) NOT NULL,
  image_url      TEXT,
  is_available   BOOLEAN DEFAULT TRUE,      -- "86'd" toggle
  avg_prep_minutes INTEGER DEFAULT 10,       -- used for ETA estimates
  station        VARCHAR(50)                 -- e.g. 'grill', 'drinks', 'dessert'
);

-- ------------------------------------------------------------
CREATE TABLE staff (
  id             SERIAL PRIMARY KEY,
  restaurant_id  INTEGER REFERENCES restaurants(id) ON DELETE CASCADE,
  name           VARCHAR(100) NOT NULL,
  email          VARCHAR(150) UNIQUE NOT NULL,
  password_hash  VARCHAR(255) NOT NULL,
  role           staff_role NOT NULL DEFAULT 'kitchen',
  created_at     TIMESTAMP DEFAULT NOW()
);

-- ------------------------------------------------------------
CREATE TABLE orders (
  id             SERIAL PRIMARY KEY,
  restaurant_id  INTEGER REFERENCES restaurants(id) ON DELETE CASCADE,
  table_id       INTEGER REFERENCES tables(id),
  session_id INTEGER REFERENCES table_sessions(id)
  status         order_status NOT NULL DEFAULT 'placed',
  total_amount   NUMERIC(10,2) NOT NULL DEFAULT 0,
  special_notes  TEXT,
  created_at     TIMESTAMP DEFAULT NOW(),
  updated_at     TIMESTAMP DEFAULT NOW(),
  accepted_at    TIMESTAMP,
  ready_at       TIMESTAMP,
  served_at      TIMESTAMP
);

CREATE TABLE order_items (
  id             SERIAL PRIMARY KEY,
  order_id       INTEGER REFERENCES orders(id) ON DELETE CASCADE,
  menu_item_id   INTEGER REFERENCES menu_items(id),
  quantity       INTEGER NOT NULL DEFAULT 1,
  unit_price     NUMERIC(10,2) NOT NULL,       -- snapshot at order time
  notes          TEXT,                          -- "no onions", etc.
  item_status    item_status NOT NULL DEFAULT 'pending'
);

-- ------------------------------------------------------------
-- Indexes for the hot paths: kitchen dashboard queries + table lookups
CREATE INDEX idx_orders_restaurant_status ON orders(restaurant_id, status);
CREATE INDEX idx_order_items_order ON order_items(order_id);
CREATE INDEX idx_tables_qr_token ON tables(qr_token);

-- ------------------------------------------------------------
-- Trigger: keep orders.updated_at fresh on any change
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_orders_updated_at
BEFORE UPDATE ON orders
FOR EACH ROW EXECUTE FUNCTION set_updated_at();
