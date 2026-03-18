import passport from "passport";
import { Strategy as SteamStrategy } from "passport-steam";

import { config } from "../config";

let isConfigured = false;

type PassportDone = (error: unknown, user?: Express.User | false) => void;

export function configureSteamStrategy(): void {
  if (isConfigured) {
    return;
  }

  passport.serializeUser((user: Express.User, done: PassportDone) => {
    done(null, user);
  });

  passport.deserializeUser((user: Express.User, done: PassportDone) => {
    done(null, user);
  });

  passport.use(
    new SteamStrategy(
      {
        returnURL: new URL("/auth/steam/return", config.baseUrl).toString(),
        realm: config.baseUrl.toString(),
        apiKey: config.steam.apiKey
      },
      (_identifier: string, profile: Express.User, done: PassportDone) => done(null, profile)
    )
  );

  isConfigured = true;
}