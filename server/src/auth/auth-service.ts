import crypto from "node:crypto";

import type { Request, Response } from "express";
import jwt, { type JwtPayload, type SignOptions } from "jsonwebtoken";

import { config } from "../config";
import { AuthenticationError } from "../lib/app-error";
import type { AuthTokenRepository } from "../repositories/auth-token-repository";
import {
  sessionUserSchema,
  type SessionUser
} from "../validation/loadout-schemas";

const JWT_AUDIENCE = "csskin-loadout-builder";
const JWT_ISSUER = "csskin-loadout-server";

const steamProfilePayloadSchema = sessionUserSchema.extend({
  avatar: sessionUserSchema.shape.avatar.default("")
});

export interface AuthSession extends SessionUser {
  token: string;
}

export interface LoginSession {
  token: string;
  user: SessionUser;
}

function isJwtPayload(value: string | JwtPayload | null): value is JwtPayload {
  return typeof value === "object" && value !== null;
}

export class AuthService {
  readonly cookieName: string;
  private readonly authTokenRepository: AuthTokenRepository;

  constructor(authTokenRepository: AuthTokenRepository) {
    this.authTokenRepository = authTokenRepository;
    this.cookieName = config.authCookieName;
  }

  getTokenPayloadFromProfile(profile: Express.User | undefined): SessionUser {
    return steamProfilePayloadSchema.parse({
      steamId: profile?.id || profile?._json?.steamid,
      displayName: profile?.displayName || profile?.username || "Steam User",
      avatar: profile?.photos?.[2]?.value || profile?.photos?.[0]?.value || ""
    });
  }

  async getSessionFromToken(token: string | undefined): Promise<AuthSession | null> {
    if (!token) {
      return null;
    }

    const payload = jwt.verify(token, config.auth.jwtSecret, {
      algorithms: ["HS256"],
      audience: JWT_AUDIENCE,
      issuer: JWT_ISSUER
    });

    if (!isJwtPayload(payload) || typeof payload.steamId !== "string") {
      throw new AuthenticationError();
    }

    const storedToken = await this.authTokenRepository.findValidToken(token);
    if (!storedToken || storedToken.steamid !== payload.steamId) {
      return null;
    }

    return {
      steamId: storedToken.steamid,
      displayName:
        storedToken.display_name ||
        (typeof payload.displayName === "string" ? payload.displayName : "Steam User"),
      avatar:
        storedToken.avatar_url || (typeof payload.avatar === "string" ? payload.avatar : ""),
      token
    };
  }

  async requireSession(token: string | undefined): Promise<AuthSession> {
    const session = await this.getSessionFromToken(token);
    if (!session) {
      throw new AuthenticationError();
    }

    await this.authTokenRepository.touchToken(session.token);
    return session;
  }

  attachRequestAuth(request: Request, session: AuthSession): void {
    request.auth = {
      steamId: session.steamId,
      displayName: session.displayName,
      avatar: session.avatar
    };
    request.authToken = session.token;
  }

  setAuthCookie(response: Response, token: string): void {
    response.cookie(this.cookieName, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: config.cookies.secure,
      path: "/",
      maxAge: config.cookies.maxAgeMs
    });
  }

  clearAuthCookie(response: Response): void {
    response.clearCookie(this.cookieName, {
      httpOnly: true,
      sameSite: "lax",
      secure: config.cookies.secure,
      path: "/"
    });
  }

  async createLoginSession(profile: Express.User | undefined): Promise<LoginSession> {
    const tokenPayload = this.getTokenPayloadFromProfile(profile);

    const signOptions: SignOptions = {
      algorithm: "HS256",
      audience: JWT_AUDIENCE,
      expiresIn: config.auth.jwtExpiresIn as NonNullable<SignOptions["expiresIn"]>,
      issuer: JWT_ISSUER
    };

    const token = jwt.sign(
      {
        steamId: tokenPayload.steamId,
        displayName: tokenPayload.displayName,
        avatar: tokenPayload.avatar,
        nonce: crypto.randomUUID()
      },
      config.auth.jwtSecret,
      signOptions
    );

    const decoded = jwt.decode(token);
    if (!isJwtPayload(decoded) || typeof decoded.exp !== "number") {
      throw new AuthenticationError("Failed to create an authentication token.");
    }

    await this.authTokenRepository.createToken({
      steamId: tokenPayload.steamId,
      token,
      displayName: tokenPayload.displayName,
      avatarUrl: tokenPayload.avatar,
      expiresAt: new Date(decoded.exp * 1000)
    });

    return {
      token,
      user: tokenPayload
    };
  }

  async revokeToken(token: string | undefined): Promise<void> {
    if (!token) {
      return;
    }

    await this.authTokenRepository.revokeToken(token);
  }
}
