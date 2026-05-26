import NodeMediaServer from "node-media-server";
import { execSync } from "node:child_process";
import fs from "node:fs";

export const HLS_ROOT = "/tmp/nms-media/live";
export const RTMP_PORT = 1935;
const NMS_HTTP_PORT = 8888;

function findFfmpeg(): string {
  try {
    return execSync("which ffmpeg", { encoding: "utf8" }).trim();
  } catch {
    return "/usr/bin/ffmpeg";
  }
}

export function startMediaServer(): void {
  fs.mkdirSync(HLS_ROOT, { recursive: true });

  const ffmpeg = findFfmpeg();

  const nms = new NodeMediaServer({
    rtmp: {
      port: RTMP_PORT,
      chunk_size: 60000,
      gop_cache: true,
      ping: 30,
      ping_timeout: 60,
    },
    http: {
      port: NMS_HTTP_PORT,
      allow_origin: "*",
      mediaroot: "/tmp/nms-media",
    },
    trans: {
      ffmpeg,
      tasks: [
        {
          app: "live",
          hls: true,
          hlsFlags: "[hls_time=2:hls_list_size=3:hls_flags=delete_segments]",
          hlsKeepSegments: 3,
        },
      ],
    },
  });

  nms.run();
}
