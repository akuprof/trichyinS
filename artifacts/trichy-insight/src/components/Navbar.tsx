import { useEffect, useState } from "react";
import { MapPin, Menu, X, Zap } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import logo from "@/assets/logo.png";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";

const navLinks = [
  { label: "செய்திகள்", href: "#latest" },
  { label: "குடிமை", href: "#civic" },
  { label: "அரசியல்", href: "#political" },
  { label: "வைரல்", href: "#viral" },
  { label: "வணிகம்", href: "#business" },
  { label: "விளம்பரம்", href: "#advertise" },
];

const FALLBACK_TICKER = [
  "திருச்சி மாநகராட்சி சாலை பணிகள் தொடக்கம்",
  "புதிய பேருந்து நிலையம் திறப்பு விழா",
  "தண்ணீர் பிரச்சனை: மக்கள் போராட்டம்",
  "உள்ளாட்சி தேர்தல் அறிவிப்பு எதிர்பார்ப்பு",
];

const Navbar = () => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [tickerItems, setTickerItems] = useState<string[]>(FALLBACK_TICKER);
  const { user, signOut } = useAuth();
  const { toast } = useToast();
  const location = useLocation();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    supabase
      .from("news_posts")
      .select("title")
      .eq("is_published", true)
      .order("published_at", { ascending: false })
      .limit(8)
      .then(({ data }) => {
        if (data && data.length > 0) {
          const headlines = data.map((p) => p.title);
          setTickerItems([...FALLBACK_TICKER.slice(0, 2), ...headlines]);
        }
      });
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [mobileOpen]);

  const handleLogout = async () => {
    await signOut();
    toast({ title: "வெற்றிகரமாக வெளியேறினீர்கள்" });
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-50">
      {/* Breaking news ticker */}
      <div className="bg-primary text-primary-foreground">
        <div className="flex items-center h-8">
          {/* Label */}
          <div className="flex items-center gap-1.5 bg-black/30 px-3 h-full shrink-0 border-r border-white/20">
            <Zap className="h-3 w-3 fill-current animate-pulse" />
            <span className="font-heading text-[11px] font-bold uppercase tracking-widest hidden sm:inline">
              அவசர
            </span>
          </div>

          {/* Scrolling track */}
          <div className="news-ticker-wrap">
            <div className="news-ticker-track text-xs sm:text-[13px] py-0">
              {/* Duplicate text so scroll loops seamlessly */}
              {tickerItems.map((item, i) => (
                <span key={`a-${i}`} className="px-6">
                  <span className="text-yellow-300 mr-2 text-[10px]">◆</span>
                  {item}
                </span>
              ))}
              {tickerItems.map((item, i) => (
                <span key={`b-${i}`} className="px-6">
                  <span className="text-yellow-300 mr-2 text-[10px]">◆</span>
                  {item}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Main nav */}
      <nav
        className={`bg-secondary text-secondary-foreground transition-shadow duration-200 ${
          scrolled ? "shadow-lg shadow-black/30" : ""
        }`}
      >
        <div className="container flex items-center justify-between py-2.5 gap-4">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-2.5 shrink-0 group">
            <img
              src={logo}
              alt="திருச்சி இன்சைட்"
              className="h-9 w-auto transition-transform group-hover:scale-105"
            />
            <div>
              <div className="font-heading text-base sm:text-lg font-bold leading-none tracking-wide uppercase">
                Trichy <span className="text-primary">Insight</span>
              </div>
              <div className="text-[10px] text-muted-foreground leading-none mt-0.5 flex items-center gap-1">
                <MapPin className="h-2.5 w-2.5" />
                திருச்சிராப்பள்ளி
              </div>
            </div>
          </Link>

          {/* Desktop nav links */}
          <div className="hidden lg:flex items-center gap-5 text-xs font-heading uppercase tracking-wider">
            {navLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="relative py-1 hover:text-primary transition-colors after:absolute after:bottom-0 after:left-0 after:w-0 after:h-0.5 after:bg-primary after:transition-all hover:after:w-full"
              >
                {link.label}
              </a>
            ))}
          </div>

          {/* Desktop right */}
          <div className="hidden lg:flex items-center gap-3">
            {user ? (
              <>
                <Link
                  to="/admin"
                  className="text-xs font-heading uppercase tracking-wider text-muted-foreground hover:text-primary transition-colors"
                >
                  Admin
                </Link>
                <button
                  onClick={handleLogout}
                  className="text-xs font-heading uppercase tracking-wider text-muted-foreground hover:text-primary transition-colors"
                >
                  வெளியேறு
                </button>
              </>
            ) : (
              <Link
                to="/auth"
                className="bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-heading uppercase tracking-wider px-4 py-1.5 transition-colors"
              >
                உள்நுழைவு
              </Link>
            )}
          </div>

          {/* Mobile hamburger */}
          <button
            className="lg:hidden p-2 -mr-2 hover:text-primary transition-colors rounded"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label="Menu"
          >
            {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>
      </nav>

      {/* Mobile menu overlay */}
      {mobileOpen && (
        <div
          className="lg:hidden fixed inset-0 top-0 z-40 bg-black/60 backdrop-blur-sm"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Mobile menu drawer */}
      <div
        className={`lg:hidden fixed top-0 right-0 h-full w-72 z-50 bg-secondary text-secondary-foreground transform transition-transform duration-300 ${
          mobileOpen ? "translate-x-0" : "translate-x-full"
        } flex flex-col`}
      >
        <div className="flex items-center justify-between p-4 border-b border-muted-foreground/20">
          <span className="font-heading text-sm uppercase tracking-wider">மெனு</span>
          <button onClick={() => setMobileOpen(false)} className="p-1 hover:text-primary">
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto py-4">
          {navLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              onClick={() => setMobileOpen(false)}
              className="flex items-center gap-3 px-5 py-3.5 font-heading uppercase tracking-wider text-sm hover:bg-muted/30 hover:text-primary transition-colors border-b border-muted-foreground/10"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-primary shrink-0" />
              {link.label}
            </a>
          ))}
        </nav>

        <div className="border-t border-muted-foreground/20 p-4 space-y-3">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <MapPin className="h-3.5 w-3.5 text-primary" />
            திருச்சிராப்பள்ளி, தமிழ்நாடு
          </div>
          {user ? (
            <div className="flex flex-col gap-2">
              <Link
                to="/admin"
                onClick={() => setMobileOpen(false)}
                className="text-sm font-heading uppercase tracking-wider text-center py-2 border border-muted-foreground/30 hover:border-primary hover:text-primary transition-colors"
              >
                Admin Dashboard
              </Link>
              <button
                onClick={handleLogout}
                className="text-sm font-heading uppercase tracking-wider text-center py-2 bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
              >
                வெளியேறு
              </button>
            </div>
          ) : (
            <Link
              to="/auth"
              onClick={() => setMobileOpen(false)}
              className="block text-sm font-heading uppercase tracking-wider text-center py-2.5 bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
            >
              உள்நுழைவு
            </Link>
          )}
        </div>
      </div>
    </header>
  );
};

export default Navbar;
