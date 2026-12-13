import {
  checkBackendHealth,
  fetchTelemetryMetrics,
  requestTranslation,
  type TranslationResultItem,
} from "./apiClient";
import { downloadJsonBlob, readJsonFile, showToastMessage } from "./domHelpers";

interface AppState {
  selectedLanguages: Set<string>;
  resultsByLanguage: Map<string, TranslationResultItem>;
  activeLanguageTab: string | null;
  isTranslating: boolean;
}

const appState: AppState = {
  selectedLanguages: new Set(["es", "fr", "de"]),
  resultsByLanguage: new Map(),
  activeLanguageTab: null,
  isTranslating: false,
};

function updateBackendStatusBadge(isOnline: boolean): void {
  const indicator = document.getElementById("backendStatusDot");
  const label = document.getElementById("backendStatusLabel");
  if (!indicator || !label) return;

  if (isOnline) {
    indicator.className =
      "h-2.5 w-2.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]";
    label.textContent = "API Conectada";
  } else {
    indicator.className =
      "h-2.5 w-2.5 rounded-full bg-rose-500 shadow-[0_0_8px_#f43f5e]";
    label.textContent = "API Desconectada";
  }
}

function renderResultTabs(): void {
  const tabsContainer = document.getElementById("resultLanguageTabs");
  const outputCode = document.getElementById("translationOutputCode");
  const metaLabel = document.getElementById("translationMetaInfo");
  if (!tabsContainer || !outputCode) return;

  tabsContainer.innerHTML = "";

  if (appState.resultsByLanguage.size === 0) {
    outputCode.textContent = "// Los resultados traducidos aparecerán aquí";
    if (metaLabel) metaLabel.textContent = "";
    return;
  }

  for (const [language] of appState.resultsByLanguage) {
    const button = document.createElement("button");
    const isActive = appState.activeLanguageTab === language;
    button.type = "button";
    button.textContent = language.toUpperCase();
    button.className = isActive
      ? "rounded-md bg-sky-500/20 border border-sky-400/50 px-3 py-1 text-xs font-semibold text-sky-300"
      : "rounded-md bg-slate-800/80 border border-slate-700 px-3 py-1 text-xs font-medium text-slate-400 hover:text-slate-200";

    button.addEventListener("click", () => {
      appState.activeLanguageTab = language;
      renderResultTabs();
    });

    tabsContainer.appendChild(button);
  }

  const activeKey =
    appState.activeLanguageTab ||
    Array.from(appState.resultsByLanguage.keys())[0];
  appState.activeLanguageTab = activeKey;
  const activeResult = appState.resultsByLanguage.get(activeKey);

  if (activeResult) {
    outputCode.textContent = JSON.stringify(
      activeResult.translatedJson,
      null,
      2,
    );
    if (metaLabel) {
      metaLabel.textContent = `${activeResult.durationMs} ms · ${activeResult.promptTokens + activeResult.completionTokens} tokens`;
    }
  }
}

