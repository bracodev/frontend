const projectSelect = document.getElementById("projectSelect");
const languageSelect = document.getElementById("languageSelect");
const providerSelect = document.getElementById("providerSelect");
const complexProviderSelect = document.getElementById("complexProviderSelect");
const complexModelInput = document.getElementById("complexModelInput");
const complexModelsList = document.getElementById("complexModelsList");
const parallelPoolCheckbox = document.getElementById("parallelPoolCheckbox");
const prioritizeComplexCheckbox = document.getElementById(
  "prioritizeComplexCheckbox",
);
const autoFallbackCheckbox = document.getElementById("autoFallbackCheckbox");
const longThresholdInput = document.getElementById("longThresholdInput");
const slowWarningSecondsInput = document.getElementById(
  "slowWarningSecondsInput",
);
const poolWorkersConfigGrid = document.getElementById("poolWorkersConfigGrid");
const batchLimitInput = document.getElementById("batchLimitInput");
const batchOffsetInput = document.getElementById("batchOffsetInput");
const fetchBatchButton = document.getElementById("fetchBatchButton");
const saveTranslationsButton = document.getElementById(
  "saveTranslationsButton",
);
const testProvidersButton = document.getElementById("testProvidersButton");
const providersStatusBar = document.getElementById("providersStatusBar");
const refreshMetricsButton = document.getElementById("refreshMetricsButton");
const selectAllCheckbox = document.getElementById("selectAllCheckbox");
const batchCounter = document.getElementById("batchCounter");
const stringsContainer = document.getElementById("stringsContainer");
const statusBadge = document.getElementById("statusBadge");
const progressSection = document.getElementById("progressSection");
const progressLabel = document.getElementById("progressLabel");
const progressStats = document.getElementById("progressStats");
const progressBarFill = document.getElementById("progressBarFill");
const toastContainer = document.getElementById("toastContainer");
const todayStringsMetric = document.getElementById("todayStringsMetric");
const todayStringsSubtext = document.getElementById("todayStringsSubtext");
const todayWordsMetric = document.getElementById("todayWordsMetric");
const todayWordsSubtext = document.getElementById("todayWordsSubtext");
const totalStringsMetric = document.getElementById("totalStringsMetric");
const totalStringsSubtext = document.getElementById("totalStringsSubtext");

const floatingScrollProgressModal = document.getElementById(
  "floatingScrollProgressModal",
);
const floatingProgressDot = document.getElementById("floatingProgressDot");
const floatingProgressTitle = document.getElementById("floatingProgressTitle");
const floatingProgressFraction = document.getElementById(
  "floatingProgressFraction",
);
const floatingProgressBarFill = document.getElementById(
  "floatingProgressBarFill",
);
const floatingModelsBreakdown = document.getElementById(
  "floatingModelsBreakdown",
);
const floatingSaveButton = document.getElementById("floatingSaveButton");
const floatingSaveButtonText = document.getElementById(
  "floatingSaveButtonText",
);
const goToTopButton = document.getElementById("goToTopButton");
const goToDownButton = document.getElementById("goToDownButton");
const telemetrySection = document.getElementById("telemetrySection");

const filterProviderSelect = document.getElementById("filterProviderSelect");
const filterDateInput = document.getElementById("filterDateInput");
const clearDateFilterBtn = document.getElementById("clearDateFilterBtn");
const filterProjectSelect = document.getElementById("filterProjectSelect");
const refreshTelemetryBtn = document.getElementById("refreshTelemetryBtn");
const executedLlmsBar = document.getElementById("executedLlmsBar");

const llmDetailPanel = document.getElementById("llmDetailPanel");
const detailLlmBadge = document.getElementById("detailLlmBadge");
const detailLlmTitle = document.getElementById("detailLlmTitle");
const detailLlmSubtitle = document.getElementById("detailLlmSubtitle");
const detailModeTotalBtn = document.getElementById("detailModeTotalBtn");
const detailModeRangeBtn = document.getElementById("detailModeRangeBtn");
const detailRangeInputs = document.getElementById("detailRangeInputs");
const detailStartDateInput = document.getElementById("detailStartDateInput");
const detailEndDateInput = document.getElementById("detailEndDateInput");
const detailApplyRangeBtn = document.getElementById("detailApplyRangeBtn");
const closeLlmDetailBtn = document.getElementById("closeLlmDetailBtn");
const detailCyclesValue = document.getElementById("detailCyclesValue");
const detailTranslationsValue = document.getElementById(
  "detailTranslationsValue",
);
const detailCharactersValue = document.getElementById("detailCharactersValue");
const detailInOutTokensValue = document.getElementById(
  "detailInOutTokensValue",
);
const detailTotalTokensValue = document.getElementById(
  "detailTotalTokensValue",
);
const detailDurationValue = document.getElementById("detailDurationValue");
const detailModelsList = document.getElementById("detailModelsList");
const detailCyclesTableBody = document.getElementById("detailCyclesTableBody");

const cycleDetailPanel = document.getElementById("cycleDetailPanel");
const cycleDetailBadge = document.getElementById("cycleDetailBadge");
const cycleDetailTitle = document.getElementById("cycleDetailTitle");
const cycleDetailSubtitle = document.getElementById("cycleDetailSubtitle");
const closeCycleDetailBtn = document.getElementById("closeCycleDetailBtn");
const cycleDetailTranslations = document.getElementById(
  "cycleDetailTranslations",
);
const cycleDetailCharacters = document.getElementById("cycleDetailCharacters");
const cycleDetailPromptTokens = document.getElementById(
  "cycleDetailPromptTokens",
);
const cycleDetailCompletionTokens = document.getElementById(
  "cycleDetailCompletionTokens",
);
const cycleDetailTotalTokens = document.getElementById(
  "cycleDetailTotalTokens",
);
const cycleDetailDuration = document.getElementById("cycleDetailDuration");
const cycleDetailBreakdownBody = document.getElementById(
  "cycleDetailBreakdownBody",
);

const summaryCyclesCount = document.getElementById("summaryCyclesCount");
const summaryTranslationsCount = document.getElementById(
  "summaryTranslationsCount",
);
const summaryCharactersCount = document.getElementById(
  "summaryCharactersCount",
);
const summaryPromptTokens = document.getElementById("summaryPromptTokens");
const summaryCompletionTokens = document.getElementById(
  "summaryCompletionTokens",
);
const summaryTotalTokens = document.getElementById("summaryTotalTokens");
const summaryTotalDuration = document.getElementById("summaryTotalDuration");
const telemetryTableBody = document.getElementById("telemetryTableBody");

const providerDefinitions = [
  { id: "ollama", label: "Ollama Local", defaultEnabled: true, defaultJobs: 1 },
  {
    id: "gemini",
    label: "Google AI Studio",
    defaultEnabled: true,
    defaultJobs: 2,
  },
  { id: "mistral", label: "Mistral AI", defaultEnabled: true, defaultJobs: 1 },
  {
    id: "openrouter",
    label: "OpenRouter",
    defaultEnabled: true,
    defaultJobs: 1,
  },
  { id: "deepseek", label: "DeepSeek", defaultEnabled: true, defaultJobs: 1 },
];

const poolSettingsStorageKey = "crowdin_localizer_pool_settings_v1";

function loadSavedPoolSettings() {
  const defaults = {};
  for (const def of providerDefinitions) {
    defaults[def.id] = {
      enabled: def.defaultEnabled,
      jobs: def.defaultJobs,
    };
  }

  try {
    const raw = localStorage.getItem(poolSettingsStorageKey);
    if (!raw) {
      return defaults;
    }
    const parsed = JSON.parse(raw);
    for (const def of providerDefinitions) {
      if (parsed[def.id]) {
        defaults[def.id] = {
          enabled: Boolean(parsed[def.id].enabled),
          jobs: Math.min(Math.max(Number(parsed[def.id].jobs) || 1, 1), 4),
        };
      }
    }
  } catch {}

  return defaults;
}

function savePoolSettingsToStorage() {
  try {
    localStorage.setItem(
      poolSettingsStorageKey,
      JSON.stringify(poolProviderSettings),
    );
  } catch {}
}

let poolProviderSettings = loadSavedPoolSettings();
let availableProjects = [];
let currentBatchItems = [];
let cachedProvidersHealth = [];
let providerModelOverrides = {};
let activeWorkerList = [];
let hasStartedTranslationSession = false;
let isTranslatingBatch = false;
let isBatchPaused = false;
let activeCycleId = null;
let activeBatchProjectId = null;
let activeBatchProjectName = "";
let activeBatchTargetLanguageId = "";
let primaryButtonMode = "fetch";

let selectedDetailProviderId = null;
let selectedDetailPeriodMode = "total";
let selectedCycleDetailId = null;

const primaryButtonBaseClasses =
  "w-full disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium text-sm px-4 py-2.5 rounded-lg transition shadow-lg";

const copyIconSvg = `
  <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
    <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
    <path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"></path>
  </svg>
`;

const pasteIconSvg = `
  <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
    <path stroke-linecap="round" stroke-linejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2"></path>
    <rect x="9" y="3" width="6" height="4" rx="1"></rect>
  </svg>
`;

const retryIconSvg = `
  <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
    <path stroke-linecap="round" stroke-linejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"></path>
  </svg>
`;

const checkIconSvg = `
  <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2.4" viewBox="0 0 24 24">
    <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"></path>
  </svg>
`;

function renderPoolWorkersConfigGrid() {
  if (!poolWorkersConfigGrid) {
    return;
  }

  const parallelEnabled = parallelPoolCheckbox.checked;
  const baseProviderId = providerSelect.value;

  poolWorkersConfigGrid.innerHTML = providerDefinitions
    .map((def) => {
      const setting = poolProviderSettings[def.id] || {
        enabled: true,
        jobs: 1,
      };
      const healthInfo = cachedProvidersHealth.find((p) => p.id === def.id);
      const isConnected = healthInfo ? healthInfo.available : true;
      const isChecked = parallelEnabled
        ? setting.enabled
        : def.id === baseProviderId;
      const isDisabled = !parallelEnabled;

      return `
      <div class="bg-slate-950/90 border ${isChecked ? "border-indigo-500/50" : "border-slate-800"} rounded-lg px-3 py-2 flex items-center justify-between gap-2 transition">
        <label class="flex items-center gap-2 cursor-pointer min-w-0 select-none">
          <input
            type="checkbox"
            class="pool-provider-toggle dark-checkbox rounded shrink-0"
            data-provider-id="${def.id}"
            ${isChecked ? "checked" : ""}
            ${isDisabled ? "disabled" : ""}
          >
          <div class="min-w-0">
            <div class="flex items-center gap-1.5">
              <span class="w-1.5 h-1.5 rounded-full shrink-0 ${isConnected ? "bg-emerald-400" : "bg-rose-500"}"></span>
              <span class="text-xs font-medium text-slate-200 truncate">${escapeHtml(def.label)}</span>
            </div>
            <span class="text-[10px] font-mono text-slate-400 block truncate">${escapeHtml(healthInfo?.model || "")}</span>
          </div>
        </label>

        <div class="flex items-center gap-1 shrink-0" title="Jobs simultáneos para ${escapeHtml(def.label)}">
          <span class="text-[10px] text-slate-400">Jobs</span>
          <input
            type="number"
            min="1"
            max="4"
            value="${setting.jobs}"
            class="pool-provider-jobs dark-input w-11 rounded px-1.5 py-1 text-xs font-mono text-center"
            data-provider-id="${def.id}"
            ${!isChecked ? "disabled" : ""}
          >
        </div>
      </div>
    `;
    })
    .join("");

  document.querySelectorAll(".pool-provider-toggle").forEach((checkbox) => {
    checkbox.addEventListener("change", (event) => {
      const pId = event.target.dataset.providerId;
      poolProviderSettings[pId].enabled = event.target.checked;
      savePoolSettingsToStorage();
      renderPoolWorkersConfigGrid();
    });
  });

  document.querySelectorAll(".pool-provider-jobs").forEach((input) => {
    input.addEventListener("change", (event) => {
      const pId = event.target.dataset.providerId;
      const clampedJobs = Math.min(
        Math.max(Number(event.target.value) || 1, 1),
        4,
      );
      event.target.value = String(clampedJobs);
      poolProviderSettings[pId].jobs = clampedJobs;
      savePoolSettingsToStorage();
    });
  });
}

