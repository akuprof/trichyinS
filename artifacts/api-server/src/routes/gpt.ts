import { Router, type Request, type Response, type NextFunction } from "express";
import { createClient } from "@supabase/supabase-js";

const router = Router();

const getSupabase = () => {
  const url = process.env.VITE_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const anonKey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_ANON_SERVICE_SECRETE;
  const key = serviceKey || anonKey;
  if (!url || !key) throw new Error("Supabase env vars not set");
  return createClient(url, key, {
    auth: { persistSession: false },
  });
};

const requireApiKey = (req: Request, res: Response, next: NextFunction): void => {
  const apiKey = process.env.GPT_API_KEY;
  if (!apiKey) {
    res.status(500).json({ error: "GPT_API_KEY not configured on server" });
    return;
  }
  const authHeader = req.headers["authorization"] ?? "";
  const provided = String(authHeader).replace(/^Bearer\s+/i, "").trim();
  if (provided !== apiKey) {
    res.status(401).json({ error: "Unauthorized — invalid API key" });
    return;
  }
  next();
};

function makeSlug(title: string): string {
  const ascii = title
    .toLowerCase()
    .replace(/[^\x00-\x7F]/g, "")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 60);
  const suffix = Date.now().toString(36);
  return ascii.length >= 4 ? `${ascii}-${suffix}` : `article-${suffix}`;
}

router.post("/gpt/articles", requireApiKey, async (req: Request, res: Response) => {
  try {
    const {
      title,
      content,
      category,
      excerpt,
      cover_image_url,
      video_url,
      meta_title,
      meta_description,
      meta_keywords,
      is_published,
      slug: providedSlug,
    } = req.body as {
      title: string;
      content: string;
      category: string;
      excerpt?: string;
      cover_image_url?: string;
      video_url?: string;
      meta_title?: string;
      meta_description?: string;
      meta_keywords?: string[];
      is_published?: boolean;
      slug?: string;
    };

    if (!title || !content || !category) {
      return res.status(400).json({ error: "title, content, and category are required" });
    }

    const supabase = getSupabase();
    const slug = providedSlug?.trim() || makeSlug(title);
    const publish = is_published ?? false;

    const { data, error } = await supabase
      .from("news_posts")
      .insert({
        title,
        content,
        category,
        slug,
        excerpt: excerpt ?? null,
        cover_image_url: cover_image_url ?? null,
        video_url: video_url ?? null,
        meta_title: meta_title ?? null,
        meta_description: meta_description ?? null,
        meta_keywords: meta_keywords ?? null,
        is_published: publish,
        published_at: publish ? new Date().toISOString() : null,
      })
      .select("id, title, slug, category, is_published, created_at")
      .single();

    if (error) {
      console.error("[gpt/articles] insert error:", error);
      return res.status(500).json({ error: error.message });
    }

    return res.status(201).json({
      success: true,
      article: data,
      admin_url: `${process.env.SITE_URL ?? ""}/admin`,
    });
  } catch (err) {
    return res.status(500).json({ error: err instanceof Error ? err.message : "Internal error" });
  }
});

router.get("/gpt/articles", requireApiKey, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabase();
    const limit = Math.min(20, parseInt(String(req.query.limit ?? "10"), 10));

    const { data, error } = await supabase
      .from("news_posts")
      .select("id, title, slug, category, excerpt, is_published, published_at, created_at")
      .order("created_at", { ascending: false })
      .limit(limit);

    if (error) return res.status(500).json({ error: error.message });
    return res.json({ articles: data ?? [], count: data?.length ?? 0 });
  } catch (err) {
    return res.status(500).json({ error: err instanceof Error ? err.message : "Internal error" });
  }
});

router.put("/gpt/articles/:id", requireApiKey, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const updates = req.body as {
      title?: string;
      content?: string;
      category?: string;
      excerpt?: string;
      cover_image_url?: string;
      video_url?: string;
      meta_title?: string;
      meta_description?: string;
      is_published?: boolean;
    };

    const supabase = getSupabase();

    const payload: Record<string, unknown> = { ...updates, updated_at: new Date().toISOString() };
    if (updates.is_published === true) {
      payload["published_at"] = new Date().toISOString();
    }

    const { data, error } = await supabase
      .from("news_posts")
      .update(payload)
      .eq("id", id)
      .select("id, title, slug, category, is_published, updated_at")
      .single();

    if (error) return res.status(500).json({ error: error.message });
    return res.json({ success: true, article: data });
  } catch (err) {
    return res.status(500).json({ error: err instanceof Error ? err.message : "Internal error" });
  }
});

