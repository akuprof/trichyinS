import { supabase } from "@/integrations/supabase/client";

export interface SiteSettings {
  obsStreamKey: string;
}

const LS_KEY = "trichy_site_settings";

export const defaultSiteSettings = (): SiteSettings => ({ obsStreamKey: "trichy" });

export const loadSiteSettingsLocal = (): SiteSettings => {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return defaultSiteSettings();
    const parsed = JSON.parse(raw) as Record<string, string>;
    return {
      obsStreamKey: parsed.obsStreamKey ?? parsed.youtubeLiveUrl ?? "trichy",
    };
  } catch {
    return defaultSiteSettings();
  }
};

export const saveSiteSettingsLocal = (s: SiteSettings): void => {
  localStorage.setItem(LS_KEY, JSON.stringify(s));
};

export const loadSiteSettingsDB = async (): Promise<SiteSettings> => {
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data } = await (supabase as any)
      .from("site_settings")
      .select("youtube_live_url")
      .eq("id", 1)
      .maybeSingle();

    if (data) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const raw = (data as any).youtube_live_url ?? "";
      const s: SiteSettings = { obsStreamKey: raw || "trichy" };
      saveSiteSettingsLocal(s);
      return s;
    }
  } catch {
    // table may not exist yet — fall back to localStorage
  }
  return loadSiteSettingsLocal();
};

export const saveSiteSettingsToDB = async (s: SiteSettings): Promise<void> => {
  saveSiteSettingsLocal(s);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error } = await (supabase as any)
    .from("site_settings")
    .upsert(
      { id: 1, youtube_live_url: s.obsStreamKey, updated_at: new Date().toISOString() },
      { onConflict: "id" }
    );
  if (error) throw new Error(error.message as string);
};
