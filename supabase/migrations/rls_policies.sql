-- ============================================================
--  Trichy Insight — RLS Policies Migration
--  Run this in Supabase Dashboard → SQL Editor
-- ============================================================

-- 1. app_role enum (used by has_role function)
DO $$ BEGIN
  CREATE TYPE public.app_role AS ENUM ('admin', 'editor', 'viewer');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- 2. has_role helper function
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id
      AND role::text = _role::text
  );
$$;

-- ============================================================
--  Enable RLS on all tables
-- ============================================================
ALTER TABLE public.news_posts              ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.channel_settings        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles              ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.custom_gpt_tokens       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.page_view_events        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.social_publish_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ads                     ENABLE ROW LEVEL SECURITY;

-- ============================================================
--  Drop existing policies (clean slate)
-- ============================================================

-- ads
DROP POLICY IF EXISTS "Anyone can read active ads"            ON public.ads;
DROP POLICY IF EXISTS "Authenticated users can manage ads"   ON public.ads;

-- channel_settings
DROP POLICY IF EXISTS "Authenticated can manage channel settings" ON public.channel_settings;

-- custom_gpt_tokens
DROP POLICY IF EXISTS "Admins can view custom gpt tokens"    ON public.custom_gpt_tokens;
DROP POLICY IF EXISTS "Admins can insert custom gpt tokens"  ON public.custom_gpt_tokens;
DROP POLICY IF EXISTS "Admins can update custom gpt tokens"  ON public.custom_gpt_tokens;
DROP POLICY IF EXISTS "Admins can delete custom gpt tokens"  ON public.custom_gpt_tokens;

-- news_posts
DROP POLICY IF EXISTS "Admins can read all news"                           ON public.news_posts;
DROP POLICY IF EXISTS "Public can read published news"                     ON public.news_posts;
DROP POLICY IF EXISTS "Authenticated can read published news"              ON public.news_posts;
DROP POLICY IF EXISTS "Anon can read published news"                       ON public.news_posts;
DROP POLICY IF EXISTS "Admins can insert news"                             ON public.news_posts;
DROP POLICY IF EXISTS "Admins can update news"                             ON public.news_posts;
DROP POLICY IF EXISTS "Admins can delete news"                             ON public.news_posts;

-- page_view_events
DROP POLICY IF EXISTS "Admins can view page views"                         ON public.page_view_events;
DROP POLICY IF EXISTS "Public can insert constrained page views"           ON public.page_view_events;
DROP POLICY IF EXISTS "Authenticated can insert constrained page views"    ON public.page_view_events;
DROP POLICY IF EXISTS "Anon can insert constrained page views"             ON public.page_view_events;

-- social_publish_settings
DROP POLICY IF EXISTS "Admins can view social publish settings"     ON public.social_publish_settings;
DROP POLICY IF EXISTS "Admins can insert social publish settings"   ON public.social_publish_settings;
DROP POLICY IF EXISTS "Admins can update social publish settings"   ON public.social_publish_settings;
DROP POLICY IF EXISTS "Admins can delete social publish settings"   ON public.social_publish_settings;

-- user_roles
DROP POLICY IF EXISTS "Admins can view all roles"    ON public.user_roles;
DROP POLICY IF EXISTS "Users can view own roles"     ON public.user_roles;
DROP POLICY IF EXISTS "Admins can insert roles"      ON public.user_roles;
DROP POLICY IF EXISTS "Admins can update roles"      ON public.user_roles;
DROP POLICY IF EXISTS "Admins can delete roles"      ON public.user_roles;

-- storage
DROP POLICY IF EXISTS "Admins can upload news media"   ON storage.objects;
DROP POLICY IF EXISTS "Admins can update news media"   ON storage.objects;
DROP POLICY IF EXISTS "Admins can delete news media"   ON storage.objects;
DROP POLICY IF EXISTS "Public can view news media"     ON storage.objects;

-- ============================================================
--  ads
-- ============================================================
CREATE POLICY "Anyone can read active ads"
  ON public.ads FOR SELECT TO public
  USING (is_active = true);

CREATE POLICY "Authenticated users can manage ads"
  ON public.ads FOR ALL TO public
  USING (auth.role() = 'authenticated');

