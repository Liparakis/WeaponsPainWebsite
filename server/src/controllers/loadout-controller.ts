import type { Request, Response } from "express";

import type { LoadoutService } from "../services/loadout-service";
import { sendSuccess } from "../lib/api-response";
import { setNoStore } from "../lib/response-headers";
import type { Loadout } from "../validation/loadout-schemas";

export function createLoadoutController(loadoutService: LoadoutService) {
  return {
    async getLoadout(request: Request, response: Response): Promise<Response> {
      setNoStore(response);

      const steamId = request.auth.steamId;
      const loadout = await loadoutService.getLoadoutForSteamId(steamId);

      return sendSuccess(response, {
        steamId,
        loadout
      });
    },

    async saveLoadout(request: Request, response: Response): Promise<Response> {
      setNoStore(response);

      const steamId = request.auth.steamId;
      const loadout = request.body as Loadout;
      await loadoutService.saveLoadoutForSteamId(steamId, loadout);

      return sendSuccess(response, {
        steamId,
        saved: true
      });
    }
  };
}
