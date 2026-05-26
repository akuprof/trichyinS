import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Clock, ChevronRight } from "lucide-react";
import NewsCard from "./NewsCard";
import AdBanner from "./AdBanner";
import strayDogs from "@/assets/stray-dogs-uraiyur.png";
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
    const loadInitialPosts = async () => {
      await fetchPublishedPosts({ offset: 0, append: false });
      setLoading(false);
    };
    void loadInitialPosts();
  }, [toast]);

  const handleLoadMore = async () => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    await fetchPublishedPosts({ offset: posts.length, append: true });
    setLoadingMore(false);
  };

  const mappedItems = useMemo(
    () =>
      posts.map((post, index) => ({
        id: post.id,
        category: post.category,
        title: post.title,
        excerpt: post.excerpt || "",
        time: formatTimeAgoTa(post.published_at || post.created_at),
        views: "—",
        imageUrl: post.cover_image_url || (!post.video_url && index === 0 ? strayDogs : undefined),
        videoUrl: post.video_url || undefined,
        link: `/news/${post.slug}`,
      })),
    [posts],
  );

  // Layout slices
  const featured   = mappedItems.slice(0, 2);   // 2 big hero cards
  const sidebarA   = mappedItems.slice(2, 8);   // 6 compact sidebar items
  const gridRow1   = mappedItems.slice(8, 14);  // 6 medium cards (3-col × 2)
  const gridRow2   = mappedItems.slice(14, 20); // 6 more medium cards
  const miniGrid   = mappedItems.slice(20, 28); // 8 small thumbnail cards (4-col × 2)
  const tickerList = mappedItems.slice(28);     // rest as compact list

  return (
    <section id="latest" className="container py-10 space-y-8">

      {/* Section header */}
      <div className="flex items-center gap-3">
        <div className="h-8 w-1 bg-primary" />
        <h2 className="font-heading text-3xl uppercase">சமீபத்திய செய்திகள்</h2>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="h-48 bg-muted animate-pulse rounded" />
          ))}
        </div>
      ) : mappedItems.length === 0 ? (
        <div className="border border-border bg-card p-6 text-sm text-muted-foreground">
          வெளியிடப்பட்ட செய்திகள் இன்னும் இல்லை.
        </div>
      ) : (
        <>
          {/* ══ ZONE 1: Hero + Sidebar ═══════════════════════════════════ */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {/* Left: 2 featured cards */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-2">
              {featured.map((item, i) => (
                <NewsCard key={i} {...item} featured />
              ))}
            </div>

            {/* Right: compact sidebar — 6 items */}
            <div className="border border-border bg-card">
              <h3 className="px-4 py-2.5 border-b border-border font-heading text-xs uppercase tracking-wider text-primary bg-muted/40">
                சமீபத்திய
              </h3>
              <div className="divide-y divide-border">
                {sidebarA.map((item) => (
                  <Link
                    key={item.id}
                    to={item.link}
                    className="flex gap-3 p-3 hover:bg-muted/30 transition-colors group"
                  >
                    {item.imageUrl && (
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        className="w-16 h-12 object-cover shrink-0"
                        loading="lazy"
                      />
                    )}
                    <div className="min-w-0">
                      <p className="text-xs text-primary font-heading uppercase leading-none mb-1 truncate">
                        {item.category}
                      </p>
                      <p className="text-sm font-medium leading-snug line-clamp-2 group-hover:text-primary transition-colors">
                        {item.title}
                      </p>
                      <span className="text-xs text-muted-foreground flex items-center gap-1 mt-1">
                        <Clock className="h-3 w-3" /> {item.time}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </div>

          {/* ══ AD: Between hero and grid ════════════════════════════ */}
          <AdBanner slot="homepage_mid" className="w-full rounded overflow-hidden border border-border" />

          {/* ══ ZONE 2: 3-column medium news grid (12 articles) ════════ */}
          {gridRow1.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="h-5 w-0.5 bg-primary" />
                  <h3 className="font-heading text-sm uppercase tracking-wider">
                    மேலும் செய்திகள்
                  </h3>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                {[...gridRow1, ...gridRow2].map((item) => (
                  <Link
                    key={item.id}
                    to={item.link}
                    className="group flex flex-col border border-border bg-card hover:border-primary/50 hover:shadow-sm transition-all"
                  >
                    {item.imageUrl ? (
                      <div className="overflow-hidden">
                        <img
                          src={item.imageUrl}
                          alt={item.title}
                          className="w-full h-40 object-cover group-hover:scale-105 transition-transform duration-300"
                          loading="lazy"
                        />
                      </div>
                    ) : (
                      <div className="w-full h-40 bg-muted flex items-center justify-center shrink-0">
                        <span className="text-xs text-muted-foreground">படம் இல்லை</span>
                      </div>
                    )}
                    <div className="p-3 flex flex-col flex-1">
                      <Badge variant="outline" className="text-[10px] px-1.5 py-0 self-start mb-1.5 font-heading uppercase">
                        {item.category.slice(0, 20)}
                      </Badge>
                      <p className="text-sm font-semibold leading-snug line-clamp-3 group-hover:text-primary transition-colors flex-1">
                        {item.title}
                      </p>
                      {item.excerpt && (
                        <p className="text-xs text-muted-foreground mt-1 line-clamp-2 leading-relaxed">
                          {item.excerpt}
                        </p>
                      )}
                      <span className="text-xs text-muted-foreground flex items-center gap-1 mt-2">
                        <Clock className="h-3 w-3" /> {item.time}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* ══ ZONE 3: 4-column mini thumbnail grid (8 articles) ════════ */}
          {miniGrid.length > 0 && (
            <div>
              <div className="flex items-center gap-3 mb-4">
                <div className="h-5 w-0.5 bg-primary" />
                <h3 className="font-heading text-sm uppercase tracking-wider text-muted-foreground">
                  தொடர்ச்சியான செய்திகள்
                </h3>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {miniGrid.map((item) => (
                  <Link
                    key={item.id}
                    to={item.link}
                    className="group flex flex-col border border-border bg-card hover:border-primary/50 transition-all"
                  >
                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        className="w-full h-28 object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <div className="w-full h-28 bg-muted" />
                    )}
                    <div className="p-2 flex-1 flex flex-col gap-1">
                      <span className="text-[10px] text-primary font-heading uppercase truncate">
                        {item.category.slice(0, 16)}
                      </span>
                      <p className="text-xs font-semibold leading-snug line-clamp-3 group-hover:text-primary transition-colors">
                        {item.title}
                      </p>
                      <span className="text-[10px] text-muted-foreground mt-auto">{item.time}</span>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* ══ ZONE 4: Compact full-width ticker list ════════════════════ */}
          {tickerList.length > 0 && (
            <div className="border border-border bg-card">
              <h3 className="px-4 py-2.5 border-b border-border font-heading text-xs uppercase tracking-wider text-primary bg-muted/40">
                அனைத்து செய்திகள்
              </h3>
              <div className="divide-y divide-border">
                {tickerList.map((item) => (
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
                    <span className="text-xs text-muted-foreground shrink-0 flex items-center gap-1">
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
        </>
      )}
    </section>
  );
};

export default LatestNews;
