import {
  getLanguageLabel,
  LANGUAGE_LABELS,
  SEARCH_DEBOUNCE_MS,
  SORT_OPTIONS,
  STATUS_HIDE_MS,
  TEAM_LABELS
} from "./constants.js";
import {
  renderAgentHero,
  renderEmptyState,
  renderGloveHero,
  renderKnifeHero,
  renderLoadingCards,
  updateStatus
} from "./render.js";
import {
  fetchAvailableLanguages,
  fetchCatalog,
  fetchLoadout,
  fetchSession,
  logout,
  saveLoadout,
  verifyBackend
} from "./services.js";
import {
  defaultSelections,
  loadLanguage,
  loadSelections,
  normalizeImportedSelections,
  persistLanguage,
  persistSelections
} from "./storage.js";
import {
  clampSeed,
  clampWear,
  createDebounced,
  getClosestWearPreset,
  splitPaintName
} from "./utils.js";

const state = {
  catalog: null,
  ui: {
    search: "",
    sort: "name",
    language: loadLanguage(),
    team: "T",
    weaponScrollTopByKey: {}
  },
  auth: {
    authenticated: false,
    steamId: "",
    displayName: "",
    avatar: ""
  },
  knifeDialog: {
    knifeId: 0,
    paintId: 0,
    seed: 1,
    stattrak: false,
    openMenu: null
  },
  agentDialog: {
    agentId: "",
    openMenu: null
  },
  gloveDialog: {
    gloveId: 0,
    paintId: 0,
    seed: 1,
    openMenu: null
  },
  selections: defaultSelections(),
  saveTimerId: null,
  statusTimerId: null,
  activeDialogWeaponId: null
};

const DEFAULT_GLOVE_IMAGES = {
  T: "img/skins/default_gloves_t.png",
  CT: "img/skins/default_gloves_ct.png"
};

const elements = {
  appMain: document.getElementById("appMain"),
  backendError: document.getElementById("backendError"),
  backendErrorMessage: document.getElementById("backendErrorMessage"),
  loginGate: document.getElementById("loginGate"),
  authenticatedApp: document.getElementById("authenticatedApp"),
  authStatus: document.getElementById("authStatus"),
  accountAvatar: document.getElementById("accountAvatar"),
  accountAvatarFallback: document.getElementById("accountAvatarFallback"),
  loginButton: document.getElementById("loginButton"),
  logoutButton: document.getElementById("logoutButton"),
  teamHeading: document.getElementById("teamHeading"),
  teamTabT: document.getElementById("teamTabT"),
  teamTabCT: document.getElementById("teamTabCT"),
  knifeCard: document.getElementById("knifeCard"),
  agentCard: document.getElementById("agentCard"),
  gloveCard: document.getElementById("gloveCard"),
  statusMessage: document.getElementById("statusMessage"),
  syncIndicatorText: document.getElementById("syncIndicatorText"),
  searchInput: document.getElementById("searchInput"),
  sortSelect: document.getElementById("sortSelect"),
  languageSelect: document.getElementById("languageSelect"),
  clearFiltersButton: document.getElementById("clearFiltersButton"),
  weaponsGrid: document.getElementById("weaponsGrid"),
  settingsDialog: document.getElementById("settingsDialog"),
  settingsForm: document.getElementById("settingsForm"),
  closeDialogButton: document.getElementById("closeDialogButton"),
  clearWeaponButton: document.getElementById("clearWeaponButton"),
  dialogTitle: document.getElementById("dialogTitle"),
  dialogImage: document.getElementById("dialogImage"),
  dialogSkinName: document.getElementById("dialogSkinName"),
  wearPreset: document.getElementById("wearPreset"),
  wearInput: document.getElementById("wearInput"),
  seedInput: document.getElementById("seedInput"),
  dialogStattrakInput: document.getElementById("dialogStattrakInput"),
  knifeDialog: document.getElementById("knifeDialog"),
  knifeDialogForm: document.getElementById("knifeDialogForm"),
  closeKnifeDialogButton: document.getElementById("closeKnifeDialogButton"),
  knifeDialogImage: document.getElementById("knifeDialogImage"),
  knifeDialogSkinName: document.getElementById("knifeDialogSkinName"),
  knifeDialogTypeButton: document.getElementById("knifeDialogTypeButton"),
  knifeDialogTypeMenu: document.getElementById("knifeDialogTypeMenu"),
  knifeDialogSkinButton: document.getElementById("knifeDialogSkinButton"),
  knifeDialogSkinMenu: document.getElementById("knifeDialogSkinMenu"),
  knifeDialogSeedInput: document.getElementById("knifeDialogSeedInput"),
  knifeDialogStattrakInput: document.getElementById("knifeDialogStattrakInput"),
  agentDialog: document.getElementById("agentDialog"),
  agentDialogForm: document.getElementById("agentDialogForm"),
  closeAgentDialogButton: document.getElementById("closeAgentDialogButton"),
  agentDialogImage: document.getElementById("agentDialogImage"),
  agentDialogName: document.getElementById("agentDialogName"),
  agentDialogButton: document.getElementById("agentDialogButton"),
  agentDialogMenu: document.getElementById("agentDialogMenu"),
  gloveDialog: document.getElementById("gloveDialog"),
  gloveDialogForm: document.getElementById("gloveDialogForm"),
  closeGloveDialogButton: document.getElementById("closeGloveDialogButton"),
  gloveDialogImage: document.getElementById("gloveDialogImage"),
  gloveDialogSkinName: document.getElementById("gloveDialogSkinName"),
  gloveDialogTypeButton: document.getElementById("gloveDialogTypeButton"),
  gloveDialogTypeMenu: document.getElementById("gloveDialogTypeMenu"),
  gloveDialogSkinButton: document.getElementById("gloveDialogSkinButton"),
  gloveDialogSkinMenu: document.getElementById("gloveDialogSkinMenu"),
  gloveDialogSeedInput: document.getElementById("gloveDialogSeedInput")
};

