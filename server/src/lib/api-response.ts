import type { Response } from "express";

export interface ErrorResponseOptions {
  code?: string;
  details?: unknown;
}

function timestamp(): string {
  return new Date().toISOString();
}

export function sendSuccess<T>(response: Response, data: T, status = 200): Response {
  return response.status(status).json({
    success: true,
    data,
    timestamp: timestamp()
  });
}

export function sendError(
  response: Response,
  status: number,
  error: string,
  options: ErrorResponseOptions = {}
): Response {
  const payload: {
    code?: string;
    details?: unknown;
    error: string;
    success: false;
    timestamp: string;
  } = {
    success: false,
    error,
    timestamp: timestamp()
  };

  if (options.code) {
    payload.code = options.code;
  }

  if (options.details !== undefined) {
    payload.details = options.details;
  }

  return response.status(status).json(payload);
}
