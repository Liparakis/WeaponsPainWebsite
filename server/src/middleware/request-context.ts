import crypto from "node:crypto";

import type { RequestHandler } from "express";

const REQUEST_ID_PATTERN = /^[A-Za-z0-9-]{1,100}$/;

export const requestContext: RequestHandler = (request, response, next) => {
  const requestIdHeader = request.header("x-request-id");
  const trimmedRequestId = typeof requestIdHeader === "string" ? requestIdHeader.trim() : "";
  const requestId = REQUEST_ID_PATTERN.test(trimmedRequestId)
    ? trimmedRequestId
    : crypto.randomUUID();

  request.requestId = requestId;
  response.setHeader("x-request-id", requestId);
  next();
};
