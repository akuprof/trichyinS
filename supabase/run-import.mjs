/**
 * Trichy Insight — Lovable → Replit Article Importer
 *
 * Run with: node supabase/run-import.mjs
 * Requires: SUPABASE_SERVICE_ROLE_KEY + VITE_SUPABASE_URL in environment
 *
 * Uses the service-role key to bypass Row Level Security and bulk-import
 * the 81 articles from the old Lovable project.
 */

import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const __dir = dirname(fileURLToPath(import.meta.url));

// ── Config ─────────────────────────────────────────────────────────────────

const SUPABASE_URL = process.env.VITE_SUPABASE_URL;
const SERVICE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.VITE_SUPABASE_ANON_SERVICE_SECRETE;

if (!SUPABASE_URL || !SERVICE_KEY) {
  console.error("❌ Missing env vars:");
  if (!SUPABASE_URL) console.error("   VITE_SUPABASE_URL is not set");
  if (!SERVICE_KEY)
    console.error(
      "   SUPABASE_SERVICE_ROLE_KEY is not set (required to bypass RLS)"
    );
  process.exit(1);
}

const usingServiceRole = !!process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!usingServiceRole) {
  console.warn(
    "⚠️  SUPABASE_SERVICE_ROLE_KEY not found — falling back to anon key."
  );
  console.warn(
    "   Inserts may fail due to Row Level Security. Add the service role key for best results.\n"
  );
}

const supabase = createClient(SUPABASE_URL, SERVICE_KEY, {
  auth: { persistSession: false },
});

// ── Parse the seed SQL ──────────────────────────────────────────────────────

/**
 * Very simple extractor — relies on the known structure of FINAL_DATA.sql:
 *   INSERT INTO public.news_posts (...) VALUES
 *     (...),
 *     (...),
 *     ...
 *   ON CONFLICT (id) DO NOTHING;
 *
 * Instead of full SQL parsing, we read each row via the SQL text and extract
 * fields using Supabase's own client (which handles encoding).
 */

function parseSqlRows(sql) {
  // Strip header/footer lines around the INSERT VALUES block
  const startIdx = sql.indexOf("\nVALUES\n") + "\nVALUES\n".length;
  const endIdx = sql.lastIndexOf("\nON CONFLICT (id) DO NOTHING;");
  const valuesBlock = sql.slice(startIdx, endIdx).trim();

  // Split by top-level row boundaries.
  // Each row starts with '  (' — we split carefully to handle nested parens and
  // newlines inside string literals.
  const rows = [];
  let depth = 0;
  let inSingleQuote = false;
  let rowStart = null;

  for (let i = 0; i < valuesBlock.length; i++) {
    const ch = valuesBlock[i];

    if (ch === "'" && valuesBlock[i - 1] !== "\\") {
      inSingleQuote = !inSingleQuote;
    }

    if (!inSingleQuote) {
      if (ch === "(") {
        if (depth === 0) rowStart = i;
        depth++;
      } else if (ch === ")") {
        depth--;
        if (depth === 0 && rowStart !== null) {
          rows.push(valuesBlock.slice(rowStart + 1, i)); // inner content
          rowStart = null;
        }
      }
    }
  }

  return rows;
}

/**
 * Parse a SQL tuple inner string into an array of JS values.
 * Handles: UUID strings, text strings (with escaped ''), NULL, booleans,
 *           timestamps, ARRAY[...] literals.
 */
