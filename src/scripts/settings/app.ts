import { getEl, showNotification } from "../crowdin/domHelpers";
import type { SystemSettingsPayload } from "./types";

const settingsStorageKey = "ai_localizer_system_settings_v1";

const defaultSettings: SystemSettingsPayload = {
  crowdinBaseUrl: "https://api.crowdin.com/api/v2",
  crowdinToken: "",
  weblateBaseUrl: "https://hosted.weblate.org/api",
  weblateToken: "",
  ollamaUrl: "http://localhost:11434",
  ollamaModel: "bracodev/bdev-weblate-i18n-es:latest",
  geminiKey: "",
  geminiModel: "gemini-2.5-flash",
  openrouterKey: "",
  openrouterModel: "qwen/qwen-2.5-72b-instruct:free",
  mistralKey: "",
  mistralModel: "mistral-small-latest",
  deepseekKey: "",
  deepseekModel: "deepseek-chat",
  longThreshold: 160,
  slowWarningSec: 15,
  defaultBatchLimit: 10,
  targetLocaleLabel: "Español neutro técnico (es-ES / es-419)",
  systemPrompt:
    "Traduce al español técnico neutro preservando intactos los placeholders ({0}, %s, {{var}}), etiquetas HTML, rutas, comandos y separadores plurales.",
};

function applySettingsToForm(settings: SystemSettingsPayload): void {
  getEl<HTMLInputElement>("settingCrowdinBaseUrl").value =
    settings.crowdinBaseUrl;
  getEl<HTMLInputElement>("settingCrowdinToken").value = settings.crowdinToken;
  getEl<HTMLInputElement>("settingWeblateBaseUrl").value =
    settings.weblateBaseUrl;
  getEl<HTMLInputElement>("settingWeblateToken").value = settings.weblateToken;
  getEl<HTMLInputElement>("settingOllamaUrl").value = settings.ollamaUrl;
  getEl<HTMLInputElement>("settingOllamaModel").value = settings.ollamaModel;
  getEl<HTMLInputElement>("settingGeminiKey").value = settings.geminiKey;
  getEl<HTMLInputElement>("settingGeminiModel").value = settings.geminiModel;
  getEl<HTMLInputElement>("settingOpenrouterKey").value =
    settings.openrouterKey;
  getEl<HTMLInputElement>("settingOpenrouterModel").value =
    settings.openrouterModel;
  getEl<HTMLInputElement>("settingMistralKey").value = settings.mistralKey;
  getEl<HTMLInputElement>("settingMistralModel").value = settings.mistralModel;
  getEl<HTMLInputElement>("settingDeepseekKey").value = settings.deepseekKey;
  getEl<HTMLInputElement>("settingDeepseekModel").value =
    settings.deepseekModel;
  getEl<HTMLInputElement>("settingLongThreshold").value = String(
    settings.longThreshold,
  );
  getEl<HTMLInputElement>("settingSlowWarningSec").value = String(
    settings.slowWarningSec,
  );
  getEl<HTMLInputElement>("settingDefaultBatchLimit").value = String(
    settings.defaultBatchLimit,
  );
  getEl<HTMLInputElement>("settingTargetLocaleLabel").value =
    settings.targetLocaleLabel;
  getEl<HTMLTextAreaElement>("settingSystemPrompt").value =
    settings.systemPrompt;
}

