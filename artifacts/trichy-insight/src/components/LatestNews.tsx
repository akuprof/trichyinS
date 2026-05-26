import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Clock, ChevronRight } from "lucide-react";
import AdBanner from "./AdBanner";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

type NewsPost = Tables<"news_posts"> & { video_url?: string | null };

const PAGE_SIZE = 30;

const formatTimeAgoTa = (dateString: string) => {
  const publishedDate = new Date(dateString);
  const diffMs = Date.now() - publishedDate.getTime();
  const minute = 60 * 1000;
  const hour = 60 * minute;
  const day = 24 * hour;
  if (diffMs < hour) {
    const mins = Math.max(1, Math.floor(diffMs / minute));
    return `${mins} நிமிடம் முன்பு`;
  }
  if (diffMs < day) {
    const hours = Math.floor(diffMs / hour);
    return `${hours} மணி முன்பு`;
  }
  const days = Math.floor(diffMs / day);
  return `${days} நாள் முன்பு`;
};

const LatestNews = () => {
  const { toast } = useToast();
  const [posts, setPosts] = useState<NewsPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);

  const fetchPublishedPosts = async ({ offset, append }: { offset: number; append: boolean }) => {
    const { data, error } = await supabase
      .from("news_posts")
      .select("*")
      .eq("is_published", true)
      .order("published_at", { ascending: false, nullsFirst: false })
      .range(offset, offset + PAGE_SIZE - 1);

    if (error) {
      toast({ title: "செய்திகள் ஏற்ற முடியவில்லை", description: error.message, variant: "destructive" });
      return;
    }

    const nextPosts = (data as NewsPost[]) || [];
    setPosts((prev) => (append ? [...prev, ...nextPosts] : nextPosts));
    setHasMore(nextPosts.length === PAGE_SIZE);
  };

  useEffect(() => {
    const load = async () => {
      await fetchPublishedPosts({ offset: 0, append: false });
      setLoading(false);
    };
    void load();
  }, [toast]);

  const handleLoadMore = async () => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    await fetchPublishedPosts({ offset: posts.length, append: true });
    setLoadingMore(false);
  };

  const items = useMemo(
    () =>
      posts.map((post) => ({
        id: post.id,
        category: post.category,
        title: post.title,
        excerpt: post.excerpt || "",
        time: formatTimeAgoTa(post.published_at || post.created_at),
        imageUrl: post.cover_image_url || undefined,
        videoUrl: (post as NewsPost).video_url || undefined,
        link: `/news/${post.slug}`,
      })),
    [posts],
  );

  // Layout splits
  const hero = items[0];
  const secondaryHero = items.slice(1, 3);   // 2 medium cards below main hero
  const mainFeed = items.slice(3, 15);        // 12 more in left feed
  const sidebar = items.slice(0, 10);         // top 10 in sidebar (latest)
  const remaining = items.slice(15);          // rest after load

  if (loading) {
    return (
      <section className="container py-10">
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-6">
          <div className="space-y-4">
            <div className="h-80 bg-muted animate-pulse rounded" />
            <div className="grid grid-cols-2 gap-4">
              <div className="h-48 bg-muted animate-pulse rounded" />
              <div className="h-48 bg-muted animate-pulse rounded" />
            </div>
          </div>
          <div className="space-y-3">
            {[...Array(8)].map((_, i) => (
              <div key={i} className="h-16 bg-muted animate-pulse rounded" />
            ))}
          </div>
        </div>
      </section>
    );
  }

  if (items.length === 0) {
    return (
      <section className="container py-10">
        <div className="border border-border bg-card p-6 text-sm text-muted-foreground">
          வெளியிடப்பட்ட செய்திகள் இன்னும் இல்லை.
        </div>
      </section>
    );
  }

  return (
    <section id="latest" className="container py-10 space-y-8">

      {/* Section header */}
      <div className="flex items-center gap-3">
        <div className="h-8 w-1 bg-primary" />
        <h2 className="font-heading text-3xl uppercase">சமீபத்திய செய்திகள்</h2>
      </div>

      {/* ══ MAIN LAYOUT: Left feed + Right sidebar ══ */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-6 items-start">

        {/* ── LEFT: Main feed ── */}
        <div className="space-y-6">

          {/* HERO story */}
          {hero && (
            <Link to={hero.link} className="group block">
              <article className="border border-border bg-card hover:border-primary/50 transition-all overflow-hidden">
                {hero.imageUrl ? (
                  <div className="overflow-hidden">
                    <img
                      src={hero.imageUrl}
                      alt={hero.title}
                      className="w-full h-72 sm:h-96 object-cover group-hover:scale-[1.02] transition-transform duration-500"
                      loading="eager"
                    />
                  </div>
                ) : (
                  <div className="w-full h-72 bg-muted flex items-center justify-center">
                    <span className="text-xs text-muted-foreground">படம் இல்லை</span>
                  </div>
                )}
                <div className="p-4 sm:p-6">
                  <Badge className="text-[10px] px-2 py-0.5 mb-3 font-heading uppercase bg-primary text-primary-foreground">
                    {hero.category}
                  </Badge>
                  <h2 className="font-heading text-xl sm:text-2xl uppercase leading-snug group-hover:text-primary transition-colors">
                    {hero.title}
                  </h2>
                  {hero.excerpt && (
                    <p className="text-muted-foreground text-sm mt-2 line-clamp-2 leading-relaxed">
                      {hero.excerpt}
                    </p>
                  )}
                  <span className="text-xs text-muted-foreground flex items-center gap-1 mt-3">
                    <Clock className="h-3 w-3" /> {hero.time}
                  </span>
                </div>
              </article>
            </Link>
          )}

          {/* 2 secondary hero cards */}
          {secondaryHero.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {secondaryHero.map((item) => (
                <Link key={item.id} to={item.link} className="group block">
                  <article className="border border-border bg-card hover:border-primary/50 transition-all overflow-hidden h-full">
                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        className="w-full h-44 object-cover group-hover:scale-[1.02] transition-transform duration-300"
                        loading="lazy"
                      />
                    ) : (
                      <div className="w-full h-44 bg-muted flex items-center justify-center">
                        <span className="text-xs text-muted-foreground">படம் இல்லை</span>
                      </div>
                    )}
                    <div className="p-3">
                      <Badge variant="outline" className="text-[10px] px-1.5 py-0 mb-2 font-heading uppercase">
                        {item.category.slice(0, 20)}
                      </Badge>
                      <h3 className="font-heading text-sm sm:text-base uppercase leading-snug group-hover:text-primary transition-colors line-clamp-3">
                        {item.title}
                      </h3>
                      <span className="text-xs text-muted-foreground flex items-center gap-1 mt-2">
                        <Clock className="h-3 w-3" /> {item.time}
                      </span>
                    </div>
                  </article>
                </Link>
              ))}
            </div>
          )}

          {/* Ad between sections */}
          <AdBanner slot="homepage_mid" className="w-full rounded overflow-hidden border border-border" />

          {/* Main feed grid — 2 columns */}
          {mainFeed.length > 0 && (
            <div>
              <div className="flex items-center gap-3 mb-4 border-b border-border pb-2">
                <div className="h-5 w-0.5 bg-primary" />
                <h3 className="font-heading text-sm uppercase tracking-wider">மேலும் செய்திகள்</h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {mainFeed.map((item) => (
                  <Link key={item.id} to={item.link} className="group flex gap-3 border border-border bg-card hover:border-primary/40 transition-all p-3">
                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        className="w-24 h-20 object-cover shrink-0"
                        loading="lazy"
                      />
                    ) : (
                      <div className="w-24 h-20 bg-muted shrink-0 flex items-center justify-center">
                        <span className="text-[10px] text-muted-foreground">படம்</span>
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <span className="text-[10px] text-primary font-heading uppercase truncate block">
                        {item.category.split("/")[0].trim()}
                      </span>
                      <h4 className="font-heading text-xs sm:text-sm uppercase leading-snug line-clamp-3 group-hover:text-primary transition-colors mt-0.5">
                        {item.title}
                      </h4>
                      <span className="text-[10px] text-muted-foreground flex items-center gap-1 mt-1.5">
                        <Clock className="h-2.5 w-2.5" /> {item.time}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Remaining as full-width compact list */}
          {remaining.length > 0 && (
            <div className="border border-border bg-card">
              <h3 className="px-4 py-2.5 border-b border-border font-heading text-xs uppercase tracking-wider text-primary bg-muted/40">
                அனைத்து செய்திகள்
              </h3>
              <div className="divide-y divide-border">
                {remaining.map((item) => (
                  <Link
                    key={item.id}
                    to={item.link}
                    className="flex items-center gap-3 px-4 py-2.5 hover:bg-muted/30 transition-colors group"
                  >
                    {item.imageUrl && (
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        className="w-14 h-10 object-cover shrink-0 hidden sm:block"
                        loading="lazy"
                      />
                    )}
                    <span className="text-xs text-primary font-heading uppercase shrink-0 w-20 truncate hidden md:block">
                      {item.category.split("/")[0].trim()}
                    </span>
                    <span className="text-sm font-medium flex-1 line-clamp-1 group-hover:text-primary transition-colors">
                      {item.title}
                    </span>
                    <span className="text-xs text-muted-foreground shrink-0 flex items-center gap-1 whitespace-nowrap">
                      <Clock className="h-3 w-3" /> {item.time}
                    </span>
                    <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/50 shrink-0 hidden sm:block" />
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Load more */}
          {hasMore && (
            <div className="flex justify-center">
              <Button
                variant="outline"
                onClick={() => void handleLoadMore()}
                disabled={loadingMore}
                className="px-8"
              >
                {loadingMore ? "ஏற்றுகிறது..." : "மேலும் செய்திகள் →"}
              </Button>
            </div>
          )}
        </div>

        {/* ── RIGHT: Sticky sidebar ── */}
        <aside className="hidden lg:block">
          <div className="sticky top-4 space-y-5">

            {/* Latest news sidebar */}
            <div className="border border-border bg-card">
              <h3 className="px-4 py-3 border-b-2 border-primary font-heading text-xs uppercase tracking-wider bg-primary text-primary-foreground">
                இன்றைய செய்திகள்
              </h3>
              <div className="divide-y divide-border">
                {sidebar.map((item, idx) => (
                  <Link
                    key={item.id}
                    to={item.link}
                    className="flex gap-2.5 p-3 hover:bg-muted/40 transition-colors group"
                  >
                    <span className="font-heading text-xl text-primary/20 font-bold leading-none shrink-0 w-6 text-right">
                      {idx + 1}
                    </span>
                    <div className="flex-1 min-w-0">
                      <span className="text-[10px] text-primary font-heading uppercase block truncate">
                        {item.category.split("/")[0].trim()}
                      </span>
                      <p className="text-xs font-semibold leading-snug line-clamp-3 group-hover:text-primary transition-colors mt-0.5">
                        {item.title}
                      </p>
                      <span className="text-[10px] text-muted-foreground flex items-center gap-1 mt-1">
                        <Clock className="h-2.5 w-2.5" /> {item.time}
                      </span>
                    </div>
                    {item.imageUrl && (
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        className="w-16 h-12 object-cover shrink-0"
                        loading="lazy"
                      />
                    )}
                  </Link>
                ))}
              </div>
            </div>

            {/* Sidebar ad */}
            <AdBanner slot="sidebar_top" className="w-full rounded overflow-hidden border border-border" />
          </div>
        </aside>
      </div>
    </section>
  );
};

export default LatestNews;
