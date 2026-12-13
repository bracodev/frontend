import type { AppState, PoolSettingsMap, ProviderDefinition } from "./types";

export const providerDefinitions: ProviderDefinition[] = [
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

export function loadSavedPoolSettings(): PoolSettingsMap {
  const defaults: PoolSettingsMap = {};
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
    const parsed = JSON.parse(raw) as Record<
      string,
      { enabled?: unknown; jobs?: unknown }
    >;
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

export function savePoolSettingsToStorage(settings: PoolSettingsMap): void {
  try {
    localStorage.setItem(poolSettingsStorageKey, JSON.stringify(settings));
  } catch {}
}

export const appState: AppState = {
  poolProviderSettings: loadSavedPoolSettings(),
  availableProjects: [],
  currentBatchItems: [],
  cachedProvidersHealth: [],
  providerModelOverrides: {},
  activeWorkerList: [],
  hasStartedTranslationSession: false,
  isTranslatingBatch: false,
  isBatchPaused: false,
  activeCycleId: null,
  activeBatchProjectId: null,
  activeBatchProjectName: "",
  activeBatchTargetLanguageId: "",
  primaryButtonMode: "fetch",
  selectedDetailProviderId: null,
  selectedDetailPeriodMode: "total",
  selectedCycleDetailId: null,
};
