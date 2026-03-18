import { Request } from "express";

import { config } from "../config";

export function getRequestOrigin(request: Request): string {
  const forwardedHost = request.get("x-forwarded-host");
  const host = forwardedHost?.split(",")[0]?.trim() || request.get("host");

  if (!host) {
    return config.baseUrl.origin;
  }

  const forwardedProtocol = request.get("x-forwarded-proto");
  const protocol = forwardedProtocol?.split(",")[0]?.trim() || request.protocol;

  return `${protocol}://${host}`;
}

export function getSteamReturnUrl(request: Request): string {
  return new URL("/auth/steam/return", getRequestOrigin(request)).toString();
}
