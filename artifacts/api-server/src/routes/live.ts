import { Router } from "express";
import fs from "node:fs";
import path from "node:path";
import { HLS_ROOT, RTMP_PORT } from "../lib/media-server";

const router = Router();

router.get("/live/rtmp-info", (_req, res) => {
  const devDomain = process.env["REPLIT_DEV_DOMAIN"] || "";
  const deployedDomain = process.env["REPLIT_DOMAINS"]?.split(",")[0]?.trim() || "";
  const siteDomain = process.env["SITE_URL"]?.replace(/^https?:\/\//, "") || "";

  const host = siteDomain || deployedDomain || devDomain || "your-server";
  const isReplitProxy = host.includes("replit.dev") || host.includes("repl.co") || host.includes("sisko.");

  return res.json({
    rtmpServer: `rtmp://${host}:${RTMP_PORT}/live`,
    rtmpPort: RTMP_PORT,
    host,
    isReplitProxy,
    note: isReplitProxy
      ? "Replit proxy only supports HTTP — OBS needs a direct TCP connection on port 1935. Deploy on a VPS or use a relay service."
      : `Connect OBS to rtmp://${host}:${RTMP_PORT}/live`,
  });
});

router.get("/live/status", (req, res) => {
  const key = (req.query["key"] as string) || "trichy";
  const indexFile = path.join(HLS_ROOT, key, "index.m3u8");

  try {
    const stat = fs.statSync(indexFile);
    const ageMs = Date.now() - stat.mtimeMs;
    const isLive = ageMs < 10000;
    return res.json({ live: isLive, key, ageMs });
  } catch {
    return res.json({ live: false, key });
  }
});

router.get("/hls/:key/:file", (req, res) => {
  const { key, file } = req.params;
  const safeName = path.basename(file);
  const filePath = path.join(HLS_ROOT, key, safeName);

  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ error: "Segment not found" });
  }

  const ext = path.extname(safeName).toLowerCase();
  const contentType = ext === ".m3u8"
    ? "application/vnd.apple.mpegurl"
    : "video/mp2t";

  res.set("Content-Type", contentType);
  res.set("Cache-Control", "no-cache");
  res.set("Access-Control-Allow-Origin", "*");

  return res.sendFile(filePath);
});

export default router;