function formatDurationMs(durationMs) {
  const safeMs = Math.max(0, Number(durationMs) || 0);
  if (safeMs < 1000) {
    return `${safeMs}ms`;
  }
  const totalSeconds = safeMs / 1000;
  if (totalSeconds < 60) {
    return `${totalSeconds.toFixed(1)}s`;
  }
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = Math.round(totalSeconds % 60);
  return `${minutes}m ${seconds}s`;
}

function isFatalProviderError(errorMessage) {
  const normalized = String(errorMessage || "").toLowerCase();
  return (
    normalized.includes("(401)") ||
    normalized.includes("(402)") ||
    normalized.includes("(403)") ||
    normalized.includes("(404)") ||
    normalized.includes("(429)") ||
    normalized.includes("api key no configurada") ||
    normalized.includes("billing_no_api_budget_configured") ||
    normalized.includes("rate limit exceeded") ||
    normalized.includes("not available in your region")
  );
}

function updateScrollNavigationButtons() {
  const scrollTop = window.scrollY || document.documentElement.scrollTop || 0;

  if (scrollTop > 220) {
    goToTopButton.classList.remove("hidden");
  } else {
    goToTopButton.classList.add("hidden");
  }

  const telemetryTop = telemetrySection
    ? telemetrySection.getBoundingClientRect().top
    : 0;
  if (telemetryTop > 120) {
    goToDownButton.classList.remove("hidden");
  } else {
    goToDownButton.classList.add("hidden");
  }
}

function updateFloatingProgressWidget() {
  const totalCount = currentBatchItems.length;

  if (!hasStartedTranslationSession || totalCount === 0) {
    floatingScrollProgressModal.classList.add("hidden");
    floatingSaveButton.classList.add("hidden");
    return;
  }

  floatingScrollProgressModal.classList.remove("hidden");
  floatingSaveButton.classList.remove("hidden");

  const completedItems = currentBatchItems.filter((item) => !item.isLocked);
  const completedCount = completedItems.length;
  const percentage = Math.round((completedCount / totalCount) * 100);

  floatingProgressTitle.textContent = activeCycleId
    ? `Ciclo #${activeCycleId}`
    : "Progreso del lote";
  floatingProgressFraction.textContent = `${completedCount} / ${totalCount} (${percentage}%)`;
  floatingProgressBarFill.style.width = `${percentage}%`;

  if (isTranslatingBatch) {
    floatingProgressDot.className =
      "w-2 h-2 rounded-full bg-amber-400 animate-pulse shrink-0";
  } else if (completedCount === totalCount) {
    floatingProgressDot.className =
      "w-2 h-2 rounded-full bg-emerald-400 shrink-0";
  } else {
    floatingProgressDot.className = "w-2 h-2 rounded-full bg-sky-400 shrink-0";
  }

  const statsMap = new Map();

  for (const worker of activeWorkerList) {
    const providerHealth = cachedProvidersHealth.find(
      (p) => p.id === worker.providerId,
    );
    const activeModelName =
      providerModelOverrides[worker.providerId] || providerHealth?.model || "";
    const key = `${worker.label}|${activeModelName}`;
    const existing = statsMap.get(key) || {
      providerLabel: worker.label,
      modelName: activeModelName,
      jobsCount: 0,
      completedCount: 0,
      inProgressCount: 0,
      isActiveWorker: false,
    };
    existing.jobsCount += 1;
    if (isTranslatingBatch && !worker.disabledInRun) {
      existing.isActiveWorker = true;
    }
    statsMap.set(key, existing);
  }

  for (const item of currentBatchItems) {
    if (!item.isLocked) {
      const pLabel = item.usedProviderLabel || "Completado";
      const mName = item.usedModel || "";
      const key = `${pLabel}|${mName}`;
      const existing = statsMap.get(key) || {
        providerLabel: pLabel,
        modelName: mName,
        jobsCount: 0,
        completedCount: 0,
        inProgressCount: 0,
        isActiveWorker: false,
      };
      existing.completedCount += 1;
      statsMap.set(key, existing);
    } else if (item.isCurrentlyTranslating && item.activeProviderLabel) {
      const matchingWorker = activeWorkerList.find(
        (w) => w.label === item.activeProviderLabel,
      );
      const providerId = matchingWorker ? matchingWorker.providerId : "";
      const providerHealth = cachedProvidersHealth.find(
        (p) => p.id === providerId || p.label === item.activeProviderLabel,
      );
      const mName = providerHealth
        ? providerModelOverrides[providerHealth.id] || providerHealth.model
        : "";
      const key = `${item.activeProviderLabel}|${mName}`;
      const existing = statsMap.get(key) || {
        providerLabel: item.activeProviderLabel,
        modelName: mName,
        jobsCount: 1,
        completedCount: 0,
        inProgressCount: 0,
        isActiveWorker: true,
      };
      existing.inProgressCount += 1;
      existing.isActiveWorker = true;
      statsMap.set(key, existing);
    }
  }

  if (statsMap.size === 0) {
    floatingModelsBreakdown.innerHTML =
      '<p class="text-slate-500">Inicializando modelos...</p>';
    return;
  }

  floatingModelsBreakdown.innerHTML = Array.from(statsMap.values())
    .map(
      (entry) => `
    <div class="flex items-center justify-between gap-2 bg-slate-950/90 border border-slate-800/90 rounded-lg px-2 py-1">
      <div class="min-w-0 flex items-center gap-1.5">
        <span class="w-1.5 h-1.5 rounded-full shrink-0 ${entry.inProgressCount > 0 || entry.isActiveWorker ? "bg-emerald-400 animate-pulse" : "bg-slate-600"}"></span>
        <div class="min-w-0">
          <p class="text-slate-200 font-medium truncate">
            ${escapeHtml(entry.providerLabel)}
            ${entry.jobsCount > 1 ? `<span class="text-[10px] font-mono text-sky-400">(${entry.jobsCount} jobs)</span>` : ""}
          </p>
          ${entry.modelName ? `<p class="text-[10px] font-mono text-indigo-300 truncate">${escapeHtml(entry.modelName)}</p>` : ""}
        </div>
      </div>
      <div class="text-right font-mono shrink-0">
        <span class="text-emerald-400 font-bold">${entry.completedCount}</span>
        ${entry.inProgressCount > 0 ? `<span class="text-amber-300 text-[10px] block">+${entry.inProgressCount} act.</span>` : ""}
      </div>
    </div>
  `,
    )
    .join("");
}

function setPrimaryButtonMode(mode) {
  primaryButtonMode = mode;

  if (mode === "fetching") {
    fetchBatchButton.textContent = "Obteniendo...";
    fetchBatchButton.disabled = true;
    fetchBatchButton.className = `${primaryButtonBaseClasses} bg-indigo-600 shadow-indigo-950/50`;
    return;
  }

  if (mode === "translating") {
    fetchBatchButton.textContent = "Pausar traducción";
    fetchBatchButton.disabled = false;
    fetchBatchButton.className = `${primaryButtonBaseClasses} bg-amber-600 hover:bg-amber-500 shadow-amber-950/50`;
    return;
  }

  if (mode === "pausing") {
    fetchBatchButton.textContent = "Pausando cola...";
    fetchBatchButton.disabled = true;
    fetchBatchButton.className = `${primaryButtonBaseClasses} bg-amber-700 shadow-amber-950/50`;
    return;
  }

  if (mode === "paused") {
    fetchBatchButton.textContent = "Reanudar";
    fetchBatchButton.disabled = false;
    fetchBatchButton.className = `${primaryButtonBaseClasses} bg-sky-600 hover:bg-sky-500 shadow-sky-950/50`;
    return;
  }

  fetchBatchButton.textContent = "Obtener";
  fetchBatchButton.disabled = false;
  fetchBatchButton.className = `${primaryButtonBaseClasses} bg-indigo-600 hover:bg-indigo-500 shadow-indigo-950/50`;
}

function escapeHtml(rawText) {
  const div = document.createElement("div");
  div.textContent = rawText;
  return div.innerHTML;
}

function updateStatus(message, tone) {
  const dotColors = {
    idle: "bg-emerald-400",
    loading: "bg-amber-400 animate-pulse",
    error: "bg-rose-500",
  };
  const dotClass = dotColors[tone] || dotColors.idle;
  statusBadge.innerHTML = `<span class="w-2 h-2 rounded-full ${dotClass}"></span><span>${escapeHtml(message)}</span>`;
}

function requestDesktopNotificationPermission() {
  if ("Notification" in window && Notification.permission === "default") {
    Notification.requestPermission();
  }
}

function showNotification(title, message, variant) {
  const stylesByVariant = {
    success: {
      container:
        "bg-slate-900 border-emerald-500/60 text-emerald-100 shadow-emerald-950/60",
      badge: "bg-emerald-500/20 text-emerald-400 border-emerald-500/40",
      icon: "✓",
      duration: 6000,
    },
    warning: {
      container:
        "bg-slate-900 border-amber-500/60 text-amber-100 shadow-amber-950/60",
      badge: "bg-amber-500/20 text-amber-400 border-amber-500/40",
      icon: "!",
      duration: 9000,
    },
    error: {
      container:
        "bg-slate-900 border-rose-500/60 text-rose-100 shadow-rose-950/60",
      badge: "bg-rose-500/20 text-rose-400 border-rose-500/40",
      icon: "✕",
      duration: 10000,
    },
  };

  const config = stylesByVariant[variant] || stylesByVariant.success;
  const toastElement = document.createElement("div");
  toastElement.className = `toast-enter pointer-events-auto border rounded-xl p-4 shadow-2xl flex items-start gap-3 ${config.container}`;

  toastElement.innerHTML = `
    <span class="w-6 h-6 rounded-full border flex items-center justify-center text-xs font-bold shrink-0 mt-0.5 ${config.badge}">
      ${config.icon}
    </span>
    <div class="flex-1 min-w-0">
      <p class="text-sm font-semibold">${escapeHtml(title)}</p>
      <p class="text-xs text-slate-300 mt-1 whitespace-pre-line break-words">${escapeHtml(message)}</p>
    </div>
    <button type="button" class="text-slate-400 hover:text-white text-xs font-bold px-1.5 py-0.5 rounded">✕</button>
  `;

  const closeButton = toastElement.querySelector("button");
  const removeToast = () => {
    if (toastElement.parentNode) {
      toastElement.remove();
    }
  };

  closeButton.addEventListener("click", removeToast);
  toastContainer.appendChild(toastElement);
  setTimeout(removeToast, config.duration);

  if ("Notification" in window && Notification.permission === "granted") {
    new Notification(title, { body: message });
  }
}

function getLocalDateString() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function isComplexOrLongItem(item, threshold) {
  if (item.isPlural) {
    return true;
  }
  const cleanedLength = item.sourceText.replace(
    /^[A-Za-z][A-Za-z0-9_.:-]*\|/,
    "",
  ).length;
  return cleanedLength >= threshold;
}

function clearItemTimer(item) {
  if (item.timerIntervalId) {
    clearInterval(item.timerIntervalId);
    item.timerIntervalId = null;
  }
}

function getEffectiveModelForProvider(provider) {
  const customModel = providerModelOverrides[provider.id];
  if (customModel && customModel.trim() !== "") {
    return customModel.trim();
  }
  return provider.model;
}

