import type { RequestHandler } from "express";

import type { AuthService } from "../auth/auth-service";
import { AuthenticationError } from "../lib/app-error";

export function createAuthenticate(authService: AuthService): RequestHandler {
  return async (request, response, next) => {
    try {
      const session = await authService.requireSession(request.cookies?.[authService.cookieName]);
      authService.attachRequestAuth(request, session);
      next();
    } catch (error) {
      authService.clearAuthCookie(response);
      next(error instanceof AuthenticationError ? error : new AuthenticationError());
    }
  };
}