-- ============================================================
--  channel_settings
-- ============================================================
CREATE POLICY "Authenticated can manage channel settings"
  ON public.channel_settings FOR ALL TO authenticated
  USING (true)
  WITH CHECK (true);

-- ============================================================
--  custom_gpt_tokens
-- ============================================================
CREATE POLICY "Admins can view custom gpt tokens"
  ON public.custom_gpt_tokens FOR SELECT TO authenticated
  USING (has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can insert custom gpt tokens"
  ON public.custom_gpt_tokens FOR INSERT TO authenticated
  WITH CHECK (has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update custom gpt tokens"
  ON public.custom_gpt_tokens FOR UPDATE TO authenticated
  USING (has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete custom gpt tokens"
  ON public.custom_gpt_tokens FOR DELETE TO authenticated
  USING (has_role(auth.uid(), 'admin'));

-- ============================================================
--  news_posts
-- ============================================================
CREATE POLICY "Admins can read all news"
  ON public.news_posts FOR SELECT TO authenticated
  USING (has_role(auth.uid(), 'admin'));

CREATE POLICY "Authenticated can read published news"
  ON public.news_posts FOR SELECT TO authenticated
  USING (is_published = true);

CREATE POLICY "Admins can insert news"
  ON public.news_posts FOR INSERT TO authenticated
  WITH CHECK (has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update news"
  ON public.news_posts FOR UPDATE TO authenticated
  USING (has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete news"
  ON public.news_posts FOR DELETE TO authenticated
  USING (has_role(auth.uid(), 'admin'));

CREATE POLICY "Anon can read published news"
  ON public.news_posts FOR SELECT TO anon
  USING (is_published = true);

-- ============================================================
--  page_view_events
-- ============================================================
CREATE POLICY "Admins can view page views"
  ON public.page_view_events FOR SELECT TO authenticated
  USING (has_role(auth.uid(), 'admin'));

CREATE POLICY "Authenticated can insert constrained page views"
  ON public.page_view_events FOR INSERT TO authenticated
  WITH CHECK (
    char_length(trim(both from path)) > 0
    AND char_length(path) <= 2048
    AND (viewer_id IS NULL OR viewer_id = auth.uid())
  );

CREATE POLICY "Anon can insert constrained page views"
  ON public.page_view_events FOR INSERT TO anon
  WITH CHECK (
    char_length(trim(both from path)) > 0
    AND char_length(path) <= 2048
    AND (viewer_id IS NULL OR viewer_id = auth.uid())
  );

-- ============================================================
--  social_publish_settings
-- ============================================================
CREATE POLICY "Admins can view social publish settings"
  ON public.social_publish_settings FOR SELECT TO authenticated
  USING (has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can insert social publish settings"
  ON public.social_publish_settings FOR INSERT TO authenticated
  WITH CHECK (has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update social publish settings"
  ON public.social_publish_settings FOR UPDATE TO authenticated
  USING (has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete social publish settings"
  ON public.social_publish_settings FOR DELETE TO authenticated
  USING (has_role(auth.uid(), 'admin'));

-- ============================================================
--  user_roles
-- ============================================================
CREATE POLICY "Admins can view all roles"
  ON public.user_roles FOR SELECT TO authenticated
  USING (has_role(auth.uid(), 'admin'));

CREATE POLICY "Users can view own roles"
  ON public.user_roles FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Admins can insert roles"
  ON public.user_roles FOR INSERT TO authenticated
  WITH CHECK (has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update roles"
  ON public.user_roles FOR UPDATE TO authenticated
  USING (has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete roles"
  ON public.user_roles FOR DELETE TO authenticated
  USING (has_role(auth.uid(), 'admin'));

-- ============================================================
--  storage.objects (news-media bucket)
-- ============================================================
CREATE POLICY "Admins can upload news media"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'news-media'
    AND has_role(auth.uid(), 'admin')
  );

CREATE POLICY "Admins can update news media"
  ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'news-media'
    AND has_role(auth.uid(), 'admin')
  );

CREATE POLICY "Admins can delete news media"
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'news-media'
    AND has_role(auth.uid(), 'admin')
  );

CREATE POLICY "Public can view news media"
  ON storage.objects FOR SELECT TO public
  USING (bucket_id = 'news-media');