// ── Auto social + sitemap helpers ─────────────────────────────────────────

interface ChannelSettings {
  facebook?: { accessToken?: string; pageId?: string; enabled?: boolean };
  instagram?: { accessToken?: string; igUserId?: string; enabled?: boolean };
  twitter?: { enabled?: boolean };
  whatsapp?: { enabled?: boolean };
  bluesky?: { enabled?: boolean };
}

async function loadChannelSettings(): Promise<ChannelSettings> {
  try {
    const supabase = getSupabase();
    const { data } = await supabase
      .from("channel_settings")
      .select("settings")
      .eq("id", 1)
      .single();
    return (data?.settings as ChannelSettings) ?? {};
  } catch {
    return {};
  }
}

async function autoPostFacebook(article: {
  title: string; slug: string; excerpt: string | null; cover_image_url?: string | null;
}): Promise<void> {
  const cs = await loadChannelSettings();

  // DB settings take priority; fall back to env vars
  const token = cs.facebook?.accessToken || process.env.Facebook_Page_Access_Token;
  const pageId = cs.facebook?.pageId || process.env.Facebook_page_Id;
  const enabled = cs.facebook?.enabled ?? true;

  if (!enabled || !token || !pageId) return;

  const siteUrl = (process.env.SITE_URL ?? "https://trichyinsight.online").replace(/\/$/, "");
  const articleUrl = `${siteUrl}/news/${article.slug}`;
  const caption = [
    `📰 ${article.title}`,
    article.excerpt ? `\n${article.excerpt}` : "",
    `\n🔗 ${articleUrl}`,
    `\n\n— Trichy Insight`,
  ].filter(Boolean).join("");

  try {
    const endpoint = article.cover_image_url
      ? `https://graph.facebook.com/v21.0/${pageId}/photos`
      : `https://graph.facebook.com/v21.0/${pageId}/feed`;
    const body = article.cover_image_url
      ? { url: article.cover_image_url, caption, access_token: token }
      : { message: caption, link: articleUrl, access_token: token };

    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
    });
    const json = await res.json() as { id?: string; error?: { message: string } };
    if (!res.ok || json.error) {
      console.warn("[gpt/full-publish] FB auto-post failed:", json.error?.message ?? `HTTP ${res.status}`);
    } else {
      console.log("[gpt/full-publish] FB auto-post ok, id:", json.id);
    }
  } catch (e) {
    console.warn("[gpt/full-publish] FB auto-post error:", e instanceof Error ? e.message : e);
  }
}

async function autoPostInstagram(article: {
  title: string; slug: string; excerpt: string | null; cover_image_url?: string | null;
}): Promise<void> {
  const cs = await loadChannelSettings();
  const token = cs.instagram?.accessToken;
  const igUserId = cs.instagram?.igUserId;
  const enabled = cs.instagram?.enabled ?? false;

  if (!enabled || !token || !igUserId || !article.cover_image_url) return;

  const siteUrl = (process.env.SITE_URL ?? "https://trichyinsight.online").replace(/\/$/, "");
  const articleUrl = `${siteUrl}/news/${article.slug}`;
  const caption = [
    `📰 ${article.title}`,
    article.excerpt ? `\n${article.excerpt}` : "",
    `\n\n🔗 ${articleUrl}`,
    `\n\n#TrichyInsight #Trichy #TamilNews #திருச்சி`,
  ].filter(Boolean).join("");

  const base = token.startsWith("IGAA")
    ? "https://graph.instagram.com/v22.0"
    : "https://graph.facebook.com/v21.0";

  try {
    const containerRes = await fetch(`${base}/${igUserId}/media`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ image_url: article.cover_image_url, caption, access_token: token }),
      signal: AbortSignal.timeout(20000),
    });
    const container = await containerRes.json() as { id?: string; error?: { message: string } };
    if (!containerRes.ok || !container.id) {
      console.warn("[gpt/full-publish] IG container failed:", container.error?.message);
      return;
    }

    // Poll for FINISHED (up to 20s)
    for (let i = 0; i < 10; i++) {
      await new Promise((r) => setTimeout(r, 2000));
      const st = await fetch(`${base}/${container.id}?fields=status_code&access_token=${token}`);
      const stData = await st.json() as { status_code?: string };
      if (stData.status_code === "FINISHED") break;
      if (stData.status_code === "ERROR") { console.warn("[gpt/full-publish] IG media error"); return; }
    }

    const publishRes = await fetch(`${base}/${igUserId}/media_publish`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ creation_id: container.id, access_token: token }),
      signal: AbortSignal.timeout(10000),
    });
    const published = await publishRes.json() as { id?: string; error?: { message: string } };
    if (!publishRes.ok || published.error) {
      console.warn("[gpt/full-publish] IG publish failed:", published.error?.message);
    } else {
      console.log("[gpt/full-publish] IG auto-post ok, id:", published.id);
    }
  } catch (e) {
    console.warn("[gpt/full-publish] IG auto-post error:", e instanceof Error ? e.message : e);
  }
}

