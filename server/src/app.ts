import path from "node:path";

import cookieParser from "cookie-parser";
import express, { type Express } from "express";
import session from "express-session";
import passport from "passport";

import { configureSteamStrategy } from "./auth/steam";
import { config } from "./config";
import { errorHandler, notFoundHandler } from "./middleware/error-handler";
import { requestContext } from "./middleware/request-context";
import { securityHeaders } from "./middleware/security-headers";
import { createAuthRouter } from "./routes/auth-routes";
import { createCatalogRouter } from "./routes/catalog-routes";
import { createHealthRouter } from "./routes/health-routes";
import { createLoadoutRouter } from "./routes/loadout-routes";
import { createRuntime } from "./runtime/create-runtime";

export function createApp(isDbAvailable = true): Express {
  if (!isDbAvailable) {
    const app = express();
    app.use((_req, res) => {
      res.status(503).send("<h1>503 Service Unavailable</h1><p>The database is currently unreachable. Please try again later.</p>");
    });
    return app;
  }

  configureSteamStrategy();

  const app = express();
  const runtime = createRuntime();

  if (config.trustProxy) {
    app.set("trust proxy", 1);
  }

  app.disable("x-powered-by");

  app.use(requestContext);
  app.use(securityHeaders);
  app.use(
    express.json({
      limit: config.request.bodyLimit,
      strict: true,
      type: ["application/json", "application/*+json"]
    })
  );
  app.use(express.urlencoded({ extended: false, limit: config.request.bodyLimit }));
  app.use(cookieParser());
  app.use(
    session({
      name: config.session.name,
      secret: config.session.secret,
      resave: false,
      saveUninitialized: false,
      rolling: true,
      proxy: config.trustProxy,
      cookie: {
        httpOnly: true,
        sameSite: "lax",
        secure: config.cookies.secure,
        path: "/",
        maxAge: config.session.maxAgeMs
      }
    })
  );
  app.use(passport.initialize());
  app.use(passport.session());
  app.use(express.static(config.publicDir));

  app.use("/api/catalog", createCatalogRouter());
  app.use("/api/health", createHealthRouter(runtime));
  app.use(createAuthRouter(runtime));
  app.use("/api/loadout", createLoadoutRouter(runtime));

  app.use("/api", notFoundHandler);
  app.use("/auth", notFoundHandler);

  app.use((_request, response) => {
    response.sendFile(path.join(config.publicDir, "index.html"));
  });

  app.use(errorHandler);

  return app;
}