function renderProvidersStatusCards() {
  if (
    !Array.isArray(cachedProvidersHealth) ||
    cachedProvidersHealth.length === 0
  ) {
    return;
  }

  const baseProviderId = providerSelect.value;
  const complexProviderId = complexProviderSelect.value;

  providersStatusBar.classList.remove("hidden");
  providersStatusBar.innerHTML = cachedProvidersHealth
    .map((provider) => {
      const activeModel = getEffectiveModelForProvider(provider);
      const isCustomOverride = Boolean(providerModelOverrides[provider.id]);
      const isBaseProvider = provider.id === baseProviderId;
      const isComplexProvider = provider.id === complexProviderId;
      const sampleModels =
        Array.isArray(provider.availableModels) &&
        provider.availableModels.length > 0
          ? provider.availableModels.slice(0, 4).join(", ")
          : "";

      const borderClass =
        isBaseProvider || isComplexProvider
          ? "border-indigo-500/70 ring-1 ring-indigo-500/30"
          : provider.available
            ? "border-emerald-800/60"
            : "border-slate-800";

      return `
      <div class="bg-slate-900/90 border ${borderClass} rounded-xl p-3 flex items-start gap-2.5 transition">
        <span class="w-2.5 h-2.5 rounded-full mt-1 shrink-0 ${provider.available ? "bg-emerald-400" : "bg-rose-500"}"></span>
        <div class="min-w-0 flex-1">
          <div class="flex items-center justify-between gap-1">
            <p class="text-xs font-semibold text-slate-200 truncate">${escapeHtml(provider.label)}</p>
            <div class="flex items-center gap-1 shrink-0">
              ${isBaseProvider ? '<span class="text-[9px] font-mono px-1.5 py-0.2 rounded bg-indigo-950 border border-indigo-700 text-indigo-300">Base</span>' : ""}
              ${isComplexProvider ? '<span class="text-[9px] font-mono px-1.5 py-0.2 rounded bg-purple-950 border border-purple-700 text-purple-300">Largo/Plural</span>' : ""}
            </div>
          </div>
          <p class="text-[11px] font-mono ${isCustomOverride ? "text-amber-300" : "text-indigo-300"} truncate mt-0.5" title="${escapeHtml(activeModel)}">
            Activo: ${escapeHtml(activeModel)}
          </p>
          <p class="text-[11px] ${provider.available ? "text-emerald-400/90" : "text-slate-500"} mt-0.5">${escapeHtml(provider.detail)}</p>
          ${sampleModels ? `<p class="text-[10px] font-mono text-slate-400 mt-1 truncate" title="${escapeHtml(provider.availableModels.join(", "))}">Disponibles: ${escapeHtml(sampleModels)}</p>` : ""}
        </div>
      </div>
    `;
    })
    .join("");
}

function updateComplexModelsDatalist() {
  const selectedComplexProvider = complexProviderSelect.value;
  const providerInfo = cachedProvidersHealth.find(
    (item) => item.id === selectedComplexProvider,
  );
  const models =
    providerInfo && Array.isArray(providerInfo.availableModels)
      ? providerInfo.availableModels
      : [];

  complexModelsList.innerHTML = models
    .slice(0, 200)
    .map((modelName) => `<option value="${escapeHtml(modelName)}"></option>`)
    .join("");

  complexModelInput.value =
    providerModelOverrides[selectedComplexProvider] || "";

  if (providerInfo && providerInfo.model) {
    complexModelInput.placeholder = `Predeterminado: ${providerInfo.model}`;
  } else {
    complexModelInput.placeholder = "Predeterminado del proveedor";
  }
}

async function copySourceTextToClipboard(index, buttonElement) {
  const item = currentBatchItems[index];
  if (!item) {
    return;
  }

  try {
    await navigator.clipboard.writeText(item.sourceText);
    buttonElement.innerHTML = checkIconSvg;
    buttonElement.classList.add("text-emerald-400", "border-emerald-700");
    setTimeout(() => {
      buttonElement.innerHTML = copyIconSvg;
      buttonElement.classList.remove("text-emerald-400", "border-emerald-700");
    }, 1500);
  } catch (error) {
    showNotification("No se pudo copiar", error.message, "error");
  }
}

async function pasteClipboardToTranslation(index, buttonElement) {
  const item = currentBatchItems[index];
  if (!item || item.isLocked) {
    return;
  }

  try {
    const clipboardText = await navigator.clipboard.readText();
    item.translatedText = clipboardText;

    const textarea = document.getElementById(`translationInput-${index}`);
    if (textarea) {
      textarea.value = clipboardText;
      textarea.focus();
    }

    buttonElement.innerHTML = checkIconSvg;
    buttonElement.classList.add("text-emerald-400", "border-emerald-700");
    setTimeout(() => {
      buttonElement.innerHTML = pasteIconSvg;
      buttonElement.classList.remove("text-emerald-400", "border-emerald-700");
    }, 1500);

    updateBatchMetrics();
  } catch (error) {
    showNotification(
      "No se pudo pegar del portapapeles",
      error.message,
      "error",
    );
  }
}

async function retrySingleItemTranslation(index) {
  const item = currentBatchItems[index];
  if (!item || item.isCurrentlyTranslating) {
    return;
  }

  const projectId = activeBatchProjectId || Number(projectSelect.value);
  const selectedProject = availableProjects.find(
    (project) => project.id === projectId,
  );
  const sourceLanguageId = selectedProject
    ? selectedProject.sourceLanguageId
    : "en";
  const targetLanguageId = activeBatchTargetLanguageId || languageSelect.value;
  const preferredProvider = providerSelect.value;
  const complexProvider = complexProviderSelect.value;
  const complexModel = complexModelInput.value.trim();
  const prioritizeComplexRouting = prioritizeComplexCheckbox.checked;
  const enableFallback = autoFallbackCheckbox.checked;
  const longTextThreshold = Number(longThresholdInput.value) || 160;
  const slowWarningSeconds = Number(slowWarningSecondsInput.value) || 15;

  const isComplex = isComplexOrLongItem(item, longTextThreshold);
  const assignedProvider =
    prioritizeComplexRouting && isComplex ? complexProvider : preferredProvider;
  const providerInfo = cachedProvidersHealth.find(
    (entry) => entry.id === assignedProvider,
  );
  const assignedLabel = providerInfo ? providerInfo.label : assignedProvider;

  const previousTranslation = item.translatedText || "";
  const currentReviewNote = item.reviewNote || "";

  item.manualOverride = false;
  item.isLocked = true;
  item.hasError = false;

  const textarea = document.getElementById(`translationInput-${index}`);
  const checkbox = document.querySelector(
    `.item-approve-checkbox[data-index="${index}"]`,
  );
  const retryButton = document.getElementById(`retryTranslationBtn-${index}`);

  if (textarea) {
    textarea.disabled = true;
  }
  if (checkbox) {
    checkbox.disabled = true;
  }
  if (retryButton) {
    retryButton.classList.add("hidden");
  }

  const itemAbortController = new AbortController();
  item.abortController = itemAbortController;
  markItemTranslating(index, assignedLabel, slowWarningSeconds);
  updateBatchMetrics();

  try {
    const translateResponse = await fetch("/api/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: itemAbortController.signal,
      body: JSON.stringify({
        cycleId: activeCycleId,
        sourceText: item.sourceText,
        context: item.context,
        reviewNote: currentReviewNote,
        previousTranslation,
        sourceLanguageId,
        targetLanguageId,
        isPlural: Boolean(item.isPlural),
        preferredProvider: assignedProvider,
        enableFallback,
        prioritizeComplexRouting: prioritizeComplexRouting && isComplex,
        complexProvider,
        complexModel,
        providerModelOverrides,
        longTextThreshold,
      }),
    });

    const translateData = await translateResponse.json();
    if (!translateResponse.ok) {
      throw new Error(
        translateData.error || `Error reintentando cadena ${item.stringId}`,
      );
    }

    unlockTranslatedItem(index, translateData);
    await loadCycleTelemetry();
  } catch (error) {
    clearItemTimer(item);
    item.isCurrentlyTranslating = false;
    item.activeProviderLabel = "";
    item.abortController = null;

    if (error.name === "AbortError" || item.manualOverride) {
      updateFloatingProgressWidget();
      return;
    }

    unlockItemForManualEditing(index, false, `Retry error: ${error.message}`);
  }
}

function unlockItemForManualEditing(index, wasInterrupted, errorReason) {
  const item = currentBatchItems[index];
  if (!item) {
    return;
  }

  if (
    !wasInterrupted &&
    !errorReason &&
    (!item.isLocked || item.isCurrentlyTranslating)
  ) {
    return;
  }

  if (wasInterrupted && item.abortController) {
    item.abortController.abort();
    item.abortController = null;
  }

  clearItemTimer(item);
  item.isCurrentlyTranslating = false;
  item.activeProviderLabel = "";
  item.isLocked = false;
  item.manualOverride = true;
  item.hasError = Boolean(errorReason);
  item.usedProviderLabel = errorReason ? "Error IA" : "Manual";
  item.usedModel = errorReason
    ? "Requiere edición manual"
    : wasInterrupted
      ? `Paralizado (${item.elapsedSeconds || 0}s)`
      : "Edición humana";
  item.fallbackTriggered = false;
  item.prioritizedForComplex = false;
  if (errorReason) {
    item.approved = false;
    item.reviewNote = errorReason;
  }

  const textarea = document.getElementById(`translationInput-${index}`);
  const stateLabel = document.getElementById(`itemState-${index}`);
  const checkbox = document.querySelector(
    `.item-approve-checkbox[data-index="${index}"]`,
  );
  const unlockButton = document.getElementById(`unlockManualBtn-${index}`);
  const interruptButton = document.getElementById(
    `interruptManualBtn-${index}`,
  );
  const pasteButton = document.getElementById(`pasteTranslationBtn-${index}`);
  const retryButton = document.getElementById(`retryTranslationBtn-${index}`);
  const providerBadge = document.getElementById(`providerBadge-${index}`);
  const reviewNoteContainer = document.getElementById(
    `reviewNoteContainer-${index}`,
  );
  const reviewNoteInput = document.getElementById(`reviewNoteInput-${index}`);

  if (textarea) {
    textarea.disabled = false;
    textarea.placeholder = "Escribe tu traducción manual aquí...";
    if (!errorReason) {
      textarea.focus();
    }
  }

  if (stateLabel) {
    stateLabel.textContent = errorReason ? "Manual (Error IA)" : "Manual";
    stateLabel.className = errorReason
      ? "text-xs font-mono text-rose-400"
      : "text-xs font-mono text-sky-400";
  }

  if (checkbox) {
    checkbox.disabled = false;
    if (errorReason) {
      checkbox.checked = false;
    }
  }

  if (unlockButton) {
    unlockButton.classList.add("hidden");
  }

  if (interruptButton) {
    interruptButton.classList.add("hidden");
  }

  if (pasteButton) {
    pasteButton.classList.remove("hidden");
  }

  if (retryButton) {
    retryButton.classList.remove("hidden");
  }

  if (providerBadge) {
    providerBadge.classList.remove("hidden");
    providerBadge.innerHTML = buildProviderBadgeHtml(item);
  }

  if (errorReason && reviewNoteContainer && reviewNoteInput) {
    reviewNoteInput.value = errorReason;
    reviewNoteContainer.classList.remove("hidden");
  }

  updateBatchMetrics();
  updateFloatingProgressWidget();
}

async function loadProjectMetrics() {
  const projectId = Number(projectSelect.value);
  const targetLanguageId = languageSelect.value;

  if (!projectId || !targetLanguageId) {
    todayStringsMetric.textContent = "-";
    todayWordsMetric.textContent = "-";
    totalStringsMetric.textContent = "-";
    return;
  }

  refreshMetricsButton.disabled = true;
  todayStringsMetric.textContent = "...";
  todayWordsMetric.textContent = "...";
  totalStringsMetric.textContent = "...";

  try {
    const queryParams = new URLSearchParams({
      targetLanguageId,
      clientDate: getLocalDateString(),
      timezoneOffset: String(new Date().getTimezoneOffset()),
    });

    const response = await fetch(
      `/api/projects/${projectId}/metrics?${queryParams.toString()}`,
    );
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "No se pudieron obtener las métricas");
    }

    const { metrics } = data;
    const completionPercent =
      metrics.totalStrings > 0
        ? Math.round((metrics.translatedStrings / metrics.totalStrings) * 100)
        : 0;

    totalStringsMetric.textContent =
      metrics.totalStrings.toLocaleString("es-ES");
    totalStringsSubtext.textContent = `${metrics.translatedStrings.toLocaleString("es-ES")} traducidas (${completionPercent}%)`;

    if (metrics.accessDeniedForLanguage) {
      todayStringsMetric.textContent = "Sin acceso";
      todayStringsSubtext.textContent = `No tienes rol activo en "${targetLanguageId}"`;
      todayWordsMetric.textContent = "-";
      todayWordsSubtext.textContent = "Selecciona un idioma asignado";
      return;
    }

    todayStringsMetric.textContent =
      metrics.todayStrings.toLocaleString("es-ES");
    todayStringsSubtext.textContent = `Usuario: @${metrics.username}`;

    const wordsPercentage = Number(metrics.todayWordsPercentage || 0);
    todayWordsMetric.textContent = `${metrics.todayWords.toLocaleString("es-ES")} / ${wordsPercentage}%`;
    todayWordsSubtext.textContent = `De ${Number(metrics.totalWords || 0).toLocaleString("es-ES")} palabras totales (${targetLanguageId})`;
  } catch (error) {
    todayStringsMetric.textContent = "Error";
    todayWordsMetric.textContent = "Error";
    totalStringsMetric.textContent = "Error";
    todayStringsSubtext.textContent = error.message;
  } finally {
    refreshMetricsButton.disabled = false;
  }
}

