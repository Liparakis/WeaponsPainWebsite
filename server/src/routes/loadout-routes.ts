import { Router } from "express";

import { asyncHandler } from "../lib/async-handler";
import { requireTrustedOrigin } from "../middleware/require-trusted-origin";
import { createValidate } from "../middleware/validate";
import type { AppRuntime } from "../runtime/create-runtime";
import { loadoutSchema } from "../validation/loadout-schemas";

export function createLoadoutRouter(runtime: AppRuntime): Router {
  const router = Router();

  router.use(runtime.authenticate);

  router.get("/", asyncHandler(runtime.loadoutController.getLoadout));

  router.post(
    "/",
    requireTrustedOrigin,
    createValidate(loadoutSchema),
    asyncHandler(runtime.loadoutController.saveLoadout)
  );

  return router;
}
