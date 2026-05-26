import app from "./app";
import { logger } from "./lib/logger";
import { startMediaServer } from "./lib/media-server";

const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error(
    "PORT environment variable is required but was not provided.",
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

app.listen(port, (err) => {
  if (err) {
    logger.error({ err }, "Error listening on port");
    process.exit(1);
  }

  logger.info({ port }, "Server listening");

  try {
    startMediaServer();
    logger.info({ rtmpPort: 1935 }, "RTMP media server started");
  } catch (err) {
    logger.warn({ err }, "RTMP media server failed to start (non-fatal)");
  }
});
