export type ProviderId =
  | "ollama"
  | "gemini"
  | "mistral"
  | "openrouter"
  | "deepseek";

export type StatusTone = "idle" | "loading" | "error";

export type NotificationVariant = "success" | "warning" | "error";

export type PrimaryButtonMode =
  | "fetch"
  | "fetching"
  | "translating"
  | "pausing"
  | "paused";

export type DetailPeriodMode = "total" | "range";

export interface ProviderDefinition {
  id: ProviderId;
  label: string;
  defaultEnabled: boolean;
  defaultJobs: number;
}

export interface PoolProviderSetting {
  enabled: boolean;
  jobs: number;
}

export type PoolSettingsMap = Record<string, PoolProviderSetting>;

export interface ProviderHealthInfo {
  id: string;
  label: string;
  available: boolean;
  model: string;
  detail: string;
  availableModels?: string[];
}

export interface CrowdinProject {
  id: number;
  name: string;
  sourceLanguageId: string;
  targetLanguageIds: string[];
}

export interface TokenUsage {
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
}

export interface BatchItem {
  stringId: number;
  identifier: string;
  sourceText: string;
  context: string;
  isPlural: boolean;
  translatedText: string;
  reviewNote: string;
  usedProviderLabel: string;
  usedModel: string;
  activeProviderLabel: string;
  durationMs: number;
  tokenUsage: TokenUsage | null;
  fallbackTriggered: boolean;
  prioritizedForComplex: boolean;
  approved: boolean;
  isLocked: boolean;
  isCurrentlyTranslating: boolean;
  manualOverride: boolean;
  hasError: boolean;
  abortController: AbortController | null;
  timerIntervalId: number | null;
  elapsedSeconds: number;
}

export interface ActiveWorker {
  instanceId: string;
  providerId: string;
  label: string;
  disabledInRun: boolean;
}

export interface TranslationApiResponse {
  translatedText: string;
  reviewNote: string;
  usedProviderLabel: string;
  usedModel?: string;
  durationMs?: number;
  tokenUsage?: TokenUsage | null;
  fallbackTriggered?: boolean;
  prioritizedForComplex?: boolean;
  error?: string;
}

export interface AppState {
  poolProviderSettings: PoolSettingsMap;
  availableProjects: CrowdinProject[];
  currentBatchItems: BatchItem[];
  cachedProvidersHealth: ProviderHealthInfo[];
  providerModelOverrides: Record<string, string>;
  activeWorkerList: ActiveWorker[];
  hasStartedTranslationSession: boolean;
  isTranslatingBatch: boolean;
  isBatchPaused: boolean;
  activeCycleId: number | null;
  activeBatchProjectId: number | null;
  activeBatchProjectName: string;
  activeBatchTargetLanguageId: string;
  primaryButtonMode: PrimaryButtonMode;
  selectedDetailProviderId: string | null;
  selectedDetailPeriodMode: DetailPeriodMode;
  selectedCycleDetailId: number | null;
}
