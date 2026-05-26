import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";

const STORAGE_KEY = "trichy_direct_channels";
const API_BASE = "/api";

export interface FacebookChannelConfig {
  enabled: boolean;
  pageId: string;
  accessToken: string;
}

export interface InstagramChannelConfig {
  enabled: boolean;
  igUserId: string;
  accessToken: string;
}

export interface WhatsAppChannelConfig {
  enabled: boolean;
  provider: "greenapi" | "wati" | "meta";
  instanceId: string;
  apiToken: string;
  groupId: string;
  phoneId: string;
  wabaToken: string;
  apiUrl: string;
}

export interface TwitterChannelConfig {
  enabled: boolean;
  apiKey: string;
  apiSecret: string;
  accessToken: string;
  accessTokenSecret: string;
  bearerToken: string;
}

export interface BlueskyChannelConfig {
  enabled: boolean;
  handle: string;
  appPassword: string;
}

export interface DirectChannelSettings {
  facebook: FacebookChannelConfig;
  instagram: InstagramChannelConfig;
  whatsapp: WhatsAppChannelConfig;
  twitter: TwitterChannelConfig;
  bluesky: BlueskyChannelConfig;
}

export const defaultDirectChannels = (): DirectChannelSettings => ({
  facebook: { enabled: false, pageId: "", accessToken: "" },
  instagram: { enabled: false, igUserId: "17841447727738548", accessToken: "" },
  whatsapp: {
    enabled: false,
    provider: "greenapi",
    instanceId: "",
    apiToken: "",
    groupId: "",
    phoneId: "",
    wabaToken: "",
    apiUrl: "",
  },
  twitter: { enabled: false, apiKey: "", apiSecret: "", accessToken: "", accessTokenSecret: "", bearerToken: "" },
  bluesky: { enabled: false, handle: "", appPassword: "" },
});

const mergeWithDefaults = (raw: Partial<DirectChannelSettings>): DirectChannelSettings => ({
  facebook: { ...defaultDirectChannels().facebook, ...raw.facebook },
  instagram: { ...defaultDirectChannels().instagram, ...raw.instagram },
  whatsapp: { ...defaultDirectChannels().whatsapp, ...raw.whatsapp },
  twitter: { ...defaultDirectChannels().twitter, ...raw.twitter },
  bluesky: { ...defaultDirectChannels().bluesky, ...raw.bluesky },
});

// ── Sync localStorage helpers (used as cache) ────────────────────
export const loadDirectChannels = (): DirectChannelSettings => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultDirectChannels();
    return mergeWithDefaults(JSON.parse(raw) as Partial<DirectChannelSettings>);
  } catch {
    return defaultDirectChannels();
  }
};

export const saveDirectChannels = (settings: DirectChannelSettings): void => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
};

// ── Supabase DB helpers (cross-device persistence) ───────────────
export const loadDirectChannelsDB = async (): Promise<DirectChannelSettings> => {
  try {
    const { data, error } = await supabase
      .from("channel_settings")
      .select("settings")
      .eq("id", 1)
      .single();

    if (error || !data?.settings) {
      return loadDirectChannels(); // fall back to localStorage
    }

    const parsed = data.settings as Partial<DirectChannelSettings>;
    const merged = mergeWithDefaults(parsed);
    saveDirectChannels(merged); // update local cache
    return merged;
  } catch {
    return loadDirectChannels();
  }
};

export const saveDirectChannelsToDB = async (settings: DirectChannelSettings): Promise<void> => {
  saveDirectChannels(settings); // always update local cache first
  const { error } = await supabase
    .from("channel_settings")
    .upsert(
      { id: 1, settings: settings as unknown as Json, updated_at: new Date().toISOString() },
      { onConflict: "id" }
    );
  if (error) {
    console.error("Failed to save channel settings to DB:", error);
    throw new Error(error.message);
  }
};

// ── Publish ──────────────────────────────────────────────────────
export const publishToDirectChannels = async (postId: string): Promise<{
  facebook: { success: boolean; error?: string } | null;
  instagram: { success: boolean; error?: string } | null;
  whatsapp: { success: boolean; error?: string } | null;
  twitter: { success: boolean; error?: string } | null;
  bluesky: { success: boolean; error?: string } | null;
}> => {
  // Always load from DB first (with localStorage fallback) so the most
  // recent saved settings are used — not stale in-memory cache from localStorage.
  const channels = await loadDirectChannelsDB();

  const hasAny =
    channels.facebook.enabled ||
    channels.instagram.enabled ||
    channels.whatsapp.enabled ||
    channels.twitter.enabled ||
    channels.bluesky.enabled;

  if (!hasAny) {
    console.info("[publish] No channels enabled — skipping social publish");
    return { facebook: null, instagram: null, whatsapp: null, twitter: null, bluesky: null };
  }

  const { data: post, error: postError } = await supabase
    .from("news_posts")
    .select("id, title, slug, category, excerpt, cover_image_url, video_url, published_at")
    .eq("id", postId)
    .single();

  if (postError || !post) {
    const err = { success: false, error: "Post not found" };
    return { facebook: err, instagram: err, whatsapp: err, twitter: err, bluesky: err };
  }

  const siteUrl = window.location.origin + import.meta.env.BASE_URL;

  const body = {
    article: post,
    siteUrl,
    ...(channels.facebook.enabled ? { facebook: channels.facebook } : {}),
    ...(channels.instagram.enabled ? { instagram: channels.instagram } : {}),
    ...(channels.whatsapp.enabled ? { whatsapp: channels.whatsapp } : {}),
    ...(channels.twitter.enabled ? { twitter: channels.twitter } : {}),
    ...(channels.bluesky.enabled ? { bluesky: channels.bluesky } : {}),
  };

  const res = await fetch(`${API_BASE}/social/publish`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const err = { success: false, error: `Server error ${res.status}` };
    return { facebook: err, instagram: err, whatsapp: err, twitter: err, bluesky: err };
  }

  const result = await res.json() as {
    results: {
      facebook?: { success: boolean; error?: string } | null;
      instagram?: { success: boolean; error?: string } | null;
      whatsapp?: { success: boolean; error?: string } | null;
      twitter?: { success: boolean; error?: string } | null;
      bluesky?: { success: boolean; error?: string } | null;
    };
  };

  return {
    facebook: result.results.facebook ?? null,
    instagram: result.results.instagram ?? null,
    whatsapp: result.results.whatsapp ?? null,
    twitter: result.results.twitter ?? null,
    bluesky: result.results.bluesky ?? null,
  };
};

export const testChannel = async (
  channel: "facebook" | "instagram" | "whatsapp" | "twitter" | "bluesky",
  config: DirectChannelSettings
): Promise<{ success: boolean; error?: string }> => {
  const res = await fetch(`${API_BASE}/social/test/${channel}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      siteUrl: window.location.origin,
      facebook: config.facebook,
      instagram: config.instagram,
      whatsapp: config.whatsapp,
      twitter: config.twitter,
      bluesky: config.bluesky,
    }),
  });

  const json = await res.json() as { success: boolean; error?: string };
  return json;
};
