import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Calendar, Clock, Heart, Share2, Tags, ThumbsUp } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import AdBanner from "@/components/AdBanner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";

type NewsPost = Tables<"news_posts"> & {
  video_url?: string | null;
  meta_title?: string | null;
  meta_description?: string | null;
  meta_keywords?: string[] | null;
};

type Reaction = "like" | "insightful" | "support";

const REACTIONS: { type: Reaction; label: string; icon: React.ReactNode; activeColor: string }[] = [
  { type: "like", label: "பயனுள்ளது", icon: <ThumbsUp className="h-4 w-4" />, activeColor: "bg-blue-100 text-blue-700 border-blue-300" },
  { type: "insightful", label: "முக்கியமானது", icon: <Heart className="h-4 w-4" />, activeColor: "bg-red-100 text-red-700 border-red-300" },
  { type: "support", label: "ஆதரவு", icon: <Share2 className="h-4 w-4" />, activeColor: "bg-green-100 text-green-700 border-green-300" },
];

const ensureMetaTag = (attr: "name" | "property", key: string, value: string) => {
  let tag = document.head.querySelector(`meta[${attr}='${key}']`) as HTMLMetaElement | null;
  if (!tag) {
    tag = document.createElement("meta");
    tag.setAttribute(attr, key);
    document.head.appendChild(tag);
  }
  tag.content = value;
};

const ensureCanonical = (url: string) => {
  let link = document.head.querySelector("link[rel='canonical']") as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement("link");
    link.rel = "canonical";
    document.head.appendChild(link);
  }
  link.href = url;
};

type SwgBasicHandler = {
  init: (config: {
    type: "NewsArticle";
    isPartOfType: ["Product"];
    isPartOfProductId: "CAow8u7FDA:openaccess";
    clientOptions: { theme: "light"; lang: "ta" };
  }) => void;
};

const COMMUNITY_ALERT_LINES = [
  "சாமானியனின் குரல் – உண்மையின் வெளிச்சம்",
  "உங்கள் பகுதியில் நடைபெறும் அநீதி, ஊழல் அல்லது சட்டவிரோத செயல்கள் குறித்து ஆதாரத்துடன் எங்களுக்கு தகவல் அனுப்புங்கள்.",
  "✔ தகவல்கள் முழுமையாக சரிபார்க்கப்பட்ட பிறகே செய்தியாக வெளியிடப்படும்.",
  "✔ தகவல் அளிப்பவரின் பெயர் மற்றும் தொடர்பு விபரங்கள் ரகசியமாக பாதுகாக்கப்படும்.",
];

const getReadingTime = (content: string): string => {
  const words = content.trim().split(/\s+/).filter(Boolean).length;
  const mins = Math.max(1, Math.ceil(words / 200));
  return mins === 1 ? "1 நிமிடம்" : `${mins} நிமிடங்கள்`;
};

const REACTION_STORAGE_KEY = (slug: string) => `trichy_reactions_${slug}`;

