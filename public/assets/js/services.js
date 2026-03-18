import { getAllowedTeamsForWeapon, KNIFE_IDS } from "./constants.js";
import {
  cleanItemDisplayName,
  cleanKnifeName,
  deriveVisualRarity,
  deriveWeaponCategory,
  formatWeaponName,
  normalizeImageUrl,
  sanitizeCatalogText
} from "./utils.js";

export async function fetchCatalog(language) {
  const agentsLanguage = language.replace("skins_", "agents_");
  const glovesLanguage = language.replace("skins_", "gloves_");
  const [skinsResponse, agentsResponse, glovesResponse] = await Promise.all([
    fetch(`data/${language}.json`),
    fetch(`data/${agentsLanguage}.json`),
    fetch(`data/${glovesLanguage}.json`)
  ]);

  if (!skinsResponse.ok) {
    throw new Error(`Failed to load skins: ${skinsResponse.status}`);
  }

  const rawSkins = await skinsResponse.json();
  const rawAgents = agentsResponse.ok ? await agentsResponse.json() : [];
  const rawGloves = glovesResponse.ok ? await glovesResponse.json() : [];
  return buildCatalog(rawSkins, rawAgents, rawGloves);
}

export async function fetchSession() {
  const response = await fetch("/api/auth/session");
  const payload = await response.json();

  if (!response.ok || !payload.success) {
    throw new Error(payload.error || "Failed to load session.");
  }

  return payload.data;
}

export async function fetchAvailableLanguages() {
  const response = await fetch("/api/catalog/languages");
  const payload = await response.json();

  if (!response.ok || !payload.success) {
    throw new Error(payload.error || "Failed to load language options.");
  }

  return Array.isArray(payload.data?.languages) ? payload.data.languages : [];
}

export async function fetchLoadout() {
  const response = await fetch("/api/loadout");
  const payload = await response.json();

  if (!response.ok || !payload.success) {
    throw new Error(payload.error || "Failed to load from server.");
  }

  return payload.data.loadout;
}

export async function saveLoadout(loadout) {
  const response = await fetch("/api/loadout", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(loadout)
  });

  const payload = await response.json();
  if (!response.ok || !payload.success) {
    throw new Error(payload.error || "Failed to save to server.");
  }
}

export async function logout() {
  const response = await fetch("/auth/logout", { method: "POST" });
  const payload = await response.json();

  if (!response.ok || !payload.success) {
    throw new Error(payload.error || "Logout failed.");
  }
}

export async function verifyBackend() {
  const response = await fetch("/api/health", {
    headers: {
      Accept: "application/json"
    }
  });

  if (!response.ok) {
    throw new Error(`Backend responded with ${response.status}.`);
  }

  const payload = await response.json();
  if (!payload.success) {
    throw new Error(payload.error || "Backend health check failed.");
  }

  return true;
}

function buildCatalog(rawSkins, rawAgents, rawGloves) {
  const grouped = new Map();

  for (const skin of rawSkins) {
    const weaponId = Number(skin.weapon_defindex);
    const paintId = Number(skin.paint);
    const normalizedSkin = {
      weaponId,
      weaponName: skin.weapon_name,
      displayWeaponName: formatWeaponName(skin.weapon_name),
      category: deriveWeaponCategory(skin.weapon_name),
      paintId,
      paintName: sanitizeCatalogText(skin.paint_name),
      image: normalizeImageUrl(skin.image),
      legacyModel: Boolean(skin.legacy_model),
      rarity: deriveVisualRarity({ kind: KNIFE_IDS.has(weaponId) ? "knife" : "weapon", paintId })
    };

    if (!grouped.has(weaponId)) {
      grouped.set(weaponId, []);
    }

    grouped.get(weaponId).push(normalizedSkin);
  }

  const knifeOptions = [
    {
      weaponId: 0,
      weaponName: "weapon_knife",
      displayName: "Default knife",
      image: "img/skins/weapon_knife.png",
      rarity: deriveVisualRarity({ kind: "knife", paintId: 0 }),
      skins: [
        {
          paintId: 0,
          paintName: "Default",
          image: "img/skins/weapon_knife.png",
          rarity: deriveVisualRarity({ kind: "knife", paintId: 0 })
        }
      ]
    }
  ];

  const weapons = [];

  grouped.forEach((skins, weaponId) => {
    const sortedSkins = skins.sort((left, right) => left.paintName.localeCompare(right.paintName));
    const defaultSkin = sortedSkins.find((skin) => skin.paintId === 0) ?? sortedSkins[0];
    const entry = {
      weaponId,
      weaponName: defaultSkin.weaponName,
      displayWeaponName: defaultSkin.displayWeaponName,
      category: defaultSkin.category,
      allowedTeams: getAllowedTeamsForWeapon(defaultSkin.weaponName),
      defaultSkin,
      skins: sortedSkins,
      rarity: defaultSkin.rarity
    };

    if (KNIFE_IDS.has(weaponId)) {
      knifeOptions.push({
        weaponId,
        weaponName: entry.weaponName,
        displayName: cleanKnifeName(defaultSkin.paintName),
        image: defaultSkin.image,
        rarity: deriveVisualRarity({ kind: "knife", paintId: defaultSkin.paintId }),
        skins: sortedSkins.map((skin) => ({
          ...skin,
          rarity: deriveVisualRarity({ kind: "knife", paintId: skin.paintId })
        }))
      });
      return;
    }

    weapons.push(entry);
  });

  knifeOptions.sort((left, right) => left.displayName.localeCompare(right.displayName));
  weapons.sort((left, right) => left.displayWeaponName.localeCompare(right.displayWeaponName));

  return {
    knifeOptions,
    weapons,
    gloves: buildGloves(rawGloves),
    agentsByTeam: buildAgents(rawAgents)
  };
}