init();

async function init() {
  bindEvents();
  elements.languageSelect.value = state.ui.language;
  elements.sortSelect.value = state.ui.sort;
  renderLoadingCards(elements.weaponsGrid);

  try {
    await verifyBackend();
    showApp();
  } catch (error) {
    showBackendError(error.message || "The backend could not be reached.");
    return;
  }

  await populateLanguageOptions();
  await loadCatalogForLanguage(state.ui.language);
  await hydrateSession();
}

function bindEvents() {
  const applySearch = createDebounced((value) => {
    state.ui.search = value.trim();
    renderWeapons();
  }, SEARCH_DEBOUNCE_MS);

  elements.searchInput.addEventListener("input", (event) => {
    applySearch(event.target.value);
  });

  elements.sortSelect.addEventListener("change", (event) => {
    const nextSort = event.target.value;
    if (!SORT_OPTIONS.has(nextSort)) {
      return;
    }

    state.ui.sort = nextSort;
    renderWeapons();
  });

  elements.languageSelect.addEventListener("change", async (event) => {
    state.ui.language = event.target.value;
    persistLanguage(state.ui.language);
    await loadCatalogForLanguage(state.ui.language);
  });

  elements.clearFiltersButton.addEventListener("click", () => {
    rememberWeaponScroll();
    state.ui.search = "";
    state.ui.sort = "name";
    elements.searchInput.value = "";
    elements.sortSelect.value = "name";
    renderWeapons();
  });

  elements.weaponsGrid.addEventListener("scroll", () => {
    rememberWeaponScroll();
  });

  elements.teamTabT.addEventListener("click", () => setActiveTeam("T"));
  elements.teamTabCT.addEventListener("click", () => setActiveTeam("CT"));

  elements.loginButton.addEventListener("click", () => {
    window.location.href = "/auth/steam";
  });

  elements.logoutButton.addEventListener("click", async () => {
    try {
      await logout();
      state.auth = {
        authenticated: false,
        steamId: "",
        displayName: "",
        avatar: ""
      };
      renderAuth();
      showStatus("Logged out of Steam.", "success");
      setSyncIndicator("Signed out");
    } catch (error) {
      showStatus(error.message || "Could not log out.", "error", { autoHide: true });
      setSyncIndicator("Sync issue");
    }
  });

  elements.closeDialogButton.addEventListener("click", () => {
    elements.settingsDialog.close();
  });

  elements.closeKnifeDialogButton.addEventListener("click", () => {
    elements.knifeDialog.close();
  });

  elements.closeAgentDialogButton.addEventListener("click", () => {
    elements.agentDialog.close();
  });

  elements.closeGloveDialogButton.addEventListener("click", () => {
    elements.gloveDialog.close();
  });

  elements.wearPreset.addEventListener("change", (event) => {
    elements.wearInput.value = Number(event.target.value).toFixed(2);
  });

  elements.seedInput.addEventListener("input", (event) => {
    event.target.value = String(clampSeed(event.target.value));
  });

  elements.knifeDialog.addEventListener("close", () => {
    closeKnifeDialogMenus();
  });

  elements.knifeDialog.addEventListener("click", (event) => {
    if (!event.target.closest(".knife-dialog-dropdown")) {
      closeKnifeDialogMenus();
    }
  });

  elements.agentDialog.addEventListener("close", () => {
    closeAgentDialogMenus();
  });

  elements.agentDialog.addEventListener("click", (event) => {
    if (!event.target.closest(".knife-dialog-dropdown")) {
      closeAgentDialogMenus();
    }
  });

  elements.gloveDialog.addEventListener("close", () => {
    closeGloveDialogMenus();
  });

  elements.gloveDialog.addEventListener("click", (event) => {
    if (!event.target.closest(".knife-dialog-dropdown")) {
      closeGloveDialogMenus();
    }
  });

  elements.knifeDialogTypeButton.addEventListener("click", (event) => {
    event.preventDefault();
    toggleKnifeDialogMenu("type");
  });

  elements.knifeDialogSkinButton.addEventListener("click", (event) => {
    event.preventDefault();
    toggleKnifeDialogMenu("skin");
  });

  elements.knifeDialogSeedInput.addEventListener("input", (event) => {
    state.knifeDialog.seed = clampSeed(event.target.value);
    event.target.value = String(state.knifeDialog.seed);
  });

  elements.knifeDialogStattrakInput.addEventListener("change", (event) => {
    state.knifeDialog.stattrak = Boolean(event.target.checked);
  });

  elements.agentDialogButton.addEventListener("click", (event) => {
    event.preventDefault();
    toggleAgentDialogMenu("agent");
  });

  elements.gloveDialogTypeButton.addEventListener("click", (event) => {
    event.preventDefault();
    toggleGloveDialogMenu("type");
  });

  elements.gloveDialogSkinButton.addEventListener("click", (event) => {
    event.preventDefault();
    toggleGloveDialogMenu("skin");
  });

  elements.gloveDialogSeedInput.addEventListener("input", (event) => {
    state.gloveDialog.seed = clampSeed(event.target.value);
    event.target.value = String(state.gloveDialog.seed);
  });

  elements.knifeDialogTypeMenu.addEventListener("click", (event) => {
    const option = event.target.closest("[data-knife-id]");
    if (!option) {
      return;
    }

    state.knifeDialog.knifeId = Number(option.dataset.knifeId);
    renderKnifeDialogFields(state.knifeDialog.knifeId, state.knifeDialog.paintId, state.knifeDialog.seed, state.knifeDialog.stattrak);
    toggleKnifeDialogMenu(null);
  });

  elements.knifeDialogSkinMenu.addEventListener("click", (event) => {
    const option = event.target.closest("[data-paint-id]");
    if (!option) {
      return;
    }

    state.knifeDialog.paintId = Number(option.dataset.paintId);
    renderKnifeDialogFields(state.knifeDialog.knifeId, state.knifeDialog.paintId, state.knifeDialog.seed, state.knifeDialog.stattrak);
    toggleKnifeDialogMenu(null);
  });

  elements.agentDialogMenu.addEventListener("click", (event) => {
    const option = event.target.closest("[data-agent-id]");
    if (!option) {
      return;
    }

    state.agentDialog.agentId = option.dataset.agentId;
    renderAgentDialogFields(state.agentDialog.agentId);
    toggleAgentDialogMenu(null);
  });

  elements.gloveDialogTypeMenu.addEventListener("click", (event) => {
    const option = event.target.closest("[data-glove-id]");
    if (!option) {
      return;
    }

    state.gloveDialog.gloveId = Number(option.dataset.gloveId);
    renderGloveDialogFields(state.gloveDialog.gloveId, state.gloveDialog.paintId, state.gloveDialog.seed);
    toggleGloveDialogMenu(null);
  });

  elements.gloveDialogSkinMenu.addEventListener("click", (event) => {
    const option = event.target.closest("[data-paint-id]");
    if (!option) {
      return;
    }

    state.gloveDialog.paintId = Number(option.dataset.paintId);
    renderGloveDialogFields(state.gloveDialog.gloveId, state.gloveDialog.paintId, state.gloveDialog.seed);
    toggleGloveDialogMenu(null);
  });

  elements.knifeDialogForm.addEventListener("submit", (event) => {
    event.preventDefault();

    getCurrentTeamSelections().knifeId = state.knifeDialog.knifeId;
    getCurrentTeamSelections().knifePaintId = state.knifeDialog.paintId;
    getCurrentTeamSelections().knifeSeed = state.knifeDialog.seed;
    getCurrentTeamSelections().knifeStattrak = state.knifeDialog.stattrak;
    persistSelections(state.selections);
    queueServerSave();
    syncKnifeSkinSelection();
    renderKnife();
    elements.knifeDialog.close();
  });

  elements.agentDialogForm.addEventListener("submit", (event) => {
    event.preventDefault();

    getCurrentTeamSelections().agentId = state.agentDialog.agentId;
    persistSelections(state.selections);
    queueServerSave();
    syncAgentSelection();
    renderAgent();
    elements.agentDialog.close();
  });

  elements.gloveDialogForm.addEventListener("submit", (event) => {
    event.preventDefault();

    getCurrentTeamSelections().gloveId = state.gloveDialog.gloveId;
    getCurrentTeamSelections().glovePaintId = state.gloveDialog.paintId;
    getCurrentTeamSelections().gloveSeed = state.gloveDialog.seed;
    persistSelections(state.selections);
    queueServerSave();
    syncGloveSelection();
    renderGloves();
    elements.gloveDialog.close();
  });

  elements.settingsForm.addEventListener("submit", (event) => {
    event.preventDefault();

    const weaponId = state.activeDialogWeaponId;
    if (!weaponId) {
      return;
    }

    const existing = getCurrentTeamSelections().weapons[String(weaponId)];
    if (!existing) {
      elements.settingsDialog.close();
      return;
    }

    getCurrentTeamSelections().weapons[String(weaponId)] = {
      ...existing,
      wear: clampWear(elements.wearInput.value),
      seed: clampSeed(elements.seedInput.value),
      stattrak: Boolean(elements.dialogStattrakInput.checked)
    };

    persistSelections(state.selections);
    queueServerSave();
    renderWeapons();
    elements.settingsDialog.close();
  });

  elements.clearWeaponButton.addEventListener("click", () => {
    const weaponId = state.activeDialogWeaponId;
    if (!weaponId) {
      return;
    }

    delete getCurrentTeamSelections().weapons[String(weaponId)];
    persistSelections(state.selections);
    queueServerSave();
    renderWeapons();
    elements.settingsDialog.close();
  });
}

