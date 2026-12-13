import { getEl, updateScrollNavigationButtons } from "../crowdin/domHelpers";
import {
  fetchAndTranslateWeblateBatch,
  handleWeblateComponentChange,
  handleWeblateProjectChange,
  loadWeblateComponentMetrics,
  loadWeblateProjects,
  renderWeblateUnitsList,
  saveApprovedWeblateUnits,
  testWeblateProviders,
} from "./batchPool";
import { weblateState } from "./state";

export async function initWeblateApp(): Promise<void> {
  const projectSelect = getEl<HTMLSelectElement>("weblateProjectSelect");
  const componentSelect = getEl<HTMLSelectElement>("weblateComponentSelect");
  const languageSelect = getEl<HTMLSelectElement>("weblateLanguageSelect");
  const refreshMetricsBtn = getEl<HTMLButtonElement>(
    "weblateRefreshMetricsBtn",
  );
  const fetchBatchBtn = getEl<HTMLButtonElement>("weblateFetchBatchBtn");
  const saveUnitsBtn = getEl<HTMLButtonElement>("weblateSaveUnitsBtn");
  const floatingSaveBtn = getEl<HTMLButtonElement>("weblateFloatingSaveBtn");
  const testProvidersBtn = getEl<HTMLButtonElement>("weblateTestProvidersBtn");
  const selectAllCheckbox = getEl<HTMLInputElement>("weblateSelectAllCheckbox");
  const goToTopButton = getEl<HTMLButtonElement>("goToTopButton");
  const goToDownButton = getEl<HTMLButtonElement>("goToDownButton");
  const unitsContainer = getEl<HTMLElement>("weblateUnitsContainer");

  window.addEventListener("scroll", updateScrollNavigationButtons, {
    passive: true,
  });
  goToTopButton.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
  goToDownButton.addEventListener("click", () => {
    unitsContainer.scrollIntoView({ behavior: "smooth", block: "end" });
  });

  projectSelect.addEventListener("change", () => {
    void handleWeblateProjectChange();
  });

  componentSelect.addEventListener("change", () => {
    handleWeblateComponentChange();
  });

  languageSelect.addEventListener("change", () => {
    void loadWeblateComponentMetrics();
  });

  refreshMetricsBtn.addEventListener("click", () => {
    void loadWeblateComponentMetrics();
  });

  fetchBatchBtn.addEventListener("click", () => {
    void fetchAndTranslateWeblateBatch();
  });

  saveUnitsBtn.addEventListener("click", () => {
    void saveApprovedWeblateUnits();
  });

  floatingSaveBtn.addEventListener("click", () => {
    void saveApprovedWeblateUnits();
  });

  testProvidersBtn.addEventListener("click", () => {
    void testWeblateProviders();
  });

  selectAllCheckbox.addEventListener("change", () => {
    const checked = selectAllCheckbox.checked;
    weblateState.units.forEach((unit) => {
      unit.approved = checked;
    });
    renderWeblateUnitsList();
  });

  await loadWeblateProjects();
  updateScrollNavigationButtons();
}

void initWeblateApp();
