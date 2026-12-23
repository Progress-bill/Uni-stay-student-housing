-- Off-Campus Student Housing Portal — Neon Postgres Schema

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  password TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'agent')),
  area TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'removed')),
  suspended_until TIMESTAMPTZ,
  suspension_reason TEXT,
  suspended_at TIMESTAMPTZ,
  removed_at TIMESTAMPTZ,
  session_version INTEGER NOT NULL DEFAULT 0,
  session_token TEXT,
  session_expires_at BIGINT,
  last_login_at TIMESTAMPTZ,
  credentials_updated_at TIMESTAMPTZ,
  previous_phones JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_session_token ON users(session_token) WHERE session_token IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_users_role_status ON users(role, status);

CREATE TABLE IF NOT EXISTS listings (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  rent_amount NUMERIC NOT NULL,
  electricity_per_unit NUMERIC NOT NULL DEFAULT 8.0,
  price_group TEXT NOT NULL DEFAULT 'standard',
  status TEXT NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'occupied', 'reserved')),
  is_booked BOOLEAN NOT NULL DEFAULT FALSE,
  landlord_at_pg BOOLEAN NOT NULL DEFAULT FALSE,
  landlord_name TEXT NOT NULL DEFAULT '',
  landlord_phone TEXT NOT NULL DEFAULT '',
  electricity_backup BOOLEAN NOT NULL DEFAULT FALSE,
  ac_room BOOLEAN NOT NULL DEFAULT FALSE,
  water_geyser BOOLEAN NOT NULL DEFAULT FALSE,
  latitude DOUBLE PRECISION NOT NULL DEFAULT 28.5355,
  longitude DOUBLE PRECISION NOT NULL DEFAULT 77.2090,
  address TEXT NOT NULL DEFAULT 'Near Student University Hub',
  custom_categories JSONB NOT NULL DEFAULT '[]'::jsonb,
  agent_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  agent_name TEXT NOT NULL DEFAULT '',
  agent_phone TEXT NOT NULL DEFAULT '',
  status_updated_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_listings_status_created ON listings(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_listings_agent_id ON listings(agent_id);

CREATE TABLE IF NOT EXISTS listing_media (
  id BIGSERIAL PRIMARY KEY,
  listing_id TEXT NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  media_kind TEXT NOT NULL CHECK (media_kind IN ('video', 'image')),
  section TEXT NOT NULL CHECK (section IN ('sleeping', 'kitchen', 'washing', 'cover')),
  url TEXT NOT NULL,
  public_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (listing_id, media_kind, section)
);

CREATE INDEX IF NOT EXISTS idx_listing_media_listing_id ON listing_media(listing_id);

CREATE TABLE IF NOT EXISTS agent_applications (
  id TEXT PRIMARY KEY,
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  area TEXT NOT NULL DEFAULT 'City Student Hub',
  experience TEXT NOT NULL DEFAULT '',
  password TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_agent_applications_status_created ON agent_applications(status, created_at DESC);

CREATE TABLE IF NOT EXISTS delete_requests (
  id TEXT PRIMARY KEY,
  listing_id TEXT NOT NULL,
  listing_title TEXT NOT NULL DEFAULT '',
  listing_rent NUMERIC,
  listing_address TEXT NOT NULL DEFAULT '',
  listing_image TEXT NOT NULL DEFAULT '',
  agent_id TEXT,
  agent_name TEXT NOT NULL DEFAULT '',
  agent_phone TEXT NOT NULL DEFAULT '',
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_delete_requests_status_listing ON delete_requests(status, listing_id);

CREATE TABLE IF NOT EXISTS credential_alerts (
  id TEXT PRIMARY KEY,
  agent_id TEXT,
  agent_name TEXT NOT NULL DEFAULT 'House Agent',
  previous_phone TEXT NOT NULL DEFAULT '',
  new_phone TEXT NOT NULL DEFAULT '',
  changed_phone BOOLEAN NOT NULL DEFAULT FALSE,
  changed_password BOOLEAN NOT NULL DEFAULT FALSE,
  flagged_for_old_account_deletion BOOLEAN NOT NULL DEFAULT TRUE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'cleaned', 'dismissed')),
  removed_records_count INTEGER NOT NULL DEFAULT 0,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_credential_alerts_status_created ON credential_alerts(status, created_at DESC);

CREATE TABLE IF NOT EXISTS support_tickets (
  id TEXT PRIMARY KEY,
  category TEXT NOT NULL CHECK (category IN ('dispute', 'parent', 'frro', 'general')),
  sender_name TEXT NOT NULL,
  contact_phone TEXT NOT NULL,
  pg_room_name TEXT NOT NULL DEFAULT '',
  landlord_name TEXT NOT NULL DEFAULT '',
  landlord_phone TEXT NOT NULL DEFAULT '',
  listing_id TEXT REFERENCES listings(id) ON DELETE SET NULL,
  details TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved', 'dismissed')),
  admin_notes TEXT NOT NULL DEFAULT '',
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_support_tickets_status_created ON support_tickets(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_support_tickets_category ON support_tickets(category);
CREATE INDEX IF NOT EXISTS idx_support_tickets_landlord ON support_tickets(LOWER(landlord_name));
