import { readdir } from "node:fs/promises";
import path from "node:path";

import { Router } from "express";

import { config } from "../config";
import { sendSuccess } from "../lib/api-response";

export function createCatalogRouter(): Router {
  const router = Router();

  router.get("/languages", async (_request, response) => {
    const dataDir = path.join(config.publicDir, "data");
    const entries = await readdir(dataDir, { withFileTypes: true });
    const languages = entries
      .filter((entry) => entry.isFile())
      .map((entry) => entry.name)
      .filter((name) => /^skins_[A-Za-z0-9-]+\.json$/.test(name))
      .map((name) => name.replace(/\.json$/i, ""))
      .sort((left, right) => left.localeCompare(right));

    return sendSuccess(response, { languages });
  });

  return router;
}
