-- ============================================================
-- Trichy Insight — FINAL SCHEMA (safe to run on fresh project)
-- Based on official Lovable export + Replit additions
-- Run this FIRST before FINAL_DATA.sql
-- ============================================================

-- Extensions
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Enum (safe)
DO $$ BEGIN
  CREATE TYPE public.app_role AS ENUM ('admin', 'moderator', 'user');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- ── Tables ────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.ads (
  id               uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  slot             text        NOT NULL,
  title            text        NOT NULL,
  type             text        NOT NULL DEFAULT 'image',
  client_name      text,
  image_url        text,
  link_url         text,
  html_code        text,
  is_active        boolean     NOT NULL DEFAULT true,
  priority         integer     NOT NULL DEFAULT 0,
  start_date       timestamptz,
  end_date         timestamptz,
  impression_count integer     NOT NULL DEFAULT 0,
  click_count      integer     NOT NULL DEFAULT 0,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.news_posts (
  id               uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  title            text        NOT NULL,
  slug             text        NOT NULL UNIQUE,
  excerpt          text,
  content          text        NOT NULL DEFAULT '',
  category         text        NOT NULL,
  cover_image_url  text,
  video_url        text,
  meta_title       text,
  meta_description text,
  meta_keywords    text[]      DEFAULT '{}',
  is_published     boolean     NOT NULL DEFAULT false,
  published_at     timestamptz,
  created_by       uuid,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_news_posts_category   ON public.news_posts (category);
CREATE INDEX IF NOT EXISTS idx_news_posts_published  ON public.news_posts (is_published, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_news_posts_slug       ON public.news_posts (slug);

CREATE TABLE IF NOT EXISTS public.social_publish_settings (
  id           uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  webhook_url  text        NOT NULL,
  secret_token text,
  enabled      boolean     NOT NULL DEFAULT true,
  created_by   uuid        NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT social_publish_settings_webhook_not_empty
    CHECK (char_length(trim(webhook_url)) > 0)
);

CREATE TABLE IF NOT EXISTS public.page_view_events (
  id         bigint      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  path       text        NOT NULL,
  post_id    uuid        REFERENCES public.news_posts(id) ON DELETE SET NULL,
  viewer_id  uuid,
  referrer   text,
  user_agent text,
  viewed_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_page_view_events_viewed_at ON public.page_view_events (viewed_at DESC);
CREATE INDEX IF NOT EXISTS idx_page_view_events_post_id   ON public.page_view_events (post_id);

CREATE TABLE IF NOT EXISTS public.user_roles (
  id         uuid           PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid           NOT NULL,
  role       public.app_role NOT NULL,
  created_at timestamptz    NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);

-- Channel settings (Replit addition — stores social channel config as JSON)
CREATE TABLE IF NOT EXISTS public.channel_settings (
  id         integer     PRIMARY KEY DEFAULT 1,
  settings   jsonb       NOT NULL DEFAULT '{}',
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ── Functions ─────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.validate_news_post_media()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF COALESCE(NULLIF(BTRIM(NEW.cover_image_url), ''), NULLIF(BTRIM(NEW.video_url), '')) IS NULL THEN
    RAISE EXCEPTION 'Each news post must include either an image URL or a video URL.';
  END IF;
  RETURN NEW;
END;
$$;

-- First arg = user_id, second = role (matches Lovable convention)
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  );
$$;

-- ── Triggers ──────────────────────────────────────────────

DROP TRIGGER IF EXISTS update_news_posts_updated_at ON public.news_posts;
CREATE TRIGGER update_news_posts_updated_at
  BEFORE UPDATE ON public.news_posts
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_ads_updated_at ON public.ads;
CREATE TRIGGER update_ads_updated_at
  BEFORE UPDATE ON public.ads
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_social_publish_settings_updated_at ON public.social_publish_settings;
CREATE TRIGGER update_social_publish_settings_updated_at
  BEFORE UPDATE ON public.social_publish_settings
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Media validation trigger (runs on INSERT and UPDATE)
DROP TRIGGER IF EXISTS validate_news_post_media_trigger ON public.news_posts;
CREATE TRIGGER validate_news_post_media_trigger
  BEFORE INSERT OR UPDATE ON public.news_posts
  FOR EACH ROW EXECUTE FUNCTION public.validate_news_post_media();

-- ── RLS ───────────────────────────────────────────────────

ALTER TABLE public.ads                    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.news_posts             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.social_publish_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.page_view_events       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.channel_settings       ENABLE ROW LEVEL SECURITY;

-- ads
DROP POLICY IF EXISTS "Anyone can read active ads"          ON public.ads;
DROP POLICY IF EXISTS "Authenticated users can manage ads"  ON public.ads;
CREATE POLICY "Anyone can read active ads"
  ON public.ads FOR SELECT USING (is_active = true);
CREATE POLICY "Authenticated users can manage ads"
  ON public.ads FOR ALL TO authenticated USING (true);

-- news_posts
DROP POLICY IF EXISTS "Public can read published news" ON public.news_posts;
DROP POLICY IF EXISTS "Admins can read all news"       ON public.news_posts;
DROP POLICY IF EXISTS "Admins can insert news"         ON public.news_posts;
DROP POLICY IF EXISTS "Admins can update news"         ON public.news_posts;
DROP POLICY IF EXISTS "Admins can delete news"         ON public.news_posts;
CREATE POLICY "Public can read published news"
  ON public.news_posts FOR SELECT TO anon, authenticated USING (is_published = true);
CREATE POLICY "Admins can read all news"
  ON public.news_posts FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can insert news"
  ON public.news_posts FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can update news"
  ON public.news_posts FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can delete news"
  ON public.news_posts FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- social_publish_settings
DROP POLICY IF EXISTS "Admins can view social publish settings"   ON public.social_publish_settings;
DROP POLICY IF EXISTS "Admins can insert social publish settings" ON public.social_publish_settings;
DROP POLICY IF EXISTS "Admins can update social publish settings" ON public.social_publish_settings;
DROP POLICY IF EXISTS "Admins can delete social publish settings" ON public.social_publish_settings;
CREATE POLICY "Admins can view social publish settings"
  ON public.social_publish_settings FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can insert social publish settings"
  ON public.social_publish_settings FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can update social publish settings"
  ON public.social_publish_settings FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can delete social publish settings"
  ON public.social_publish_settings FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- page_view_events
DROP POLICY IF EXISTS "Public can insert constrained page views" ON public.page_view_events;
DROP POLICY IF EXISTS "Admins can view page views"               ON public.page_view_events;
CREATE POLICY "Public can insert constrained page views"
  ON public.page_view_events FOR INSERT TO anon, authenticated
  WITH CHECK (
    char_length(trim(path)) > 0
    AND char_length(path) <= 2048
    AND (viewer_id IS NULL OR viewer_id = auth.uid())
  );
CREATE POLICY "Admins can view page views"
  ON public.page_view_events FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- user_roles
DROP POLICY IF EXISTS "Users can view own roles"  ON public.user_roles;
DROP POLICY IF EXISTS "Admins can view all roles" ON public.user_roles;
DROP POLICY IF EXISTS "Admins can insert roles"   ON public.user_roles;
DROP POLICY IF EXISTS "Admins can update roles"   ON public.user_roles;
DROP POLICY IF EXISTS "Admins can delete roles"   ON public.user_roles;
CREATE POLICY "Users can view own roles"
  ON public.user_roles FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Admins can view all roles"
  ON public.user_roles FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can insert roles"
  ON public.user_roles FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can update roles"
  ON public.user_roles FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can delete roles"
  ON public.user_roles FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- channel_settings
DROP POLICY IF EXISTS "Authenticated can manage channel settings" ON public.channel_settings;
CREATE POLICY "Authenticated can manage channel settings"
  ON public.channel_settings FOR ALL TO authenticated USING (true);

-- ── Storage bucket for media uploads ─────────────────────
INSERT INTO storage.buckets (id, name, public)
VALUES ('news-media', 'news-media', true)
ON CONFLICT (id) DO NOTHING;

SELECT 'FINAL_SCHEMA created successfully ✓' AS status;
