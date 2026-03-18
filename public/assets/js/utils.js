import { RARITY_COLORS, WEAR_PRESETS } from "./constants.js";

export function clampWear(value) {
  const numeric = Number.parseFloat(value);
  if (Number.isNaN(numeric)) {
    return 0;
  }

  return Math.min(1, Math.max(0, Number(numeric.toFixed(2))));
}

export function clampSeed(value) {
  const numeric = Number.parseInt(value, 10);
  if (Number.isNaN(numeric)) {
    return 1;
  }

  return Math.min(999, Math.max(1, numeric));
}

export function getClosestWearPreset(wearValue) {
  const normalized = Number(clampWear(wearValue).toFixed(2));
  const closest = WEAR_PRESETS.reduce((best, preset) => {
    const currentDistance = Math.abs(preset.value - normalized);
    const bestDistance = Math.abs(best.value - normalized);
    return currentDistance < bestDistance ? preset : best;
  }, WEAR_PRESETS[0]);

  return closest.value.toFixed(2);
}

export function normalizeImageUrl(url) {
  const marker = "/website/";
  if (!url.includes(marker)) {
    return url;
  }

  return url.slice(url.indexOf(marker) + marker.length);
}

export function cleanKnifeName(name) {
  return splitPaintName(name).weaponLabel;
}

export function cleanItemDisplayName(name) {
  const sanitized = sanitizeCatalogText(name);
  if (!sanitized.includes("|")) {
    return sanitized.trim() || "Default";
  }

  return sanitized.split("|")[0].trim().replace(/^★\s*/u, "") || "Default";
}

export function splitPaintName(name) {
  const sanitized = sanitizeCatalogText(name).replace(/\s{2,}/g, " ").trim();
  const parts = sanitized.split("|").map((part) => part.trim()).filter(Boolean);

  if (parts.length >= 2) {
    return {
      weaponLabel: parts[0].replace(/^★\s*/u, ""),
      skinLabel: parts.slice(1).join(" | ") || "Default",
      fullLabel: `${parts[0].replace(/^★\s*/u, "")} | ${parts.slice(1).join(" | ")}`
    };
  }

  const fallback = parts[0] || sanitized || "Default";
  return {
    weaponLabel: fallback.replace(/^★\s*/u, ""),
    skinLabel: "Default",
    fullLabel: fallback.replace(/^★\s*/u, "")
  };
}

export function sanitizeCatalogText(value) {
  return String(value ?? "")
    .replaceAll("â˜…", "★")
    .replace(/\u00a0/g, " ")
    .trim();
}

export function formatWeaponName(name) {
  return name
    .replace(/^weapon_/, "")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

export function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function pluralize(count, singular, plural = `${singular}s`) {
  return `${count} ${count === 1 ? singular : plural}`;
}

export function deriveWeaponCategory(weaponName) {
  const normalized = weaponName.replace(/^weapon_/, "");

  if (["ak47", "m4a1", "m4a1_silencer", "famas", "galilar", "sg556", "aug"].includes(normalized)) {
    return "Rifle";
  }

  if (["awp", "ssg08", "scar20", "g3sg1"].includes(normalized)) {
    return "Sniper";
  }

  if (["glock", "hkp2000", "usp_silencer", "deagle", "elite", "fiveseven", "p250", "tec9", "cz75a", "revolver"].includes(normalized)) {
    return "Pistol";
  }

  if (["mac10", "mp9", "mp7", "ump45", "p90", "bizon", "mp5sd"].includes(normalized)) {
    return "SMG";
  }

  if (["nova", "xm1014", "mag7", "sawedoff"].includes(normalized)) {
    return "Shotgun";
  }

  if (["m249", "negev"].includes(normalized)) {
    return "Heavy";
  }

  return "Weapon";
}

export function deriveVisualRarity({ kind = "weapon", paintId = 0 }) {
  if (kind === "knife" || kind === "glove") {
    return createRarityTokens("gold");
  }

  if (kind === "agent") {
    return createRarityTokens("classified");
  }

  if (!paintId) {
    return createRarityTokens("milSpec");
  }

  const bucket = Number(paintId) % 12;

  if (bucket <= 1) {
    return createRarityTokens("covert");
  }

  if (bucket <= 4) {
    return createRarityTokens("classified");
  }

  if (bucket <= 7) {
    return createRarityTokens("restricted");
  }

  return createRarityTokens("milSpec");
}

export function createDebounced(fn, delay) {
  let timerId = null;

  return (...args) => {
    if (timerId) {
      window.clearTimeout(timerId);
    }

    timerId = window.setTimeout(() => {
      fn(...args);
    }, delay);
  };
}

function createRarityTokens(key) {
  const color = RARITY_COLORS[key] ?? RARITY_COLORS.default;
  return {
    key,
    color,
    glow: toRgba(color, 0.3),
    softGlow: toRgba(color, 0.18),
    strongGlow: toRgba(color, 0.5)
  };
}

function toRgba(hex, alpha) {
  const normalized = hex.replace("#", "");
  const value = normalized.length === 3
    ? normalized.split("").map((char) => `${char}${char}`).join("")
    : normalized;

  const red = Number.parseInt(value.slice(0, 2), 16);
  const green = Number.parseInt(value.slice(2, 4), 16);
  const blue = Number.parseInt(value.slice(4, 6), 16);

  return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
}
