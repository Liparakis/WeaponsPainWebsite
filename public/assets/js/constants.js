export const STORAGE_KEY = "csskin-loadout-v1";
export const TEAM_ORDER = ["T", "CT"];
export const TEAM_TO_WEAPON_TEAM = { T: 2, CT: 3 };
export const TEAM_LABELS = { T: "Terrorist", CT: "Counter-Terrorist" };
export const BOTH_TEAMS = Object.freeze(["T", "CT"]);

export const WEAPON_NAME_TO_ALLOWED_TEAMS = Object.freeze({
  weapon_ak47: ["T"],
  weapon_aug: ["CT"],
  weapon_famas: ["CT"],
  weapon_g3sg1: ["T"],
  weapon_galilar: ["T"],
  weapon_glock: ["T"],
  weapon_hkp2000: ["CT"],
  weapon_m4a1: ["CT"],
  weapon_m4a1_silencer: ["CT"],
  weapon_mac10: ["T"],
  weapon_mag7: ["CT"],
  weapon_mp9: ["CT"],
  weapon_sawedoff: ["T"],
  weapon_scar20: ["CT"],
  weapon_sg556: ["T"],
  weapon_tec9: ["T"],
  weapon_usp_silencer: ["CT"]
});

export const LANGUAGE_LABELS = {
  "skins_bg": "Bulgarian",
  "skins_en": "English",
  "skins_cs": "Czech",
  "skins_da": "Danish",
  "skins_de": "German",
  "skins_el": "Greek",
  "skins_es-ES": "Spanish (ES)",
  "skins_es-MX": "Spanish (MX)",
  "skins_fi": "Finnish",
  "skins_fr": "French",
  "skins_hu": "Hungarian",
  "skins_it": "Italian",
  "skins_ja": "Japanese",
  "skins_ko": "Korean",
  "skins_nl": "Dutch",
  "skins_no": "Norwegian",
  "skins_pl": "Polish",
  "skins_pt-BR": "Portuguese (BR)",
  "skins_pt-PT": "Portuguese (PT)",
  "skins_ro": "Romanian",
  "skins_ru": "Russian",
  "skins_sv": "Swedish",
  "skins_th": "Thai",
  "skins_tr": "Turkish",
  "skins_uk": "Ukrainian",
  "skins_vi": "Vietnamese",
  "skins_zh-CN": "Chinese (CN)",
  "skins_zh-TW": "Chinese (TW)"
};

export function getLanguageLabel(languageKey) {
  if (LANGUAGE_LABELS[languageKey]) {
    return LANGUAGE_LABELS[languageKey];
  }

  const locale = String(languageKey).replace(/^skins_/, "");
  if (!locale) {
    return languageKey;
  }

  return locale;
}

export const KNIFE_IDS = new Set([0, 500, 503, 505, 506, 507, 508, 509, 512, 514, 515, 516, 517, 518, 519, 520, 521, 522, 523, 525, 526]);

export const WEAR_PRESETS = [
  { label: "Factory New", value: 0.0 },
  { label: "Minimal Wear", value: 0.07 },
  { label: "Field-Tested", value: 0.15 },
  { label: "Well-Worn", value: 0.38 },
  { label: "Battle-Scarred", value: 0.45 }
];

export const SEARCH_DEBOUNCE_MS = 180;
export const STATUS_HIDE_MS = 2400;
export const SORT_OPTIONS = new Set(["name", "selected", "skin"]);

export const RARITY_COLORS = Object.freeze({
  covert: "#eb4b4b",
  classified: "#d32ce6",
  restricted: "#8847ff",
  milSpec: "#4b69ff",
  gold: "#e4ae39",
  default: "#4b69ff"
});

export function getAllowedTeamsForWeapon(weaponName) {
  return WEAPON_NAME_TO_ALLOWED_TEAMS[weaponName] ?? BOTH_TEAMS;
}