async function loadCatalogForLanguage(language) {
  renderLoadingCards(elements.weaponsGrid);

  try {
    state.catalog = await fetchCatalog(language);
    state.selections = loadSelections(state.catalog);
    syncKnifeSkinSelection();
    syncAgentSelection();
    syncGloveSelection();
    syncWeaponSelections();
    persistSelections(state.selections);
    render();
    showStatus(`Catalog ready in ${LANGUAGE_LABELS[language] ?? language}.`, "success");
    setSyncIndicator(state.auth.authenticated ? "Synced with Steam" : "Local only");
  } catch (_error) {
    showStatus("Could not load skin data.", "error", { autoHide: true });
    setSyncIndicator("Sync issue");
  }
}

async function hydrateSession() {
  try {
    const session = await fetchSession();

    if (session.authenticated) {
      state.auth = {
        authenticated: true,
        steamId: session.user.steamId,
        displayName: session.user.displayName,
        avatar: session.user.avatar ?? ""
      };

      const serverLoadout = await fetchLoadout();
      state.selections = normalizeImportedSelections(serverLoadout, state.catalog);
      persistSelections(state.selections);
      syncKnifeSkinSelection();
      syncAgentSelection();
      syncGloveSelection();
      syncWeaponSelections();
      persistSelections(state.selections);
      showStatus("Synced with the server.", "success");
      setSyncIndicator("Synced with Steam");
    }
  } catch (error) {
    state.auth = {
      authenticated: false,
      steamId: "",
      displayName: "",
      avatar: ""
    };
    showStatus(error.message || "Could not hydrate the session.", "error", { autoHide: true });
    setSyncIndicator("Local only");
  }

  render();
}

