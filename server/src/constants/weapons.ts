const BOTH_TEAMS = ["T", "CT"] as const;

export const WEAPON_ID_TO_ALLOWED_TEAMS: Readonly<Record<number, readonly ("T" | "CT")[]>> = Object.freeze({
  7: ["T"],
  8: ["CT"],
  10: BOTH_TEAMS,
  13: BOTH_TEAMS,
  14: BOTH_TEAMS,
  16: BOTH_TEAMS,
  17: BOTH_TEAMS,
  19: BOTH_TEAMS,
  23: ["T"],
  24: ["CT"],
  25: BOTH_TEAMS,
  26: BOTH_TEAMS,
  27: BOTH_TEAMS,
  28: BOTH_TEAMS,
  29: BOTH_TEAMS,
  30: BOTH_TEAMS,
  31: BOTH_TEAMS,
  32: BOTH_TEAMS,
  33: ["CT"],
  34: BOTH_TEAMS,
  35: ["CT"],
  36: BOTH_TEAMS,
  38: ["CT"],
  39: ["T"],
  40: BOTH_TEAMS,
  60: BOTH_TEAMS,
  61: BOTH_TEAMS,
  63: ["CT"],
  64: ["T"],
  500: BOTH_TEAMS
});

export function isWeaponAllowedForTeam(weaponId: number, team: "T" | "CT"): boolean {
  const allowedTeams = WEAPON_ID_TO_ALLOWED_TEAMS[weaponId];
  return allowedTeams ? allowedTeams.includes(team) : true;
}