function updateDetailPeriodToggleUI() {
  if (selectedDetailPeriodMode === "range") {
    detailModeRangeBtn.className =
      "px-3 py-1 rounded-md text-xs font-medium bg-indigo-600 text-white transition";
    detailModeTotalBtn.className =
      "px-3 py-1 rounded-md text-xs font-medium text-slate-300 hover:text-white transition";
    detailRangeInputs.classList.remove("hidden");
  } else {
    detailModeTotalBtn.className =
      "px-3 py-1 rounded-md text-xs font-medium bg-indigo-600 text-white transition";
    detailModeRangeBtn.className =
      "px-3 py-1 rounded-md text-xs font-medium text-slate-300 hover:text-white transition";
    detailRangeInputs.classList.add("hidden");
  }
}

async function openProviderDetailedStats(providerId) {
  if (!providerId) {
    return;
  }

  selectedDetailProviderId = providerId;
  if (!detailStartDateInput.value) {
    detailStartDateInput.value = getLocalDateString();
  }
  if (!detailEndDateInput.value) {
    detailEndDateInput.value = getLocalDateString();
  }

  updateDetailPeriodToggleUI();
  llmDetailPanel.classList.remove("hidden");
  detailLlmTitle.textContent = "Cargando estadísticas...";

  try {
    const params = new URLSearchParams({
      providerId,
      periodMode: selectedDetailPeriodMode,
      startDate: detailStartDateInput.value || "",
      endDate: detailEndDateInput.value || "",
    });

    const response = await fetch(
      `/api/telemetry/provider-stats?${params.toString()}`,
    );
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Error cargando estadísticas del LLM");
    }

    detailLlmBadge.textContent = data.providerId.toUpperCase();
    detailLlmTitle.textContent = `Estadísticas de ${data.providerLabel}`;
    detailLlmSubtitle.textContent =
      data.periodMode === "range"
        ? `Período filtrado: ${data.startDate || "inicio"} hasta ${data.endDate || "hoy"}`
        : "Acumulado histórico total en SQLite";

    const summary = data.summary || {};
    detailCyclesValue.textContent = (summary.cyclesCount || 0).toLocaleString(
      "es-ES",
    );
    detailTranslationsValue.textContent = (
      summary.totalTranslations || 0
    ).toLocaleString("es-ES");
    detailCharactersValue.textContent = (
      summary.totalCharacters || 0
    ).toLocaleString("es-ES");
    detailInOutTokensValue.textContent = `${(summary.totalPromptTokens || 0).toLocaleString("es-ES")} / ${(summary.totalCompletionTokens || 0).toLocaleString("es-ES")}`;
    detailTotalTokensValue.textContent = (
      summary.totalTokens || 0
    ).toLocaleString("es-ES");
    detailDurationValue.textContent = `${formatDurationMs(summary.totalDurationMs)} (${formatDurationMs(summary.avgDurationPerStringMs)}/cad)`;

    if (
      !Array.isArray(data.modelsBreakdown) ||
      data.modelsBreakdown.length === 0
    ) {
      detailModelsList.innerHTML =
        '<p class="text-slate-500">Sin datos para este período.</p>';
    } else {
      detailModelsList.innerHTML = data.modelsBreakdown
        .map(
          (item) => `
        <div class="bg-slate-950/90 border border-slate-800 rounded-lg p-2.5 flex items-center justify-between gap-2">
          <div class="min-w-0">
            <p class="font-mono text-indigo-300 font-semibold truncate" title="${escapeHtml(item.model)}">${escapeHtml(item.model)}</p>
            <p class="text-[11px] text-slate-400 mt-0.5">
              ${Number(item.translations_count).toLocaleString("es-ES")} cadenas • ${Number(item.characters_count).toLocaleString("es-ES")} car.
            </p>
          </div>
          <div class="text-right shrink-0 font-mono">
            <p class="text-amber-300 font-bold">${Number(item.total_tokens).toLocaleString("es-ES")} tok</p>
            <p class="text-[11px] text-rose-300">${formatDurationMs(item.duration_ms)}</p>
          </div>
        </div>
      `,
        )
        .join("");
    }

    if (!Array.isArray(data.recentCycles) || data.recentCycles.length === 0) {
      detailCyclesTableBody.innerHTML = `
        <tr>
          <td colspan="6" class="py-4 text-center text-slate-500">Sin ciclos registrados en el rango seleccionado.</td>
        </tr>
      `;
    } else {
      detailCyclesTableBody.innerHTML = data.recentCycles
        .map(
          (row) => `
        <tr class="hover:bg-slate-800/40 cursor-pointer detail-cycle-jump" data-cycle-id="${row.cycle_id}">
          <td class="py-2 pr-3 font-mono whitespace-nowrap">
            <span class="text-indigo-300 underline">#${row.cycle_id}</span>
            <span class="text-slate-500 block text-[10px]">${escapeHtml(row.cycle_date)}</span>
          </td>
          <td class="py-2 px-3 font-mono text-slate-300">${escapeHtml(row.model)}</td>
          <td class="py-2 px-3 text-right font-mono text-emerald-400">${Number(row.translations_count).toLocaleString("es-ES")}</td>
          <td class="py-2 px-3 text-right font-mono text-cyan-300">${Number(row.characters_count).toLocaleString("es-ES")}</td>
          <td class="py-2 px-3 text-right font-mono text-amber-300">${Number(row.total_tokens).toLocaleString("es-ES")}</td>
          <td class="py-2 pl-3 text-right font-mono text-rose-300 whitespace-nowrap">${formatDurationMs(row.duration_ms)}</td>
        </tr>
      `,
        )
        .join("");

      document.querySelectorAll(".detail-cycle-jump").forEach((tr) => {
        tr.addEventListener("click", () => {
          openCycleDetailedStats(Number(tr.dataset.cycleId));
        });
      });
    }
  } catch (error) {
    detailLlmTitle.textContent = `Error: ${error.message}`;
  }
}

async function openCycleDetailedStats(cycleId) {
  if (!cycleId) {
    return;
  }

  selectedCycleDetailId = Number(cycleId);
  cycleDetailPanel.classList.remove("hidden");
  cycleDetailTitle.textContent = `Cargando Ciclo #${cycleId}...`;

  try {
    const response = await fetch(`/api/telemetry/cycles/${cycleId}`);
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Error cargando el detalle del ciclo");
    }

    const cycle = data.cycle;
    const summary = data.summary || {};

    cycleDetailBadge.textContent = `Ciclo #${cycle.cycle_id}`;
    cycleDetailTitle.textContent = `${cycle.project_name} (${cycle.target_language_id})`;
    cycleDetailSubtitle.textContent = `Fecha: ${cycle.cycle_date} • Lote solicitado: ${cycle.requested_limit} cadenas • Registrado: ${cycle.created_at}`;

    cycleDetailTranslations.textContent = (
      summary.totalTranslations || 0
    ).toLocaleString("es-ES");
    cycleDetailCharacters.textContent = (
      summary.totalCharacters || 0
    ).toLocaleString("es-ES");
    cycleDetailPromptTokens.textContent = (
      summary.totalPromptTokens || 0
    ).toLocaleString("es-ES");
    cycleDetailCompletionTokens.textContent = (
      summary.totalCompletionTokens || 0
    ).toLocaleString("es-ES");
    cycleDetailTotalTokens.textContent = (
      summary.totalTokens || 0
    ).toLocaleString("es-ES");
    cycleDetailDuration.textContent = formatDurationMs(
      summary.totalDurationMs || 0,
    );

    if (!Array.isArray(data.breakdown) || data.breakdown.length === 0) {
      cycleDetailBreakdownBody.innerHTML = `
        <tr>
          <td colspan="8" class="px-4 py-6 text-center text-slate-500">Este ciclo aún no tiene cadenas procesadas registradas.</td>
        </tr>
      `;
    } else {
      cycleDetailBreakdownBody.innerHTML = data.breakdown
        .map(
          (row) => `
        <tr class="hover:bg-slate-800/40">
          <td class="px-3 py-2.5 font-semibold text-indigo-300">${escapeHtml(row.provider_label)}</td>
          <td class="px-3 py-2.5 font-mono text-slate-200">${escapeHtml(row.model)}</td>
          <td class="px-3 py-2.5 text-right font-mono font-bold text-emerald-400">${Number(row.translations_count).toLocaleString("es-ES")}</td>
          <td class="px-3 py-2.5 text-right font-mono text-cyan-300">${Number(row.characters_count).toLocaleString("es-ES")}</td>
          <td class="px-3 py-2.5 text-right font-mono text-sky-300">${Number(row.prompt_tokens).toLocaleString("es-ES")}</td>
          <td class="px-3 py-2.5 text-right font-mono text-purple-300">${Number(row.completion_tokens).toLocaleString("es-ES")}</td>
          <td class="px-3 py-2.5 text-right font-mono font-bold text-amber-300">${Number(row.total_tokens).toLocaleString("es-ES")}</td>
          <td class="px-3 py-2.5 text-right font-mono text-rose-300 whitespace-nowrap">${formatDurationMs(row.duration_ms)}</td>
        </tr>
      `,
        )
        .join("");
    }
  } catch (error) {
    cycleDetailTitle.textContent = `Error: ${error.message}`;
  }
}

