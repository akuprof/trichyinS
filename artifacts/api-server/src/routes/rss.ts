import { Router } from "express";
import { createClient } from "@supabase/supabase-js";

const router = Router();

const supabase = createClient(
  process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || "",
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_ANON_SERVICE_SECRETE || process.env.SUPABASE_ANON_KEY || ""
);

const escapeXml = (str: string) =>
  str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

router.get("/rss.xml", async (_req, res) => {
  const siteUrl = "https://trichyinsight.online";

  const { data: posts } = await supabase
    .from("news_posts")
    .select("id, title, slug, excerpt, category, cover_image_url, published_at, created_at")
    .eq("is_published", true)
    .order("published_at", { ascending: false })
    .limit(50);

  const items = (posts ?? []).map((p) => {
    const url = `${siteUrl}/news/${p.slug}`;
    const pubDate = new Date(p.published_at ?? p.created_at).toUTCString();
    const image = p.cover_image_url
      ? `<enclosure url="${escapeXml(p.cover_image_url)}" type="image/jpeg" length="0"/>`
      : "";
    return `
    <item>
      <title>${escapeXml(p.title)}</title>
      <link>${escapeXml(url)}</link>
      <guid isPermaLink="true">${escapeXml(url)}</guid>
      <description>${escapeXml(p.excerpt ?? p.title)}</description>
      <category>${escapeXml(p.category)}</category>
      <pubDate>${pubDate}</pubDate>
      ${image}
    </item>`;
  }).join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:media="http://search.yahoo.com/mrss/">
  <channel>
    <title>Trichy Insight — திருச்சி செய்திகள்</title>
    <link>${siteUrl}</link>
    <description>திருச்சிராப்பள்ளி மாவட்டத்தின் முக்கிய செய்திகள் | Trichy latest news in Tamil</description>
    <language>ta</language>
    <atom:link href="${siteUrl}/api/rss.xml" rel="self" type="application/rss+xml"/>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
    <ttl>30</ttl>
    ${items}
  </channel>
</rss>`;

  res.setHeader("Content-Type", "application/rss+xml; charset=utf-8");
  res.setHeader("Cache-Control", "public, max-age=300");
  return res.send(xml);
});

export default router;
