import { Router, type RequestHandler } from "express";
import type { AuthenticateOptions } from "passport";
import passport from "passport";

import { configureSteamStrategy } from "../auth/steam";
import { asyncHandler } from "../lib/async-handler";
import { getRequestOrigin, getSteamReturnUrl } from "../lib/request-origin";
import { requireTrustedOrigin } from "../middleware/require-trusted-origin";
import type { AppRuntime } from "../runtime/create-runtime";

interface SteamAuthenticateOptions extends AuthenticateOptions {
  realm: string;
  returnURL: string;
}

export function createAuthRouter(runtime: AppRuntime): Router {
  const router = Router();

  router.get("/api/auth/session", asyncHandler(runtime.authController.getSession));

  router.get("/auth/steam", createSteamAuthenticateHandler());

  router.get(
    "/auth/steam/return",
    createSteamAuthenticateHandler(),
    asyncHandler(runtime.authController.handleSteamReturn)
  );

  router.post(
    "/auth/logout",
    requireTrustedOrigin,
    asyncHandler(runtime.authController.logout)
  );

  return router;
}

function createSteamAuthenticateHandler(): RequestHandler {
  return (request, response, next) => {
    configureSteamStrategy(getRequestOrigin(request));

    const options: SteamAuthenticateOptions = {
      failureRedirect: "/",
      realm: getRequestOrigin(request),
      returnURL: getSteamReturnUrl(request)
    };

    return passport.authenticate("steam", options as AuthenticateOptions)(request, response, next);
  };
}
