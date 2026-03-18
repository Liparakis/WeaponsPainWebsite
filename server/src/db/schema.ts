import type { RowDataPacket } from "mysql2/promise";

import { pool } from "./pool";

export async function initializeDatabase(): Promise<void> {
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS wp_player_skins (
      steamid VARCHAR(18) NOT NULL,
      weapon_team INT NOT NULL,
      weapon_defindex INT NOT NULL,
      weapon_paint_id INT NOT NULL,
      weapon_wear FLOAT NOT NULL DEFAULT 0.000001,
      weapon_seed INT NOT NULL DEFAULT 0,
      weapon_nametag VARCHAR(128) NULL,
      weapon_stattrak TINYINT(1) NOT NULL DEFAULT 0,
      weapon_stattrak_count INT NOT NULL DEFAULT 0,
      weapon_sticker_0 VARCHAR(128) NOT NULL DEFAULT '0;0;0;0;0;0;0',
      weapon_sticker_1 VARCHAR(128) NOT NULL DEFAULT '0;0;0;0;0;0;0',
      weapon_sticker_2 VARCHAR(128) NOT NULL DEFAULT '0;0;0;0;0;0;0',
      weapon_sticker_3 VARCHAR(128) NOT NULL DEFAULT '0;0;0;0;0;0;0',
      weapon_sticker_4 VARCHAR(128) NOT NULL DEFAULT '0;0;0;0;0;0;0',
      weapon_keychain VARCHAR(128) NOT NULL DEFAULT '0;0;0;0;0',
      PRIMARY KEY (steamid, weapon_team, weapon_defindex)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS wp_player_knife (
      steamid VARCHAR(18) NOT NULL,
      weapon_team INT NOT NULL,
      knife VARCHAR(64) NOT NULL,
      PRIMARY KEY (steamid, weapon_team)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS wp_player_agents (
      steamid VARCHAR(18) NOT NULL,
      weapon_team INT NOT NULL,
      agent VARCHAR(255) NOT NULL,
      PRIMARY KEY (steamid, weapon_team)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await ensureColumnExists("wp_player_agents", "agent", "VARCHAR(255) NOT NULL DEFAULT 'null'");

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS website_auth_tokens (
      token_id BIGINT NOT NULL AUTO_INCREMENT,
      steamid VARCHAR(18) NOT NULL,
      token_hash CHAR(64) NOT NULL,
      display_name VARCHAR(255) NULL,
      avatar_url VARCHAR(500) NULL,
      expires_at DATETIME NOT NULL,
      created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
      last_used_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (token_id),
      UNIQUE KEY website_auth_tokens_token_hash_uq (token_hash),
      KEY website_auth_tokens_steamid_idx (steamid),
      KEY website_auth_tokens_expires_at_idx (expires_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.execute(`
    DELETE FROM website_auth_tokens
    WHERE expires_at <= UTC_TIMESTAMP()
  `);
}

async function ensureColumnExists(tableName: string, columnName: string, definition: string): Promise<void> {
  const [rows] = await pool.query<RowDataPacket[]>(
    `SHOW COLUMNS FROM \`${tableName}\` LIKE ?`,
    [columnName]
  );

  if (rows.length > 0) {
    return;
  }

  await pool.execute(`
    ALTER TABLE \`${tableName}\`
    ADD COLUMN \`${columnName}\` ${definition}
  `);
}
