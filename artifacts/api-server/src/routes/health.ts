import { Router, type IRouter } from "express";
import { createClient } from "@supabase/supabase-js";

const router: IRouter = Router();

router.get("/healthz", (_req, res) => {
  res.json({ status: "ok" });
});

router.get("/health/db", async (_req, res) => {
  const url = process.env.VITE_SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    process.env.VITE_SUPABASE_ANON_SERVICE_SECRETE;

  if (!url || !key) {
    return res.status(500).json({
      status: "error",
      db: false,
      reason: "Supabase env vars not set (VITE_SUPABASE_URL and key missing)",
      env: {
        url: !!url,
        service_role_key: !!process.env.SUPABASE_SERVICE_ROLE_KEY,
        publishable_key: !!process.env.VITE_SUPABASE_PUBLISHABLE_KEY,
        anon_secrete_key: !!process.env.VITE_SUPABASE_ANON_SERVICE_SECRETE,
      },
    });
  }

  try {
    const supabase = createClient(url, key, { auth: { persistSession: false } });
    const start = Date.now();
    const { count, error } = await supabase
      .from("news_posts")
      .select("*", { count: "exact", head: true });

    if (error) {
      return res.status(500).json({
        status: "error",
        db: false,
        reason: error.message,
        env: {
          url: true,
          key_source: process.env.SUPABASE_SERVICE_ROLE_KEY
            ? "service_role"
            : process.env.VITE_SUPABASE_PUBLISHABLE_KEY
            ? "publishable"
            : "anon_service_secrete",
        },
      });
    }

    return res.json({
      status: "ok",
      db: true,
      latency_ms: Date.now() - start,
      news_posts_count: count ?? 0,
      key_source: process.env.SUPABASE_SERVICE_ROLE_KEY
        ? "service_role"
        : process.env.VITE_SUPABASE_PUBLISHABLE_KEY
        ? "publishable"
        : "anon_service_secrete",
    });
  } catch (err) {
    return res.status(500).json({
      status: "error",
      db: false,
      reason: err instanceof Error ? err.message : "Unknown error",
    });
  }
});

export default router;
