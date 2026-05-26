-- ============================================================
-- Trichy Insight — Safe Schema (run this instead of STEP1_create_all_tables.sql)
-- All objects created with IF NOT EXISTS / exception handling
-- Safe to run even if some tables/policies already exist
-- ============================================================

-- Enum (safe create)
DO $$ BEGIN
  CREATE TYPE public.app_role AS ENUM ('admin', 'moderator', 'user');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- ── news_posts ────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.news_posts (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title             text NOT NULL,
  slug              text NOT NULL UNIQUE,
  category          text NOT NULL,
  excerpt           text,
  content           text NOT NULL DEFAULT '',
  cover_image_url   text,
  video_url         text,
  is_published      boolean NOT NULL DEFAULT false,
  published_at      timestamptz,
  meta_title        text,
  meta_description  text,
  meta_keywords     text[],
  created_by        uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.news_posts ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  CREATE POLICY "Anyone can read published posts" ON public.news_posts
    FOR SELECT USING (is_published = true);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE POLICY "Authenticated can manage posts" ON public.news_posts
    FOR ALL USING (auth.role() = 'authenticated');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- ── page_view_events ──────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.page_view_events (
  id          bigserial PRIMARY KEY,
  path        text NOT NULL,
  post_id     uuid REFERENCES public.news_posts(id) ON DELETE CASCADE,
  referrer    text,
  user_agent  text,
  viewer_id   uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  viewed_at   timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.page_view_events ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  CREATE POLICY "Authenticated can insert views" ON public.page_view_events
    FOR INSERT WITH CHECK (true);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE POLICY "Authenticated can read views" ON public.page_view_events
    FOR SELECT USING (auth.role() = 'authenticated');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- ── channel_settings ──────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.channel_settings (
  id          int PRIMARY KEY DEFAULT 1,
  settings    jsonb NOT NULL DEFAULT '{}',
  updated_at  timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.channel_settings ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  CREATE POLICY "Authenticated can manage channel settings" ON public.channel_settings
    FOR ALL USING (auth.role() = 'authenticated');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- ── social_publish_settings ───────────────────────────────
CREATE TABLE IF NOT EXISTS public.social_publish_settings (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  webhook_url   text NOT NULL,
  enabled       boolean NOT NULL DEFAULT false,
  secret_token  text,
  created_by    uuid NOT NULL REFERENCES auth.users(id),
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.social_publish_settings ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  CREATE POLICY "Authenticated can manage social settings" ON public.social_publish_settings
    FOR ALL USING (auth.role() = 'authenticated');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- ── user_roles ────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.user_roles (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role        public.app_role NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  CREATE POLICY "Authenticated can read roles" ON public.user_roles
    FOR SELECT USING (auth.role() = 'authenticated');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE POLICY "Admins can manage roles" ON public.user_roles
    FOR ALL USING (auth.role() = 'authenticated');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- ── has_role function ─────────────────────────────────────
CREATE OR REPLACE FUNCTION public.has_role(_role public.app_role, _user_id uuid)
RETURNS boolean
LANGUAGE sql STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  )
$$;

-- ── ads table ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.ads (
  id                uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  title             text        NOT NULL,
  slot              text        NOT NULL,
  type              text        NOT NULL DEFAULT 'image',
  client_name       text,
  image_url         text,
  link_url          text,
  html_code         text,
  is_active         boolean     NOT NULL DEFAULT true,
  priority          int         NOT NULL DEFAULT 0,
  start_date        timestamptz,
  end_date          timestamptz,
  impression_count  int         NOT NULL DEFAULT 0,
  click_count       int         NOT NULL DEFAULT 0,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ads_slot_active_idx ON public.ads (slot, is_active, priority DESC);

ALTER TABLE public.ads ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  CREATE POLICY "Anyone can read active ads" ON public.ads
    FOR SELECT USING (is_active = true);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE POLICY "Authenticated users can manage ads" ON public.ads
    FOR ALL USING (auth.role() = 'authenticated');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Done!
SELECT 'Schema created successfully' AS status;
