import { useEffect, useRef, useState, useCallback } from "react";
import Hls from "hls.js";

interface Props {
  streamKey?: string;
  customHlsUrl?: string;
}

export default function HLSLiveSection({ streamKey = "trichy", customHlsUrl }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const hlsRef = useRef<Hls | null>(null);
  const [isLive, setIsLive] = useState(false);
  const [checking, setChecking] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const hlsUrl = customHlsUrl || `/api/hls/${streamKey}/index.m3u8`;

  const checkStatus = useCallback(async () => {
    try {
      const res = await fetch(`/api/live/status?key=${streamKey}`);
      const data = await res.json() as { live: boolean };
      setIsLive(data.live);
    } catch {
      setIsLive(false);
    } finally {
      setChecking(false);
    }
  }, [streamKey]);

  useEffect(() => {
    void checkStatus();
    const interval = setInterval(() => void checkStatus(), 5000);
    return () => clearInterval(interval);
  }, [checkStatus]);

  useEffect(() => {
    if (!isLive || !videoRef.current) return;

    setError(null);

    if (Hls.isSupported()) {
      const hls = new Hls({
        enableWorker: true,
        lowLatencyMode: true,
        backBufferLength: 10,
      });
      hlsRef.current = hls;
      hls.loadSource(hlsUrl);
      hls.attachMedia(videoRef.current);

      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        videoRef.current?.play().catch(() => {});
      });

      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (data.fatal) {
          setError("Stream error — retrying…");
          hls.destroy();
          hlsRef.current = null;
        }
      });
    } else if (videoRef.current.canPlayType("application/vnd.apple.mpegurl")) {
      videoRef.current.src = hlsUrl;
      videoRef.current.play().catch(() => {});
    } else {
      setError("Your browser does not support HLS playback.");
    }

    return () => {
      hlsRef.current?.destroy();
      hlsRef.current = null;
    };
  }, [isLive, hlsUrl]);

  if (checking) return null;

  return (
    <section className="bg-zinc-950 py-8 px-4 border-t border-zinc-800">
      <div className="max-w-5xl mx-auto">
        <div className="flex items-center gap-3 mb-4">
          <span className="relative flex h-3 w-3">
            {isLive && (
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-500 opacity-75" />
            )}
            <span
              className={`relative inline-flex rounded-full h-3 w-3 ${
                isLive ? "bg-red-600" : "bg-zinc-600"
              }`}
            />
          </span>
          <span
            className={`font-bold text-sm uppercase tracking-widest ${
              isLive ? "text-red-500" : "text-zinc-500"
            }`}
          >
            {isLive ? "நேரடி ஒளிபரப்பு · LIVE" : "நேரலை இல்லை · Offline"}
          </span>
          <span className="text-white/30 text-xs">Trichy Insight · HLS</span>
        </div>

        {isLive ? (
          <div
            className="relative w-full rounded-xl overflow-hidden shadow-2xl border border-white/10"
            style={{ paddingBottom: "56.25%" }}
          >
            <video
              ref={videoRef}
              className="absolute inset-0 w-full h-full bg-black"
              controls
              muted
              autoPlay
              playsInline
            />
            {error && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/60">
                <p className="text-red-400 text-sm">{error}</p>
              </div>
            )}
          </div>
        ) : (
          <div
            className="relative w-full rounded-xl overflow-hidden border border-zinc-800 bg-zinc-900 flex items-center justify-center"
            style={{ minHeight: "280px" }}
          >
            <div className="text-center py-10">
              <div className="text-5xl mb-3">📡</div>
              <p className="text-zinc-400 text-sm font-medium">நேரலை இல்லை</p>
              <p className="text-zinc-600 text-xs mt-1">
                No live stream is currently active
              </p>
              <div className="mt-4 text-zinc-700 text-xs space-y-1">
                <p>
                  RTMP:{" "}
                  <code className="text-zinc-500">
                    rtmp://your-server:1935/live
                  </code>
                </p>
                <p>
                  Stream Key:{" "}
                  <code className="text-zinc-500">{streamKey}</code>
                </p>
              </div>
            </div>
          </div>
        )}

        <p className="text-zinc-600 text-xs text-center mt-3">
          Use OBS or any RTMP encoder to go live · HLS Player
        </p>
      </div>
    </section>
  );
}