async function handleTranslateSubmit(): Promise<void> {
  if (appState.isTranslating) return;

  const editor = document.getElementById(
    "sourceJsonInput",
  ) as HTMLTextAreaElement | null;
  const contextInput = document.getElementById(
    "contextNotesInput",
  ) as HTMLInputElement | null;
  const submitButton = document.getElementById(
    "translateActionButton",
  ) as HTMLButtonElement | null;

  if (!editor) return;

  let parsedSource: Record<string, unknown>;
  try {
    parsedSource = JSON.parse(editor.value);
    if (
      typeof parsedSource !== "object" ||
      parsedSource === null ||
      Array.isArray(parsedSource)
    ) {
      throw new Error("El JSON raíz debe ser un objeto clave-valor");
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "JSON inválido";
    showToastMessage(`Error de sintaxis JSON: ${message}`, "error");
    return;
  }

  if (appState.selectedLanguages.size === 0) {
    showToastMessage("Selecciona al menos un idioma de destino", "error");
    return;
  }

  appState.isTranslating = true;
  if (submitButton) {
    submitButton.disabled = true;
    submitButton.textContent = "Traduciendo...";
  }

  try {
    const response = await requestTranslation({
      sourceJson: parsedSource,
      targetLanguages: Array.from(appState.selectedLanguages),
      contextNotes: contextInput?.value.trim() || undefined,
    });

    appState.resultsByLanguage.clear();
    for (const item of response.results) {
      appState.resultsByLanguage.set(item.language, item);
    }

    appState.activeLanguageTab = response.results[0]?.language ?? null;
    renderResultTabs();
    showToastMessage(
      `Traducción completada (${response.results.length} idiomas)`,
      "success",
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Fallo en la traducción";
    showToastMessage(message, "error");
  } finally {
    appState.isTranslating = false;
    if (submitButton) {
      submitButton.disabled = false;
      submitButton.textContent = "Traducir JSON";
    }
  }
}

function bindLanguageCheckboxes(): void {
  const checkboxes = document.querySelectorAll<HTMLInputElement>(
    "input[data-target-lang]",
  );
  checkboxes.forEach((checkbox) => {
    const langCode = checkbox.dataset.targetLang;
    if (!langCode) return;

    checkbox.checked = appState.selectedLanguages.has(langCode);

    checkbox.addEventListener("change", () => {
      if (checkbox.checked) {
        appState.selectedLanguages.add(langCode);
      } else {
        appState.selectedLanguages.delete(langCode);
      }
    });
  });
}

function bindFileDropzone(): void {
  const dropzone = document.getElementById("jsonDropzone");
  const fileInput = document.getElementById(
    "jsonFileInput",
  ) as HTMLInputElement | null;
  const editor = document.getElementById(
    "sourceJsonInput",
  ) as HTMLTextAreaElement | null;

  if (!dropzone || !fileInput || !editor) return;

  const loadFileIntoEditor = async (file: File) => {
    try {
      const rawContent = await readJsonFile(file);
      const formatted = JSON.stringify(JSON.parse(rawContent), null, 2);
      editor.value = formatted;
      showToastMessage(`Archivo cargado: ${file.name}`, "success");
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Archivo inválido";
      showToastMessage(message, "error");
    }
  };

  fileInput.addEventListener("change", () => {
    const file = fileInput.files?.[0];
    if (file) void loadFileIntoEditor(file);
  });

  dropzone.addEventListener("dragover", (event) => {
    event.preventDefault();
    dropzone.classList.add("dropzone-active");
  });

  dropzone.addEventListener("dragleave", () => {
    dropzone.classList.remove("dropzone-active");
  });

  dropzone.addEventListener("drop", (event) => {
    event.preventDefault();
    dropzone.classList.remove("dropzone-active");
    const file = event.dataTransfer?.files?.[0];
    if (file) void loadFileIntoEditor(file);
  });
}

function bindOutputActions(): void {
  const copyButton = document.getElementById("copyOutputButton");
  const downloadCurrentButton = document.getElementById(
    "downloadCurrentJsonButton",
  );
  const downloadAllButton = document.getElementById("downloadAllJsonButton");
  const formatButton = document.getElementById("formatSourceJsonButton");
  const editor = document.getElementById(
    "sourceJsonInput",
  ) as HTMLTextAreaElement | null;

  formatButton?.addEventListener("click", () => {
    if (!editor) return;
    try {
      editor.value = JSON.stringify(JSON.parse(editor.value), null, 2);
    } catch {
      showToastMessage("No se puede formatear: JSON inválido", "error");
    }
  });

  copyButton?.addEventListener("click", async () => {
    if (!appState.activeLanguageTab) return;
    const item = appState.resultsByLanguage.get(appState.activeLanguageTab);
    if (!item) return;

    await navigator.clipboard.writeText(
      JSON.stringify(item.translatedJson, null, 2),
    );
    showToastMessage(
      `JSON (${item.language}) copiado al portapapeles`,
      "success",
    );
  });

  downloadCurrentButton?.addEventListener("click", () => {
    if (!appState.activeLanguageTab) return;
    const item = appState.resultsByLanguage.get(appState.activeLanguageTab);
    if (!item) return;

    downloadJsonBlob(`${item.language}.json`, item.translatedJson);
  });

  downloadAllButton?.addEventListener("click", () => {
    if (appState.resultsByLanguage.size === 0) return;
    for (const [lang, item] of appState.resultsByLanguage) {
      downloadJsonBlob(`${lang}.json`, item.translatedJson);
    }
  });
}

async function bindMetricsModal(): Promise<void> {
  const openButton = document.getElementById("openMetricsButton");
  const closeButton = document.getElementById("closeMetricsButton");
  const modal = document.getElementById("metricsModal");
  const contentContainer = document.getElementById("metricsContent");

  if (!openButton || !closeButton || !modal || !contentContainer) return;

  openButton.addEventListener("click", async () => {
    modal.classList.remove("hidden");
    modal.classList.add("flex");
    contentContainer.innerHTML =
      '<p class="text-sm text-slate-400">Cargando telemetría SQLite...</p>';

    try {
      const metrics = await fetchTelemetryMetrics();
      contentContainer.innerHTML = `
        <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div class="rounded-lg border border-slate-800 bg-slate-950/60 p-3">
            <p class="text-xs text-slate-400">Peticiones</p>
            <p class="mt-1 text-xl font-semibold text-white">${metrics.totalRequests}</p>
          </div>
          <div class="rounded-lg border border-slate-800 bg-slate-950/60 p-3">
            <p class="text-xs text-slate-400">Claves traducidas</p>
            <p class="mt-1 text-xl font-semibold text-sky-400">${metrics.totalKeysTranslated}</p>
          </div>
          <div class="rounded-lg border border-slate-800 bg-slate-950/60 p-3">
            <p class="text-xs text-slate-400">Tokens totales</p>
            <p class="mt-1 text-xl font-semibold text-emerald-400">${metrics.totalPromptTokens + metrics.totalCompletionTokens}</p>
          </div>
          <div class="rounded-lg border border-slate-800 bg-slate-950/60 p-3">
            <p class="text-xs text-slate-400">Latencia media</p>
            <p class="mt-1 text-xl font-semibold text-amber-400">${Math.round(metrics.averageLatencyMs)} ms</p>
          </div>
        </div>
      `;
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Error cargando métricas";
      contentContainer.innerHTML = `<p class="text-sm text-rose-400">${message}</p>`;
    }
  });

  closeButton.addEventListener("click", () => {
    modal.classList.add("hidden");
    modal.classList.remove("flex");
  });
}

export async function initTranslatorApp(): Promise<void> {
  bindLanguageCheckboxes();
  bindFileDropzone();
  bindOutputActions();
  await bindMetricsModal();

  const translateButton = document.getElementById("translateActionButton");
  translateButton?.addEventListener("click", () => {
    void handleTranslateSubmit();
  });

  const isHealthy = await checkBackendHealth();
  updateBackendStatusBadge(isHealthy);
}
