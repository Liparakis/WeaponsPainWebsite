import { Router } from "express";

import { asyncHandler } from "../lib/async-handler";
import type { AppRuntime } from "../runtime/create-runtime";

export function createHealthRouter(runtime: AppRuntime): Router {
  const router = Router();

  router.get("/", asyncHandler(runtime.healthController.getHealth));

  return router;
}
