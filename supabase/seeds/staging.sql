-- ============================================================
-- Trichy Insight — Staging Seed Data
-- Applied automatically when using: supabase db reset (local)
-- or: supabase db seed --remote (staging remote)
-- ============================================================

-- Sample ads for testing all slots
insert into public.ads (title, slot, type, client_name, image_url, link_url, is_active, priority)
values
  (
    'Sample Homepage Banner',
    'homepage_banner',
    'image',
    'Test Advertiser',
    'https://via.placeholder.com/970x90/cc0000/ffffff?text=TRICHY+INSIGHT+AD+970x90',
    'https://trichyinsight.online',
    true,
    10
  ),
  (
    'Sample Homepage Mid Banner',
    'homepage_mid',
    'image',
    'Test Advertiser',
    'https://via.placeholder.com/728x90/1a1a1a/ffffff?text=HOMEPAGE+MID+AD+728x90',
    'https://trichyinsight.online',
    true,
    10
  ),
  (
    'Sample Article Top Banner',
    'article_top',
    'image',
    'Test Advertiser',
    'https://via.placeholder.com/728x90/cc0000/ffffff?text=ARTICLE+TOP+AD+728x90',
    'https://trichyinsight.online',
    true,
    10
  ),
  (
    'Sample Article Bottom Banner',
    'article_bottom',
    'image',
    'Test Advertiser',
    'https://via.placeholder.com/728x90/333333/ffffff?text=ARTICLE+BOTTOM+AD+728x90',
    'https://trichyinsight.online',
    true,
    10
  ),
  (
    'Sample Sidebar Ad',
    'sidebar',
    'image',
    'Test Advertiser',
    'https://via.placeholder.com/300x250/cc0000/ffffff?text=SIDEBAR+AD+300x250',
    'https://trichyinsight.online',
    true,
    10
  )
on conflict do nothing;
