import {
  checkIconSvg,
  copyIconSvg,
  escapeHtml,
  formatDurationMs,
  getEl,
  getLocalDateString,
  getOptionalEl,
  pasteIconSvg,
  requestDesktopNotificationPermission,
  retryIconSvg,
  showNotification,
  updateScrollNavigationButtons,
  updateStatus,
} from "./domHelpers";
import {
  appState,
  providerDefinitions,
  savePoolSettingsToStorage,
} from "./state";
import { loadCycleTelemetry } from "./telemetry";
import type {
  ActiveWorker,
  BatchItem,
  CrowdinProject,
  PrimaryButtonMode,
  ProviderHealthInfo,
  TranslationApiResponse,
} from "./types";

const primaryButtonBaseClasses =
  "w-full disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium text-sm px-4 py-2.5 rounded-lg transition shadow-lg";

function isFatalProviderError(errorMessage: string): boolean {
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

function isComplexOrLongItem(item: BatchItem, threshold: number): boolean {
  if (item.isPlural) {
    return true;
  }
  const cleanedLength = item.sourceText.replace(
    /^[A-Za-z][A-Za-z0-9_.:-]*\|/,
    "",
  ).length;
  return cleanedLength >= threshold;
}

function clearItemTimer(item: BatchItem): void {
  if (item.timerIntervalId !== null) {
    window.clearInterval(item.timerIntervalId);
    item.timerIntervalId = null;
  }
}

function getEffectiveModelForProvider(provider: ProviderHealthInfo): string {
  const customModel = appState.providerModelOverrides[provider.id];
  if (customModel && customModel.trim() !== "") {
    return customModel.trim();
  }
  return provider.model;
}

export function renderPoolWorkersConfigGrid(): void {
  const poolWorkersConfigGrid = getOptionalEl<HTMLDivElement>(
    "poolWorkersConfigGrid",
  );
  if (!poolWorkersConfigGrid) {
    return;
  }

  const parallelPoolCheckbox = getEl<HTMLInputElement>("parallelPoolCheckbox");
  const providerSelect = getEl<HTMLSelectElement>("providerSelect");
  const parallelEnabled = parallelPoolCheckbox.checked;
  const baseProviderId = providerSelect.value;

  poolWorkersConfigGrid.innerHTML = providerDefinitions
    .map((def) => {
      const setting = appState.poolProviderSettings[def.id] || {
        enabled: true,
        jobs: 1,
      };
      const healthInfo = appState.cachedProvidersHealth.find(
        (p) => p.id === def.id,
      );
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

  document
    .querySelectorAll<HTMLInputElement>(".pool-provider-toggle")
    .forEach((checkbox) => {
      checkbox.addEventListener("change", (event) => {
        const target = event.target as HTMLInputElement;
        const pId = target.dataset.providerId || "";
        appState.poolProviderSettings[pId].enabled = target.checked;
        savePoolSettingsToStorage(appState.poolProviderSettings);
        renderPoolWorkersConfigGrid();
      });
    });

  document
    .querySelectorAll<HTMLInputElement>(".pool-provider-jobs")
    .forEach((input) => {
      input.addEventListener("change", (event) => {
        const target = event.target as HTMLInputElement;
        const pId = target.dataset.providerId || "";
        const clampedJobs = Math.min(Math.max(Number(target.value) || 1, 1), 4);
        target.value = String(clampedJobs);
        appState.poolProviderSettings[pId].jobs = clampedJobs;
        savePoolSettingsToStorage(appState.poolProviderSettings);
      });
    });
}

export function updateFloatingProgressWidget(): void {
  const floatingScrollProgressModal = getEl<HTMLDivElement>(
    "floatingScrollProgressModal",
  );
  const floatingSaveButton = getEl<HTMLButtonElement>("floatingSaveButton");
  const floatingProgressDot = getEl<HTMLSpanElement>("floatingProgressDot");
  const floatingProgressTitle = getEl<HTMLSpanElement>("floatingProgressTitle");
  const floatingProgressFraction = getEl<HTMLSpanElement>(
    "floatingProgressFraction",
  );
  const floatingProgressBarFill = getEl<HTMLDivElement>(
    "floatingProgressBarFill",
  );
  const floatingModelsBreakdown = getEl<HTMLDivElement>(
    "floatingModelsBreakdown",
  );

  const totalCount = appState.currentBatchItems.length;

  if (!appState.hasStartedTranslationSession || totalCount === 0) {
    floatingScrollProgressModal.classList.add("hidden");
    floatingSaveButton.classList.add("hidden");
    return;
  }

  floatingScrollProgressModal.classList.remove("hidden");
  floatingSaveButton.classList.remove("hidden");

  const completedItems = appState.currentBatchItems.filter(
    (item) => !item.isLocked,
  );
  const completedCount = completedItems.length;
  const percentage = Math.round((completedCount / totalCount) * 100);

  floatingProgressTitle.textContent = appState.activeCycleId
    ? `Ciclo #${appState.activeCycleId}`
    : "Progreso del lote";
  floatingProgressFraction.textContent = `${completedCount} / ${totalCount} (${percentage}%)`;
  floatingProgressBarFill.style.width = `${percentage}%`;

  if (appState.isTranslatingBatch) {
    floatingProgressDot.className =
      "w-2 h-2 rounded-full bg-amber-400 animate-pulse shrink-0";
  } else if (completedCount === totalCount) {
    floatingProgressDot.className =
      "w-2 h-2 rounded-full bg-emerald-400 shrink-0";
  } else {
    floatingProgressDot.className = "w-2 h-2 rounded-full bg-sky-400 shrink-0";
  }

  interface FloatingStatEntry {
    providerLabel: string;
    modelName: string;
    jobsCount: number;
    completedCount: number;
    inProgressCount: number;
    isActiveWorker: boolean;
  }

  const statsMap = new Map<string, FloatingStatEntry>();

  for (const worker of appState.activeWorkerList) {
    const providerHealth = appState.cachedProvidersHealth.find(
      (p) => p.id === worker.providerId,
    );
    const activeModelName =
      appState.providerModelOverrides[worker.providerId] ||
      providerHealth?.model ||
      "";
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
    if (appState.isTranslatingBatch && !worker.disabledInRun) {
      existing.isActiveWorker = true;
    }
    statsMap.set(key, existing);
  }

  for (const item of appState.currentBatchItems) {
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
      const matchingWorker = appState.activeWorkerList.find(
        (w) => w.label === item.activeProviderLabel,
      );
      const providerId = matchingWorker ? matchingWorker.providerId : "";
      const providerHealth = appState.cachedProvidersHealth.find(
        (p) => p.id === providerId || p.label === item.activeProviderLabel,
      );
      const mName = providerHealth
        ? appState.providerModelOverrides[providerHealth.id] ||
          providerHealth.model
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

export function setPrimaryButtonMode(mode: PrimaryButtonMode): void {
  const fetchBatchButton = getEl<HTMLButtonElement>("fetchBatchButton");
  appState.primaryButtonMode = mode;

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

export function renderProvidersStatusCards(): void {
  if (
    !Array.isArray(appState.cachedProvidersHealth) ||
    appState.cachedProvidersHealth.length === 0
  ) {
    return;
  }

  const providerSelect = getEl<HTMLSelectElement>("providerSelect");
  const complexProviderSelect = getEl<HTMLSelectElement>(
    "complexProviderSelect",
  );
  const providersStatusBar = getEl<HTMLElement>("providersStatusBar");

  const baseProviderId = providerSelect.value;
  const complexProviderId = complexProviderSelect.value;

  providersStatusBar.classList.remove("hidden");
  providersStatusBar.innerHTML = appState.cachedProvidersHealth
    .map((provider) => {
      const activeModel = getEffectiveModelForProvider(provider);
      const isCustomOverride = Boolean(
        appState.providerModelOverrides[provider.id],
      );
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
          ${sampleModels ? `<p class="text-[10px] font-mono text-slate-400 mt-1 truncate" title="${escapeHtml(provider.availableModels?.join(", ") || "")}">Disponibles: ${escapeHtml(sampleModels)}</p>` : ""}
        </div>
      </div>
    `;
    })
    .join("");
}

export function updateComplexModelsDatalist(): void {
  const complexProviderSelect = getEl<HTMLSelectElement>(
    "complexProviderSelect",
  );
  const complexModelsList = getEl<HTMLDataListElement>("complexModelsList");
  const complexModelInput = getEl<HTMLInputElement>("complexModelInput");

  const selectedComplexProvider = complexProviderSelect.value;
  const providerInfo = appState.cachedProvidersHealth.find(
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
    appState.providerModelOverrides[selectedComplexProvider] || "";

  if (providerInfo && providerInfo.model) {
    complexModelInput.placeholder = `Predeterminado: ${providerInfo.model}`;
  } else {
    complexModelInput.placeholder = "Predeterminado del proveedor";
  }
}

function updateProgressBar(
  completedCount: number,
  totalCount: number,
  labelText: string,
): void {
  const progressSection = getEl<HTMLDivElement>("progressSection");
  const progressLabel = getEl<HTMLSpanElement>("progressLabel");
  const progressStats = getEl<HTMLSpanElement>("progressStats");
  const progressBarFill = getEl<HTMLDivElement>("progressBarFill");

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

export function updateBatchMetrics(): void {
  const batchCounter = getEl<HTMLSpanElement>("batchCounter");
  const saveTranslationsButton = getEl<HTMLButtonElement>(
    "saveTranslationsButton",
  );
  const floatingSaveButtonText = getEl<HTMLSpanElement>(
    "floatingSaveButtonText",
  );
  const floatingSaveButton = getEl<HTMLButtonElement>("floatingSaveButton");

  const approvedCount = appState.currentBatchItems.filter(
    (item) => item.approved && !item.isLocked,
  ).length;
  batchCounter.textContent = `${approvedCount} de ${appState.currentBatchItems.length} cadenas listas y aprobadas`;
  const targetLabel = appState.activeBatchProjectName
    ? `${appState.activeBatchProjectName} (${appState.activeBatchTargetLanguageId})`
    : "Crowdin";
  const isDisabled = appState.isTranslatingBatch || approvedCount === 0;

  saveTranslationsButton.textContent = `Guardar aprobadas en ${targetLabel}`;
  saveTranslationsButton.disabled = isDisabled;

  floatingSaveButtonText.textContent = `Guardar y enviar (${approvedCount})`;
  floatingSaveButton.disabled = isDisabled;
}

function buildProviderBadgeHtml(item: BatchItem): string {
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

async function copySourceTextToClipboard(
  index: number,
  buttonElement: HTMLButtonElement,
): Promise<void> {
  const item = appState.currentBatchItems[index];
  if (!item) {
    return;
  }

  try {
    await navigator.clipboard.writeText(item.sourceText);
    buttonElement.innerHTML = checkIconSvg;
    buttonElement.classList.add("text-emerald-400", "border-emerald-700");
    window.setTimeout(() => {
      buttonElement.innerHTML = copyIconSvg;
      buttonElement.classList.remove("text-emerald-400", "border-emerald-700");
    }, 1500);
  } catch (error) {
    showNotification(
      "No se pudo copiar",
      error instanceof Error ? error.message : "Error al copiar",
      "error",
    );
  }
}

async function pasteClipboardToTranslation(
  index: number,
  buttonElement: HTMLButtonElement,
): Promise<void> {
  const item = appState.currentBatchItems[index];
  if (!item || item.isLocked) {
    return;
  }

  try {
    const clipboardText = await navigator.clipboard.readText();
    item.translatedText = clipboardText;

    const textarea = getOptionalEl<HTMLTextAreaElement>(
      `translationInput-${index}`,
    );
    if (textarea) {
      textarea.value = clipboardText;
      textarea.focus();
    }

    buttonElement.innerHTML = checkIconSvg;
    buttonElement.classList.add("text-emerald-400", "border-emerald-700");
    window.setTimeout(() => {
      buttonElement.innerHTML = pasteIconSvg;
      buttonElement.classList.remove("text-emerald-400", "border-emerald-700");
    }, 1500);

    updateBatchMetrics();
  } catch (error) {
    showNotification(
      "No se pudo pegar del portapapeles",
      error instanceof Error ? error.message : "Error al pegar",
      "error",
    );
  }
}

function unlockTranslatedItem(
  index: number,
  translationResult: TranslationApiResponse,
): void {
  const item = appState.currentBatchItems[index];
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

  const textarea = getOptionalEl<HTMLTextAreaElement>(
    `translationInput-${index}`,
  );
  const stateLabel = getOptionalEl<HTMLSpanElement>(`itemState-${index}`);
  const checkbox = document.querySelector<HTMLInputElement>(
    `.item-approve-checkbox[data-index="${index}"]`,
  );
  const reviewNoteContainer = getOptionalEl<HTMLDivElement>(
    `reviewNoteContainer-${index}`,
  );
  const reviewNoteInput = getOptionalEl<HTMLInputElement>(
    `reviewNoteInput-${index}`,
  );
  const providerBadge = getOptionalEl<HTMLDivElement>(`providerBadge-${index}`);
  const unlockButton = getOptionalEl<HTMLButtonElement>(
    `unlockManualBtn-${index}`,
  );
  const interruptButton = getOptionalEl<HTMLButtonElement>(
    `interruptManualBtn-${index}`,
  );
  const pasteButton = getOptionalEl<HTMLButtonElement>(
    `pasteTranslationBtn-${index}`,
  );
  const retryButton = getOptionalEl<HTMLButtonElement>(
    `retryTranslationBtn-${index}`,
  );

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

  unlockButton?.classList.add("hidden");
  interruptButton?.classList.add("hidden");
  pasteButton?.classList.remove("hidden");
  retryButton?.classList.remove("hidden");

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

function markItemTranslating(
  index: number,
  providerLabel: string,
  slowWarningSeconds: number,
): void {
  const item = appState.currentBatchItems[index];
  clearItemTimer(item);

  item.isCurrentlyTranslating = true;
  item.activeProviderLabel = providerLabel;
  item.elapsedSeconds = 0;

  const stateLabel = getOptionalEl<HTMLSpanElement>(`itemState-${index}`);
  const textarea = getOptionalEl<HTMLTextAreaElement>(
    `translationInput-${index}`,
  );
  const unlockButton = getOptionalEl<HTMLButtonElement>(
    `unlockManualBtn-${index}`,
  );
  const interruptButton = getOptionalEl<HTMLButtonElement>(
    `interruptManualBtn-${index}`,
  );
  const pasteButton = getOptionalEl<HTMLButtonElement>(
    `pasteTranslationBtn-${index}`,
  );
  const retryButton = getOptionalEl<HTMLButtonElement>(
    `retryTranslationBtn-${index}`,
  );

  unlockButton?.classList.add("hidden");
  interruptButton?.classList.add("hidden");
  pasteButton?.classList.add("hidden");
  retryButton?.classList.add("hidden");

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

  item.timerIntervalId = window.setInterval(() => {
    if (!item.isCurrentlyTranslating || item.manualOverride) {
      clearItemTimer(item);
      return;
    }

    const elapsedSec = Math.floor((Date.now() - startTimeMs) / 1000);
    item.elapsedSeconds = elapsedSec;

    const currentStateLabel = getOptionalEl<HTMLSpanElement>(
      `itemState-${index}`,
    );
    const currentInterruptBtn = getOptionalEl<HTMLButtonElement>(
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

function resetItemBackToQueue(index: number): void {
  const item = appState.currentBatchItems[index];
  if (!item || item.manualOverride) {
    return;
  }

  clearItemTimer(item);
  item.isCurrentlyTranslating = false;
  item.activeProviderLabel = "";
  item.abortController = null;
  item.isLocked = true;

  const stateLabel = getOptionalEl<HTMLSpanElement>(`itemState-${index}`);
  const textarea = getOptionalEl<HTMLTextAreaElement>(
    `translationInput-${index}`,
  );
  const unlockButton = getOptionalEl<HTMLButtonElement>(
    `unlockManualBtn-${index}`,
  );
  const interruptButton = getOptionalEl<HTMLButtonElement>(
    `interruptManualBtn-${index}`,
  );
  const pasteButton = getOptionalEl<HTMLButtonElement>(
    `pasteTranslationBtn-${index}`,
  );
  const retryButton = getOptionalEl<HTMLButtonElement>(
    `retryTranslationBtn-${index}`,
  );

  if (stateLabel) {
    stateLabel.textContent = "Reencolado (esperando otro LLM)";
    stateLabel.className = "text-xs font-mono text-amber-400";
  }

  if (textarea) {
    textarea.placeholder = "Reasignando a otro proveedor disponible...";
  }

  unlockButton?.classList.remove("hidden");
  interruptButton?.classList.add("hidden");
  pasteButton?.classList.add("hidden");
  retryButton?.classList.add("hidden");

  updateFloatingProgressWidget();
}

export function unlockItemForManualEditing(
  index: number,
  wasInterrupted: boolean,
  errorReason: string,
): void {
  const item = appState.currentBatchItems[index];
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

  const textarea = getOptionalEl<HTMLTextAreaElement>(
    `translationInput-${index}`,
  );
  const stateLabel = getOptionalEl<HTMLSpanElement>(`itemState-${index}`);
  const checkbox = document.querySelector<HTMLInputElement>(
    `.item-approve-checkbox[data-index="${index}"]`,
  );
  const unlockButton = getOptionalEl<HTMLButtonElement>(
    `unlockManualBtn-${index}`,
  );
  const interruptButton = getOptionalEl<HTMLButtonElement>(
    `interruptManualBtn-${index}`,
  );
  const pasteButton = getOptionalEl<HTMLButtonElement>(
    `pasteTranslationBtn-${index}`,
  );
  const retryButton = getOptionalEl<HTMLButtonElement>(
    `retryTranslationBtn-${index}`,
  );
  const providerBadge = getOptionalEl<HTMLDivElement>(`providerBadge-${index}`);
  const reviewNoteContainer = getOptionalEl<HTMLDivElement>(
    `reviewNoteContainer-${index}`,
  );
  const reviewNoteInput = getOptionalEl<HTMLInputElement>(
    `reviewNoteInput-${index}`,
  );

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

  unlockButton?.classList.add("hidden");
  interruptButton?.classList.add("hidden");
  pasteButton?.classList.remove("hidden");
  retryButton?.classList.remove("hidden");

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

async function retrySingleItemTranslation(index: number): Promise<void> {
  const item = appState.currentBatchItems[index];
  if (!item || item.isCurrentlyTranslating) {
    return;
  }

  const projectSelect = getEl<HTMLSelectElement>("projectSelect");
  const languageSelect = getEl<HTMLSelectElement>("languageSelect");
  const providerSelect = getEl<HTMLSelectElement>("providerSelect");
  const complexProviderSelect = getEl<HTMLSelectElement>(
    "complexProviderSelect",
  );
  const complexModelInput = getEl<HTMLInputElement>("complexModelInput");
  const prioritizeComplexCheckbox = getEl<HTMLInputElement>(
    "prioritizeComplexCheckbox",
  );
  const autoFallbackCheckbox = getEl<HTMLInputElement>("autoFallbackCheckbox");
  const longThresholdInput = getEl<HTMLInputElement>("longThresholdInput");
  const slowWarningSecondsInput = getEl<HTMLInputElement>(
    "slowWarningSecondsInput",
  );

  const projectId =
    appState.activeBatchProjectId || Number(projectSelect.value);
  const selectedProject = appState.availableProjects.find(
    (project) => project.id === projectId,
  );
  const sourceLanguageId = selectedProject
    ? selectedProject.sourceLanguageId
    : "en";
  const targetLanguageId =
    appState.activeBatchTargetLanguageId || languageSelect.value;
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
  const providerInfo = appState.cachedProvidersHealth.find(
    (entry) => entry.id === assignedProvider,
  );
  const assignedLabel = providerInfo ? providerInfo.label : assignedProvider;

  const previousTranslation = item.translatedText || "";
  const currentReviewNote = item.reviewNote || "";

  item.manualOverride = false;
  item.isLocked = true;
  item.hasError = false;

  const textarea = getOptionalEl<HTMLTextAreaElement>(
    `translationInput-${index}`,
  );
  const checkbox = document.querySelector<HTMLInputElement>(
    `.item-approve-checkbox[data-index="${index}"]`,
  );
  const retryButton = getOptionalEl<HTMLButtonElement>(
    `retryTranslationBtn-${index}`,
  );

  if (textarea) {
    textarea.disabled = true;
  }
  if (checkbox) {
    checkbox.disabled = true;
  }
  retryButton?.classList.add("hidden");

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
        cycleId: appState.activeCycleId,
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
        providerModelOverrides: appState.providerModelOverrides,
        longTextThreshold,
      }),
    });

    const translateData =
      (await translateResponse.json()) as TranslationApiResponse;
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

    if (
      (error instanceof Error && error.name === "AbortError") ||
      item.manualOverride
    ) {
      updateFloatingProgressWidget();
      return;
    }

    const message =
      error instanceof Error ? error.message : "Error desconocido";
    unlockItemForManualEditing(index, false, `Retry error: ${message}`);
  }
}

export function renderStringsList(): void {
  const stringsContainer = getEl<HTMLElement>("stringsContainer");

  if (appState.currentBatchItems.length === 0) {
    appState.hasStartedTranslationSession = false;
    stringsContainer.innerHTML = `
      <div class="text-center py-16 bg-slate-900/40 border border-dashed border-slate-800 rounded-xl">
        <p class="text-slate-400 text-sm">No hay cadenas pendientes en este lote.</p>
      </div>
    `;
    updateBatchMetrics();
    updateFloatingProgressWidget();
    return;
  }

  stringsContainer.innerHTML = appState.currentBatchItems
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

  document
    .querySelectorAll<HTMLButtonElement>(".copy-source-btn")
    .forEach((button) => {
      button.addEventListener("click", (event) => {
        const target = event.currentTarget as HTMLButtonElement;
        const idx = Number(target.dataset.index);
        void copySourceTextToClipboard(idx, target);
      });
    });

  document
    .querySelectorAll<HTMLButtonElement>(".retry-translation-btn")
    .forEach((button) => {
      button.addEventListener("click", (event) => {
        const target = event.currentTarget as HTMLButtonElement;
        const idx = Number(target.dataset.index);
        void retrySingleItemTranslation(idx);
      });
    });

  document
    .querySelectorAll<HTMLButtonElement>(".paste-translation-btn")
    .forEach((button) => {
      button.addEventListener("click", (event) => {
        const target = event.currentTarget as HTMLButtonElement;
        const idx = Number(target.dataset.index);
        void pasteClipboardToTranslation(idx, target);
      });
    });

  document
    .querySelectorAll<HTMLButtonElement>(".unlock-manual-btn")
    .forEach((button) => {
      button.addEventListener("click", (event) => {
        const target = event.currentTarget as HTMLButtonElement;
        const idx = Number(target.dataset.index);
        unlockItemForManualEditing(idx, false, "");
      });
    });

  document
    .querySelectorAll<HTMLButtonElement>(".interrupt-manual-btn")
    .forEach((button) => {
      button.addEventListener("click", (event) => {
        const target = event.currentTarget as HTMLButtonElement;
        const idx = Number(target.dataset.index);
        unlockItemForManualEditing(idx, true, "");
      });
    });

  document
    .querySelectorAll<HTMLInputElement>(".item-approve-checkbox")
    .forEach((checkbox) => {
      checkbox.addEventListener("change", (event) => {
        const target = event.target as HTMLInputElement;
        const idx = Number(target.dataset.index);
        appState.currentBatchItems[idx].approved = target.checked;
        updateBatchMetrics();
      });
    });

  document
    .querySelectorAll<HTMLTextAreaElement>(".item-translation-input")
    .forEach((textarea) => {
      textarea.addEventListener("input", (event) => {
        const target = event.target as HTMLTextAreaElement;
        const idx = Number(target.dataset.index);
        appState.currentBatchItems[idx].translatedText = target.value;
      });
    });

  document
    .querySelectorAll<HTMLInputElement>(".item-review-note-input")
    .forEach((input) => {
      input.addEventListener("input", (event) => {
        const target = event.target as HTMLInputElement;
        const idx = Number(target.dataset.index);
        appState.currentBatchItems[idx].reviewNote = target.value;
      });
    });

  updateBatchMetrics();
  updateFloatingProgressWidget();
}

export async function loadProjectMetrics(): Promise<void> {
  const projectSelect = getEl<HTMLSelectElement>("projectSelect");
  const languageSelect = getEl<HTMLSelectElement>("languageSelect");
  const refreshMetricsButton = getEl<HTMLButtonElement>("refreshMetricsButton");
  const todayStringsMetric = getEl<HTMLParagraphElement>("todayStringsMetric");
  const todayStringsSubtext = getEl<HTMLParagraphElement>(
    "todayStringsSubtext",
  );
  const todayWordsMetric = getEl<HTMLParagraphElement>("todayWordsMetric");
  const todayWordsSubtext = getEl<HTMLParagraphElement>("todayWordsSubtext");
  const totalStringsMetric = getEl<HTMLParagraphElement>("totalStringsMetric");
  const totalStringsSubtext = getEl<HTMLParagraphElement>(
    "totalStringsSubtext",
  );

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
    const data = (await response.json()) as {
      metrics?: {
        totalStrings: number;
        translatedStrings: number;
        accessDeniedForLanguage?: boolean;
        todayStrings: number;
        username?: string;
        todayWordsPercentage?: number;
        todayWords: number;
        totalWords?: number;
      };
      error?: string;
    };

    if (!response.ok || !data.metrics) {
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
    todayStringsSubtext.textContent = `Usuario: @${metrics.username || ""}`;

    const wordsPercentage = Number(metrics.todayWordsPercentage || 0);
    todayWordsMetric.textContent = `${metrics.todayWords.toLocaleString("es-ES")} / ${wordsPercentage}%`;
    todayWordsSubtext.textContent = `De ${Number(metrics.totalWords || 0).toLocaleString("es-ES")} palabras totales (${targetLanguageId})`;
  } catch (error) {
    todayStringsMetric.textContent = "Error";
    todayWordsMetric.textContent = "Error";
    totalStringsMetric.textContent = "Error";
    todayStringsSubtext.textContent =
      error instanceof Error ? error.message : "Error cargando métricas";
  } finally {
    refreshMetricsButton.disabled = false;
  }
}

export async function fetchProvidersHealth(
  silentMode: boolean,
): Promise<ProviderHealthInfo[]> {
  const testProvidersButton = getEl<HTMLButtonElement>("testProvidersButton");

  if (!silentMode) {
    testProvidersButton.disabled = true;
    updateStatus("Verificando proveedores y modelos disponibles...", "loading");
  }

  try {
    const response = await fetch("/api/providers/health");
    const data = (await response.json()) as {
      providers?: ProviderHealthInfo[];
      error?: string;
    };

    if (!response.ok) {
      throw new Error(data.error || "Error verificando proveedores");
    }

    appState.cachedProvidersHealth = Array.isArray(data.providers)
      ? data.providers
      : [];
    updateComplexModelsDatalist();
    renderPoolWorkersConfigGrid();

    const activeCount = appState.cachedProvidersHealth.filter(
      (item) => item.available,
    ).length;

    if (!silentMode) {
      renderProvidersStatusCards();

      if (activeCount > 0) {
        updateStatus(
          `${activeCount} de ${appState.cachedProvidersHealth.length} proveedores conectados`,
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

    return appState.cachedProvidersHealth;
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Error desconocido";
    if (!silentMode) {
      updateStatus(`Error: ${message}`, "error");
      showNotification("Error verificando proveedores", message, "error");
    }
    return appState.cachedProvidersHealth;
  } finally {
    if (!silentMode) {
      testProvidersButton.disabled = false;
    }
  }
}

export function handleProjectChange(): void {
  const projectSelect = getEl<HTMLSelectElement>("projectSelect");
  const languageSelect = getEl<HTMLSelectElement>("languageSelect");

  const selectedId = Number(projectSelect.value);
  const selectedProject = appState.availableProjects.find(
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

  void loadProjectMetrics();
}

export async function loadProjects(): Promise<void> {
  const projectSelect = getEl<HTMLSelectElement>("projectSelect");

  updateStatus("Cargando proyectos de Crowdin...", "loading");
  try {
    const response = await fetch("/api/projects");
    const data = (await response.json()) as {
      projects?: CrowdinProject[];
      error?: string;
    };
    if (!response.ok) {
      throw new Error(data.error || "Error cargando proyectos");
    }

    appState.availableProjects = data.projects || [];
    projectSelect.innerHTML = appState.availableProjects
      .map(
        (project) =>
          `<option value="${project.id}">${escapeHtml(project.name)} (#${project.id})</option>`,
      )
      .join("");

    handleProjectChange();
    await fetchProvidersHealth(true);
    updateStatus("Proyectos cargados", "idle");
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Error desconocido";
    updateStatus(message, "error");
    showNotification("Error cargando proyectos", message, "error");
  }
}

function buildActiveWorkerPool(
  preferredProvider: string,
  enableParallelPool: boolean,
): ActiveWorker[] {
  const labelMap: Record<string, string> = {};
  for (const def of providerDefinitions) {
    labelMap[def.id] = def.label;
  }

  const workers: ActiveWorker[] = [];

  if (!enableParallelPool) {
    const jobsCount = Math.min(
      Math.max(
        Number(appState.poolProviderSettings[preferredProvider]?.jobs) || 1,
        1,
      ),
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
    const setting = appState.poolProviderSettings[def.id] || {
      enabled: def.defaultEnabled,
      jobs: def.defaultJobs,
    };
    if (!setting.enabled) {
      continue;
    }

    const healthInfo = appState.cachedProvidersHealth.find(
      (p) => p.id === def.id,
    );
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

export async function runTranslationPool(): Promise<void> {
  const projectSelect = getEl<HTMLSelectElement>("projectSelect");
  const languageSelect = getEl<HTMLSelectElement>("languageSelect");
  const providerSelect = getEl<HTMLSelectElement>("providerSelect");
  const complexProviderSelect = getEl<HTMLSelectElement>(
    "complexProviderSelect",
  );
  const complexModelInput = getEl<HTMLInputElement>("complexModelInput");
  const parallelPoolCheckbox = getEl<HTMLInputElement>("parallelPoolCheckbox");
  const prioritizeComplexCheckbox = getEl<HTMLInputElement>(
    "prioritizeComplexCheckbox",
  );
  const autoFallbackCheckbox = getEl<HTMLInputElement>("autoFallbackCheckbox");
  const longThresholdInput = getEl<HTMLInputElement>("longThresholdInput");
  const slowWarningSecondsInput = getEl<HTMLInputElement>(
    "slowWarningSecondsInput",
  );

  const projectId =
    appState.activeBatchProjectId || Number(projectSelect.value);
  const selectedProject = appState.availableProjects.find(
    (project) => project.id === projectId,
  );
  const sourceLanguageId = selectedProject
    ? selectedProject.sourceLanguageId
    : "en";
  const targetLanguageId =
    appState.activeBatchTargetLanguageId || languageSelect.value;
  const preferredProvider = providerSelect.value;
  const complexProvider = complexProviderSelect.value;
  const complexModel = complexModelInput.value.trim();
  const enableParallelPool = parallelPoolCheckbox.checked;
  const prioritizeComplexRouting = prioritizeComplexCheckbox.checked;
  const enableFallback = autoFallbackCheckbox.checked;
  const longTextThreshold = Number(longThresholdInput.value) || 160;
  const slowWarningSeconds = Number(slowWarningSecondsInput.value) || 15;

  const totalItems = appState.currentBatchItems.length;
  const workers = buildActiveWorkerPool(preferredProvider, enableParallelPool);
  appState.activeWorkerList = workers;
  appState.hasStartedTranslationSession = true;

  const disabledProviderIds = new Set<string>();
  const notifiedDisabledProviders = new Set<string>();
  const itemAttemptCounts = new Map<number, number>();

  const pendingIndices: number[] = [];
  let completedCount = 0;

  appState.currentBatchItems.forEach((item, index) => {
    if (item.isLocked && !item.manualOverride) {
      pendingIndices.push(index);
    } else {
      completedCount += 1;
    }
  });

  if (pendingIndices.length === 0) {
    appState.isTranslatingBatch = false;
    appState.isBatchPaused = false;
    setPrimaryButtonMode("fetch");
    updateBatchMetrics();
    updateFloatingProgressWidget();
    return;
  }

  appState.isTranslatingBatch = true;
  appState.isBatchPaused = false;
  setPrimaryButtonMode("translating");
  updateBatchMetrics();
  updateFloatingProgressWidget();

  let fallbackCount = 0;
  let manualCount = appState.currentBatchItems.filter(
    (item) => item.manualOverride,
  ).length;
  let failedItemsCount = 0;

  function hasActiveComplexWorker(): boolean {
    return workers.some(
      (w) =>
        w.providerId === complexProvider &&
        !disabledProviderIds.has(w.providerId),
    );
  }

  function hasAnyActiveWorker(): boolean {
    return workers.some((w) => !disabledProviderIds.has(w.providerId));
  }

  function claimNextItemIndex(workerProviderId: string): number {
    while (pendingIndices.length > 0) {
      if (appState.isBatchPaused || disabledProviderIds.has(workerProviderId)) {
        return -1;
      }

      let selectedPosition = 0;

      if (prioritizeComplexRouting && hasActiveComplexWorker()) {
        if (workerProviderId === complexProvider) {
          const complexPos = pendingIndices.findIndex(
            (idx) =>
              isComplexOrLongItem(
                appState.currentBatchItems[idx],
                longTextThreshold,
              ) && (itemAttemptCounts.get(idx) || 0) === 0,
          );
          if (complexPos === -1) {
            const simpleFallbackPos = pendingIndices.findIndex(
              (idx) =>
                !isComplexOrLongItem(
                  appState.currentBatchItems[idx],
                  longTextThreshold,
                ),
            );
            selectedPosition = simpleFallbackPos !== -1 ? simpleFallbackPos : 0;
          } else {
            selectedPosition = complexPos;
          }
        } else {
          const preferredPos = pendingIndices.findIndex(
            (idx) =>
              !isComplexOrLongItem(
                appState.currentBatchItems[idx],
                longTextThreshold,
              ) || (itemAttemptCounts.get(idx) || 0) > 0,
          );
          selectedPosition = preferredPos !== -1 ? preferredPos : 0;
        }
      }

      const [itemIndex] = pendingIndices.splice(selectedPosition, 1);
      const candidate = appState.currentBatchItems[itemIndex];

      if (candidate.manualOverride || !candidate.isLocked) {
        manualCount += 1;
        completedCount += 1;
        updateProgressBar(
          completedCount,
          totalItems,
          `Ciclo #${appState.activeCycleId}: ${completedCount} de ${totalItems} completadas`,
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
    `Ciclo #${appState.activeCycleId}: procesando ${totalItems} cadenas (${uniqueActiveLabels})...`,
  );
  updateStatus(
    `Ciclo #${appState.activeCycleId}: traduciendo con ${workers.length} job(s) (${completedCount}/${totalItems})...`,
    "loading",
  );

  const workerPromises = workers.map(async (worker) => {
    while (
      !appState.isBatchPaused &&
      !disabledProviderIds.has(worker.providerId)
    ) {
      const itemIndex = claimNextItemIndex(worker.providerId);
      if (itemIndex === -1) {
        break;
      }

      const currentItem = appState.currentBatchItems[itemIndex];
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
            cycleId: appState.activeCycleId,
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
            providerModelOverrides: appState.providerModelOverrides,
            longTextThreshold,
          }),
        });

        const translateData =
          (await translateResponse.json()) as TranslationApiResponse;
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
          `Ciclo #${appState.activeCycleId}: ${completedCount} de ${totalItems} completadas`,
        );
        updateStatus(
          appState.isBatchPaused
            ? `Ciclo #${appState.activeCycleId}: finalizando turno activo (${completedCount}/${totalItems})...`
            : `Ciclo #${appState.activeCycleId} (${completedCount}/${totalItems})...`,
          "loading",
        );
        await loadCycleTelemetry();
      } catch (error) {
        clearItemTimer(currentItem);
        currentItem.isCurrentlyTranslating = false;
        currentItem.activeProviderLabel = "";
        currentItem.abortController = null;

        if (
          (error instanceof Error && error.name === "AbortError") ||
          currentItem.manualOverride
        ) {
          manualCount += 1;
          completedCount += 1;
          updateProgressBar(
            completedCount,
            totalItems,
            `Ciclo #${appState.activeCycleId}: ${completedCount} de ${totalItems} completadas`,
          );
          updateStatus(
            `Ciclo #${appState.activeCycleId} (${completedCount}/${totalItems})...`,
            "loading",
          );
          updateFloatingProgressWidget();
          continue;
        }

        const errorMessage =
          error instanceof Error ? error.message : "Error desconocido";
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
          `Ciclo #${appState.activeCycleId}: ${completedCount} de ${totalItems} completadas`,
        );
      }
    }
  });

  await Promise.all(workerPromises);
  await loadCycleTelemetry();

  appState.isTranslatingBatch = false;
  updateFloatingProgressWidget();

  const remainingLockedCount = appState.currentBatchItems.filter(
    (item) => item.isLocked && !item.manualOverride,
  ).length;

  if (appState.isBatchPaused && remainingLockedCount > 0) {
    setPrimaryButtonMode("paused");
    updateProgressBar(
      completedCount,
      totalItems,
      `Ciclo #${appState.activeCycleId} en pausa (${completedCount} de ${totalItems} completadas)`,
    );
    updateStatus(
      `Ciclo #${appState.activeCycleId} pausado (${remainingLockedCount} pendientes en cola)`,
      "idle",
    );
    updateBatchMetrics();
    return;
  }

  appState.isBatchPaused = false;
  setPrimaryButtonMode("fetch");
  updateBatchMetrics();
  updateProgressBar(
    totalItems,
    totalItems,
    `Ciclo #${appState.activeCycleId} completado`,
  );

  if (failedItemsCount > 0) {
    updateStatus(
      `Ciclo #${appState.activeCycleId} finalizado (${totalItems - failedItemsCount} traducidas, ${failedItemsCount} para revisión manual)`,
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
        ? `Ciclo #${appState.activeCycleId} listo (${totalItems - manualCount} por IA, ${manualCount} manuales)`
        : `Ciclo #${appState.activeCycleId} listo (${totalItems} cadenas traducidas)`,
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

export async function handlePrimaryActionClick(): Promise<void> {
  if (appState.primaryButtonMode === "translating") {
    appState.isBatchPaused = true;
    setPrimaryButtonMode("pausing");
    updateStatus(
      "Pausando cola: esperando a que los modelos terminen las cadenas en curso...",
      "loading",
    );
    return;
  }

  if (appState.primaryButtonMode === "paused") {
    try {
      await runTranslationPool();
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Error desconocido";
      updateStatus(message, "error");
      showNotification("Error al reanudar la traducción", message, "error");
    }
    return;
  }

  requestDesktopNotificationPermission();

  const projectSelect = getEl<HTMLSelectElement>("projectSelect");
  const languageSelect = getEl<HTMLSelectElement>("languageSelect");
  const batchLimitInput = getEl<HTMLInputElement>("batchLimitInput");
  const batchOffsetInput = getEl<HTMLInputElement>("batchOffsetInput");
  const saveTranslationsButton = getEl<HTMLButtonElement>(
    "saveTranslationsButton",
  );
  const progressSection = getEl<HTMLDivElement>("progressSection");
  const selectAllCheckbox = getEl<HTMLInputElement>("selectAllCheckbox");

  const projectId = Number(projectSelect.value);
  const selectedProject = appState.availableProjects.find(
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

  appState.currentBatchItems.forEach((item) => clearItemTimer(item));

  appState.hasStartedTranslationSession = false;
  appState.isBatchPaused = false;
  setPrimaryButtonMode("fetching");
  saveTranslationsButton.disabled = true;
  progressSection.classList.add("hidden");
  updateFloatingProgressWidget();
  updateStatus(
    `Descargando ${limit} cadenas originales desde Crowdin...`,
    "loading",
  );

  try {
    if (appState.cachedProvidersHealth.length === 0) {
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

    const fetchData = (await fetchResponse.json()) as {
      cycleId?: number;
      items?: Array<{
        stringId: number;
        identifier: string;
        sourceText: string;
        context: string;
        isPlural: boolean;
      }>;
      error?: string;
    };

    if (!fetchResponse.ok) {
      throw new Error(fetchData.error || "Error descargando cadenas");
    }

    appState.activeCycleId = fetchData.cycleId ?? null;
    appState.activeBatchProjectId = projectId;
    appState.activeBatchProjectName = projectName;
    appState.activeBatchTargetLanguageId = targetLanguageId;

    appState.currentBatchItems = (fetchData.items || []).map((item) => ({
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

    if (appState.currentBatchItems.length === 0) {
      setPrimaryButtonMode("fetch");
      updateStatus("No hay cadenas pendientes en este lote", "idle");
      return;
    }

    await runTranslationPool();
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Error desconocido";
    setPrimaryButtonMode("fetch");
    updateStatus(message, "error");
    showNotification("Error en la traducción paralela", message, "error");
  }
}

export async function handleSaveApproved(): Promise<void> {
  requestDesktopNotificationPermission();

  const projectSelect = getEl<HTMLSelectElement>("projectSelect");
  const languageSelect = getEl<HTMLSelectElement>("languageSelect");
  const saveTranslationsButton = getEl<HTMLButtonElement>(
    "saveTranslationsButton",
  );
  const floatingSaveButton = getEl<HTMLButtonElement>("floatingSaveButton");
  const fetchBatchButton = getEl<HTMLButtonElement>("fetchBatchButton");
  const progressSection = getEl<HTMLDivElement>("progressSection");

  const projectId =
    appState.activeBatchProjectId || Number(projectSelect.value);
  const targetLanguageId =
    appState.activeBatchTargetLanguageId || languageSelect.value;
  const approvedTranslations = appState.currentBatchItems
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

    const data = (await response.json()) as {
      savedIds?: number[];
      savedCount?: number;
      failedItems?: Array<{ stringId: number; reason: string }>;
      error?: string;
    };

    if (!response.ok) {
      throw new Error(data.error || "Error guardando traducciones");
    }

    const savedSet = new Set(data.savedIds || []);
    appState.currentBatchItems = appState.currentBatchItems.filter(
      (item) => !savedSet.has(item.stringId),
    );
    renderStringsList();

    if (appState.currentBatchItems.length === 0) {
      appState.hasStartedTranslationSession = false;
      progressSection.classList.add("hidden");
      appState.activeBatchProjectId = null;
      appState.activeBatchProjectName = "";
      appState.activeBatchTargetLanguageId = "";
      updateBatchMetrics();
      updateFloatingProgressWidget();
    }

    const failedItems = data.failedItems || [];
    const savedCount = data.savedCount || 0;

    if (failedItems.length > 0 && savedCount > 0) {
      const failedSummary = failedItems
        .slice(0, 3)
        .map((item) => `ID ${item.stringId}: ${item.reason}`)
        .join("\n");
      updateStatus(
        `Guardadas: ${savedCount} | Fallidas: ${failedItems.length}`,
        "error",
      );
      showNotification(
        "Subida completada con advertencias",
        `Se subieron ${savedCount} traducciones, pero ${failedItems.length} fallaron:\n${failedSummary}`,
        "warning",
      );
    } else if (failedItems.length > 0 && savedCount === 0) {
      const failedSummary = failedItems
        .slice(0, 3)
        .map((item) => `ID ${item.stringId}: ${item.reason}`)
        .join("\n");
      updateStatus(
        `Error: fallaron ${failedItems.length} traducciones`,
        "error",
      );
      showNotification(
        "Error al subir traducciones",
        `No se pudo guardar ninguna traducción:\n${failedSummary}`,
        "error",
      );
    } else {
      updateStatus(`${savedCount} traducciones enviadas correctamente`, "idle");
      showNotification(
        "Traducciones subidas a Crowdin",
        `Se guardaron exitosamente ${savedCount} cadenas en el idioma ${targetLanguageId}.`,
        "success",
      );
    }

    await loadProjectMetrics();
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Error desconocido";
    updateStatus(message, "error");
    showNotification("Error crítico al guardar en Crowdin", message, "error");
  } finally {
    appState.isBatchPaused = false;
    setPrimaryButtonMode("fetch");
    updateBatchMetrics();
    updateScrollNavigationButtons();
  }
}
