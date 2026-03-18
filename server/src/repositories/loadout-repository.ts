import type { Pool, PoolConnection, RowDataPacket } from "mysql2/promise";
import { z } from "zod";

import { KNIFE_LOOKUP } from "../constants/knives";
import { isWeaponAllowedForTeam } from "../constants/weapons";
import type { Loadout } from "../validation/loadout-schemas";

const TEAM_TO_WEAPON_TEAM = Object.freeze({ T: 2, CT: 3 } as const);
const WEAPON_TEAM_TO_TEAM = Object.freeze({ 2: "T", 3: "CT" } as const);
const KNIFE_IDS = new Set(Object.keys(KNIFE_LOOKUP).map((knifeId) => Number(knifeId)));
const GLOVE_IDS = new Set([0, 4725, 5027, 5030, 5031, 5032, 5033, 5034, 5035]);
const DEFAULT_AGENT_ID = "default";

const skinRowSchema = z
  .object({
    steamid: z.string(),
    weapon_defindex: z.coerce.number().int().nonnegative(),
    weapon_paint_id: z.coerce.number().int().nonnegative(),
    weapon_wear: z.coerce.number().min(0).max(1),
    weapon_seed: z.coerce.number().int().min(0).max(999),
    weapon_stattrak: z.coerce.number().int().min(0).max(1).default(0),
    weapon_team: z.coerce.number().int()
  })
  .strict();

const knifeRowSchema = z
  .object({
    steamid: z.string(),
    knife: z.string(),
    weapon_team: z.coerce.number().int()
  })
  .strict();

function createEmptyLoadout(): Loadout {
  return {
    teams: {
      T: { knifeId: 0, knifePaintId: 0, knifeSeed: 1, knifeStattrak: false, agentId: DEFAULT_AGENT_ID, gloveId: 0, glovePaintId: 0, gloveSeed: 1, weapons: {} },
      CT: { knifeId: 0, knifePaintId: 0, knifeSeed: 1, knifeStattrak: false, agentId: DEFAULT_AGENT_ID, gloveId: 0, glovePaintId: 0, gloveSeed: 1, weapons: {} }
    }
  };
}

export class LoadoutRepository {
  constructor(private readonly pool: Pool) {}

  async getLoadout(steamId: string): Promise<Loadout & { teams: { T: Loadout["teams"]["T"] & { knifeWeaponName?: string }, CT: Loadout["teams"]["CT"] & { knifeWeaponName?: string } } }> {
    const [skinRows] = await this.pool.execute<RowDataPacket[]>(
      `SELECT steamid, weapon_defindex, weapon_paint_id, weapon_wear, weapon_seed, weapon_stattrak, weapon_team
       FROM wp_player_skins
       WHERE steamid = ?`,
      [steamId]
    );

    const [knifeRows] = await this.pool.execute<RowDataPacket[]>(
      `SELECT steamid, knife, weapon_team
       FROM wp_player_knife
       WHERE steamid = ?`,
      [steamId]
    );

    const [agentRows] = await this.pool.execute<RowDataPacket[]>(
      `SELECT *
       FROM wp_player_agents
       WHERE steamid = ?`,
      [steamId]
    );

    const gloveTableColumns = await getTableColumns(this.pool, "wp_player_gloves");
    const [gloveRows] = gloveTableColumns.length > 0
      ? await this.pool.execute<RowDataPacket[]>(
          `SELECT *
           FROM wp_player_gloves
           WHERE steamid = ?`,
          [steamId]
        )
      : [[] as RowDataPacket[]];

    const loadout = createEmptyLoadout() as Loadout & {
      teams: {
        T: Loadout["teams"]["T"] & { knifeWeaponName?: string };
        CT: Loadout["teams"]["CT"] & { knifeWeaponName?: string };
      };
    };

    for (const row of skinRows) {
      const parsedRow = skinRowSchema.parse(row);
      const team = WEAPON_TEAM_TO_TEAM[parsedRow.weapon_team as 2 | 3];
      if (!team) {
        continue;
      }

      if (KNIFE_IDS.has(parsedRow.weapon_defindex)) {
        loadout.teams[team].knifePaintId = parsedRow.weapon_paint_id;
        loadout.teams[team].knifeSeed = parsedRow.weapon_seed;
        loadout.teams[team].knifeStattrak = Boolean(parsedRow.weapon_stattrak);
        continue;
      }

      if (GLOVE_IDS.has(parsedRow.weapon_defindex)) {
        loadout.teams[team].gloveId = parsedRow.weapon_defindex;
        loadout.teams[team].glovePaintId = parsedRow.weapon_paint_id;
        loadout.teams[team].gloveSeed = parsedRow.weapon_seed;
        continue;
      }

      loadout.teams[team].weapons[String(parsedRow.weapon_defindex)] = {
        paintId: parsedRow.weapon_paint_id,
        wear: parsedRow.weapon_wear,
        seed: parsedRow.weapon_seed,
        stattrak: Boolean(parsedRow.weapon_stattrak)
      };
    }

    for (const row of knifeRows) {
      const parsedRow = knifeRowSchema.parse(row);
      const team = WEAPON_TEAM_TO_TEAM[parsedRow.weapon_team as 2 | 3];
      if (!team) {
        continue;
      }

      loadout.teams[team].knifeWeaponName = parsedRow.knife;
    }

    for (const row of agentRows) {
      if (typeof row.agent_t === "string" && isPersistedAgentId(row.agent_t)) {
        loadout.teams.T.agentId = row.agent_t.trim();
      }

      if (typeof row.agent_ct === "string" && isPersistedAgentId(row.agent_ct)) {
        loadout.teams.CT.agentId = row.agent_ct.trim();
      }

      const parsedTeam = pickNumber(row, ["weapon_team", "team", "team_id"]);
      const parsedAgent = pickString(row, ["agent", "model", "agent_id", "player_model"]);
      const team = WEAPON_TEAM_TO_TEAM[parsedTeam as 2 | 3];
      if (!team || !parsedAgent || !isPersistedAgentId(parsedAgent)) {
        continue;
      }

      loadout.teams[team].agentId = parsedAgent;
    }

    for (const row of gloveRows) {
      const parsedTeam = pickNumber(row, ["weapon_team", "team", "team_id"]);
      const parsedGloveId = pickNumber(row, ["weapon_defindex", "glove_defindex", "glove_id", "weapon_id"]);
      const parsedPaintId = pickNumber(row, ["weapon_paint_id", "glove_paint_id", "paint_id", "paint"]);
      const team = WEAPON_TEAM_TO_TEAM[parsedTeam as 2 | 3];
      if (!team || parsedGloveId === null) {
        continue;
      }

      loadout.teams[team].gloveId = parsedGloveId;
      if (parsedPaintId !== null) {
        loadout.teams[team].glovePaintId = parsedPaintId;
      }
    }

    return loadout;
  }

