import { escapeHtml } from "./utils.js";

export function renderLoadingCards(container, count = 8) {
  container.innerHTML = Array.from({ length: count }, () => `
    <article class="overflow-hidden rounded-[24px] border border-white/10 bg-[rgba(26,29,35,0.6)] p-3 backdrop-blur-xl">
      <div class="h-[132px] animate-pulse rounded-[18px] bg-white/5"></div>
      <div class="mt-3 space-y-2">
        <div class="h-3 w-20 animate-pulse rounded-full bg-white/5"></div>
        <div class="h-5 w-3/4 animate-pulse rounded-full bg-white/5"></div>
        <div class="h-12 animate-pulse rounded-2xl bg-white/5"></div>
      </div>
    </article>
  `).join("");
}

export function renderKnifeHero(container, knife, activeSkin) {
  const selectedSkinName = activeSkin.paintName === "Default" ? `${knife.displayName} | Default` : activeSkin.paintName;

  container.innerHTML = buildHeroCard({
    slotLabel: "Knife",
    itemTitle: selectedSkinName,
    imageMarkup: buildHeroImage(activeSkin.image, selectedSkinName, "max-h-[72%]", "hero-image-knife"),
    itemBadge: "Gold",
    rarity: activeSkin.rarity ?? knife.rarity,
    controls: "",
    useOverlay: false,
    showBadge: false
  });
}

export function renderAgentHero(container, agent) {
  const isDefaultAgent = agent.id === "default" || agent.displayName === "Default";
  const imageMarkup = agent.image
    ? buildHeroImage(
        agent.image,
        agent.displayName,
        isDefaultAgent ? "max-h-[108%] scale-[1.42]" : "max-h-[98%] scale-[1.3]"
      )
    : buildAgentPlaceholder();

  container.innerHTML = buildHeroCard({
    slotLabel: "Agent",
    itemTitle: `Agent | ${agent.displayName}`,
    imageMarkup,
    itemBadge: "Classified",
    rarity: agent.rarity,
    controls: "",
    useOverlay: false,
    showBadge: false,
    showAccentBar: false,
    showModifyButton: false
  });
}

export function renderGloveHero(container, glove, activeSkin, gloveOptions) {
  const subtitle = activeSkin.paintId === 0 ? "Gloves | Default" : activeSkin.paintName;

  container.innerHTML = buildHeroCard({
    slotLabel: "Gloves",
    itemTitle: subtitle,
    imageMarkup: buildHeroImage(activeSkin.image, subtitle),
    itemBadge: "Gold",
    rarity: activeSkin.rarity ?? glove.rarity,
    controls: "",
    useOverlay: false,
    showBadge: false,
    showAccentBar: false,
    showModifyButton: false
  });
}

export function renderEmptyState(container, searchTerm) {
  const message = searchTerm
    ? `No weapons match "${escapeHtml(searchTerm)}".`
    : "No weapons match the current filters.";

  container.innerHTML = `
    <div class="col-span-full rounded-[26px] border border-dashed border-white/10 bg-[rgba(26,29,35,0.45)] p-10 text-center backdrop-blur-xl">
      <p class="font-gaming text-[11px] uppercase tracking-[0.34em] text-cyan-200/70">No results</p>
      <h3 class="mt-3 font-gaming text-3xl font-bold uppercase tracking-[0.08em] text-white">Nothing matches the current browse state</h3>
      <p class="mt-4 text-sm text-slate-400">${message}</p>
    </div>
  `;
}

export function updateStatus(element, message, type) {
  if (!message) {
    element.dataset.state = "hidden";
    element.innerHTML = "";
    return;
  }

  const icon = type === "error" ? "!" : "&#10003;";
  const label = type === "error" ? "Attention" : "Synced";

  element.dataset.state = "visible";
  element.innerHTML = `
    <div class="status-toast ${type === "error" ? "is-error" : "is-success"} flex items-center gap-3 px-4 py-3 text-left">
      <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${type === "error" ? "bg-red-400/15 text-red-200" : "bg-cyan-300/15 text-cyan-200"} font-gaming text-lg font-bold uppercase tracking-[0.08em]">${icon}</span>
      <div>
        <p class="font-gaming text-[11px] uppercase tracking-[0.3em] ${type === "error" ? "text-red-200/70" : "text-cyan-200/70"}">${label}</p>
        <p class="mt-1 text-sm text-slate-200">${escapeHtml(message)}</p>
      </div>
    </div>
  `;
}

