import { Router, type Request, type Response } from "express";
import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const router = Router();

// ── Helpers ───────────────────────────────────────────────────────────────

function getServiceClient() {
  const url = process.env.VITE_SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.VITE_SUPABASE_ANON_SERVICE_SECRETE;
  if (!url || !key) throw new Error("Supabase env vars not set");
  return {
    client: createClient(url, key, { auth: { persistSession: false } }),
    hasServiceRole: !!process.env.SUPABASE_SERVICE_ROLE_KEY,
  };
}

const COLUMNS = [
  "id","title","slug","category","excerpt","content",
  "cover_image_url","video_url","is_published","published_at",
  "meta_title","meta_description","meta_keywords","created_at","updated_at",
];

function parseSqlRows(sql: string): string[] {
  const startIdx = sql.indexOf("\nVALUES\n") + "\nVALUES\n".length;
  const endIdx = sql.lastIndexOf("\nON CONFLICT (id) DO NOTHING;");
  const valuesBlock = sql.slice(startIdx, endIdx).trim();

  const rows: string[] = [];
  let depth = 0;
  let inSingleQuote = false;
  let rowStart: number | null = null;

  for (let i = 0; i < valuesBlock.length; i++) {
    const ch = valuesBlock[i];
    if (ch === "'" && valuesBlock[i - 1] !== "\\") inSingleQuote = !inSingleQuote;
    if (!inSingleQuote) {
      if (ch === "(") { if (depth === 0) rowStart = i; depth++; }
      else if (ch === ")") {
        depth--;
        if (depth === 0 && rowStart !== null) {
          rows.push(valuesBlock.slice(rowStart + 1, i));
          rowStart = null;
        }
      }
    }
  }
  return rows;
}

function parseTuple(inner: string): unknown[] {
  const values: unknown[] = [];
  let i = 0;
  const s = inner.trim();
  while (i < s.length) {
    while (i < s.length && /[\s,]/.test(s[i])) i++;
    if (i >= s.length) break;
    if (s.slice(i, i + 4).toUpperCase() === "NULL") { values.push(null); i += 4; continue; }
    if (s.slice(i, i + 4).toLowerCase() === "true") { values.push(true); i += 4; continue; }
    if (s.slice(i, i + 5).toLowerCase() === "false") { values.push(false); i += 5; continue; }
    if (s.slice(i, i + 6).toUpperCase() === "ARRAY[") {
      // Find matching closing bracket (handles nested arrays)
      let depth2 = 0;
      let end = i + 6;
      for (; end < s.length; end++) {
        if (s[end] === "[") depth2++;
        else if (s[end] === "]") { if (depth2 === 0) break; depth2--; }
      }
      const inner2 = s.slice(i + 6, end);
      const arr: string[] = [];
      let j = 0;
      while (j < inner2.length) {
        while (j < inner2.length && /[\s,]/.test(inner2[j])) j++;
        if (j >= inner2.length) break;
        if (inner2[j] === "'") {
          j++;
          let str = "";
          while (j < inner2.length) {
            if (inner2[j] === "'" && inner2[j + 1] === "'") { str += "'"; j += 2; }
            else if (inner2[j] === "'") { j++; break; }
            else str += inner2[j++];
          }
          arr.push(str);
        } else j++;
      }
      values.push(arr);
      i = end + 1;
      // Skip PostgreSQL type cast suffix e.g. ::text[], ::varchar
      if (s.slice(i, i + 2) === "::") {
        while (i < s.length && s[i] !== "," && s[i] !== ")") i++;
      }
      continue;
    }
    if (s[i] === "'") {
      i++;
      let str = "";
      while (i < s.length) {
        if (s[i] === "'" && s[i + 1] === "'") { str += "'"; i += 2; }
        else if (s[i] === "'") { i++; break; }
        else str += s[i++];
      }
      values.push(str);
      continue;
    }
    let raw = "";
    while (i < s.length && s[i] !== "," && s[i] !== ")") raw += s[i++];
    values.push(raw.trim() || null);
  }
  return values;
}

// ── Status endpoint ────────────────────────────────────────────────────────

router.get("/admin/migration/status", async (_req: Request, res: Response) => {
  try {
    const { client, hasServiceRole } = getServiceClient();
    const { count, error } = await client
      .from("news_posts")
      .select("*", { count: "exact", head: true });

    if (error) return res.status(500).json({ error: error.message });

    return res.json({
      articles_in_db: count ?? 0,
      articles_in_seed: 81,
      needs_import: (count ?? 0) < 81,
      has_service_role_key: hasServiceRole,
      ready: hasServiceRole,
    });
  } catch (err) {
    return res.status(500).json({ error: err instanceof Error ? err.message : "Unknown error" });
  }
});

// ── Run import endpoint ────────────────────────────────────────────────────

router.post("/admin/migration/run", async (_req: Request, res: Response) => {
  const hasServiceRole = !!process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!hasServiceRole) {
    return res.status(403).json({
      error: "SUPABASE_SERVICE_ROLE_KEY is required to bypass Row Level Security for bulk import. Add it in Replit Secrets and restart the API server.",
    });
  }

  try {
    const { client } = getServiceClient();

    // Parse seed SQL
    const seedPath = join(process.cwd(), "../../supabase/seeds/FINAL_DATA.sql");
    const sql = readFileSync(seedPath, "utf8");
    const rawRows = parseSqlRows(sql);

    const articles = rawRows.map((row) => {
      const vals = parseTuple(row);
      const obj: Record<string, unknown> = {};
      COLUMNS.forEach((col, ci) => (obj[col] = vals[ci] ?? null));
      return obj;
    });

    let inserted = 0;
    let skipped = 0;
    let failed = 0;
    const errors: string[] = [];
    const BATCH = 20;

    for (let b = 0; b < articles.length; b += BATCH) {
      const batch = articles.slice(b, b + BATCH);
      const { data, error } = await client
        .from("news_posts")
        .upsert(batch, { onConflict: "id", ignoreDuplicates: true })
        .select("id");

      if (error) {
        failed += batch.length;
        errors.push(`Batch ${Math.floor(b / BATCH) + 1}: ${error.message}`);
      } else {
        inserted += data?.length ?? 0;
        skipped += batch.length - (data?.length ?? 0);
      }
    }

    const { count: total } = await client
      .from("news_posts")
      .select("*", { count: "exact", head: true });

    return res.json({
      success: failed === 0,
      inserted,
      skipped,
      failed,
      total_in_db: total ?? 0,
      errors: errors.length > 0 ? errors : undefined,
    });
  } catch (err) {
    return res.status(500).json({ error: err instanceof Error ? err.message : "Unknown error" });
  }
});

export default router;
