import { z } from "zod";
import { isWeaponAllowedForTeam } from "../constants/weapons";

const MAX_WEAPON_ENTRIES_PER_TEAM = 128;
const STEAM_ID_64_PATTERN = /^\d{17}$/;
const MAX_STEAM_DISPLAY_NAME_LENGTH = 255;
const MAX_AVATAR_URL_LENGTH = 500;

export const steamIdSchema = z
  .string()
  .trim()
  .regex(STEAM_ID_64_PATTERN, "steamId must be a valid SteamID64.");

const weaponDefindexSchema = z.string().regex(/^\d{1,6}$/);

const weaponSelectionSchema = z
  .object({
    paintId: z.coerce.number().int().min(0),
    wear: z.coerce.number().min(0).max(1),
    seed: z.coerce.number().int().min(1).max(999),
    stattrak: z.coerce.boolean().default(false)
  })
  .strict();

const weaponsSchema = z
  .record(weaponDefindexSchema, weaponSelectionSchema)
  .superRefine((weapons, context) => {
    const weaponCount = Object.keys(weapons).length;
    if (weaponCount > MAX_WEAPON_ENTRIES_PER_TEAM) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: `A team loadout may contain at most ${MAX_WEAPON_ENTRIES_PER_TEAM} weapon selections.`
      });
    }
  });

const teamLoadoutSchema = z
  .object({
    knifeId: z.coerce.number().int().min(0),
    knifePaintId: z.coerce.number().int().min(0),
    knifeSeed: z.coerce.number().int().min(1).max(999),
    knifeStattrak: z.coerce.boolean(),
    agentId: z.string().trim().min(1).max(255),
    gloveId: z.coerce.number().int().min(0),
    glovePaintId: z.coerce.number().int().min(0),
    gloveSeed: z.coerce.number().int().min(1).max(999),
    weapons: weaponsSchema
  })
  .strict();

export const loadoutSchema = z
  .object({
    teams: z
      .object({
        T: teamLoadoutSchema,
        CT: teamLoadoutSchema
      })
      .strict()
  })
  .superRefine((loadout, context) => {
    for (const [team, teamLoadout] of Object.entries(loadout.teams) as Array<["T" | "CT", typeof loadout.teams.T]>) {
      for (const weaponId of Object.keys(teamLoadout.weapons)) {
        if (!isWeaponAllowedForTeam(Number(weaponId), team)) {
          context.addIssue({
            code: z.ZodIssueCode.custom,
            message: `Weapon ${weaponId} is not available for the ${team} loadout.`,
            path: ["teams", team, "weapons", weaponId]
          });
        }
      }
    }
  })
  .strict();
z
    .object({
        steamId: steamIdSchema,
        loadout: loadoutSchema
    })
    .strict();
export const sessionUserSchema = z
  .object({
    steamId: steamIdSchema,
    displayName: z.string().min(1).max(MAX_STEAM_DISPLAY_NAME_LENGTH),
    avatar: z.string().max(MAX_AVATAR_URL_LENGTH)
  })
  .strict();

export type Loadout = z.infer<typeof loadoutSchema>;
export type SessionUser = z.infer<typeof sessionUserSchema>;
