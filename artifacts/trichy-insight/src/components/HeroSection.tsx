import { Play, TrendingUp, ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import heroBanner from "@/assets/hero-banner.jpg";

const HeroSection = () => {
  return (
    <section className="relative overflow-hidden" style={{ minHeight: "clamp(400px, 62vh, 680px)" }}>
      {/* Background image */}
      <img
        src={heroBanner}
        alt="திருச்சி இன்சைட்"
        className="absolute inset-0 w-full h-full object-cover object-center scale-105"
        style={{ willChange: "transform" }}
      />

      {/* Multi-layer gradient for depth */}
      <div className="absolute inset-0 bg-gradient-to-r from-black/90 via-black/60 to-transparent" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/20" />

      {/* Red accent bar at left edge */}
      <div className="absolute left-0 top-0 bottom-0 w-1 bg-primary" />

      <div className="relative container h-full flex flex-col justify-center py-12 sm:py-16">
        <div className="max-w-2xl">
          {/* Badges */}
          <div className="flex flex-wrap items-center gap-2 mb-4">
            <span className="bg-primary text-primary-foreground px-2.5 py-1 text-[11px] font-heading font-bold uppercase tracking-widest inline-flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
              விசாரணை சிறப்பறிக்கை
            </span>
            <span className="border border-primary/50 text-primary px-2.5 py-1 text-[11px] font-heading font-bold uppercase tracking-widest inline-flex items-center gap-1.5">
              <TrendingUp className="h-3 w-3" />
              டிரெண்டிங்
            </span>
          </div>

          {/* Headline */}
          <h1 className="font-heading text-white uppercase leading-none mb-4"
            style={{ fontSize: "clamp(1.75rem, 5vw, 3.5rem)", lineHeight: 1.05 }}>
            உண்மையை நேராக கேட்கும்{" "}
            <span className="text-primary">திருச்சி</span>{" "}
            டிஜிட்டல் குரல்
          </h1>

          {/* Sub-line */}
          <p className="text-white/70 text-sm sm:text-base leading-relaxed mb-6 max-w-md">
            விசாரணை நோக்கு · இளைஞர் வேகம் · தெளிவான பகுப்பாய்வு
          </p>

          {/* CTA buttons */}
          <div className="flex flex-wrap items-center gap-3">
            <a
              href="#latest"
              className="inline-flex items-center gap-2 bg-primary text-primary-foreground hover:bg-primary/90 px-5 py-2.5 font-heading uppercase tracking-wider text-sm font-bold transition-all hover:gap-3 active:scale-95"
            >
              <Play className="h-4 w-4 fill-current" />
              சமீபத்தியதை பார்க்க
            </a>
            <Link
              to="/auth"
              className="inline-flex items-center gap-2 border border-white/30 text-white hover:border-primary hover:text-primary px-5 py-2.5 font-heading uppercase tracking-wider text-sm font-bold transition-all active:scale-95"
            >
              பதிவு செய்ய
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {/* Stats strip */}
          <div className="flex flex-wrap items-center gap-5 mt-8 pt-5 border-t border-white/10">
            {[
              { label: "வெளியிடப்பட்ட செய்திகள்", value: "500+" },
              { label: "மாதாந்திர பார்வையாளர்கள்", value: "50K+" },
              { label: "ஆண்டுகளாக", value: "3+" },
            ].map((stat) => (
              <div key={stat.label}>
                <div className="text-primary font-heading text-xl font-bold leading-none">{stat.value}</div>
                <div className="text-white/50 text-[11px] mt-0.5">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom fade into page background */}
      <div className="absolute bottom-0 left-0 right-0 h-12 bg-gradient-to-t from-background to-transparent" />
    </section>
  );
};

export default HeroSection;
