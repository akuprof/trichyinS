import { useEffect, useState } from "react";
import { extractYouTubeId, loadSiteSettingsDB } from "@/lib/site-settings";

export default function YouTubeLiveSection() {
  const [videoId, setVideoId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadSiteSettingsDB()
      .then((s) => {
        setVideoId(s.youtubeLiveUrl ? extractYouTubeId(s.youtubeLiveUrl) : null);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading || !videoId) return null;

  return (
    <section className="bg-black py-8 px-4">
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <div className="flex items-center gap-3 mb-4">
          <span className="relative flex h-3 w-3">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-500 opacity-75" />
            <span className="relative inline-flex rounded-full h-3 w-3 bg-red-600" />
          </span>
          <span className="text-red-500 font-bold text-sm uppercase tracking-widest">நேரடி ஒளிபரப்பு · Live</span>
          <span className="text-white/40 text-xs">Trichy Insight</span>
        </div>

        {/* Player */}
        <div className="relative w-full rounded-xl overflow-hidden shadow-2xl border border-white/10"
          style={{ paddingBottom: "56.25%" }}>
          <iframe
            className="absolute inset-0 w-full h-full"
            src={`https://www.youtube.com/embed/${videoId}?autoplay=1&mute=1&rel=0&modestbranding=1`}
            title="Trichy Insight Live"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>

        <p className="text-white/40 text-xs text-center mt-3">
          நேரடியாக பார்க்க YouTube-ல் திறக்கவும் — திருச்சி இன்சைட் நேரலை
        </p>
      </div>
    </section>
  );
}