function buildHeroCard({
  slotLabel,
  itemTitle,
  imageMarkup,
  itemBadge,
  rarity,
  controls,
  useOverlay = true,
  showBadge = true,
  showAccentBar = true,
  showModifyButton = true
}) {
  const glowColor = rarity?.softGlow ?? "rgba(75, 105, 255, 0.12)";
  const badgeColor = rarity?.color ?? "#4b69ff";

  return `
    <article class="group relative h-[320px] sm:h-[380px] overflow-hidden rounded-[32px] border border-white/10 bg-[#161a20]/60 backdrop-blur-2xl transition-all duration-500 hover:border-white/20">
      <div class="absolute inset-0 bg-gradient-to-br from-white/[0.03] to-transparent pointer-events-none"></div>
      <div class="absolute -inset-2 opacity-0 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none" style="background: radial-gradient(circle at center, ${glowColor} 0%, transparent 65%);"></div>

        <div class="relative z-10 p-6 flex flex-col h-full">
          <div class="flex items-start justify-between">
            <div class="space-y-1">
              <span class="text-[10px] font-bold uppercase tracking-[0.25em] text-slate-500">${slotLabel}</span>
              <h3 class="text-xl sm:text-2xl font-bold uppercase tracking-tight text-white line-clamp-2" style="text-shadow: 0 2px 10px rgba(0,0,0,0.5);">${itemTitle}</h3>
            </div>
            ${showBadge ? `<span class="inline-flex items-center px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border border-white/10" style="background: ${badgeColor}20; color: ${badgeColor}; border-color: ${badgeColor}40;">${itemBadge}</span>` : ""}
          </div>

        <div class="flex-1 flex items-center justify-center p-4 relative">
          <div class="absolute inset-0 flex items-center justify-center opacity-40 blur-3xl pointer-events-none" style="background: radial-gradient(circle, ${glowColor} 0%, transparent 70%);"></div>
          ${imageMarkup}
        </div>

        <div class="mt-auto pt-4 flex items-center justify-between gap-4">
          ${showAccentBar ? `
            <div class="h-1 w-full max-w-[60px] rounded-full overflow-hidden bg-white/5">
              <div class="h-full rounded-full transition-all duration-1000 w-1/2" style="background: ${badgeColor}; box-shadow: 0 0 10px ${badgeColor};"></div>
            </div>
          ` : `<div></div>`}
          ${showModifyButton ? `
            <button class="hero-modify-btn h-10 px-6 rounded-xl bg-white/10 border border-white/10 text-xs font-bold uppercase tracking-widest text-white backdrop-blur-md opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-300 hover:bg-white/20" type="button">
              Modify
            </button>
          ` : ""}
        </div>
      </div>

        ${useOverlay ? `
          <div class="absolute inset-0 z-20 bg-[#0d0f12]/95 backdrop-blur-xl opacity-0 pointer-events-none group-[.is-modifying]:opacity-100 group-[.is-modifying]:pointer-events-auto transition-all duration-300 p-6 flex flex-col">
            <div class="flex items-center justify-between mb-6">
              <h4 class="text-sm font-bold uppercase tracking-widest text-slate-400">Inventory Setup</h4>
              <button class="hero-close-modify h-8 w-8 flex items-center justify-center rounded-lg hover:bg-white/5 text-slate-500 transition-colors" type="button">&times;</button>
            </div>
            <div class="grid gap-4">
              ${controls}
            </div>
          </div>
        ` : ""}
      </article>
    `;
  }

function buildHeroImage(src, alt, sizeClass = "max-h-[72%]", extraClass = "") {
  if (!src) {
    return `
      <div class="relative flex h-[62%] w-[62%] items-center justify-center rounded-full border border-white/10 bg-white/5">
        <span class="font-gaming text-4xl font-bold uppercase tracking-[0.1em] text-slate-400">+</span>
      </div>
    `;
  }

  return `<img src="${src}" alt="${escapeHtml(alt)}" loading="lazy" class="relative z-10 ${sizeClass} object-contain drop-shadow-[0_18px_32px_rgba(0,0,0,0.46)] ${extraClass}">`;
}

function buildAgentPlaceholder() {
  return `
    <div class="relative flex h-[74%] w-[74%] items-center justify-center">
      <svg viewBox="0 0 240 240" class="h-full w-full text-slate-700/90 drop-shadow-[0_18px_30px_rgba(0,0,0,0.5)]" aria-hidden="true">
        <defs>
          <linearGradient id="agentSilhouette" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stop-color="rgba(71,85,105,0.95)"></stop>
            <stop offset="100%" stop-color="rgba(30,41,59,0.35)"></stop>
          </linearGradient>
        </defs>
        <circle cx="120" cy="74" r="34" fill="url(#agentSilhouette)"></circle>
        <path d="M72 214c4-42 22-74 48-89 26 15 44 47 48 89Z" fill="url(#agentSilhouette)"></path>
        <path d="M92 128c8 9 18 14 28 14s20-5 28-14" fill="none" stroke="rgba(148,163,184,0.22)" stroke-width="6" stroke-linecap="round"></path>
      </svg>
    </div>
  `;
}