  async saveLoadout(
    steamId: string,
    loadout: Loadout,
    knifeResolver: (knifeId: number) => string | null
  ): Promise<void> {
    const connection = await this.pool.getConnection();

    try {
      await connection.beginTransaction();

      const agentTableColumns = await getTableColumns(connection, "wp_player_agents");
      const gloveTableColumns = await getTableColumns(connection, "wp_player_gloves");
      const agentTeamColumn = pickExistingColumn(agentTableColumns, ["weapon_team", "team", "team_id"]);
      const agentValueColumn = pickExistingColumn(agentTableColumns, ["agent", "model", "agent_id", "player_model"]);
      const gloveTeamColumn = pickExistingColumn(gloveTableColumns, ["weapon_team", "team", "team_id"]);
      const gloveIdColumn = pickExistingColumn(gloveTableColumns, ["weapon_defindex", "glove_defindex", "glove_id", "weapon_id"]);
      const glovePaintColumn = pickExistingColumn(gloveTableColumns, ["weapon_paint_id", "glove_paint_id", "paint_id", "paint"]);
      const hasAgentWideColumns = agentTableColumns.includes("agent_t") || agentTableColumns.includes("agent_ct");

      await connection.execute("DELETE FROM wp_player_skins WHERE steamid = ?", [steamId]);
      await connection.execute("DELETE FROM wp_player_knife WHERE steamid = ?", [steamId]);
      if (agentTableColumns.length > 0) {
        await connection.execute("DELETE FROM wp_player_agents WHERE steamid = ?", [steamId]);
      }
      if (gloveTableColumns.length > 0) {
        await connection.execute("DELETE FROM wp_player_gloves WHERE steamid = ?", [steamId]);
      }

      for (const [team, teamLoadout] of Object.entries(loadout.teams)) {
        const weaponTeam = TEAM_TO_WEAPON_TEAM[team as keyof typeof TEAM_TO_WEAPON_TEAM];
        if (!weaponTeam) {
          continue;
        }

        const knifeWeaponName = knifeResolver(teamLoadout.knifeId);
        if (knifeWeaponName) {
          await connection.execute(
            `INSERT INTO wp_player_knife (steamid, knife, weapon_team)
             VALUES (?, ?, ?)`,
            [steamId, knifeWeaponName, weaponTeam]
          );
        }

        if (teamLoadout.agentId && teamLoadout.agentId !== DEFAULT_AGENT_ID && agentTeamColumn && agentValueColumn) {
          await insertDynamicRow(connection, "wp_player_agents", [
            { column: "steamid", value: steamId },
            { column: agentValueColumn, value: teamLoadout.agentId },
            { column: agentTeamColumn, value: weaponTeam }
          ]);
        } else if (hasAgentWideColumns && teamLoadout.agentId !== DEFAULT_AGENT_ID) {
          await upsertWideAgentRow(connection, steamId, team as "T" | "CT", teamLoadout.agentId, agentTableColumns);
        }

        if (teamLoadout.knifeId && teamLoadout.knifePaintId >= 0) {
          await connection.execute(
            `INSERT INTO wp_player_skins (
               steamid, weapon_defindex, weapon_paint_id, weapon_wear, weapon_seed, weapon_stattrak, weapon_team
             ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [
              steamId,
              teamLoadout.knifeId,
              Number(teamLoadout.knifePaintId) || 0,
              0,
              Number(teamLoadout.knifeSeed) || 1,
              teamLoadout.knifeStattrak ? 1 : 0,
              weaponTeam
            ]
          );
        }

        if (teamLoadout.gloveId >= 0 && teamLoadout.glovePaintId >= 0) {
          if (gloveTeamColumn && gloveIdColumn) {
            const gloveFields = [
              { column: "steamid", value: steamId },
              { column: gloveTeamColumn, value: weaponTeam },
              { column: gloveIdColumn, value: teamLoadout.gloveId }
            ];

            if (glovePaintColumn) {
              gloveFields.push({ column: glovePaintColumn, value: Number(teamLoadout.glovePaintId) || 0 });
            }

            await insertDynamicRow(connection, "wp_player_gloves", gloveFields);
          }

          if (!glovePaintColumn) {
            await connection.execute(
              `INSERT INTO wp_player_skins (
                 steamid, weapon_defindex, weapon_paint_id, weapon_wear, weapon_seed, weapon_team
               ) VALUES (?, ?, ?, ?, ?, ?)`,
              [steamId, teamLoadout.gloveId, Number(teamLoadout.glovePaintId) || 0, 0, Number(teamLoadout.gloveSeed) || 1, weaponTeam]
            );
          } else if (!gloveTeamColumn || !gloveIdColumn) {
            await connection.execute(
              `INSERT INTO wp_player_skins (
                 steamid, weapon_defindex, weapon_paint_id, weapon_wear, weapon_seed, weapon_team
               ) VALUES (?, ?, ?, ?, ?, ?)`,
              [steamId, teamLoadout.gloveId, Number(teamLoadout.glovePaintId) || 0, 0, Number(teamLoadout.gloveSeed) || 1, weaponTeam]
            );
          }
        }

        for (const [weaponDefindex, selection] of Object.entries(teamLoadout.weapons)) {
          if (!isWeaponAllowedForTeam(Number(weaponDefindex), team as "T" | "CT")) {
            continue;
          }

          await connection.execute(
            `INSERT INTO wp_player_skins (
               steamid, weapon_defindex, weapon_paint_id, weapon_wear, weapon_seed, weapon_stattrak, weapon_team
             ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [
              steamId,
              Number(weaponDefindex),
              Number(selection.paintId) || 0,
              Number(selection.wear) || 0,
              Number(selection.seed) || 1,
              selection.stattrak ? 1 : 0,
              weaponTeam
            ]
          );
        }
      }

      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }
}

async function getTableColumns(executor: Pool | PoolConnection, tableName: string): Promise<string[]> {
  try {
    const [rows] = await executor.query<RowDataPacket[]>(`SHOW COLUMNS FROM \`${tableName}\``);
    return rows
      .map((row) => row.Field)
      .filter((field): field is string => typeof field === "string");
  } catch {
    return [];
  }
}

function pickExistingColumn(columns: string[], candidates: string[]): string | null {
  return candidates.find((candidate) => columns.includes(candidate)) ?? null;
}

async function insertDynamicRow(
  connection: PoolConnection,
  tableName: string,
  fields: Array<{ column: string; value: number | string }>
): Promise<void> {
  const columns = fields.map((field) => `\`${field.column}\``).join(", ");
  const placeholders = fields.map(() => "?").join(", ");
  const values = fields.map((field) => field.value);

  await connection.execute(
    `INSERT INTO \`${tableName}\` (${columns})
     VALUES (${placeholders})`,
    values
  );
}

async function upsertWideAgentRow(
  connection: PoolConnection,
  steamId: string,
  team: "T" | "CT",
  agentId: string,
  agentTableColumns: string[]
): Promise<void> {
  const targetColumn =
    team === "T" && agentTableColumns.includes("agent_t")
      ? "agent_t"
      : team === "CT" && agentTableColumns.includes("agent_ct")
        ? "agent_ct"
        : null;

  if (!targetColumn) {
    return;
  }

  await connection.execute(
    `INSERT INTO \`wp_player_agents\` (\`steamid\`, \`${targetColumn}\`)
     VALUES (?, ?)
     ON DUPLICATE KEY UPDATE \`${targetColumn}\` = VALUES(\`${targetColumn}\`)`,
    [steamId, agentId]
  );
}

function pickNumber(row: RowDataPacket, candidateKeys: string[]): number | null {
  for (const key of candidateKeys) {
    const value = Number(row[key]);
    if (Number.isFinite(value)) {
      return value;
    }
  }

  return null;
}

function pickString(row: RowDataPacket, candidateKeys: string[]): string | null {
  for (const key of candidateKeys) {
    const value = row[key];
    if (typeof value === "string" && value.trim()) {
      return value.trim();
    }
  }

  for (const [key, value] of Object.entries(row)) {
    if (candidateKeys.includes(key) || key === "steamid") {
      continue;
    }

    if (typeof value === "string" && value.trim()) {
      return value.trim();
    }
  }

  return null;
}

function isPersistedAgentId(value: string): boolean {
  const normalized = value.trim().toLowerCase();
  return normalized !== "" && normalized !== "null" && normalized !== DEFAULT_AGENT_ID;
}
