import { useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";

interface MigrationStatus {
  articles_in_db: number;
  articles_in_seed: number;
  needs_import: boolean;
  has_service_role_key: boolean;
  ready: boolean;
}

interface RunResult {
  success: boolean;
  inserted: number;
  skipped: number;
  failed: number;
  total_in_db: number;
  errors?: string[];
}

export default function AdminMigrationPanel() {
  const [status, setStatus] = useState<MigrationStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<RunResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchStatus = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const r = await fetch("/api/admin/migration/status");
      const data = await r.json() as MigrationStatus & { error?: string };
      if (data.error) throw new Error(data.error);
      setStatus(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to check status");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void fetchStatus(); }, [fetchStatus]);

  const runImport = async () => {
    setRunning(true);
    setResult(null);
    setError(null);
    try {
      const r = await fetch("/api/admin/migration/run", { method: "POST" });
      const data = await r.json() as RunResult & { error?: string };
      if (data.error) throw new Error(data.error);
      setResult(data);
      void fetchStatus();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Import failed");
    } finally {
      setRunning(false);
    }
  };

  const articleCount = status?.articles_in_db ?? 0;
  const seedCount = status?.articles_in_seed ?? 81;
  const pct = Math.min(100, Math.round((articleCount / seedCount) * 100));
  const done = articleCount >= seedCount;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold">Lovable → Replit Migration</h2>
        <p className="text-muted-foreground text-sm mt-1">
          Import your 81 articles from the original Lovable project into this Supabase database.
        </p>
      </div>

      {/* Status cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Database</CardTitle>
          </CardHeader>
          <CardContent>
            <Badge variant={status ? "default" : "secondary"}>
              {loading ? "Checking..." : status ? "Connected ✓" : "Unknown"}
            </Badge>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Articles Imported</CardTitle>
          </CardHeader>
          <CardContent>
            <span className="text-2xl font-bold">{articleCount}</span>
            <span className="text-muted-foreground"> / {seedCount}</span>
            <Progress value={pct} className="mt-2 h-2" />
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Service Role Key</CardTitle>
          </CardHeader>
          <CardContent>
            {status?.has_service_role_key ? (
              <Badge>Set ✓ — Ready to import</Badge>
            ) : (
              <Badge variant="destructive">Not set — required for import</Badge>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Main action */}
      {!done ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {status?.has_service_role_key ? "Run Import" : "Setup Required"}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {!status?.has_service_role_key ? (
              <>
                <p className="text-sm text-muted-foreground">
                  To bulk-import articles, the server needs your Supabase <strong>service role key</strong> to bypass Row Level Security.
                </p>
                <div className="space-y-3 text-sm">
                  <div className="flex gap-3">
                    <span className="flex-shrink-0 w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold">1</span>
                    <div>Go to your <strong>Supabase dashboard</strong> → Project Settings → API → copy the <code className="bg-muted px-1 rounded">service_role</code> key (secret)</div>
                  </div>
                  <div className="flex gap-3">
                    <span className="flex-shrink-0 w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold">2</span>
                    <div>In Replit, open <strong>Secrets</strong> → add <code className="bg-muted px-1 rounded">SUPABASE_SERVICE_ROLE_KEY</code> with that value</div>
                  </div>
                  <div className="flex gap-3">
                    <span className="flex-shrink-0 w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold">3</span>
                    <div>Restart the API Server workflow, then come back here and click <strong>Run Import</strong></div>
                  </div>
                </div>
              </>
            ) : (
              <>
                <p className="text-sm text-muted-foreground">
                  Ready to import {seedCount - articleCount} article(s) from the seed file. Already-existing articles will be skipped safely.
                </p>
                <Button onClick={() => void runImport()} disabled={running} size="lg">
                  {running ? "Importing..." : `Import ${seedCount - articleCount} Articles`}
                </Button>
              </>
            )}
          </CardContent>
        </Card>
      ) : (
        <Card className="border-green-500/40 bg-green-500/5">
          <CardContent className="pt-4">
            <p className="text-green-600 font-semibold text-lg">✅ Migration complete — all {seedCount} articles are in the database!</p>
            <p className="text-sm text-muted-foreground mt-1">Your site is fully migrated from Lovable.</p>
          </CardContent>
        </Card>
      )}

      {/* Result */}
      {result && (
        <Card className={result.success ? "border-green-500/40 bg-green-500/5" : "border-red-500/40 bg-red-500/5"}>
          <CardHeader>
            <CardTitle className="text-base">{result.success ? "✅ Import Successful" : "⚠️ Import Completed with Errors"}</CardTitle>
          </CardHeader>
          <CardContent className="text-sm space-y-1">
            <p>Inserted: <strong>{result.inserted}</strong></p>
            <p>Skipped (already existed): <strong>{result.skipped}</strong></p>
            <p>Failed: <strong>{result.failed}</strong></p>
            <p>Total articles in DB now: <strong>{result.total_in_db}</strong></p>
            {result.errors && result.errors.length > 0 && (
              <div className="mt-2 p-2 bg-red-500/10 rounded text-xs">
                {result.errors.map((e, i) => <p key={i}>{e}</p>)}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Error */}
      {error && (
        <Card className="border-red-500/40 bg-red-500/5">
          <CardContent className="pt-4 text-sm text-red-600">
            ❌ {error}
          </CardContent>
        </Card>
      )}

      {/* Manual SQL option */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Alternative: Manual SQL Import</CardTitle>
        </CardHeader>
        <CardContent className="text-sm space-y-2 text-muted-foreground">
          <p>You can also import directly via the Supabase SQL Editor:</p>
          <ol className="list-decimal list-inside space-y-1">
            <li>Go to Supabase → SQL Editor</li>
            <li>Open the file <code className="bg-muted px-1 rounded">supabase/seeds/IMPORT_READY.sql</code> in this project</li>
            <li>Copy its contents and paste into the SQL Editor</li>
            <li>Click Run — the 81 articles will be imported with <code className="bg-muted px-1 rounded">ON CONFLICT DO NOTHING</code></li>
          </ol>
          <p className="mt-2">
            <Button variant="outline" size="sm" onClick={fetchStatus} disabled={loading}>
              {loading ? "Refreshing..." : "Refresh Status"}
            </Button>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
