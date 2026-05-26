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
