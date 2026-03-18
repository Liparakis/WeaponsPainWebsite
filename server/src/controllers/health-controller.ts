import type { Request, Response } from "express";
import type { Pool, RowDataPacket } from "mysql2/promise";

import { sendSuccess } from "../lib/api-response";

export function createHealthController(pool: Pool) {
  return {
    async getHealth(_request: Request, response: Response): Promise<Response> {
      const [rows] = await pool.execute<RowDataPacket[]>("SELECT 1 AS ok");
      const firstRow = rows[0] as (RowDataPacket & { ok?: number }) | undefined;

      return sendSuccess(response, {
        status: "ok",
        database: firstRow?.ok === 1 ? "connected" : "unknown"
      });
    }
  };
}
