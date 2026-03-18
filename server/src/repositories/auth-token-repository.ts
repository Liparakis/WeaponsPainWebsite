import type { Pool, RowDataPacket } from "mysql2/promise";
import { z } from "zod";

import { hashToken } from "../auth/token-hasher";

const authTokenRowSchema = z
  .object({
    steamid: z.string(),
    display_name: z.string().nullable(),
    avatar_url: z.string().nullable(),
    expires_at: z.coerce.date()
  })
  .strict();

export type AuthTokenRecord = z.infer<typeof authTokenRowSchema>;

export interface CreateAuthTokenInput {
  avatarUrl: string;
  displayName: string;
  expiresAt: Date;
  steamId: string;
  token: string;
}

export class AuthTokenRepository {
  constructor(private readonly pool: Pool) {}

  async createToken({
    steamId,
    token,
    displayName,
    avatarUrl,
    expiresAt
  }: CreateAuthTokenInput): Promise<void> {
    await this.pool.execute(
      `INSERT INTO website_auth_tokens (
         steamid, token_hash, display_name, avatar_url, expires_at
       ) VALUES (?, ?, ?, ?, ?)`,
      [steamId, hashToken(token), displayName || null, avatarUrl || null, expiresAt]
    );
  }

  async findValidToken(token: string): Promise<AuthTokenRecord | null> {
    const [rows] = await this.pool.execute<RowDataPacket[]>(
      `SELECT steamid, display_name, avatar_url, expires_at
       FROM website_auth_tokens
       WHERE token_hash = ?
         AND expires_at > UTC_TIMESTAMP()
       LIMIT 1`,
      [hashToken(token)]
    );

    const row = rows[0];
    return row ? authTokenRowSchema.parse(row) : null;
  }

  async touchToken(token: string): Promise<void> {
    await this.pool.execute(
      `UPDATE website_auth_tokens
       SET last_used_at = CURRENT_TIMESTAMP
       WHERE token_hash = ?`,
      [hashToken(token)]
    );
  }

  async revokeToken(token: string): Promise<void> {
    await this.pool.execute(
      `DELETE FROM website_auth_tokens
       WHERE token_hash = ?`,
      [hashToken(token)]
    );
  }
}