async function loadCycleTelemetry() {
  try {
    const params = new URLSearchParams({
      providerId: filterProviderSelect.value || "all",
      cycleDate: filterDateInput.value || "",
      projectId: filterProjectSelect.value || "all",
    });

    const response = await fetch(`/api/telemetry/cycles?${params.toString()}`);
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Error cargando telemetría");
    }

    const currentProviderFilter = filterProviderSelect.value;
    const executedProviders = Array.isArray(data.executedProviders)
      ? data.executedProviders
      : [];

    const providerFilterOptions = [
      '<option value="all">Todos los LLMs ejecutados</option>',
    ];
    for (const prov of executedProviders) {
      providerFilterOptions.push(
        `<option value="${escapeHtml(prov.provider_id)}" ${prov.provider_id === currentProviderFilter ? "selected" : ""}>${escapeHtml(prov.provider_label)}</option>`,
      );
    }
    filterProviderSelect.innerHTML = providerFilterOptions.join("");

    if (executedProviders.length === 0) {
      executedLlmsBar.innerHTML =
        '<div class="col-span-full text-xs text-slate-500 py-2">Aún no hay ejecuciones registradas en SQLite.</div>';
    } else {
      executedLlmsBar.innerHTML = executedProviders
        .map((prov) => {
          const isSelected = selectedDetailProviderId === prov.provider_id;
          return `
          <button
            type="button"
            class="llm-history-card text-left bg-slate-950/85 hover:bg-slate-800/80 border ${isSelected ? "border-indigo-500 ring-1 ring-indigo-500/50" : "border-slate-800"} rounded-xl p-3 transition"
            data-provider-id="${escapeHtml(prov.provider_id)}"
          >
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs font-bold text-white truncate">${escapeHtml(prov.provider_label)}</span>
              <span class="text-[10px] font-mono px-1.5 py-0.5 rounded bg-indigo-950 text-indigo-300 border border-indigo-800/70">Ver stats</span>
            </div>
            <div class="mt-2 grid grid-cols-2 gap-1 text-[11px] font-mono">
              <span class="text-emerald-400">${Number(prov.total_translations).toLocaleString("es-ES")} cad.</span>
              <span class="text-cyan-300 text-right">${Number(prov.total_characters).toLocaleString("es-ES")} car.</span>
              <span class="text-amber-300">${Number(prov.total_tokens).toLocaleString("es-ES")} tok</span>
              <span class="text-rose-300 text-right">${formatDurationMs(prov.total_duration_ms)}</span>
            </div>
          </button>
        `;
        })
        .join("");

      document.querySelectorAll(".llm-history-card").forEach((cardButton) => {
        cardButton.addEventListener("click", () => {
          const targetProviderId = cardButton.dataset.providerId;
          openProviderDetailedStats(targetProviderId);
          loadCycleTelemetry();
        });
      });
    }

    const currentProjectFilter = filterProjectSelect.value;
    const projectOptions = ['<option value="all">Todos los proyectos</option>'];
    for (const proj of data.projects || []) {
      projectOptions.push(
        `<option value="${proj.project_id}" ${String(proj.project_id) === currentProjectFilter ? "selected" : ""}>${escapeHtml(proj.project_name)} (#${proj.project_id})</option>`,
      );
    }
    filterProjectSelect.innerHTML = projectOptions.join("");

    summaryCyclesCount.textContent = (
      data.summary?.totalCycles || 0
    ).toLocaleString("es-ES");
    summaryTranslationsCount.textContent = (
      data.summary?.totalTranslations || 0
    ).toLocaleString("es-ES");
    summaryCharactersCount.textContent = (
      data.summary?.totalCharacters || 0
    ).toLocaleString("es-ES");
    summaryPromptTokens.textContent = (
      data.summary?.totalPromptTokens || 0
    ).toLocaleString("es-ES");
    summaryCompletionTokens.textContent = (
      data.summary?.totalCompletionTokens || 0
    ).toLocaleString("es-ES");
    summaryTotalTokens.textContent = (
      data.summary?.totalTokens || 0
    ).toLocaleString("es-ES");
    summaryTotalDuration.textContent = formatDurationMs(
      data.summary?.totalDurationMs || 0,
    );

    if (!Array.isArray(data.cycles) || data.cycles.length === 0) {
      telemetryTableBody.innerHTML = `
        <tr>
          <td colspan="9" class="px-4 py-8 text-center text-slate-500">No hay ciclos que coincidan con los filtros seleccionados.</td>
        </tr>
      `;
      return;
    }

    telemetryTableBody.innerHTML = data.cycles
      .map((row) => {
        const isSelectedCycle = selectedCycleDetailId === Number(row.cycle_id);
        const providersList = String(row.providers_summary || "")
          .split(",")
          .filter(Boolean)
          .map(
            (label) =>
              `<span class="inline-block px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-indigo-300 text-[11px] font-medium mr-1 mb-0.5">${escapeHtml(label)}</span>`,
          )
          .join("");

        return `
        <tr class="cycle-history-row cursor-pointer transition ${isSelectedCycle ? "bg-emerald-950/30 hover:bg-emerald-950/40" : "hover:bg-slate-800/50"}" data-cycle-id="${row.cycle_id}">
          <td class="px-3 py-3 font-mono font-bold text-indigo-300 whitespace-nowrap">Ciclo #${row.cycle_id}</td>
          <td class="px-3 py-3 font-mono text-slate-300 whitespace-nowrap">${escapeHtml(row.cycle_date)}</td>
          <td class="px-3 py-3">
            <div class="font-medium text-slate-200">${escapeHtml(row.project_name)}</div>
            <div class="text-[11px] font-mono text-slate-400">Idioma: ${escapeHtml(row.target_language_id)}</div>
          </td>
          <td class="px-3 py-3">
            <div>${providersList}</div>
            <div class="text-[10px] font-mono text-slate-400 mt-0.5">${Number(row.models_count)} modelo(s)</div>
          </td>
          <td class="px-3 py-3 text-right font-mono font-bold text-emerald-400">${Number(row.translations_count).toLocaleString("es-ES")}</td>
          <td class="px-3 py-3 text-right font-mono text-cyan-300">${Number(row.characters_count || 0).toLocaleString("es-ES")}</td>
          <td class="px-3 py-3 text-right font-mono font-bold text-amber-300">${Number(row.total_tokens).toLocaleString("es-ES")}</td>
          <td class="px-3 py-3 text-right font-mono text-rose-300 whitespace-nowrap">${formatDurationMs(row.duration_ms || 0)}</td>
          <td class="px-3 py-3 text-center">
            <span class="px-2.5 py-1 rounded-md bg-emerald-950/80 border border-emerald-700/70 text-emerald-300 font-mono text-[11px]">
              Ver ciclo
            </span>
          </td>
        </tr>
      `;
      })
      .join("");

    document.querySelectorAll(".cycle-history-row").forEach((rowElement) => {
      rowElement.addEventListener("click", async () => {
        const targetCycleId = Number(rowElement.dataset.cycleId);
        await openCycleDetailedStats(targetCycleId);
        loadCycleTelemetry();
      });
    });

    if (selectedDetailProviderId) {
      await openProviderDetailedStats(selectedDetailProviderId);
    }

    if (selectedCycleDetailId) {
      await openCycleDetailedStats(selectedCycleDetailId);
    }
  } catch (error) {
    telemetryTableBody.innerHTML = `
      <tr>
        <td colspan="9" class="px-4 py-6 text-center text-rose-400">Error cargando registros: ${escapeHtml(error.message)}</td>
      </tr>
    `;
  }
}

function updateProgressBar(completedCount, totalCount, labelText) {
  if (totalCount <= 0) {
    progressSection.classList.add("hidden");
    updateFloatingProgressWidget();
    return;
  }

  const percentage = Math.round((completedCount / totalCount) * 100);
  progressSection.classList.remove("hidden");
  progressLabel.textContent = labelText;
  progressStats.textContent = `${completedCount} / ${totalCount} (${percentage}%)`;
  progressBarFill.style.width = `${percentage}%`;
  updateFloatingProgressWidget();
}

function updateBatchMetrics() {
  const approvedCount = currentBatchItems.filter(
    (item) => item.approved && !item.isLocked,
  ).length;
  batchCounter.textContent = `${approvedCount} de ${currentBatchItems.length} cadenas listas y aprobadas`;
  const targetLabel = activeBatchProjectName
    ? `${activeBatchProjectName} (${activeBatchTargetLanguageId})`
    : "Crowdin";
  const isDisabled = isTranslatingBatch || approvedCount === 0;

  saveTranslationsButton.textContent = `Guardar aprobadas en ${targetLabel}`;
  saveTranslationsButton.disabled = isDisabled;

  floatingSaveButtonText.textContent = `Guardar y enviar (${approvedCount})`;
  floatingSaveButton.disabled = isDisabled;
}

function buildProviderBadgeHtml(item) {
  if (!item.usedProviderLabel) {
    return "";
  }

  const modelSuffix = item.usedModel ? ` • ${item.usedModel}` : "";
  const tokenSuffix = item.tokenUsage?.totalTokens
    ? ` (${item.tokenUsage.totalTokens.toLocaleString("es-ES")} tok`
    : "";
  const durationSuffix = item.durationMs
    ? `${tokenSuffix ? " • " : " ("}${formatDurationMs(item.durationMs)})`
    : tokenSuffix
      ? ")"
      : "";
  const badgeStyle = item.hasError
    ? "bg-rose-950/90 border-rose-700/70 text-rose-300"
    : item.manualOverride
      ? "bg-sky-950/90 border-sky-700/70 text-sky-300"
      : "bg-slate-800/90 border-slate-700 text-indigo-300";

  return `
    <span class="text-xs font-mono px-2.5 py-0.5 rounded border ${badgeStyle}">
      ${escapeHtml(item.usedProviderLabel + modelSuffix + tokenSuffix + durationSuffix)}
    </span>
    ${item.prioritizedForComplex ? '<span class="text-xs font-mono px-2 py-0.5 rounded bg-purple-950/80 border border-purple-700/60 text-purple-300">Prioridad Largo/Plural</span>' : ""}
    ${item.fallbackTriggered ? '<span class="text-xs font-mono px-2 py-0.5 rounded bg-amber-950/80 border border-amber-700/60 text-amber-300">Fallback</span>' : ""}
  `;
}

function renderStringsList() {
  if (currentBatchItems.length === 0) {
    hasStartedTranslationSession = false;
    stringsContainer.innerHTML = `
      <div class="text-center py-16 bg-slate-900/40 border border-dashed border-slate-800 rounded-xl">
        <p class="text-slate-400 text-sm">No hay cadenas pendientes en este lote.</p>
      </div>
    `;
    updateBatchMetrics();
    updateFloatingProgressWidget();
    return;
  }

  stringsContainer.innerHTML = currentBatchItems
    .map(
      (item, index) => `
    <article class="string-card rounded-xl p-5 shadow-md overflow-hidden" data-index="${index}">
      <div class="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-800/80">
        <div class="flex items-center gap-3 min-w-0">
          <input type="checkbox" class="item-approve-checkbox dark-checkbox rounded shrink-0" data-index="${index}" ${item.approved ? "checked" : ""} ${item.isLocked ? "disabled" : ""}>
          <span class="text-xs font-mono px-2 py-0.5 rounded bg-slate-800 text-indigo-300 shrink-0">ID: ${item.stringId}</span>
          ${item.isPlural ? '<span class="text-xs font-mono px-2 py-0.5 rounded bg-purple-950/80 border border-purple-800/60 text-purple-300 shrink-0">Plural</span>' : ""}
          <span class="text-xs font-mono text-slate-400 truncate">${escapeHtml(item.identifier)}</span>
        </div>
        <div id="providerBadge-${index}" class="${item.usedProviderLabel ? "" : "hidden"} flex items-center gap-1.5 shrink-0">
          ${buildProviderBadgeHtml(item)}
        </div>
      </div>

      ${
        item.context
          ? `
        <div class="mb-3 text-xs text-slate-400 bg-slate-950 px-3 py-2 rounded-lg border border-slate-800 break-all">
          <strong class="text-slate-300">Contexto:</strong> ${escapeHtml(item.context)}
        </div>
      `
          : ""
      }

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div>
          <div class="flex items-center justify-between mb-1.5">
            <span class="block text-xs font-semibold uppercase tracking-wider text-slate-500">Original (Inglés)</span>
            <button
              type="button"
              title="Copiar original"
              class="copy-source-btn w-7 h-7 flex items-center justify-center rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 transition"
              data-index="${index}"
            >
              ${copyIconSvg}
            </button>
          </div>
          <div class="bg-slate-950/90 border border-slate-800/90 rounded-lg p-3 text-sm text-slate-300 whitespace-pre-wrap font-mono leading-relaxed break-words">${escapeHtml(item.sourceText)}</div>
        </div>

        <div>
          <div class="flex flex-wrap items-center justify-between gap-2 mb-1.5">
            <label class="block text-xs font-semibold uppercase tracking-wider text-emerald-400/80">Traducción propuesta (Editable)</label>
            <div class="flex items-center gap-2">
              <button
                id="retryTranslationBtn-${index}"
                type="button"
                title="Reintentar traducción con IA"
                class="${item.isLocked ? "hidden" : ""} retry-translation-btn w-7 h-7 flex items-center justify-center rounded bg-slate-900 hover:bg-indigo-950 border border-slate-700 hover:border-indigo-600 text-indigo-300 transition"
                data-index="${index}"
              >
                ${retryIconSvg}
              </button>
              <button
                id="pasteTranslationBtn-${index}"
                type="button"
                title="Pegar desde el portapapeles"
                class="${item.isLocked ? "hidden" : ""} paste-translation-btn w-7 h-7 flex items-center justify-center rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-emerald-300 transition"
                data-index="${index}"
              >
                ${pasteIconSvg}
              </button>
              <button
                id="interruptManualBtn-${index}"
                type="button"
                class="hidden interrupt-manual-btn text-xs font-mono px-2.5 py-0.5 rounded bg-rose-950/90 hover:bg-rose-900 border border-rose-600 text-rose-200 transition animate-pulse"
                data-index="${index}"
              >
                Paralizar y traducir manual
              </button>
              <button
                id="unlockManualBtn-${index}"
                type="button"
                class="${item.isLocked && !item.isCurrentlyTranslating ? "" : "hidden"} unlock-manual-btn text-xs font-mono px-2.5 py-0.5 rounded bg-sky-950/80 hover:bg-sky-900/80 border border-sky-700/70 text-sky-300 transition"
                data-index="${index}"
              >
                Desbloquear (Manual)
              </button>
              <span id="itemState-${index}" class="text-xs font-mono ${item.isLocked ? "text-amber-400" : item.hasError ? "text-rose-400" : item.manualOverride ? "text-sky-400" : "text-emerald-400"}">
                ${item.isLocked ? "Bloqueado (en cola)" : item.hasError ? "Manual (Error IA)" : item.manualOverride ? "Manual" : "Listo"}
              </span>
            </div>
          </div>
          <textarea
            id="translationInput-${index}"
            rows="${item.isPlural ? 6 : 3}"
            class="item-translation-input dark-input w-full rounded-lg p-3 text-sm font-mono leading-relaxed disabled:opacity-50 disabled:cursor-not-allowed"
            data-index="${index}"
            placeholder="${item.manualOverride ? "Escribe tu traducción manual aquí..." : "Esperando traducción..."}"
            ${item.isLocked ? "disabled" : ""}
          >${escapeHtml(item.translatedText)}</textarea>
          <div id="reviewNoteContainer-${index}" class="${item.reviewNote ? "" : "hidden"} mt-2 px-3 py-2 rounded-lg bg-amber-950/40 border border-amber-800/60 text-xs text-amber-300">
            <label for="reviewNoteInput-${index}" class="block font-semibold mb-1">Review note in English (sent on retry):</label>
            <input
              id="reviewNoteInput-${index}"
              type="text"
              class="item-review-note-input dark-input w-full rounded px-2 py-1 text-xs text-amber-200"
              data-index="${index}"
              value="${escapeHtml(item.reviewNote || "")}"
              placeholder="Optional English note for retry..."
            >
          </div>
        </div>
      </div>
    </article>
  `,
    )
    .join("");

  document.querySelectorAll(".copy-source-btn").forEach((button) => {
    button.addEventListener("click", (event) => {
      const idx = Number(event.currentTarget.dataset.index);
      copySourceTextToClipboard(idx, event.currentTarget);
    });
  });

  document.querySelectorAll(".retry-translation-btn").forEach((button) => {
    button.addEventListener("click", (event) => {
      const idx = Number(event.currentTarget.dataset.index);
      retrySingleItemTranslation(idx);
    });
  });

  document.querySelectorAll(".paste-translation-btn").forEach((button) => {
    button.addEventListener("click", (event) => {
      const idx = Number(event.currentTarget.dataset.index);
      pasteClipboardToTranslation(idx, event.currentTarget);
    });
  });

  document.querySelectorAll(".unlock-manual-btn").forEach((button) => {
    button.addEventListener("click", (event) => {
      const idx = Number(event.currentTarget.dataset.index);
      unlockItemForManualEditing(idx, false, "");
    });
  });

  document.querySelectorAll(".interrupt-manual-btn").forEach((button) => {
    button.addEventListener("click", (event) => {
      const idx = Number(event.currentTarget.dataset.index);
      unlockItemForManualEditing(idx, true, "");
    });
  });

  document.querySelectorAll(".item-approve-checkbox").forEach((checkbox) => {
    checkbox.addEventListener("change", (event) => {
      const idx = Number(event.target.dataset.index);
      currentBatchItems[idx].approved = event.target.checked;
      updateBatchMetrics();
    });
  });

  document.querySelectorAll(".item-translation-input").forEach((textarea) => {
    textarea.addEventListener("input", (event) => {
      const idx = Number(event.target.dataset.index);
      currentBatchItems[idx].translatedText = event.target.value;
    });
  });

  document.querySelectorAll(".item-review-note-input").forEach((input) => {
    input.addEventListener("input", (event) => {
      const idx = Number(event.target.dataset.index);
      currentBatchItems[idx].reviewNote = event.target.value;
    });
  });

  updateBatchMetrics();
  updateFloatingProgressWidget();
}

