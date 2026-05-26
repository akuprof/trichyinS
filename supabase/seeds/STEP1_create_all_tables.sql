-- ============================================================
-- Trichy Insight — Initial Schema
-- Run via: supabase db push  OR paste into Supabase SQL Editor
-- ============================================================

-- ── Enums ────────────────────────────────────────────────────
create type public.app_role as enum ('admin', 'moderator', 'user');

-- ── news_posts ───────────────────────────────────────────────
create table if not exists public.news_posts (
  id                uuid primary key default gen_random_uuid(),
  title             text not null,
  slug              text not null unique,
  category          text not null,
  excerpt           text,
  content           text not null default '',
  cover_image_url   text,
  video_url         text,
  is_published      boolean not null default false,
  published_at      timestamptz,
  meta_title        text,
  meta_description  text,
  meta_keywords     text[],
  created_by        uuid references auth.users(id) on delete set null,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

alter table public.news_posts enable row level security;

create policy "Anyone can read published posts" on public.news_posts
  for select using (is_published = true);

create policy "Authenticated can manage posts" on public.news_posts
  for all using (auth.role() = 'authenticated');

-- ── page_view_events ─────────────────────────────────────────
create table if not exists public.page_view_events (
  id          bigserial primary key,
  path        text not null,
  post_id     uuid references public.news_posts(id) on delete cascade,
  referrer    text,
  user_agent  text,
  viewer_id   uuid references auth.users(id) on delete set null,
  viewed_at   timestamptz not null default now()
);

alter table public.page_view_events enable row level security;

create policy "Authenticated can insert views" on public.page_view_events
  for insert with check (true);

create policy "Authenticated can read views" on public.page_view_events
  for select using (auth.role() = 'authenticated');

-- ── channel_settings ─────────────────────────────────────────
create table if not exists public.channel_settings (
  id          int primary key default 1,
  settings    jsonb not null default '{}',
  updated_at  timestamptz not null default now()
);

alter table public.channel_settings enable row level security;

create policy "Authenticated can manage channel settings" on public.channel_settings
  for all using (auth.role() = 'authenticated');

-- ── social_publish_settings ──────────────────────────────────
create table if not exists public.social_publish_settings (
  id            uuid primary key default gen_random_uuid(),
  webhook_url   text not null,
  enabled       boolean not null default false,
  secret_token  text,
  created_by    uuid not null references auth.users(id),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

alter table public.social_publish_settings enable row level security;

create policy "Authenticated can manage social settings" on public.social_publish_settings
  for all using (auth.role() = 'authenticated');

-- ── user_roles ───────────────────────────────────────────────
create table if not exists public.user_roles (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  role        public.app_role not null,
  created_at  timestamptz not null default now(),
  unique (user_id, role)
);

alter table public.user_roles enable row level security;

create policy "Authenticated can read roles" on public.user_roles
  for select using (auth.role() = 'authenticated');

create policy "Admins can manage roles" on public.user_roles
  for all using (auth.role() = 'authenticated');

-- ── has_role function ────────────────────────────────────────
create or replace function public.has_role(_role public.app_role, _user_id uuid)
returns boolean
language sql stable
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = _user_id and role = _role
  )
$$;
-- ============================================================
-- Trichy Insight — Ads Table
-- Run via: supabase db push  OR paste into Supabase SQL Editor
-- ============================================================

create table if not exists public.ads (
  id                uuid        primary key default gen_random_uuid(),
  title             text        not null,
  slot              text        not null,
  -- slots: homepage_banner | homepage_mid | homepage_bottom
  --        article_top | article_bottom | sidebar
  type              text        not null default 'image',
  -- types: image | html
  client_name       text,
  image_url         text,
  link_url          text,
  html_code         text,
  is_active         boolean     not null default true,
  priority          int         not null default 0,
  start_date        timestamptz,
  end_date          timestamptz,
  impression_count  int         not null default 0,
  click_count       int         not null default 0,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

-- Index for fast slot lookups on the public site
create index if not exists ads_slot_active_idx
  on public.ads (slot, is_active, priority desc);

-- Row Level Security
alter table public.ads enable row level security;

create policy "Anyone can read active ads"
  on public.ads for select
  using (is_active = true);

create policy "Authenticated users can manage ads"
  on public.ads for all
  using (auth.role() = 'authenticated');