function render() {
  renderAuth();
  if (!state.catalog) {
    return;
  }

  renderTopbar();
  renderKnife();
  renderAgent();
  renderGloves();
  renderWeapons();
}

async function populateLanguageOptions() {
  const availableLanguages = await fetchAvailableLanguages();
  const options = availableLanguages.length > 0 ? availableLanguages : Object.keys(LANGUAGE_LABELS);
  const selectedLanguage = options.includes(state.ui.language)
    ? state.ui.language
    : (options.includes("skins_en") ? "skins_en" : options[0]);

  elements.languageSelect.innerHTML = options
    .map((language) => `<option value="${language}">${getLanguageLabel(language)}</option>`)
    .join("");

  state.ui.language = selectedLanguage;
  elements.languageSelect.value = selectedLanguage;
  persistLanguage(selectedLanguage);
}

function renderAuth() {
  if (state.auth.authenticated) {
    elements.authStatus.textContent = `${state.auth.displayName} (${truncateSteamId(state.auth.steamId)})`;
    if (state.auth.avatar) {
      elements.accountAvatar.src = state.auth.avatar;
      elements.accountAvatar.alt = `${state.auth.displayName} avatar`;
      elements.accountAvatar.hidden = false;
      elements.accountAvatarFallback.hidden = true;
    } else {
      elements.accountAvatar.hidden = true;
      elements.accountAvatarFallback.hidden = false;
      elements.accountAvatarFallback.textContent = getInitials(state.auth.displayName);
    }

    elements.loginGate.hidden = true;
    elements.authenticatedApp.hidden = false;
    setSyncIndicator("Synced with Steam");
    return;
  }

  elements.authStatus.textContent = "Not connected";
  elements.accountAvatar.hidden = true;
  elements.accountAvatarFallback.hidden = false;
  elements.accountAvatarFallback.textContent = "U";
  elements.loginGate.hidden = false;
  elements.authenticatedApp.hidden = true;
  setSyncIndicator("Local only");
}

function renderTopbar() {
  const isT = state.ui.team === "T";
  elements.teamHeading.textContent = `${TEAM_LABELS[state.ui.team]} loadout`;
  elements.teamTabT.classList.toggle("is-active", isT);
  elements.teamTabCT.classList.toggle("is-active", !isT);
  elements.teamTabT.setAttribute("aria-selected", String(isT));
  elements.teamTabCT.setAttribute("aria-selected", String(!isT));
}

function renderKnife() {
  const knife = getSelectedKnife();
  const activeSkin = getSelectedKnifeSkin(knife);
  renderKnifeHero(elements.knifeCard, knife, activeSkin);
  bindKnifeDialogEvents();
}

function renderAgent() {
  const agentOptions = state.catalog.agentsByTeam[state.ui.team];
  const activeAgent = getSelectedAgent();
  renderAgentHero(elements.agentCard, activeAgent);
  bindAgentDialogEvents();
}

function renderGloves() {
  const glove = getSelectedGlove();
  const activeSkin = getSelectedGloveSkin(glove);
  renderGloveHero(elements.gloveCard, glove, activeSkin, state.catalog.gloves);
  bindGloveDialogEvents();
}

function bindKnifeDialogEvents() {
  bindHeroDialogEvents(elements.knifeCard, openKnifeDialog);
}

function bindAgentDialogEvents() {
  bindHeroDialogEvents(elements.agentCard, openAgentDialog);
}

function bindGloveDialogEvents() {
  bindHeroDialogEvents(elements.gloveCard, openGloveDialog);
}

function bindHeroDialogEvents(container, openDialog) {
  const card = container.querySelector("article");
  const modifyBtn = container.querySelector(".hero-modify-btn");
  if (!card) {
    return;
  }

  card.classList.add("cursor-pointer");

  card.addEventListener("click", (event) => {
    if (event.target.closest(".hero-modify-btn")) {
      return;
    }

    openDialog();
  });

  if (modifyBtn) {
    modifyBtn.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      openDialog();
    });
  }
}

