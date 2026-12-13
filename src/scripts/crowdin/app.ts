import {
  fetchProvidersHealth,
  handlePrimaryActionClick,
  handleProjectChange,
  handleSaveApproved,
  loadProjectMetrics,
  loadProjects,
  renderPoolWorkersConfigGrid,
  renderProvidersStatusCards,
  renderStringsList,
  updateComplexModelsDatalist,
} from "./batchPool";
import {
  getEl,
  getLocalDateString,
  updateScrollNavigationButtons,
} from "./domHelpers";
import { appState } from "./state";
import {
  loadCycleTelemetry,
  openProviderDetailedStats,
  updateDetailPeriodToggleUI,
} from "./telemetry";

async function loadInitialConfig(): Promise<void> {
  const slowWarningSecondsInput = getEl<HTMLInputElement>(
    "slowWarningSecondsInput",
  );
  const longThresholdInput = getEl<HTMLInputElement>("longThresholdInput");

  try {
    const response = await fetch("/api/config");
    if (!response.ok) {
      return;
    }
    const config = (await response.json()) as {
      defaultSlowWarningSeconds?: number;
      defaultLongTextThreshold?: number;
    };
    if (config.defaultSlowWarningSeconds) {
      slowWarningSecondsInput.value = String(config.defaultSlowWarningSeconds);
    }
    if (config.defaultLongTextThreshold) {
      longThresholdInput.value = String(config.defaultLongTextThreshold);
    }
  } catch {}
}

export async function initCrowdinApp(): Promise<void> {
  const goToTopButton = getEl<HTMLButtonElement>("goToTopButton");
  const goToDownButton = getEl<HTMLButtonElement>("goToDownButton");
  const telemetrySection = getEl<HTMLElement>("telemetrySection");
  const projectSelect = getEl<HTMLSelectElement>("projectSelect");
  const languageSelect = getEl<HTMLSelectElement>("languageSelect");
  const parallelPoolCheckbox = getEl<HTMLInputElement>("parallelPoolCheckbox");
  const providerSelect = getEl<HTMLSelectElement>("providerSelect");
  const complexProviderSelect = getEl<HTMLSelectElement>(
    "complexProviderSelect",
  );
  const complexModelInput = getEl<HTMLInputElement>("complexModelInput");
  const refreshMetricsButton = getEl<HTMLButtonElement>("refreshMetricsButton");
  const fetchBatchButton = getEl<HTMLButtonElement>("fetchBatchButton");
  const saveTranslationsButton = getEl<HTMLButtonElement>(
    "saveTranslationsButton",
  );
  const floatingSaveButton = getEl<HTMLButtonElement>("floatingSaveButton");
  const testProvidersButton = getEl<HTMLButtonElement>("testProvidersButton");
  const filterProviderSelect = getEl<HTMLSelectElement>("filterProviderSelect");
  const filterDateInput = getEl<HTMLInputElement>("filterDateInput");
  const filterProjectSelect = getEl<HTMLSelectElement>("filterProjectSelect");
  const refreshTelemetryBtn = getEl<HTMLButtonElement>("refreshTelemetryBtn");
  const clearDateFilterBtn = getEl<HTMLButtonElement>("clearDateFilterBtn");
  const detailModeTotalBtn = getEl<HTMLButtonElement>("detailModeTotalBtn");
  const detailModeRangeBtn = getEl<HTMLButtonElement>("detailModeRangeBtn");
  const detailApplyRangeBtn = getEl<HTMLButtonElement>("detailApplyRangeBtn");
  const closeLlmDetailBtn = getEl<HTMLButtonElement>("closeLlmDetailBtn");
  const llmDetailPanel = getEl<HTMLDivElement>("llmDetailPanel");
  const closeCycleDetailBtn = getEl<HTMLButtonElement>("closeCycleDetailBtn");
  const cycleDetailPanel = getEl<HTMLDivElement>("cycleDetailPanel");
  const selectAllCheckbox = getEl<HTMLInputElement>("selectAllCheckbox");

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
  languageSelect.addEventListener("change", () => {
    void loadProjectMetrics();
  });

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
      appState.providerModelOverrides[targetProvider] = typedModel;
    } else {
      delete appState.providerModelOverrides[targetProvider];
    }
    renderProvidersStatusCards();
  });

  refreshMetricsButton.addEventListener("click", () => {
    void loadProjectMetrics();
  });
  fetchBatchButton.addEventListener("click", () => {
    void handlePrimaryActionClick();
  });
  saveTranslationsButton.addEventListener("click", () => {
    void handleSaveApproved();
  });
  floatingSaveButton.addEventListener("click", () => {
    void handleSaveApproved();
  });
  testProvidersButton.addEventListener("click", () => {
    void fetchProvidersHealth(false);
  });

  filterProviderSelect.addEventListener("change", () => {
    void loadCycleTelemetry();
  });
  filterDateInput.addEventListener("change", () => {
    void loadCycleTelemetry();
  });
  filterProjectSelect.addEventListener("change", () => {
    void loadCycleTelemetry();
  });
  refreshTelemetryBtn.addEventListener("click", () => {
    void loadCycleTelemetry();
  });
  clearDateFilterBtn.addEventListener("click", () => {
    filterDateInput.value = "";
    void loadCycleTelemetry();
  });

  detailModeTotalBtn.addEventListener("click", () => {
    appState.selectedDetailPeriodMode = "total";
    if (appState.selectedDetailProviderId) {
      void openProviderDetailedStats(appState.selectedDetailProviderId);
    }
  });

  detailModeRangeBtn.addEventListener("click", () => {
    appState.selectedDetailPeriodMode = "range";
    updateDetailPeriodToggleUI();
    if (appState.selectedDetailProviderId) {
      void openProviderDetailedStats(appState.selectedDetailProviderId);
    }
  });

  detailApplyRangeBtn.addEventListener("click", () => {
    if (appState.selectedDetailProviderId) {
      void openProviderDetailedStats(appState.selectedDetailProviderId);
    }
  });

  closeLlmDetailBtn.addEventListener("click", () => {
    appState.selectedDetailProviderId = null;
    llmDetailPanel.classList.add("hidden");
    void loadCycleTelemetry();
  });

  closeCycleDetailBtn.addEventListener("click", () => {
    appState.selectedCycleDetailId = null;
    cycleDetailPanel.classList.add("hidden");
    void loadCycleTelemetry();
  });

  selectAllCheckbox.addEventListener("change", (event) => {
    const isChecked = (event.target as HTMLInputElement).checked;
    appState.currentBatchItems.forEach((item) => {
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
}

void initCrowdinApp();