const NewsArticle = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user } = useAuth();
  const [post, setPost] = useState<NewsPost | null>(null);
  const [relatedPosts, setRelatedPosts] = useState<NewsPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeReactions, setActiveReactions] = useState<Set<Reaction>>(new Set());
  const [reactionCounts, setReactionCounts] = useState<Record<Reaction, number>>({ like: 0, insightful: 0, support: 0 });

  const readingTime = useMemo(() => (post ? getReadingTime(post.content) : ""), [post]);

  useEffect(() => {
    if (!slug) return;

    const loadPostAndRelated = async () => {
      const { data, error } = await supabase
        .from("news_posts")
        .select("*")
        .eq("slug", slug)
        .eq("is_published", true)
        .maybeSingle();

      if (error || !data) {
        toast({ title: "செய்தி கிடைக்கவில்லை", description: error?.message || "Invalid article slug", variant: "destructive" });
        navigate("/", { replace: true });
        setLoading(false);
        return;
      }

      const currentPost = data as NewsPost;
      setPost(currentPost);

      const { data: relatedData } = await supabase
        .from("news_posts")
        .select("*")
        .eq("is_published", true)
        .eq("category", currentPost.category)
        .neq("id", currentPost.id)
        .order("published_at", { ascending: false, nullsFirst: false })
        .limit(3);

      setRelatedPosts((relatedData as NewsPost[]) || []);
      setLoading(false);

      try {
        const stored = localStorage.getItem(REACTION_STORAGE_KEY(currentPost.slug));
        if (stored) {
          const parsed = JSON.parse(stored) as { active: Reaction[]; counts: Record<Reaction, number> };
          setActiveReactions(new Set(parsed.active));
          setReactionCounts(parsed.counts);
        }
      } catch {
      }
    };

    const trackView = async () => {
      await supabase.from("page_view_events").insert({
        path: window.location.pathname,
        referrer: document.referrer || null,
        user_agent: navigator.userAgent || null,
        viewer_id: user?.id ?? null,
      });
    };

    void Promise.all([loadPostAndRelated(), trackView()]);
  }, [slug, navigate, toast, user?.id]);

  useEffect(() => {
    if (!post) return;

    const pageTitle = post.meta_title?.trim() || post.title;
    const pageDescription = post.meta_description?.trim() || post.excerpt || post.title;
    const canonical = `${window.location.origin}/news/${post.slug}`;
    const keywords = post.meta_keywords?.length ? post.meta_keywords.join(", ") : `${post.category}, Trichy Insight`;

    document.title = pageTitle;
    ensureMetaTag("name", "description", pageDescription.slice(0, 160));
    ensureMetaTag("name", "keywords", keywords);
    ensureMetaTag("property", "og:title", pageTitle);
    ensureMetaTag("property", "og:description", pageDescription.slice(0, 160));
    ensureMetaTag("property", "og:type", "article");
    if (post.cover_image_url) ensureMetaTag("property", "og:image", post.cover_image_url);
    ensureCanonical(canonical);
  }, [post]);

  useEffect(() => {
    if (!post) return;

    const swgGlobal = globalThis as typeof globalThis & {
      SWG_BASIC?: Array<(basicSubscriptions: SwgBasicHandler) => void>;
    };

    (swgGlobal.SWG_BASIC ??= []).push((basicSubscriptions) => {
      basicSubscriptions.init({
        type: "NewsArticle",
        isPartOfType: ["Product"],
        isPartOfProductId: "CAow8u7FDA:openaccess",
        clientOptions: { theme: "light", lang: "ta" },
      });
    });

    if (!import.meta.env.PROD || document.getElementById("swg-basic-script")) return;
    const script = document.createElement("script");
    script.id = "swg-basic-script";
    script.async = true;
    script.type = "application/javascript";
    script.src = "https://news.google.com/swg/js/v1/swg-basic.js";
    document.head.appendChild(script);
  }, [post]);

  const handleReaction = (type: Reaction) => {
    if (!post) return;
    setActiveReactions((prev) => {
      const next = new Set(prev);
      const nextCounts = { ...reactionCounts };
      if (next.has(type)) {
        next.delete(type);
        nextCounts[type] = Math.max(0, nextCounts[type] - 1);
      } else {
        next.add(type);
        nextCounts[type] = nextCounts[type] + 1;
      }
      setReactionCounts(nextCounts);
      try {
        localStorage.setItem(REACTION_STORAGE_KEY(post.slug), JSON.stringify({ active: [...next], counts: nextCounts }));
      } catch {
      }
      return next;
    });
  };

  if (loading) {
    return (
      <main className="min-h-screen bg-background flex items-center justify-center">
        <p className="text-muted-foreground">செய்தி ஏற்றப்படுகிறது...</p>
      </main>
    );
  }

  if (!post) return null;

  const shareUrl = `${window.location.origin}/news/${post.slug}`;
  const shareTitle = `${post.title} | Trichy Insight`;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast({ title: "லிங்க் நகலெடுக்கப்பட்டது" });
    } catch {
      toast({ title: "லிங்க் நகலெடுக்க முடியவில்லை", variant: "destructive" });
    }
  };

  const handleNativeShare = async () => {
    if (!navigator.share) { await handleCopyLink(); return; }
    try {
      await navigator.share({ title: shareTitle, text: post.excerpt || post.title, url: shareUrl });
    } catch {
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="container py-8 max-w-4xl mx-auto">
        <Button type="button" variant="outline" size="sm" onClick={() => navigate("/")}>
          <ArrowLeft className="h-4 w-4" /> முகப்புக்கு திரும்ப
        </Button>

        <article className="mt-6 space-y-6">
          <header className="space-y-4">
            <Badge variant="outline" className="text-primary border-primary font-heading uppercase tracking-wider">
              {post.category}
            </Badge>
            <h1 className="font-heading text-3xl md:text-4xl uppercase leading-tight">{post.title}</h1>
            <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-4 w-4" />
                {new Date(post.published_at || post.created_at).toLocaleString("ta-IN")}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-4 w-4" />
                {readingTime} படிக்க
              </span>
              {(post.meta_keywords || []).slice(0, 3).length > 0 && (
                <span className="inline-flex items-center gap-1.5">
                  <Tags className="h-4 w-4" />
                  {(post.meta_keywords || []).slice(0, 3).join(", ")}
                </span>
              )}
            </div>
          </header>

          <Card className="border-border">
            <CardContent className="p-4">
              <div className="flex flex-wrap items-center gap-2">
                <Button type="button" size="sm" variant="outline" onClick={handleNativeShare}>
                  <Share2 className="h-4 w-4" /> Share
                </Button>
                <Button type="button" size="sm" variant="outline" onClick={handleCopyLink}>
                  Copy link
                </Button>
                <Button type="button" size="sm" variant="outline" asChild>
                  <a href={`https://wa.me/?text=${encodeURIComponent(`${shareTitle} ${shareUrl}`)}`} target="_blank" rel="noreferrer">
                    WhatsApp
                  </a>
                </Button>
                <Button type="button" size="sm" variant="outline" asChild>
                  <a href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(shareTitle)}&url=${encodeURIComponent(shareUrl)}`} target="_blank" rel="noreferrer">
                    X
                  </a>
                </Button>
                <Button type="button" size="sm" variant="outline" asChild>
                  <a href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`} target="_blank" rel="noreferrer">
                    Facebook
                  </a>
                </Button>
              </div>
            </CardContent>
          </Card>

          <AdBanner slot="article_top" className="rounded border border-border overflow-hidden" />

          <Card>
            <CardContent className="p-0 overflow-hidden rounded-lg">
              {post.video_url ? (
                <video src={post.video_url} controls className="w-full max-h-[480px] object-cover" preload="metadata" />
              ) : (
                <img
                  src={post.cover_image_url || "/placeholder.svg"}
                  alt={post.title}
                  className="w-full max-h-[480px] object-cover"
                  loading="lazy"
                />
              )}
            </CardContent>
          </Card>

          <section className="space-y-5">
            {post.excerpt && (
              <p className="text-lg text-muted-foreground leading-8 font-medium border-l-4 border-primary pl-4">
                {post.excerpt}
              </p>
            )}
            {post.content.split("\n").filter(Boolean).map((paragraph, index) => (
              <p key={index} className="text-base leading-9 text-foreground">
                {paragraph}
              </p>
            ))}
          </section>

          <Separator />

          <Card className="bg-muted/30">
            <CardContent className="p-4">
              <p className="text-sm font-medium mb-3">இந்த செய்தி எப்படி இருந்தது?</p>
              <div className="flex flex-wrap gap-2">
                {REACTIONS.map(({ type, label, icon, activeColor }) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => handleReaction(type)}
                    className={`inline-flex items-center gap-2 px-4 py-2 rounded-full border text-sm font-medium transition-all ${
                      activeReactions.has(type) ? activeColor : "bg-background text-muted-foreground border-border hover:bg-muted"
                    }`}
                  >
                    {icon}
                    {label}
                    {reactionCounts[type] > 0 && (
                      <span className="text-xs font-bold">{reactionCounts[type]}</span>
                    )}
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card className="border-primary/30 bg-muted/40">
            <CardContent className="space-y-2 p-4">
              {COMMUNITY_ALERT_LINES.map((line, index) => (
                <p
                  key={index}
                  className={index === 0 ? "font-heading text-base uppercase text-primary" : "text-sm leading-7 text-foreground"}
                >
                  {line}
                </p>
              ))}
            </CardContent>
          </Card>
        </article>

        <AdBanner slot="article_bottom" className="mt-6 rounded border border-border overflow-hidden" />

        {relatedPosts.length > 0 && (
          <section className="mt-10">
            <Card>
              <CardHeader>
                <CardTitle className="font-heading text-xl uppercase">தொடர்புடைய செய்திகள்</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {relatedPosts.map((item) => (
                  <Link
                    key={item.id}
                    to={`/news/${item.slug}`}
                    className="flex gap-4 border border-border rounded-md p-4 hover:bg-muted/40 transition-colors group"
                  >
                    {item.cover_image_url && (
                      <img
                        src={item.cover_image_url}
                        alt={item.title}
                        className="w-20 h-14 object-cover rounded shrink-0"
                        loading="lazy"
                      />
                    )}
                    <div className="min-w-0">
                      <p className="text-xs text-primary font-heading uppercase tracking-wider">{item.category}</p>
                      <h3 className="font-heading text-sm uppercase mt-0.5 group-hover:text-primary transition-colors line-clamp-2">{item.title}</h3>
                      <p className="text-xs text-muted-foreground mt-1 line-clamp-1">{item.excerpt || ""}</p>
                    </div>
                  </Link>
                ))}
              </CardContent>
            </Card>
          </section>
        )}
      </main>
      <Footer />
    </div>
  );
};

export default NewsArticle;