function unlockTranslatedItem(index, translationResult) {
  const item = currentBatchItems[index];
  clearItemTimer(item);
  item.isCurrentlyTranslating = false;
  item.activeProviderLabel = "";
  item.abortController = null;

  if (item.manualOverride) {
    return;
  }

  item.translatedText = translationResult.translatedText;
  item.reviewNote = translationResult.reviewNote;
  item.usedProviderLabel = translationResult.usedProviderLabel;
  item.usedModel = translationResult.usedModel || "";
  item.durationMs = translationResult.durationMs || 0;
  item.tokenUsage = translationResult.tokenUsage || null;
  item.fallbackTriggered = Boolean(translationResult.fallbackTriggered);
  item.prioritizedForComplex = Boolean(translationResult.prioritizedForComplex);
  item.isLocked = false;
  item.hasError = false;

  const textarea = document.getElementById(`translationInput-${index}`);
  const stateLabel = document.getElementById(`itemState-${index}`);
  const checkbox = document.querySelector(
    `.item-approve-checkbox[data-index="${index}"]`,
  );
  const reviewNoteContainer = document.getElementById(
    `reviewNoteContainer-${index}`,
  );
  const reviewNoteInput = document.getElementById(`reviewNoteInput-${index}`);
  const providerBadge = document.getElementById(`providerBadge-${index}`);
  const unlockButton = document.getElementById(`unlockManualBtn-${index}`);
  const interruptButton = document.getElementById(
    `interruptManualBtn-${index}`,
  );
  const pasteButton = document.getElementById(`pasteTranslationBtn-${index}`);
  const retryButton = document.getElementById(`retryTranslationBtn-${index}`);

  if (textarea) {
    textarea.value = translationResult.translatedText;
    textarea.disabled = false;
  }

  if (stateLabel) {
    stateLabel.textContent = "Listo";
    stateLabel.className = "text-xs font-mono text-emerald-400";
  }

  if (checkbox) {
    checkbox.disabled = false;
  }

  if (unlockButton) {
    unlockButton.classList.add("hidden");
  }

  if (interruptButton) {
    interruptButton.classList.add("hidden");
  }

  if (pasteButton) {
    pasteButton.classList.remove("hidden");
  }

  if (retryButton) {
    retryButton.classList.remove("hidden");
  }

  if (providerBadge) {
    providerBadge.classList.remove("hidden");
    providerBadge.innerHTML = buildProviderBadgeHtml(item);
  }

  if (reviewNoteContainer && reviewNoteInput) {
    reviewNoteInput.value = translationResult.reviewNote || "";
    reviewNoteContainer.classList.remove("hidden");
  }

  updateBatchMetrics();
  updateFloatingProgressWidget();
}

function markItemTranslating(index, providerLabel, slowWarningSeconds) {
  const item = currentBatchItems[index];
  clearItemTimer(item);

  item.isCurrentlyTranslating = true;
  item.activeProviderLabel = providerLabel;
  item.elapsedSeconds = 0;

  const stateLabel = document.getElementById(`itemState-${index}`);
  const textarea = document.getElementById(`translationInput-${index}`);
  const unlockButton = document.getElementById(`unlockManualBtn-${index}`);
  const interruptButton = document.getElementById(
    `interruptManualBtn-${index}`,
  );
  const pasteButton = document.getElementById(`pasteTranslationBtn-${index}`);
  const retryButton = document.getElementById(`retryTranslationBtn-${index}`);

  if (unlockButton) {
    unlockButton.classList.add("hidden");
  }

  if (interruptButton) {
    interruptButton.classList.add("hidden");
  }

  if (pasteButton) {
    pasteButton.classList.add("hidden");
  }

  if (retryButton) {
    retryButton.classList.add("hidden");
  }

  if (stateLabel) {
    stateLabel.textContent = `Traduciendo (${providerLabel}) 0s...`;
    stateLabel.className = "text-xs font-mono text-indigo-400 animate-pulse";
  }

  if (textarea) {
    textarea.placeholder = `Generando traducción con ${providerLabel}...`;
  }

  updateFloatingProgressWidget();

  const thresholdSeconds = Math.max(3, Number(slowWarningSeconds) || 15);
  const startTimeMs = Date.now();

  item.timerIntervalId = setInterval(() => {
    if (!item.isCurrentlyTranslating || item.manualOverride) {
      clearItemTimer(item);
      return;
    }

    const elapsedSec = Math.floor((Date.now() - startTimeMs) / 1000);
    item.elapsedSeconds = elapsedSec;

    const currentStateLabel = document.getElementById(`itemState-${index}`);
    const currentInterruptBtn = document.getElementById(
      `interruptManualBtn-${index}`,
    );

    if (currentStateLabel) {
      currentStateLabel.textContent = `Traduciendo (${providerLabel}) ${elapsedSec}s...`;
      if (elapsedSec >= thresholdSeconds) {
        currentStateLabel.className =
          "text-xs font-mono text-amber-400 animate-pulse";
      }
    }

    if (elapsedSec >= thresholdSeconds && currentInterruptBtn) {
      currentInterruptBtn.classList.remove("hidden");
    }
  }, 1000);
}

function resetItemBackToQueue(index) {
  const item = currentBatchItems[index];
  if (!item || item.manualOverride) {
    return;
  }

  clearItemTimer(item);
  item.isCurrentlyTranslating = false;
  item.activeProviderLabel = "";
  item.abortController = null;
  item.isLocked = true;

  const stateLabel = document.getElementById(`itemState-${index}`);
  const textarea = document.getElementById(`translationInput-${index}`);
  const unlockButton = document.getElementById(`unlockManualBtn-${index}`);
  const interruptButton = document.getElementById(
    `interruptManualBtn-${index}`,
  );
  const pasteButton = document.getElementById(`pasteTranslationBtn-${index}`);
  const retryButton = document.getElementById(`retryTranslationBtn-${index}`);

  if (stateLabel) {
    stateLabel.textContent = "Reencolado (esperando otro LLM)";
    stateLabel.className = "text-xs font-mono text-amber-400";
  }

  if (textarea) {
    textarea.placeholder = "Reasignando a otro proveedor disponible...";
  }

  if (unlockButton) {
    unlockButton.classList.remove("hidden");
  }

  if (interruptButton) {
    interruptButton.classList.add("hidden");
  }

  if (pasteButton) {
    pasteButton.classList.add("hidden");
  }

  if (retryButton) {
    retryButton.classList.add("hidden");
  }

  updateFloatingProgressWidget();
}

async function loadInitialConfig() {
  try {
    const response = await fetch("/api/config");
    if (!response.ok) {
      return;
    }
    const config = await response.json();
    if (config.defaultSlowWarningSeconds) {
      slowWarningSecondsInput.value = config.defaultSlowWarningSeconds;
    }
    if (config.defaultLongTextThreshold) {
      longThresholdInput.value = config.defaultLongTextThreshold;
    }
  } catch {}
}

async function fetchProvidersHealth(silentMode) {
  if (!silentMode) {
    testProvidersButton.disabled = true;
    updateStatus("Verificando proveedores y modelos disponibles...", "loading");
  }

  try {
    const response = await fetch("/api/providers/health");
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Error verificando proveedores");
    }

    cachedProvidersHealth = Array.isArray(data.providers) ? data.providers : [];
    updateComplexModelsDatalist();
    renderPoolWorkersConfigGrid();

    const activeCount = cachedProvidersHealth.filter(
      (item) => item.available,
    ).length;

    if (!silentMode) {
      renderProvidersStatusCards();

      if (activeCount > 0) {
        updateStatus(
          `${activeCount} de ${cachedProvidersHealth.length} proveedores conectados`,
          "idle",
        );
        showNotification(
          "Proveedores verificados",
          `${activeCount} proveedores conectados y listos para trabajar en paralelo.`,
          "success",
        );
      } else {
        updateStatus("Ningún proveedor de IA disponible", "error");
        showNotification(
          "Sin proveedores activos",
          "Configura al menos un proveedor en .env o inicia Ollama.",
          "warning",
        );
      }
    }

    return cachedProvidersHealth;
  } catch (error) {
    if (!silentMode) {
      updateStatus(`Error: ${error.message}`, "error");
      showNotification("Error verificando proveedores", error.message, "error");
    }
    return cachedProvidersHealth;
  } finally {
    if (!silentMode) {
      testProvidersButton.disabled = false;
    }
  }
}