function renderWeapons() {
  if (!state.catalog) {
    return;
  }

  const visibleWeapons = getVisibleWeapons();

  if (visibleWeapons.length === 0) {
    renderEmptyState(elements.weaponsGrid, state.ui.search);
    return;
  }

  const fragment = document.createDocumentFragment();
  const teamSelections = getCurrentTeamSelections();

  for (const weapon of visibleWeapons) {
    const selected = teamSelections.weapons[String(weapon.weaponId)];
    const activeSkin = selected
      ? weapon.skins.find((skin) => skin.paintId === selected.paintId) ?? weapon.defaultSkin
      : null;

    const rarity = activeSkin?.rarity ?? weapon.defaultSkin.rarity;
    const labels = splitPaintName(activeSkin?.paintName ?? weapon.defaultSkin.paintName);
    const article = document.createElement("article");
    article.className = "group relative overflow-hidden rounded-3xl border border-white/10 bg-[#161a20]/40 backdrop-blur-xl transition-all duration-300 hover:border-white/20 hover:bg-[#161a20]/60";
    
    const skinTitle = selected ? activeSkin.paintName : "Add Skin";
    const weaponLabel = selected ? labels.weaponLabel : weapon.displayWeaponName;

    article.innerHTML = `
      <div class="p-4 space-y-4">
        <!-- Image Area -->
        <div class="relative h-32 flex items-center justify-center rounded-2xl bg-white/[0.02] border border-white/5 overflow-hidden">
          <div class="absolute inset-0 opacity-20 pointer-events-none" style="background: radial-gradient(circle at center, ${rarity.softGlow} 0%, transparent 70%);"></div>
          ${selected 
            ? `<img class="relative z-10 max-h-24 w-auto object-contain drop-shadow-[0_8px_20px_rgba(0,0,0,0.4)] transition-transform duration-500 group-hover:scale-110" src="${activeSkin.image}" alt="${activeSkin.paintName}" loading="lazy">`
            : `
              <div class="flex flex-col items-center gap-2 opacity-30 group-hover:opacity-60 transition-opacity">
                <div class="h-10 w-10 flex items-center justify-center rounded-full border-2 border-dashed border-white/30 text-white">
                  <svg viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="3">
                    <line x1="12" y1="5" x2="12" y2="19"></line>
                    <line x1="5" y1="12" x2="19" y2="12"></line>
                  </svg>
                </div>
              </div>
            `
          }
          <!-- Rarity Indicator -->
          <div class="absolute bottom-0 left-0 right-0 h-1" style="background: ${rarity.color}; box-shadow: 0 0 10px ${rarity.glow}; opacity: 0.6;"></div>
        </div>

        <!-- Meta -->
        <div class="space-y-1">
          <p class="text-[10px] font-bold uppercase tracking-widest text-slate-500">${weaponLabel}</p>
          <h3 class="text-base font-bold text-white truncate">${skinTitle}</h3>
          ${selected ? `<p class="text-[10px] uppercase tracking-[0.22em] text-cyan-200/70">${selected.stattrak ? "StatTrak enabled" : `Seed ${selected.seed}`}</p>` : ""}
        </div>

        <!-- Controls -->
        <div class="grid gap-2 pt-2 opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-300">
          <select id="weapon-select-${weapon.weaponId}" class="h-10 rounded-xl bg-white/5 border border-white/10 px-3 text-xs font-medium text-white outline-none hover:bg-white/10 transition-colors">
            <option value="">${selected ? 'Change Skin' : 'Select Skin'}</option>
            ${weapon.skins.map(skin => `
              <option value="${skin.paintId}" ${selected && selected.paintId === skin.paintId ? 'selected' : ''}>
                ${skin.paintName}
              </option>
            `).join('')}
          </select>
          ${selected ? `
            <button class="settings-button h-10 rounded-xl bg-cyan-400/10 border border-cyan-400/20 text-cyan-400 text-xs font-bold uppercase tracking-widest hover:bg-cyan-400/20 transition-all" type="button">
              Settings
            </button>
          ` : ''}
        </div>
      </div>
    `;

    const select = article.querySelector(`#weapon-select-${weapon.weaponId}`);
    if (select) {
      select.addEventListener("change", (event) => {
        handleSkinSelection(weapon.weaponId, event.target.value);
      });
    }

    const settingsButton = article.querySelector(".settings-button");
    if (settingsButton) {
      settingsButton.addEventListener("click", () => {
        openSettingsDialog(weapon.weaponId);
      });
    }

    fragment.appendChild(article);
  }

  elements.weaponsGrid.innerHTML = "";
  elements.weaponsGrid.appendChild(fragment);
  elements.weaponsGrid.scrollTop = getRememberedWeaponScroll();
}

function handleSkinSelection(weaponId, paintValue) {
  const weapon = state.catalog.weapons.find((entry) => entry.weaponId === weaponId);
  if (!weapon) {
    return;
  }

  if (paintValue === "") {
    delete getCurrentTeamSelections().weapons[String(weaponId)];
    persistSelections(state.selections);
    queueServerSave();
    renderWeapons();
    return;
  }

  const previous = getCurrentTeamSelections().weapons[String(weaponId)];
  getCurrentTeamSelections().weapons[String(weaponId)] = {
    paintId: Number(paintValue),
    wear: previous?.wear ?? 0,
    seed: previous?.seed ?? 1,
    stattrak: previous?.stattrak ?? false
  };

  persistSelections(state.selections);
  queueServerSave();
  renderWeapons();
}

function openSettingsDialog(weaponId) {
  const selection = getCurrentTeamSelections().weapons[String(weaponId)];
  const weapon = state.catalog.weapons.find((entry) => entry.weaponId === weaponId);
  if (!selection || !weapon) {
    return;
  }

  const activeSkin = weapon.skins.find((skin) => skin.paintId === selection.paintId) ?? weapon.defaultSkin;
  state.activeDialogWeaponId = weaponId;
  elements.dialogTitle.textContent = `${weapon.displayWeaponName} settings`;
  elements.dialogImage.src = activeSkin.image;
  elements.dialogImage.alt = activeSkin.paintName;
  elements.dialogSkinName.textContent = activeSkin.paintName;
  elements.wearInput.value = Number(selection.wear).toFixed(2);
  elements.seedInput.value = String(selection.seed);
  elements.dialogStattrakInput.checked = Boolean(selection.stattrak);
  elements.wearPreset.value = getClosestWearPreset(selection.wear);
  elements.settingsDialog.showModal();
}

function openKnifeDialog() {
  renderKnifeDialogFields(
    getCurrentTeamSelections().knifeId,
    getCurrentTeamSelections().knifePaintId,
    getCurrentTeamSelections().knifeSeed,
    getCurrentTeamSelections().knifeStattrak
  );
  elements.knifeDialog.showModal();
}

function openAgentDialog() {
  renderAgentDialogFields(getCurrentTeamSelections().agentId);
  elements.agentDialog.showModal();
}

function openGloveDialog() {
  renderGloveDialogFields(
    getCurrentTeamSelections().gloveId,
    getCurrentTeamSelections().glovePaintId,
    getCurrentTeamSelections().gloveSeed
  );
  elements.gloveDialog.showModal();
}

