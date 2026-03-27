import type { Server } from "node:http";

import { createApp } from "./app";
import { config } from "./config";
import { pool } from "./db/pool";
import { initializeDatabase } from "./db/schema";
import { logger } from "./lib/logger";

async function start(): Promise<void> {
  let isDbAvailable = true;
  try {
    await initializeDatabase();
  } catch (error) {
    logger.error("server.db_init_failed", error);
    isDbAvailable = false;
  }

  const app = createApp(isDbAvailable);
  const server = app.listen(config.port, config.host, () => {
    logger.info("server.started", {
      baseUrl: config.baseUrl.toString(),
      host: config.host,
      environment: config.nodeEnv
    });
  });

  server.on("error", (error: Error) => {
    logger.error("server.runtime_failed", error);
  });

  registerShutdownHandlers(server);
}

start().catch((error: unknown) => {
  logger.error("server.start_failed", error);
  process.exit(1);
});

function registerShutdownHandlers(server: Server): void {
  let isShuttingDown = false;

  async function shutdown(signal: "SIGINT" | "SIGTERM"): Promise<void> {
    if (isShuttingDown) {
      return;
    }

    isShuttingDown = true;
    logger.info("server.shutdown_requested", { signal });

    server.close(async (serverCloseError?: Error | null) => {
      if (serverCloseError) {
        logger.error("server.shutdown_failed", serverCloseError);
        process.exit(1);
      }

      try {
        pool.end();
        logger.info("server.shutdown_completed", { signal });
        process.exit(0);
      } catch (databaseCloseError) {
        logger.error("server.database_shutdown_failed", databaseCloseError);
        process.exit(1);
      }
    });
  }

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}
