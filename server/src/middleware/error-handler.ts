import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";

import { sendError } from "../lib/api-response";
import { AppError, NotFoundError, ValidationError } from "../lib/app-error";
import { logger } from "../lib/logger";

export function notFoundHandler(request: Request, _response: Response, next: NextFunction): void {
  next(new NotFoundError(`Cannot ${request.method} ${request.originalUrl}`));
}

export function errorHandler(
  error: unknown,
  request: Request,
  response: Response,
  _next: NextFunction
): Response {
  const normalizedError = normalizeError(error);

  logger.error("http.request_failed", {
    requestId: request.requestId,
    method: request.method,
    path: request.originalUrl,
    statusCode: normalizedError.statusCode,
    error: normalizedError
  });

  return sendError(
    response,
    normalizedError.statusCode,
    normalizedError.expose ? normalizedError.message : "Internal server error.",
    {
      code: normalizedError.code,
      details: normalizedError.expose ? normalizedError.details : undefined
    }
  );
}

function normalizeError(error: unknown): AppError {
  if (error instanceof AppError) {
    return error;
  }

  if (isPayloadTooLargeError(error)) {
    return new AppError("Request payload is too large.", {
      statusCode: 413,
      code: "PAYLOAD_TOO_LARGE"
    });
  }

  if (isMalformedJsonError(error)) {
    return new ValidationError("Malformed JSON request body.");
  }

  if (error instanceof ZodError) {
    return new ValidationError("Invalid request.", error.flatten());
  }

  if (error instanceof Error) {
    return new AppError(error.message || "Internal server error.", {
      statusCode: 500,
      code: "INTERNAL_ERROR",
      expose: false,
      cause: error
    });
  }

  return new AppError("Internal server error.", {
    statusCode: 500,
    code: "INTERNAL_ERROR",
    expose: false,
    details: { received: typeof error }
  });
}

function isPayloadTooLargeError(error: unknown): error is { type: "entity.too.large" } {
  return (
    typeof error === "object" &&
    error !== null &&
    "type" in error &&
    error.type === "entity.too.large"
  );
}

function isMalformedJsonError(error: unknown): error is { type: "entity.parse.failed" } {
  return (
    typeof error === "object" &&
    error !== null &&
    "type" in error &&
    error.type === "entity.parse.failed"
  );
}
