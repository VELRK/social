import express from "express";
import cors from "cors";
import { fileURLToPath } from "node:url";
import { loadConfig } from "@ai-business-saas/config";
import { createLogger } from "@ai-business-saas/logger";
import { createRoutes } from "./routes.js";
import { requestContext } from "./middleware/request-context.js";
import { errorHandler } from "./middleware/error-handler.js";

const log = createLogger({ module: "server" });

/** Preserve raw body for webhook signature verification (Razorpay, Meta). */
function webhookRawBodyParser() {
  return express.raw({ type: "application/json", limit: "2mb" });
}

function attachParsedWebhookBody(
  req: express.Request,
  _res: express.Response,
  next: express.NextFunction
) {
  if (Buffer.isBuffer(req.body)) {
    const raw = req.body.toString("utf8");
    (req as express.Request & { rawBody?: string }).rawBody = raw;
    try {
      req.body = JSON.parse(raw) as unknown;
    } catch {
      req.body = {};
    }
  }
  next();
}

export function createApp() {
  const app = express();

  app.use(cors());

  app.use(
    "/api/v1/webhooks",
    webhookRawBodyParser(),
    attachParsedWebhookBody
  );

  app.use(express.json({ limit: "1mb" }));
  app.use(requestContext);

  app.use("/api/v1", createRoutes());

  app.use(errorHandler);

  return app;
}

export async function startServer() {
  const config = loadConfig();
  const app = createApp();

  app.listen(config.api.port, config.api.host, () => {
    log.info("API server started", {
      host: config.api.host,
      port: config.api.port,
      env: config.api.nodeEnv,
    });
  });
}

// Bootstrap when run directly
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  startServer().catch((err) => {
    log.error("Failed to start server", { error: String(err) });
    process.exit(1);
  });
}