async function handleTestProviders() {
  await fetchProvidersHealth(false);
}

async function loadProjects() {
  updateStatus("Cargando proyectos de Crowdin...", "loading");
  try {
    const response = await fetch("/api/projects");
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || "Error cargando proyectos");
    }

    availableProjects = data.projects;
    projectSelect.innerHTML = availableProjects
      .map(
        (project) =>
          `<option value="${project.id}">${escapeHtml(project.name)} (#${project.id})</option>`,
      )
      .join("");

    handleProjectChange();
    await fetchProvidersHealth(true);
    updateStatus("Proyectos cargados", "idle");
  } catch (error) {
    updateStatus(error.message, "error");
    showNotification("Error cargando proyectos", error.message, "error");
  }
}

function handleProjectChange() {
  const selectedId = Number(projectSelect.value);
  const selectedProject = availableProjects.find(
    (project) => project.id === selectedId,
  );
  if (!selectedProject) {
    languageSelect.innerHTML = '<option value="">-</option>';
    return;
  }

  const preferredLanguages = ["es-ES", "es", "es-419", "es-VE"];
  const defaultLanguage =
    preferredLanguages.find((lang) =>
      selectedProject.targetLanguageIds.includes(lang),
    ) ||
    selectedProject.targetLanguageIds[0] ||
    "";

  languageSelect.innerHTML = selectedProject.targetLanguageIds
    .map(
      (lang) =>
        `<option value="${lang}" ${lang === defaultLanguage ? "selected" : ""}>${lang}</option>`,
    )
    .join("");

  loadProjectMetrics();
}

function buildActiveWorkerPool(preferredProvider, enableParallelPool) {
  const labelMap = {};
  for (const def of providerDefinitions) {
    labelMap[def.id] = def.label;
  }

  const workers = [];

  if (!enableParallelPool) {
    const jobsCount = Math.min(
      Math.max(Number(poolProviderSettings[preferredProvider]?.jobs) || 1, 1),
      4,
    );
    for (let jobIdx = 1; jobIdx <= jobsCount; jobIdx += 1) {
      workers.push({
        instanceId: `${preferredProvider}-${jobIdx}`,
        providerId: preferredProvider,
        label: labelMap[preferredProvider] || preferredProvider,
        disabledInRun: false,
      });
    }
    return workers;
  }

  const orderedDefs = [...providerDefinitions];
  const preferredIdx = orderedDefs.findIndex((d) => d.id === preferredProvider);
  if (preferredIdx > 0) {
    const [preferredDef] = orderedDefs.splice(preferredIdx, 1);
    orderedDefs.unshift(preferredDef);
  }

  for (const def of orderedDefs) {
    const setting = poolProviderSettings[def.id] || {
      enabled: def.defaultEnabled,
      jobs: def.defaultJobs,
    };
    if (!setting.enabled) {
      continue;
    }

    const healthInfo = cachedProvidersHealth.find((p) => p.id === def.id);
    if (healthInfo && !healthInfo.available) {
      continue;
    }

    const jobsCount = Math.min(Math.max(Number(setting.jobs) || 1, 1), 4);
    for (let jobIdx = 1; jobIdx <= jobsCount; jobIdx += 1) {
      workers.push({
        instanceId: `${def.id}-${jobIdx}`,
        providerId: def.id,
        label: def.label,
        disabledInRun: false,
      });
    }
  }

  if (workers.length === 0) {
    workers.push({
      instanceId: `${preferredProvider}-1`,
      providerId: preferredProvider,
      label: labelMap[preferredProvider] || preferredProvider,
      disabledInRun: false,
    });
  }

  return workers;
}

async function runTranslationPool() {
  const projectId = activeBatchProjectId || Number(projectSelect.value);
  const selectedProject = availableProjects.find(
    (project) => project.id === projectId,
  );
  const sourceLanguageId = selectedProject
    ? selectedProject.sourceLanguageId
    : "en";
  const targetLanguageId = activeBatchTargetLanguageId || languageSelect.value;
  const preferredProvider = providerSelect.value;
  const complexProvider = complexProviderSelect.value;
  const complexModel = complexModelInput.value.trim();
  const enableParallelPool = parallelPoolCheckbox.checked;
  const prioritizeComplexRouting = prioritizeComplexCheckbox.checked;
  const enableFallback = autoFallbackCheckbox.checked;
  const longTextThreshold = Number(longThresholdInput.value) || 160;
  const slowWarningSeconds = Number(slowWarningSecondsInput.value) || 15;

  const totalItems = currentBatchItems.length;
  const workers = buildActiveWorkerPool(preferredProvider, enableParallelPool);
  activeWorkerList = workers;
  hasStartedTranslationSession = true;

  const disabledProviderIds = new Set();
  const notifiedDisabledProviders = new Set();
  const itemAttemptCounts = new Map();

  const pendingIndices = [];
  let completedCount = 0;

  currentBatchItems.forEach((item, index) => {
    if (item.isLocked && !item.manualOverride) {
      pendingIndices.push(index);
    } else {
      completedCount += 1;
    }
  });

  if (pendingIndices.length === 0) {
    isTranslatingBatch = false;
    isBatchPaused = false;
    setPrimaryButtonMode("fetch");
    updateBatchMetrics();
    updateFloatingProgressWidget();
    return;
  }

  isTranslatingBatch = true;
  isBatchPaused = false;
  setPrimaryButtonMode("translating");
  updateBatchMetrics();
  updateFloatingProgressWidget();

  let fallbackCount = 0;
  let manualCount = currentBatchItems.filter(
    (item) => item.manualOverride,
  ).length;
  let failedItemsCount = 0;

  function hasActiveComplexWorker() {
    return workers.some(
      (w) =>
        w.providerId === complexProvider &&
        !disabledProviderIds.has(w.providerId),
    );
  }

  function hasAnyActiveWorker() {
    return workers.some((w) => !disabledProviderIds.has(w.providerId));
  }

  function claimNextItemIndex(workerProviderId) {
    while (pendingIndices.length > 0) {
      if (isBatchPaused || disabledProviderIds.has(workerProviderId)) {
        return -1;
      }

      let selectedPosition = 0;

      if (prioritizeComplexRouting && hasActiveComplexWorker()) {
        if (workerProviderId === complexProvider) {
          const complexPos = pendingIndices.findIndex(
            (idx) =>
              isComplexOrLongItem(currentBatchItems[idx], longTextThreshold) &&
              (itemAttemptCounts.get(idx) || 0) === 0,
          );
          if (complexPos === -1) {
            const simpleFallbackPos = pendingIndices.findIndex(
              (idx) =>
                !isComplexOrLongItem(currentBatchItems[idx], longTextThreshold),
            );
            selectedPosition = simpleFallbackPos !== -1 ? simpleFallbackPos : 0;
          } else {
            selectedPosition = complexPos;
          }
        } else {
          const preferredPos = pendingIndices.findIndex(
            (idx) =>
              !isComplexOrLongItem(currentBatchItems[idx], longTextThreshold) ||
              (itemAttemptCounts.get(idx) || 0) > 0,
          );
          selectedPosition = preferredPos !== -1 ? preferredPos : 0;
        }
      }

      const [itemIndex] = pendingIndices.splice(selectedPosition, 1);
      const candidate = currentBatchItems[itemIndex];

      if (candidate.manualOverride || !candidate.isLocked) {
        manualCount += 1;
        completedCount += 1;
        updateProgressBar(
          completedCount,
          totalItems,
          `Ciclo #${activeCycleId}: ${completedCount} de ${totalItems} completadas`,
        );
        continue;
      }

      return itemIndex;
    }
    return -1;
  }

  const uniqueActiveLabels = Array.from(
    new Set(workers.map((worker) => worker.label)),
  ).join(" + ");
  updateProgressBar(
    completedCount,
    totalItems,
    `Ciclo #${activeCycleId}: procesando ${totalItems} cadenas (${uniqueActiveLabels})...`,
  );
  updateStatus(
    `Ciclo #${activeCycleId}: traduciendo con ${workers.length} job(s) (${completedCount}/${totalItems})...`,
    "loading",
  );

  const workerPromises = workers.map(async (worker) => {
    while (!isBatchPaused && !disabledProviderIds.has(worker.providerId)) {
      const itemIndex = claimNextItemIndex(worker.providerId);
      if (itemIndex === -1) {
        break;
      }

      const currentItem = currentBatchItems[itemIndex];
      const isComplex = isComplexOrLongItem(currentItem, longTextThreshold);
      const useComplexWorker =
        prioritizeComplexRouting &&
        isComplex &&
        hasActiveComplexWorker() &&
        (itemAttemptCounts.get(itemIndex) || 0) === 0;
      const assignedProvider = useComplexWorker
        ? complexProvider
        : worker.providerId;
      const assignedWorkerObj = workers.find(
        (w) => w.providerId === assignedProvider,
      );
      const assignedLabel = assignedWorkerObj
        ? assignedWorkerObj.label
        : worker.label;

      const itemAbortController = new AbortController();
      currentItem.abortController = itemAbortController;
      markItemTranslating(itemIndex, assignedLabel, slowWarningSeconds);

      try {
        const translateResponse = await fetch("/api/translate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: itemAbortController.signal,
          body: JSON.stringify({
            cycleId: activeCycleId,
            sourceText: currentItem.sourceText,
            context: currentItem.context,
            reviewNote: currentItem.reviewNote || "",
            previousTranslation: currentItem.translatedText || "",
            sourceLanguageId,
            targetLanguageId,
            isPlural: Boolean(currentItem.isPlural),
            preferredProvider: assignedProvider,
            enableFallback,
            prioritizeComplexRouting: useComplexWorker,
            complexProvider,
            complexModel,
            providerModelOverrides,
            longTextThreshold,
          }),
        });

        const translateData = await translateResponse.json();
        if (!translateResponse.ok) {
          throw new Error(
            translateData.error ||
              `Error traduciendo cadena ${currentItem.stringId}`,
          );
        }

        if (translateData.fallbackTriggered) {
          fallbackCount += 1;
        }

        unlockTranslatedItem(itemIndex, translateData);
        completedCount += 1;
        updateProgressBar(
          completedCount,
          totalItems,
          `Ciclo #${activeCycleId}: ${completedCount} de ${totalItems} completadas`,
        );
        updateStatus(
          isBatchPaused
            ? `Ciclo #${activeCycleId}: finalizando turno activo (${completedCount}/${totalItems})...`
            : `Ciclo #${activeCycleId} (${completedCount}/${totalItems})...`,
          "loading",
        );
        await loadCycleTelemetry();
      } catch (error) {
        clearItemTimer(currentItem);
        currentItem.isCurrentlyTranslating = false;
        currentItem.activeProviderLabel = "";
        currentItem.abortController = null;

        if (error.name === "AbortError" || currentItem.manualOverride) {
          manualCount += 1;
          completedCount += 1;
          updateProgressBar(
            completedCount,
            totalItems,
            `Ciclo #${activeCycleId}: ${completedCount} de ${totalItems} completadas`,
          );
          updateStatus(
            `Ciclo #${activeCycleId} (${completedCount}/${totalItems})...`,
            "loading",
          );
          updateFloatingProgressWidget();
          continue;
        }

        const errorMessage = error.message || "Error desconocido";
        const attemptsSoFar = (itemAttemptCounts.get(itemIndex) || 0) + 1;
        itemAttemptCounts.set(itemIndex, attemptsSoFar);

        if (isFatalProviderError(errorMessage)) {
          disabledProviderIds.add(assignedProvider);
          workers.forEach((w) => {
            if (w.providerId === assignedProvider) {
              w.disabledInRun = true;
            }
          });

          if (!notifiedDisabledProviders.has(assignedProvider)) {
            notifiedDisabledProviders.add(assignedProvider);
            showNotification(
              `${assignedLabel} pausado en este lote`,
              `El proveedor reportó un error de cuota, saldo o región. Los demás modelos continúan trabajando.\nDetalle: ${errorMessage.slice(0, 180)}`,
              "warning",
            );
          }
        }

        const maxAllowedAttempts = Math.max(2, workers.length);
        if (hasAnyActiveWorker() && attemptsSoFar < maxAllowedAttempts) {
          resetItemBackToQueue(itemIndex);
          pendingIndices.unshift(itemIndex);
          continue;
        }

        failedItemsCount += 1;
        manualCount += 1;
        completedCount += 1;
        unlockItemForManualEditing(
          itemIndex,
          false,
          `No AI response: ${errorMessage}`,
        );
        updateProgressBar(
          completedCount,
          totalItems,
          `Ciclo #${activeCycleId}: ${completedCount} de ${totalItems} completadas`,
        );
      }
    }
  });

  await Promise.all(workerPromises);
  await loadCycleTelemetry();

  isTranslatingBatch = false;
  updateFloatingProgressWidget();

  const remainingLockedCount = currentBatchItems.filter(
    (item) => item.isLocked && !item.manualOverride,
  ).length;

  if (isBatchPaused && remainingLockedCount > 0) {
    setPrimaryButtonMode("paused");
    updateProgressBar(
      completedCount,
      totalItems,
      `Ciclo #${activeCycleId} en pausa (${completedCount} de ${totalItems} completadas)`,
    );
    updateStatus(
      `Ciclo #${activeCycleId} pausado (${remainingLockedCount} pendientes en cola)`,
      "idle",
    );
    updateBatchMetrics();
    return;
  }

  isBatchPaused = false;
  setPrimaryButtonMode("fetch");
  updateBatchMetrics();
  updateProgressBar(
    totalItems,
    totalItems,
    `Ciclo #${activeCycleId} completado`,
  );

  if (failedItemsCount > 0) {
    updateStatus(
      `Ciclo #${activeCycleId} finalizado (${totalItems - failedItemsCount} traducidas, ${failedItemsCount} para revisión manual)`,
      "error",
    );
    showNotification(
      "Ciclo completado con cadenas pendientes de revisión",
      `${totalItems - failedItemsCount} de ${totalItems} cadenas se tradujeron. ${failedItemsCount} cadenas quedaron desbloqueadas para edición manual porque ningún modelo pudo procesarlas.`,
      "warning",
    );
  } else {
    updateStatus(
      manualCount > 0
        ? `Ciclo #${activeCycleId} listo (${totalItems - manualCount} por IA, ${manualCount} manuales)`
        : `Ciclo #${activeCycleId} listo (${totalItems} cadenas traducidas)`,
      "idle",
    );
  }

  if (fallbackCount > 0) {
    showNotification(
      "Respaldo automático activado",
      `${fallbackCount} de ${totalItems} cadenas usaron un proveedor de respaldo porque otro modelo estaba ocupado o tardó demasiado.`,
      "warning",
    );
  }
}

