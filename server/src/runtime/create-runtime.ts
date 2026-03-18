import { authService } from "../auth/runtime";
import { createAuthController } from "../controllers/auth-controller";
import { createHealthController } from "../controllers/health-controller";
import { createLoadoutController } from "../controllers/loadout-controller";
import { pool } from "../db/pool";
import { createAuthenticate } from "../middleware/authenticate";
import { LoadoutRepository } from "../repositories/loadout-repository";
import { LoadoutService } from "../services/loadout-service";

export function createRuntime() {
  const loadoutRepository = new LoadoutRepository(pool);
  const loadoutService = new LoadoutService(loadoutRepository);

  return {
    authService,
    authenticate: createAuthenticate(authService),
    authController: createAuthController(authService),
    healthController: createHealthController(pool),
    loadoutController: createLoadoutController(loadoutService)
  };
}

export type AppRuntime = ReturnType<typeof createRuntime>;