const DEFAULT_AGENT_IMAGE = "img/skins/default_agent.png";
const DEFAULT_AGENT_ID = "default";

function buildAgents(rawAgents) {
  const grouped = {
    T: [],
    CT: []
  };

  for (const agent of rawAgents) {
    const teamKey = Number(agent.team) === 2 ? "T" : Number(agent.team) === 3 ? "CT" : null;
    if (!teamKey) {
      continue;
    }

    const displayName = String(agent.agent_name || "Agent").replace(/^Agent\s*\|\s*/i, "").trim() || "Default";
    const rawModel = String(agent.model ?? "").trim();
    grouped[teamKey].push({
      id: !rawModel || rawModel.toLowerCase() === "null" ? DEFAULT_AGENT_ID : rawModel,
      displayName,
      shortLabel: displayName.slice(0, 1).toUpperCase(),
      image: agent.image ? normalizeImageUrl(agent.image) : DEFAULT_AGENT_IMAGE,
      rarity: deriveVisualRarity({ kind: "agent", paintId: displayName.length })
    });
  }

  for (const teamKey of ["T", "CT"]) {
    if (grouped[teamKey].length === 0) {
      grouped[teamKey].push({
        id: DEFAULT_AGENT_ID,
        displayName: "Default",
        shortLabel: "A",
        image: DEFAULT_AGENT_IMAGE,
        rarity: deriveVisualRarity({ kind: "agent", paintId: 0 })
      });
    }
  }

  return grouped;
}

function buildGloves(rawGloves) {
  const grouped = new Map();

  for (const glove of rawGloves) {
    const weaponId = Number(glove.weapon_defindex);
    const paintId = Number(glove.paint);
    const paintName = sanitizeCatalogText(glove.paint_name);
    const normalized = {
      weaponId,
      paintId,
      paintName,
      displayName: cleanItemDisplayName(paintName),
      image: glove.image ? normalizeImageUrl(glove.image) : "",
      rarity: deriveVisualRarity({ kind: "glove", paintId })
    };

    if (!grouped.has(weaponId)) {
      grouped.set(weaponId, []);
    }

    grouped.get(weaponId).push(normalized);
  }

  const defaultGroupedSkins = grouped.get(0) ?? [];
  grouped.delete(0);
  const defaultSkin = defaultGroupedSkins.find((skin) => skin.paintId === 0) ?? defaultGroupedSkins[0] ?? {
    weaponId: 0,
    paintId: 0,
    paintName: "Gloves | Default",
    displayName: "Default gloves",
    image: "",
    rarity: deriveVisualRarity({ kind: "glove", paintId: 0 })
  };

  const options = [
    {
      weaponId: 0,
      displayName: "Default gloves",
      image: defaultSkin.image,
      rarity: defaultSkin.rarity,
      skins: [
        {
          ...defaultSkin,
          displayName: "Default gloves"
        }
      ]
    }
  ];

  grouped.forEach((skins, weaponId) => {
    const sortedSkins = skins.sort((left, right) => left.paintName.localeCompare(right.paintName));
    const previewSkin = sortedSkins.find((skin) => skin.paintId !== 0) ?? sortedSkins[0];

    options.push({
      weaponId,
      displayName: previewSkin?.displayName || "Gloves",
      image: previewSkin?.image || "",
      rarity: deriveVisualRarity({ kind: "glove", paintId: previewSkin?.paintId ?? 0 }),
      skins: sortedSkins
    });
  });

  return options.sort((left, right) => left.displayName.localeCompare(right.displayName));
}
