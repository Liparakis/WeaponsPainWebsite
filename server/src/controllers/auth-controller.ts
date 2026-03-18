import type { Request, Response } from "express";

import type { AuthService } from "../auth/auth-service";
import { AuthenticationError } from "../lib/app-error";
import { sendSuccess } from "../lib/api-response";
import { setNoStore } from "../lib/response-headers";
import { sessionUserSchema } from "../validation/loadout-schemas";

export function createAuthController(authService: AuthService) {
  return {
    async getSession(request: Request, response: Response): Promise<Response> {
      setNoStore(response);

      const token = request.cookies?.[authService.cookieName];
      const session = await authService.getSessionFromToken(token).catch(() => null);

      if (!session) {
        authService.clearAuthCookie(response);
        return sendSuccess(response, {
          authenticated: false
        });
      }

      return sendSuccess(response, {
        authenticated: true,
        user: sessionUserSchema.parse({
          steamId: session.steamId,
          displayName: session.displayName,
          avatar: session.avatar
        })
      });
    },

    async handleSteamReturn(request: Request, response: Response): Promise<void> {
      if (!request.user) {
        throw new AuthenticationError("Steam authentication did not produce a user profile.");
      }

      const loginSession = await authService.createLoginSession(request.user);
      authService.setAuthCookie(response, loginSession.token);

      await logoutPassportSession(request);

      response.redirect("/");
    },

    async logout(request: Request, response: Response): Promise<Response> {
      setNoStore(response);

      const token = request.cookies?.[authService.cookieName];
      authService.clearAuthCookie(response);
      await authService.revokeToken(token);
      await destroyPassportSession(request);

      return sendSuccess(response, {
        loggedOut: true
      });
    }
  };
}

async function logoutPassportSession(request: Request): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    request.logout((error) => {
      if (error) {
        reject(error);
        return;
      }

      resolve();
    });
  });
}

async function destroyPassportSession(request: Request): Promise<void> {
  if (!request.session) {
    await logoutPassportSession(request);
    return;
  }

  await logoutPassportSession(request);

  await new Promise<void>((resolve, reject) => {
    request.session.destroy((error) => {
      if (error) {
        reject(error);
        return;
      }

      resolve();
    });
  });
}
