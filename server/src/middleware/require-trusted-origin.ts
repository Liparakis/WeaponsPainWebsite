import { URL } from "node:url";

import type { RequestHandler } from "express";

import { config } from "../config";
import { AppError } from "../lib/app-error";
import { getRequestOrigin } from "../lib/request-origin";

const UNSAFE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export const requireTrustedOrigin: RequestHandler = (request, _response, next) => {
  const source = request.header("origin") || request.header("referer");
  const trustedOrigins = getTrustedOrigins(request);

  if (!UNSAFE_METHODS.has(request.method)) {
    next();
    return;
  }

  if (!source) {
    next(
      new AppError("Requests to this endpoint must include a trusted Origin or Referer header.", {
        statusCode: 403,
        code: "UNTRUSTED_ORIGIN"
      })
    );
    return;
  }

  try {
    const sourceUrl = new URL(source);
    if (!trustedOrigins.has(sourceUrl.origin)) {
      next(
        new AppError("Cross-site requests are not allowed for this endpoint.", {
          statusCode: 403,
          code: "UNTRUSTED_ORIGIN"
        })
      );
      return;
    }

    next();
  } catch {
    next(
      new AppError("Invalid request origin.", {
        statusCode: 400,
        code: "INVALID_ORIGIN"
      })
    );
  }
};

function getTrustedOrigins(request: Parameters<RequestHandler>[0]): Set<string> {
  return new Set<string>([config.baseUrl.origin, getRequestOrigin(request)]);
}