function renderKnifeDialogFields(selectedKnifeId, selectedPaintId = null, selectedSeed = 1, selectedStattrak = false) {
  const knifeOptions = state.catalog.knifeOptions;
  const activeKnifeId = Number.isFinite(selectedKnifeId) && knifeOptions.some((knife) => knife.weaponId === selectedKnifeId)
    ? selectedKnifeId
    : getCurrentTeamSelections().knifeId;
  const knife = knifeOptions.find((entry) => entry.weaponId === activeKnifeId) ?? knifeOptions[0];
  const nextPaintId = knife.skins.some((skin) => skin.paintId === selectedPaintId)
    ? selectedPaintId
    : (knife.skins[0]?.paintId ?? 0);

    state.knifeDialog.knifeId = knife.weaponId;
    state.knifeDialog.paintId = nextPaintId;
    state.knifeDialog.seed = clampSeed(selectedSeed);
    state.knifeDialog.stattrak = Boolean(selectedStattrak);

  elements.knifeDialogTypeButton.textContent = knife.displayName;
  elements.knifeDialogTypeMenu.innerHTML = knifeOptions
    .map((option) => `
      <button class="knife-dialog-option ${option.weaponId === knife.weaponId ? "is-active" : ""}" type="button" data-knife-id="${option.weaponId}" role="option" aria-selected="${String(option.weaponId === knife.weaponId)}">
        ${option.displayName}
      </button>
    `)
    .join("");

  elements.knifeDialogSkinButton.textContent = knife.skins.find((skin) => skin.paintId === nextPaintId)?.paintName ?? "Default";
  elements.knifeDialogSeedInput.value = String(state.knifeDialog.seed);
  elements.knifeDialogStattrakInput.checked = state.knifeDialog.stattrak;
  elements.knifeDialogSkinMenu.innerHTML = knife.skins
    .map((skin) => `
      <button class="knife-dialog-option ${skin.paintId === nextPaintId ? "is-active" : ""}" type="button" data-paint-id="${skin.paintId}" role="option" aria-selected="${String(skin.paintId === nextPaintId)}">
        ${skin.paintName}
      </button>
    `)
    .join("");

  renderKnifeDialogPreview();
}

function renderAgentDialogFields(selectedAgentId) {
  const agentOptions = state.catalog.agentsByTeam[state.ui.team];
  const fallbackAgent = agentOptions[0];
  const agent = agentOptions.find((entry) => entry.id === selectedAgentId) ?? fallbackAgent;
  if (!agent) {
    return;
  }

  state.agentDialog.agentId = agent.id;
  elements.agentDialogButton.textContent = agent.displayName;
  elements.agentDialogMenu.innerHTML = agentOptions.map((option) => `
    <button class="knife-dialog-option ${option.id === agent.id ? "is-active" : ""}" type="button" data-agent-id="${option.id}" role="option" aria-selected="${String(option.id === agent.id)}">
      ${option.displayName}
    </button>
  `).join("");

  renderAgentDialogPreview();
}

function renderGloveDialogFields(selectedGloveId, selectedPaintId = null, selectedSeed = 1) {
  const gloveOptions = state.catalog.gloves;
  const fallbackGlove = gloveOptions[0];
  const glove = gloveOptions.find((entry) => entry.weaponId === selectedGloveId) ?? fallbackGlove;
  if (!glove) {
    return;
  }

  const nextPaintId = Number.isFinite(selectedPaintId) && glove.skins.some((skin) => skin.paintId === selectedPaintId)
    ? selectedPaintId
    : (glove.skins[0]?.paintId ?? 0);

  state.gloveDialog.gloveId = glove.weaponId;
  state.gloveDialog.paintId = nextPaintId;
  state.gloveDialog.seed = clampSeed(selectedSeed);

  elements.gloveDialogTypeButton.textContent = glove.displayName;
  elements.gloveDialogTypeMenu.innerHTML = gloveOptions.map((option) => `
    <button class="knife-dialog-option ${option.weaponId === glove.weaponId ? "is-active" : ""}" type="button" data-glove-id="${option.weaponId}" role="option" aria-selected="${String(option.weaponId === glove.weaponId)}">
      ${option.displayName}
    </button>
  `).join("");

  elements.gloveDialogSkinButton.textContent = glove.skins.find((skin) => skin.paintId === nextPaintId)?.paintName ?? "Default";
  elements.gloveDialogSeedInput.value = String(state.gloveDialog.seed);
  elements.gloveDialogSkinMenu.innerHTML = glove.skins.map((skin) => `
    <button class="knife-dialog-option ${skin.paintId === nextPaintId ? "is-active" : ""}" type="button" data-paint-id="${skin.paintId}" role="option" aria-selected="${String(skin.paintId === nextPaintId)}">
      ${skin.paintName}
    </button>
  `).join("");

  renderGloveDialogPreview();
}

function renderKnifeDialogPreview() {
  const knife = state.catalog.knifeOptions.find((entry) => entry.weaponId === state.knifeDialog.knifeId) ?? state.catalog.knifeOptions[0];
  const skin = knife.skins.find((entry) => entry.paintId === state.knifeDialog.paintId) ?? knife.skins[0];

  elements.knifeDialogImage.src = skin.image;
  elements.knifeDialogImage.alt = skin.paintName;
  elements.knifeDialogSkinName.textContent = skin.paintName === "Default"
    ? `${knife.displayName} | Default`
    : skin.paintName;
}