function parseTuple(inner) {
  const values = [];
  let i = 0;
  const s = inner.trim();

  while (i < s.length) {
    // Skip leading whitespace and commas
    while (i < s.length && /[\s,]/.test(s[i])) i++;
    if (i >= s.length) break;

    // NULL
    if (s.slice(i, i + 4).toUpperCase() === "NULL") {
      values.push(null);
      i += 4;
      continue;
    }

    // Boolean
    if (s.slice(i, i + 4).toLowerCase() === "true") {
      values.push(true);
      i += 4;
      continue;
    }
    if (s.slice(i, i + 5).toLowerCase() === "false") {
      values.push(false);
      i += 5;
      continue;
    }

    // ARRAY[...] literal → parse inner quoted strings
    if (s.slice(i, i + 6).toUpperCase() === "ARRAY[") {
      const end = s.indexOf("]", i);
      const inner2 = s.slice(i + 6, end);
      const arr = [];
      let j = 0;
      while (j < inner2.length) {
        while (j < inner2.length && /[\s,]/.test(inner2[j])) j++;
        if (j >= inner2.length) break;
        if (inner2[j] === "'") {
          j++;
          let str = "";
          while (j < inner2.length) {
            if (inner2[j] === "'" && inner2[j + 1] === "'") {
              str += "'";
              j += 2;
            } else if (inner2[j] === "'") {
              j++;
              break;
            } else {
              str += inner2[j++];
            }
          }
          arr.push(str);
        } else {
          j++;
        }
      }
      values.push(arr);
      i = end + 1;
      continue;
    }

    // Quoted string
    if (s[i] === "'") {
      i++;
      let str = "";
      while (i < s.length) {
        if (s[i] === "'" && s[i + 1] === "'") {
          str += "'";
          i += 2;
        } else if (s[i] === "'") {
          i++;
          break;
        } else {
          str += s[i++];
        }
      }
      values.push(str);
      continue;
    }

    // Fallback: read until comma (numbers, etc.)
    let raw = "";
    while (i < s.length && s[i] !== "," && s[i] !== ")") raw += s[i++];
    values.push(raw.trim() || null);
  }

  return values;
}

// ── Main ───────────────────────────────────────────────────────────────────

const COLUMNS = [
  "id",
  "title",
  "slug",
  "category",
  "excerpt",
  "content",
  "cover_image_url",
  "video_url",
  "is_published",
  "published_at",
  "meta_title",
  "meta_description",
  "meta_keywords",
  "created_at",
  "updated_at",
];

async function main() {
  console.log("🔍 Trichy Insight — Article Importer");
  console.log("━".repeat(48));

  // Check current count
  const { count: before } = await supabase
    .from("news_posts")
    .select("*", { count: "exact", head: true });
  console.log(`📊 Current articles in DB: ${before ?? 0}`);

  if ((before ?? 0) >= 81) {
    console.log("✅ 81+ articles already present — nothing to import.");
    return;
  }

  // Parse SQL
  console.log("\n📄 Parsing seed SQL...");
  const sqlPath = join(__dir, "seeds", "FINAL_DATA.sql");
  const sql = readFileSync(sqlPath, "utf8");
  const rawRows = parseSqlRows(sql);
  console.log(`   Found ${rawRows.length} row(s) in SQL file`);

  const articles = rawRows.map((row, idx) => {
    const vals = parseTuple(row);
    if (vals.length !== COLUMNS.length) {
      console.warn(
        `   ⚠️  Row ${idx + 1}: expected ${COLUMNS.length} values, got ${vals.length}`
      );
    }
    const obj = {};
    COLUMNS.forEach((col, ci) => (obj[col] = vals[ci] ?? null));
    return obj;
  });

  // Insert in batches of 20
  const BATCH = 20;
  let inserted = 0;
  let skipped = 0;
  let failed = 0;

  console.log(`\n⬆️  Inserting ${articles.length} articles in batches of ${BATCH}...`);

  for (let b = 0; b < articles.length; b += BATCH) {
    const batch = articles.slice(b, b + BATCH);
    const { data, error } = await supabase
      .from("news_posts")
      .upsert(batch, { onConflict: "id", ignoreDuplicates: true })
      .select("id");

    if (error) {
      console.error(`   ❌ Batch ${Math.floor(b / BATCH) + 1} error:`, error.message);
      failed += batch.length;
    } else {
      const count = data?.length ?? 0;
      inserted += count;
      skipped += batch.length - count;
      console.log(
        `   ✓ Batch ${Math.floor(b / BATCH) + 1}: ${count} inserted, ${batch.length - count} skipped (already existed)`
      );
    }
  }

  // Final count
  const { count: after } = await supabase
    .from("news_posts")
    .select("*", { count: "exact", head: true });

  console.log("\n━".repeat(48));
  console.log(`✅ Import complete!`);
  console.log(`   Inserted : ${inserted}`);
  console.log(`   Skipped  : ${skipped}`);
  console.log(`   Failed   : ${failed}`);
  console.log(`   Total in DB now: ${after ?? "?"}`);

  if (failed > 0) {
    console.log(
      "\n⚠️  Some inserts failed — check you are using SUPABASE_SERVICE_ROLE_KEY,"
    );
    console.log(
      "   not the anon key. RLS blocks anon-key inserts for news_posts."
    );
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