async function handlePrimaryActionClick() {
  if (primaryButtonMode === "translating") {
    isBatchPaused = true;
    setPrimaryButtonMode("pausing");
    updateStatus(
      "Pausando cola: esperando a que los modelos terminen las cadenas en curso...",
      "loading",
    );
    return;
  }

  if (primaryButtonMode === "paused") {
    try {
      await runTranslationPool();
    } catch (error) {
      updateStatus(error.message, "error");
      showNotification(
        "Error al reanudar la traducción",
        error.message,
        "error",
      );
    }
    return;
  }

  requestDesktopNotificationPermission();

  const projectId = Number(projectSelect.value);
  const selectedProject = availableProjects.find(
    (project) => project.id === projectId,
  );
  const projectName = selectedProject
    ? selectedProject.name
    : `Proyecto #${projectId}`;
  const targetLanguageId = languageSelect.value;
  const limit = Number(batchLimitInput.value) || 10;
  const offset = Number(batchOffsetInput.value) || 0;

  if (!projectId || !targetLanguageId) {
    updateStatus("Selecciona proyecto e idioma", "error");
    return;
  }

  currentBatchItems.forEach((item) => clearItemTimer(item));

  hasStartedTranslationSession = false;
  isBatchPaused = false;
  setPrimaryButtonMode("fetching");
  saveTranslationsButton.disabled = true;
  progressSection.classList.add("hidden");
  updateFloatingProgressWidget();
  updateStatus(
    `Descargando ${limit} cadenas originales desde Crowdin...`,
    "loading",
  );

  try {
    if (cachedProvidersHealth.length === 0) {
      await fetchProvidersHealth(true);
    }

    const fetchResponse = await fetch("/api/batches/fetch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        projectId,
        projectName,
        targetLanguageId,
        limit,
        offset,
        clientDate: getLocalDateString(),
      }),
    });

    const fetchData = await fetchResponse.json();
    if (!fetchResponse.ok) {
      throw new Error(fetchData.error || "Error descargando cadenas");
    }

    activeCycleId = fetchData.cycleId;
    activeBatchProjectId = projectId;
    activeBatchProjectName = projectName;
    activeBatchTargetLanguageId = targetLanguageId;

    currentBatchItems = fetchData.items.map((item) => ({
      ...item,
      translatedText: "",
      reviewNote: "",
      usedProviderLabel: "",
      usedModel: "",
      activeProviderLabel: "",
      durationMs: 0,
      tokenUsage: null,
      fallbackTriggered: false,
      prioritizedForComplex: false,
      approved: true,
      isLocked: true,
      isCurrentlyTranslating: false,
      manualOverride: false,
      hasError: false,
      abortController: null,
      timerIntervalId: null,
      elapsedSeconds: 0,
    }));

    selectAllCheckbox.checked = true;
    renderStringsList();

    if (currentBatchItems.length === 0) {
      setPrimaryButtonMode("fetch");
      updateStatus("No hay cadenas pendientes en este lote", "idle");
      return;
    }

    await runTranslationPool();
  } catch (error) {
    setPrimaryButtonMode("fetch");
    updateStatus(error.message, "error");
    showNotification("Error en la traducción paralela", error.message, "error");
  }
}

async function handleSaveApproved() {
  requestDesktopNotificationPermission();

  const projectId = activeBatchProjectId || Number(projectSelect.value);
  const targetLanguageId = activeBatchTargetLanguageId || languageSelect.value;
  const approvedTranslations = currentBatchItems
    .filter(
      (item) =>
        item.approved && !item.isLocked && item.translatedText.trim() !== "",
    )
    .map((item) => ({
      stringId: item.stringId,
      translatedText: item.translatedText.trim(),
      isPlural: Boolean(item.isPlural),
    }));

  if (approvedTranslations.length === 0) {
    return;
  }

  saveTranslationsButton.disabled = true;
  floatingSaveButton.disabled = true;
  fetchBatchButton.disabled = true;
  updateStatus(
    `Enviando ${approvedTranslations.length} traducciones a Crowdin...`,
    "loading",
  );

  try {
    const response = await fetch("/api/translations/save", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        projectId,
        targetLanguageId,
        translations: approvedTranslations,
      }),
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || "Error guardando traducciones");
    }

    const savedSet = new Set(data.savedIds);
    currentBatchItems = currentBatchItems.filter(
      (item) => !savedSet.has(item.stringId),
    );
    renderStringsList();

    if (currentBatchItems.length === 0) {
      hasStartedTranslationSession = false;
      progressSection.classList.add("hidden");
      activeBatchProjectId = null;
      activeBatchProjectName = "";
      activeBatchTargetLanguageId = "";
      updateBatchMetrics();
      updateFloatingProgressWidget();
    }

    if (data.failedItems.length > 0 && data.savedCount > 0) {
      const failedSummary = data.failedItems
        .slice(0, 3)
        .map((item) => `ID ${item.stringId}: ${item.reason}`)
        .join("\n");
      updateStatus(
        `Guardadas: ${data.savedCount} | Fallidas: ${data.failedItems.length}`,
        "error",
      );
      showNotification(
        "Subida completada con advertencias",
        `Se subieron ${data.savedCount} traducciones, pero ${data.failedItems.length} fallaron:\n${failedSummary}`,
        "warning",
      );
    } else if (data.failedItems.length > 0 && data.savedCount === 0) {
      const failedSummary = data.failedItems
        .slice(0, 3)
        .map((item) => `ID ${item.stringId}: ${item.reason}`)
        .join("\n");
      updateStatus(
        `Error: fallaron ${data.failedItems.length} traducciones`,
        "error",
      );
      showNotification(
        "Error al subir traducciones",
        `No se pudo guardar ninguna traducción:\n${failedSummary}`,
        "error",
      );
    } else {
      updateStatus(
        `${data.savedCount} traducciones enviadas correctamente`,
        "idle",
      );
      showNotification(
        "Traducciones subidas a Crowdin",
        `Se guardaron exitosamente ${data.savedCount} cadenas en el idioma ${targetLanguageId}.`,
        "success",
      );
    }

    await loadProjectMetrics();
  } catch (error) {
    updateStatus(error.message, "error");
    showNotification(
      "Error crítico al guardar en Crowdin",
      error.message,
      "error",
    );
  } finally {
    isBatchPaused = false;
    setPrimaryButtonMode("fetch");
    updateBatchMetrics();
    updateScrollNavigationButtons();
  }
}

window.addEventListener("scroll", updateScrollNavigationButtons, {
  passive: true,
});
goToTopButton.addEventListener("click", () => {
  window.scrollTo({ top: 0, behavior: "smooth" });
});
goToDownButton.addEventListener("click", () => {
  telemetrySection.scrollIntoView({ behavior: "smooth", block: "start" });
});

projectSelect.addEventListener("change", handleProjectChange);
languageSelect.addEventListener("change", loadProjectMetrics);

parallelPoolCheckbox.addEventListener("change", () => {
  renderPoolWorkersConfigGrid();
});

providerSelect.addEventListener("change", () => {
  renderProvidersStatusCards();
  renderPoolWorkersConfigGrid();
});

complexProviderSelect.addEventListener("change", () => {
  updateComplexModelsDatalist();
  renderProvidersStatusCards();
});

complexModelInput.addEventListener("input", () => {
  const targetProvider = complexProviderSelect.value;
  const typedModel = complexModelInput.value.trim();
  if (typedModel) {
    providerModelOverrides[targetProvider] = typedModel;
  } else {
    delete providerModelOverrides[targetProvider];
  }
  renderProvidersStatusCards();
});

refreshMetricsButton.addEventListener("click", loadProjectMetrics);
fetchBatchButton.addEventListener("click", handlePrimaryActionClick);
saveTranslationsButton.addEventListener("click", handleSaveApproved);
floatingSaveButton.addEventListener("click", handleSaveApproved);
testProvidersButton.addEventListener("click", handleTestProviders);

filterProviderSelect.addEventListener("change", loadCycleTelemetry);
filterDateInput.addEventListener("change", loadCycleTelemetry);
filterProjectSelect.addEventListener("change", loadCycleTelemetry);
refreshTelemetryBtn.addEventListener("click", loadCycleTelemetry);
clearDateFilterBtn.addEventListener("click", () => {
  filterDateInput.value = "";
  loadCycleTelemetry();
});

detailModeTotalBtn.addEventListener("click", () => {
  selectedDetailPeriodMode = "total";
  if (selectedDetailProviderId) {
    openProviderDetailedStats(selectedDetailProviderId);
  }
});

detailModeRangeBtn.addEventListener("click", () => {
  selectedDetailPeriodMode = "range";
  updateDetailPeriodToggleUI();
  if (selectedDetailProviderId) {
    openProviderDetailedStats(selectedDetailProviderId);
  }
});

detailApplyRangeBtn.addEventListener("click", () => {
  if (selectedDetailProviderId) {
    openProviderDetailedStats(selectedDetailProviderId);
  }
});

closeLlmDetailBtn.addEventListener("click", () => {
  selectedDetailProviderId = null;
  llmDetailPanel.classList.add("hidden");
  loadCycleTelemetry();
});

closeCycleDetailBtn.addEventListener("click", () => {
  selectedCycleDetailId = null;
  cycleDetailPanel.classList.add("hidden");
  loadCycleTelemetry();
});

selectAllCheckbox.addEventListener("change", (event) => {
  const isChecked = event.target.checked;
  currentBatchItems.forEach((item) => {
    item.approved = isChecked;
  });
  renderStringsList();
});

filterDateInput.value = getLocalDateString();
renderPoolWorkersConfigGrid();
await loadInitialConfig();
await loadProjects();
await loadCycleTelemetry();
updateScrollNavigationButtons();
