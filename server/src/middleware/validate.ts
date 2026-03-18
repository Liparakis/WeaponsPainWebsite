import type { RequestHandler } from "express";
import type { ZodType } from "zod";

export function createValidate<T>(schema: ZodType<T>, property: "body" | "params" | "query" = "body"): RequestHandler {
  return (request, _response, next) => {
    try {
      const parsedValue = schema.parse(request[property]);
      Object.assign(request, { [property]: parsedValue });
      next();
    } catch (error) {
      next(error);
    }
  };
}
