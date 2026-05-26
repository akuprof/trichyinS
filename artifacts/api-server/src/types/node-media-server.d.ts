declare module "node-media-server" {
  interface NmsConfig {
    rtmp?: {
      port?: number;
      chunk_size?: number;
      gop_cache?: boolean;
      ping?: number;
      ping_timeout?: number;
    };
    http?: {
      port?: number;
      allow_origin?: string;
      mediaroot?: string;
    };
    trans?: {
      ffmpeg: string;
      tasks: Array<{
        app: string;
        hls?: boolean;
        hlsFlags?: string;
        hlsKeepSegments?: number;
      }>;
    };
  }

  class NodeMediaServer {
    constructor(config: NmsConfig);
    run(): void;
    stop(): void;
  }

  export = NodeMediaServer;
}