function renderAgentDialogPreview() {
  const agentOptions = state.catalog.agentsByTeam[state.ui.team];
  const agent = agentOptions.find((entry) => entry.id === state.agentDialog.agentId) ?? agentOptions[0];
  if (!agent) {
    return;
  }

  elements.agentDialogImage.src = agent.image ?? "";
  elements.agentDialogImage.alt = agent.displayName;
  elements.agentDialogImage.className = agent.id === "default" || agent.displayName === "Default"
    ? "max-h-[188px] max-w-none translate-x-1 -translate-y-7 scale-[1.1] object-contain"
    : "max-h-[180px] object-contain";
  elements.agentDialogName.textContent = `Agent | ${agent.displayName}`;
}

function renderGloveDialogPreview() {
  const glove = state.catalog.gloves.find((entry) => entry.weaponId === state.gloveDialog.gloveId) ?? state.catalog.gloves[0];
  if (!glove) {
    return;
  }

  const skin = resolveGloveSkinForTeam(
    glove,
    glove.skins.find((entry) => entry.paintId === state.gloveDialog.paintId) ?? glove.skins[0]
  );
  elements.gloveDialogImage.src = skin.image;
  elements.gloveDialogImage.alt = skin.paintName;
  elements.gloveDialogSkinName.textContent = skin.paintName === "Default"
    ? `${glove.displayName} | Default`
    : skin.paintName;
}

function toggleKnifeDialogMenu(menuName) {
  state.knifeDialog.openMenu = state.knifeDialog.openMenu === menuName ? null : menuName;
  elements.knifeDialogTypeMenu.hidden = state.knifeDialog.openMenu !== "type";
  elements.knifeDialogSkinMenu.hidden = state.knifeDialog.openMenu !== "skin";
  elements.knifeDialogTypeButton.setAttribute("aria-expanded", String(state.knifeDialog.openMenu === "type"));
  elements.knifeDialogSkinButton.setAttribute("aria-expanded", String(state.knifeDialog.openMenu === "skin"));
}

function closeKnifeDialogMenus() {
  toggleKnifeDialogMenu(null);
}

function toggleAgentDialogMenu(menuName) {
  state.agentDialog.openMenu = state.agentDialog.openMenu === menuName ? null : menuName;
  elements.agentDialogMenu.hidden = state.agentDialog.openMenu !== "agent";
  elements.agentDialogButton.setAttribute("aria-expanded", String(state.agentDialog.openMenu === "agent"));
}

function closeAgentDialogMenus() {
  toggleAgentDialogMenu(null);
}

function toggleGloveDialogMenu(menuName) {
  state.gloveDialog.openMenu = state.gloveDialog.openMenu === menuName ? null : menuName;
  elements.gloveDialogTypeMenu.hidden = state.gloveDialog.openMenu !== "type";
  elements.gloveDialogSkinMenu.hidden = state.gloveDialog.openMenu !== "skin";
  elements.gloveDialogTypeButton.setAttribute("aria-expanded", String(state.gloveDialog.openMenu === "type"));
  elements.gloveDialogSkinButton.setAttribute("aria-expanded", String(state.gloveDialog.openMenu === "skin"));
}

function closeGloveDialogMenus() {
  toggleGloveDialogMenu(null);
}

function getVisibleWeapons() {
  const searchTerm = state.ui.search.toLowerCase();
  const filtered = state.catalog.weapons.filter((weapon) => {
    if (!weapon.allowedTeams.includes(state.ui.team)) {
      return false;
    }

    if (!searchTerm) {
      return true;
    }

    const haystack = [
      weapon.displayWeaponName,
      weapon.defaultSkin.paintName,
      ...weapon.skins.map((skin) => skin.paintName)
    ].join(" ").toLowerCase();

    return haystack.includes(searchTerm);
  });

  return filtered.sort(compareWeapons);
}

function compareWeapons(left, right) {
  const selectedWeapons = getCurrentTeamSelections().weapons;

  if (state.ui.sort === "selected") {
    const leftSelected = Boolean(selectedWeapons[String(left.weaponId)]);
    const rightSelected = Boolean(selectedWeapons[String(right.weaponId)]);
    if (leftSelected !== rightSelected) {
      return leftSelected ? -1 : 1;
    }
  }

  if (state.ui.sort === "skin") {
    return left.defaultSkin.paintName.localeCompare(right.defaultSkin.paintName);
  }

  return left.displayWeaponName.localeCompare(right.displayWeaponName);
}

function setActiveTeam(team) {
  if (!(team in TEAM_LABELS)) {
    return;
  }

  rememberWeaponScroll();
  state.ui.team = team;
  if (elements.settingsDialog.open) {
    elements.settingsDialog.close();
  }
  if (elements.knifeDialog.open) {
    elements.knifeDialog.close();
  }
  if (elements.agentDialog.open) {
    elements.agentDialog.close();
  }
  if (elements.gloveDialog.open) {
    elements.gloveDialog.close();
  }
  syncKnifeSkinSelection();
  syncAgentSelection();
  syncGloveSelection();
  syncWeaponSelections();
  render();
}

function getCurrentTeamSelections() {
  return state.selections.teams[state.ui.team];
}

function getSelectedKnife() {
  return state.catalog.knifeOptions.find((knife) => knife.weaponId === getCurrentTeamSelections().knifeId) ?? state.catalog.knifeOptions[0];
}

function getSelectedKnifeSkin(knife) {
  const paintId = getCurrentTeamSelections().knifePaintId;
  return knife.skins.find((skin) => skin.paintId === paintId) ?? knife.skins[0];
}

function syncKnifeSkinSelection() {
  if (!state.catalog) {
    return;
  }

  const knife = getSelectedKnife();
  const selectedPaintId = getCurrentTeamSelections().knifePaintId;
  if (!knife.skins.some((skin) => skin.paintId === selectedPaintId)) {
    getCurrentTeamSelections().knifePaintId = knife.skins[0]?.paintId ?? 0;
  }
  getCurrentTeamSelections().knifeSeed = clampSeed(getCurrentTeamSelections().knifeSeed);
  getCurrentTeamSelections().knifeStattrak = Boolean(getCurrentTeamSelections().knifeStattrak);
}

