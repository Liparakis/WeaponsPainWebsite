import passport from "passport";
import { Strategy as SteamStrategy } from "passport-steam";

import { config } from "../config";

let currentOrigin: string | null = null;

type PassportDone = (error: unknown, user?: Express.User | false) => void;

export function configureSteamStrategy(origin = config.baseUrl.origin): void {
  if (currentOrigin === origin) {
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
        returnURL: new URL("/auth/steam/return", origin).toString(),
        realm: new URL("/", origin).toString(),
        apiKey: config.steam.apiKey
      },
      (_identifier: string, profile: Express.User, done: PassportDone) => done(null, profile)
    )
  );

  currentOrigin = origin;
}