function collectSettingsFromForm(): SystemSettingsPayload {
  return {
    crowdinBaseUrl: getEl<HTMLInputElement>(
      "settingCrowdinBaseUrl",
    ).value.trim(),
    crowdinToken: getEl<HTMLInputElement>("settingCrowdinToken").value.trim(),
    weblateBaseUrl: getEl<HTMLInputElement>(
      "settingWeblateBaseUrl",
    ).value.trim(),
    weblateToken: getEl<HTMLInputElement>("settingWeblateToken").value.trim(),
    ollamaUrl: getEl<HTMLInputElement>("settingOllamaUrl").value.trim(),
    ollamaModel: getEl<HTMLInputElement>("settingOllamaModel").value.trim(),
    geminiKey: getEl<HTMLInputElement>("settingGeminiKey").value.trim(),
    geminiModel: getEl<HTMLInputElement>("settingGeminiModel").value.trim(),
    openrouterKey: getEl<HTMLInputElement>("settingOpenrouterKey").value.trim(),
    openrouterModel: getEl<HTMLInputElement>(
      "settingOpenrouterModel",
    ).value.trim(),
    mistralKey: getEl<HTMLInputElement>("settingMistralKey").value.trim(),
    mistralModel: getEl<HTMLInputElement>("settingMistralModel").value.trim(),
    deepseekKey: getEl<HTMLInputElement>("settingDeepseekKey").value.trim(),
    deepseekModel: getEl<HTMLInputElement>("settingDeepseekModel").value.trim(),
    longThreshold:
      Number(getEl<HTMLInputElement>("settingLongThreshold").value) || 160,
    slowWarningSec:
      Number(getEl<HTMLInputElement>("settingSlowWarningSec").value) || 15,
    defaultBatchLimit:
      Number(getEl<HTMLInputElement>("settingDefaultBatchLimit").value) || 10,
    targetLocaleLabel: getEl<HTMLInputElement>(
      "settingTargetLocaleLabel",
    ).value.trim(),
    systemPrompt: getEl<HTMLTextAreaElement>(
      "settingSystemPrompt",
    ).value.trim(),
  };
}

async function loadSystemSettings(): Promise<void> {
  let merged: SystemSettingsPayload = { ...defaultSettings };

  try {
    const rawLocal = localStorage.getItem(settingsStorageKey);
    if (rawLocal) {
      merged = {
        ...merged,
        ...(JSON.parse(rawLocal) as Partial<SystemSettingsPayload>),
      };
    }
  } catch {}

  try {
    const response = await fetch("/api/settings");
    if (response.ok) {
      const serverData = (await response.json()) as {
        settings?: Partial<SystemSettingsPayload>;
      };
      if (serverData.settings) {
        merged = { ...merged, ...serverData.settings };
      }
    }
  } catch {}

  applySettingsToForm(merged);
}

async function handleSaveSystemSettings(): Promise<void> {
  const saveBtn = getEl<HTMLButtonElement>("settingsSaveAllBtn");
  const payload = collectSettingsFromForm();

  saveBtn.disabled = true;

  try {
    localStorage.setItem(settingsStorageKey, JSON.stringify(payload));

    const response = await fetch("/api/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ settings: payload }),
    });

    if (response.ok) {
      showNotification(
        "Ajustes guardados",
        "La configuración se sincronizó con el servidor y el almacenamiento local.",
        "success",
      );
    } else {
      showNotification(
        "Guardado localmente",
        "Los ajustes se guardaron en el navegador; el endpoint /api/settings aún no responde.",
        "warning",
      );
    }
  } catch {
    showNotification(
      "Guardado localmente",
      "Los ajustes se almacenaron localmente en el navegador.",
      "warning",
    );
  } finally {
    saveBtn.disabled = false;
  }
}

export async function initSettingsApp(): Promise<void> {
  const saveBtn = getEl<HTMLButtonElement>("settingsSaveAllBtn");
  const resetBtn = getEl<HTMLButtonElement>("settingsResetDefaultsBtn");

  saveBtn.addEventListener("click", () => {
    void handleSaveSystemSettings();
  });

  resetBtn.addEventListener("click", () => {
    applySettingsToForm(defaultSettings);
    showNotification(
      "Valores restaurados",
      "Se cargaron los valores predeterminados en el formulario. Haz clic en Guardar ajustes para aplicarlos.",
      "warning",
    );
  });

  await loadSystemSettings();
}

void initSettingsApp();