function getSelectedAgent() {
  const options = state.catalog.agentsByTeam[state.ui.team];
  const selectedId = getCurrentTeamSelections().agentId;
  return options.find((agent) => agent.id === selectedId) ?? options[0];
}

function syncAgentSelection() {
  if (!state.catalog) {
    return;
  }

  const options = state.catalog.agentsByTeam[state.ui.team];
  const selectedId = getCurrentTeamSelections().agentId;
  if (!options.some((agent) => agent.id === selectedId)) {
    getCurrentTeamSelections().agentId = options[0]?.id ?? "null";
  }
}

function getSelectedGlove() {
  const selectedId = getCurrentTeamSelections().gloveId;
  return state.catalog.gloves.find((glove) => glove.weaponId === selectedId) ?? state.catalog.gloves[0];
}

function getSelectedGloveSkin(glove) {
  const selectedPaintId = getCurrentTeamSelections().glovePaintId;
  const skin = glove.skins.find((entry) => entry.paintId === selectedPaintId) ?? glove.skins[0];
  return resolveGloveSkinForTeam(glove, skin);
}

function syncGloveSelection() {
  if (!state.catalog) {
    return;
  }

  if (!state.catalog.gloves.some((entry) => entry.weaponId === getCurrentTeamSelections().gloveId)) {
    getCurrentTeamSelections().gloveId = state.catalog.gloves[0]?.weaponId ?? 0;
  }

  const glove = getSelectedGlove();
  const selectedPaintId = getCurrentTeamSelections().glovePaintId;
  if (!glove.skins.some((skin) => skin.paintId === selectedPaintId)) {
    getCurrentTeamSelections().glovePaintId = glove.skins[0]?.paintId ?? 0;
  }
  getCurrentTeamSelections().gloveSeed = clampSeed(getCurrentTeamSelections().gloveSeed);
}

function syncWeaponSelections() {
  if (!state.catalog) {
    return;
  }

  for (const team of ["T", "CT"]) {
    const currentSelections = state.selections.teams[team].weapons;
    const nextSelections = {};

    for (const [weaponId, selection] of Object.entries(currentSelections)) {
      const catalogWeapon = state.catalog.weapons.find((entry) => String(entry.weaponId) === weaponId);
      if (!catalogWeapon || !catalogWeapon.allowedTeams.includes(team)) {
        continue;
      }

      nextSelections[weaponId] = {
        paintId: catalogWeapon.skins.some((skin) => skin.paintId === selection.paintId)
          ? selection.paintId
          : (catalogWeapon.defaultSkin.paintId ?? 0),
        wear: clampWear(selection.wear),
        seed: clampSeed(selection.seed),
        stattrak: Boolean(selection.stattrak)
      };
    }

    state.selections.teams[team].weapons = nextSelections;
  }
}

function resolveGloveSkinForTeam(glove, skin) {
  if (!glove || !skin) {
    return skin;
  }

  if (glove.weaponId !== 0 || skin.paintId !== 0) {
    return skin;
  }

  return {
    ...skin,
    image: DEFAULT_GLOVE_IMAGES[state.ui.team] ?? skin.image
  };
}

function showStatus(message, type, { autoHide = true } = {}) {
  if (state.statusTimerId) {
    window.clearTimeout(state.statusTimerId);
    state.statusTimerId = null;
  }

  updateStatus(elements.statusMessage, message, type);

  if (!message || !autoHide) {
    return;
  }

  state.statusTimerId = window.setTimeout(() => {
    updateStatus(elements.statusMessage, "", type);
  }, STATUS_HIDE_MS);
}

function queueServerSave() {
  if (!state.auth.authenticated) {
    return;
  }

  if (state.saveTimerId) {
    window.clearTimeout(state.saveTimerId);
  }

  state.saveTimerId = window.setTimeout(async () => {
    try {
      await saveLoadout(state.selections);
      showStatus("Synced", "success");
      setSyncIndicator("Synced with Steam");
    } catch (error) {
      showStatus(error.message || "Could not save the loadout to MySQL.", "error", { autoHide: true });
      setSyncIndicator("Sync issue");
    }
  }, 500);
}

function setSyncIndicator(message) {
  if (!elements.syncIndicatorText) {
    return;
  }

  elements.syncIndicatorText.textContent = message;
}

function truncateSteamId(steamId) {
  if (!steamId) {
    return "";
  }

  if (steamId.length <= 12) {
    return steamId;
  }

  return `${steamId.slice(0, 6)}...${steamId.slice(-4)}`;
}

function getInitials(value) {
  const words = String(value || "User").trim().split(/\s+/).filter(Boolean);
  return words.slice(0, 2).map((word) => word[0]).join("").toUpperCase() || "U";
}

function showApp() {
  elements.backendError.hidden = true;
  elements.appMain.hidden = false;
  elements.weaponsGrid.scrollTop = getRememberedWeaponScroll();
}

function showBackendError(message) {
  elements.appMain.hidden = true;
  elements.backendError.hidden = false;
  elements.backendErrorMessage.textContent = message;
}

function getWeaponScrollKey() {
  return [state.ui.team, state.ui.sort, state.ui.search.trim().toLowerCase(), state.ui.language].join("|");
}

function rememberWeaponScroll() {
  state.ui.weaponScrollTopByKey[getWeaponScrollKey()] = elements.weaponsGrid.scrollTop;
}

function getRememberedWeaponScroll() {
  return state.ui.weaponScrollTopByKey[getWeaponScrollKey()] ?? 0;
}
