import { LANGUAGE_LABELS, STORAGE_KEY, TEAM_ORDER, TEAM_TO_WEAPON_TEAM } from "./constants.js";
import { clampSeed, clampWear } from "./utils.js";

const DEFAULT_AGENT_ID = "default";

export function loadSelections(catalog) {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return defaultSelections();
    }

    const parsed = JSON.parse(raw);
    return normalizeImportedSelections(parsed, catalog);
  } catch (error) {
    console.warn("Failed to read saved selections.", error);
    return defaultSelections();
  }
}

export function persistSelections(selections) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(selections));
}

export function loadLanguage() {
  try {
    const language = localStorage.getItem(`${STORAGE_KEY}:language`);
    return language && /^skins_[A-Za-z0-9-]+$/.test(language) ? language : "skins_en";
  } catch (_error) {
    return "skins_en";
  }
}

export function persistLanguage(language) {
  localStorage.setItem(`${STORAGE_KEY}:language`, language);
}

export function defaultSelections() {
  return {
    teams: {
      T: {
        knifeId: 0,
        knifePaintId: 0,
        knifeSeed: 1,
        knifeStattrak: false,
        agentId: DEFAULT_AGENT_ID,
        gloveId: 0,
        glovePaintId: 0,
        gloveSeed: 1,
        weapons: {}
      },
      CT: {
        knifeId: 0,
        knifePaintId: 0,
        knifeSeed: 1,
        knifeStattrak: false,
        agentId: DEFAULT_AGENT_ID,
        gloveId: 0,
        glovePaintId: 0,
        gloveSeed: 1,
        weapons: {}
      }
    }
  };
}

export function normalizeImportedSelections(payload, catalog) {
  if (!payload || typeof payload !== "object") {
    return defaultSelections();
  }

  if ("teams" in payload && payload.teams && typeof payload.teams === "object") {
    return {
      teams: {
        T: normalizeTeamSelections(payload.teams.T),
        CT: normalizeTeamSelections(payload.teams.CT)
      }
    };
  }

  if ("knifeId" in payload || "weapons" in payload) {
      const legacyTeam = {
        knifeId: Number(payload.knifeId) || 0,
        knifePaintId: 0,
        knifeSeed: 1,
        knifeStattrak: false,
        agentId: DEFAULT_AGENT_ID,
        gloveId: 0,
        glovePaintId: 0,
        gloveSeed: 1,
        weapons: normalizeWeaponSelections(payload.weapons)
    };

    return {
      teams: {
        T: cloneTeamSelections(legacyTeam),
        CT: cloneTeamSelections(legacyTeam)
      }
    };
  }

  const knifeRows = Array.isArray(payload.wp_player_knife) ? payload.wp_player_knife : [];
  const skinRows = Array.isArray(payload.wp_player_skins) ? payload.wp_player_skins : [];
  const normalized = defaultSelections();

  for (const team of TEAM_ORDER) {
    const teamId = TEAM_TO_WEAPON_TEAM[team];
    const knifeRow = knifeRows.find((row) => Number(row.weapon_team) === teamId);
    if (knifeRow?.knife && catalog) {
      const match = catalog.knifeOptions.find((knife) => knife.weaponName === knifeRow.knife);
      normalized.teams[team].knifeId = match?.weaponId ?? 0;
    }

    const teamSkinRows = skinRows.filter((row) => Number(row.weapon_team) === teamId);
    for (const row of teamSkinRows) {
      const weaponId = Number(row.weapon_defindex);
      if (!Number.isFinite(weaponId) || normalized.teams[team].weapons[String(weaponId)]) {
        continue;
      }

      normalized.teams[team].weapons[String(weaponId)] = {
        paintId: Number(row.weapon_paint_id) || 0,
        wear: clampWear(row.weapon_wear),
        seed: clampSeed(row.weapon_seed),
        stattrak: Boolean(row.weapon_stattrak)
      };
    }
  }

  return normalized;
}

function normalizeTeamSelections(team) {
  const agentId = String(team?.agentId ?? DEFAULT_AGENT_ID).trim();
  return {
    knifeId: Number(team?.knifeId) || 0,
    knifePaintId: Number(team?.knifePaintId) || 0,
    knifeSeed: clampSeed(team?.knifeSeed),
    knifeStattrak: Boolean(team?.knifeStattrak),
    agentId: !agentId || agentId.toLowerCase() === "null" ? DEFAULT_AGENT_ID : agentId,
    gloveId: Number(team?.gloveId) || 0,
    glovePaintId: Number(team?.glovePaintId) || 0,
    gloveSeed: clampSeed(team?.gloveSeed),
    weapons: normalizeWeaponSelections(team?.weapons)
  };
}

function normalizeWeaponSelections(weapons) {
  if (!weapons || typeof weapons !== "object") {
    return {};
  }

  const normalized = {};
  for (const [weaponId, value] of Object.entries(weapons)) {
    const numericWeaponId = Number(weaponId);
    if (!Number.isFinite(numericWeaponId) || !value || typeof value !== "object") {
      continue;
    }

    normalized[String(numericWeaponId)] = {
      paintId: Number(value.paintId) || 0,
      wear: clampWear(value.wear),
      seed: clampSeed(value.seed),
      stattrak: Boolean(value.stattrak)
    };
  }

  return normalized;
}

function cloneTeamSelections(team) {
  return {
    knifeId: team.knifeId,
    knifePaintId: team.knifePaintId,
    knifeSeed: team.knifeSeed,
    knifeStattrak: team.knifeStattrak,
    agentId: team.agentId,
    gloveId: team.gloveId,
    glovePaintId: team.glovePaintId,
    gloveSeed: team.gloveSeed,
    weapons: Object.fromEntries(
      Object.entries(team.weapons).map(([weaponId, selection]) => [
        weaponId,
        {
          paintId: selection.paintId,
          wear: selection.wear,
          seed: selection.seed,
          stattrak: Boolean(selection.stattrak)
        }
      ])
    )
  };
}