async function pingGoogleNews(slug: string): Promise<void> {
  const siteUrl = (process.env.SITE_URL ?? "https://trichyinsight.online").replace(/\/$/, "");
  const sitemapUrl = encodeURIComponent(`${siteUrl}/sitemap.xml`);
  try {
    const r = await fetch(`https://www.google.com/ping?sitemap=${sitemapUrl}`, {
      signal: AbortSignal.timeout(8000),
    });
    console.log(`[gpt/full-publish] Google News sitemap ping: ${r.status} for slug=${slug}`);
  } catch (e) {
    console.warn("[gpt/full-publish] Google sitemap ping failed:", e instanceof Error ? e.message : e);
  }
}

// ── /api/gpt/full-publish ─────────────────────────────────────────────────
router.post("/gpt/full-publish", requireApiKey, async (req: Request, res: Response) => {
  try {
    const {
      title,
      content,
      summary,
      category,
      image_prompt,
      reel_script,
      cover_image_url,
    } = req.body as {
      title?: string;
      content?: string;
      summary?: string;
      category?: string;
      image_prompt?: string;
      reel_script?: string;
      cover_image_url?: string;
    };

    if (!title || !content || !category) {
      return res.status(400).json({ error: "title, content, and category are required" });
    }

    const supabase = getSupabase();
    const slug = makeSlug(title);

    const { data, error } = await supabase
      .from("news_posts")
      .insert({
        title,
        content,
        category,
        slug,
        excerpt: summary ?? null,
        cover_image_url: cover_image_url || "/placeholder.svg",
        meta_description: image_prompt ? `[image_prompt] ${image_prompt}` : null,
        is_published: true,
        published_at: new Date().toISOString(),
      })
      .select("id, title, slug, category, is_published, created_at")
      .single();

    if (error) {
      console.error("[gpt/full-publish] insert error:", error);
      return res.status(500).json({ error: error.message });
    }

    // Log reel script
    if (reel_script) {
      console.log(`[gpt/full-publish] reel_script for article ${data.id}:`, reel_script.slice(0, 100));
    }

    // Load channel settings to report which channels will fire
    const cs = await loadChannelSettings();
    const fbEnabled = !!(
      (cs.facebook?.enabled ?? true) &&
      (cs.facebook?.accessToken || process.env.Facebook_Page_Access_Token) &&
      (cs.facebook?.pageId || process.env.Facebook_page_Id)
    );
    const igEnabled = !!(cs.instagram?.enabled && cs.instagram?.accessToken && cs.instagram?.igUserId);

    // Respond immediately, then fire social + Google News async
    res.status(201).json({
      success: true,
      articleId: data.id,
      slug: data.slug,
      admin_url: `${process.env.SITE_URL ?? ""}/admin`,
      auto_social: {
        facebook: fbEnabled,
        instagram: igEnabled,
        google_news_ping: true,
      },
    });

    // Fire-and-forget (non-blocking)
    void autoPostFacebook({
      title,
      slug: data.slug,
      excerpt: summary ?? null,
      cover_image_url: cover_image_url ?? null,
    });
    void autoPostInstagram({
      title,
      slug: data.slug,
      excerpt: summary ?? null,
      cover_image_url: cover_image_url ?? null,
    });
    void pingGoogleNews(data.slug);

    return;
  } catch (err) {
    return res.status(500).json({ error: err instanceof Error ? err.message : "Internal error" });
  }
});

export default router;
