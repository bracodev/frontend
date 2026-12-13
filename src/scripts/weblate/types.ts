export interface WeblateHealthResponse {
  available: boolean;
  connected: boolean;
  latencyMs?: number;
  projectsCount?: number;
  detail?: string;
}

export interface ProviderHealthOption {
  id: string;
  label: string;
  model: string;
  available: boolean;
  detail: string;
  availableModels?: string[];
}

export interface WeblateComponentRecord {
  id?: number;
  project_slug: string;
  slug: string;
  name: string;
  language_code: string;
  batch_size?: number | null;
  concurrency?: number | null;
  delay_ms?: number | null;
  effective_batch_size?: number;
  effective_concurrency?: number;
  effective_delay_ms?: number;
  is_enabled: number;
  last_weblate_commit?: string | null;
  translated_percent: number;
  total_strings: number;
  total_words: number;
  total_chars: number;
  translated_strings: number;
  translated_words: number;
  translated_chars: number;
  unfinished_strings: number;
  unfinished_words: number;
  unfinished_chars: number;
  untranslated_strings: number;
  untranslated_words: number;
  untranslated_chars: number;
  suggestions_strings: number;
  suggestions_words: number;
  suggestions_chars: number;
  unfinished_no_suggestions_strings: number;
  unfinished_no_suggestions_words: number;
  unfinished_no_suggestions_chars: number;
}

export interface WeblateProjectRecord {
  slug: string;
  name: string;
  url?: string | null;
  ai_context?: string | null;
  batch_size: number;
  concurrency: number;
  delay_ms: number;
  website?: string | null;
  instructions?: string | null;
  source_repository?: string | null;
  language_code: string;
  case_sensitive: number;
  plural_type?: string | null;
  plurals_examples?: string | null;
  plural_formula?: string | null;
  hosted_words: number;
  hosted_strings: number;
  translated_percent: number;
  collaborators_count: number;
  components: WeblateComponentRecord[];
}

export interface RemoteWeblateProject {
  slug: string;
  name: string;
  webUrl: string;
  sourceLanguage: string;
  spanishLanguageCode: string;
  spanishTotalStrings: number;
  spanishTranslatedStrings: number;
  spanishPendingStrings: number;
  spanishTranslatedPercent: number;
}

export interface RemoteProjectsSearchResponse {
  projects: RemoteWeblateProject[];
  pagination: {
    page: number;
    pageSize: number;
    totalItems: number;
    totalPages: number;
    hasPrev: boolean;
    hasNext: boolean;
  };
}

export interface RemoteWeblateComponent {
  slug: string;
  name: string;
  languageCode: string;
  hasTargetLanguage: boolean;
  totalStrings: number;
  translatedStrings: number;
  unfinishedStrings: number;
  untranslatedStrings: number;
  totalWords: number;
  translatedWords: number;
  unfinishedWords: number;
  totalChars: number;
  translatedChars: number;
  unfinishedChars: number;
  translatedPercent: number;
  isActive: boolean;
  isImported: boolean;
}

export interface WeblateUnitRecord {
  unitId: number;
  context: string;
  note: string;
  flags: string;
  state: number;
  fuzzy: boolean;
  translated: boolean;
  hasSuggestion: boolean;
  isPlural: boolean;
  sourceForms: string[];
  targetForms: string[];
  sourceText: string;
  translatedText: string;
  reviewNote: string;
  usedProviderLabel: string;
  usedModel: string;
  durationMs: number;
  approved: boolean;
  isLocked: boolean;
  isTranslating: boolean;
  hasError: boolean;
  errorMessage: string;
}

export interface WeblateCycleLogEntry {
  timestamp: string;
  level: "info" | "warning" | "error" | "success";
  message: string;
}

export interface WeblateCycleRecord {
  id: number;
  project_slug: string;
  component_slug: string;
  language_code: string;
  cycle_date: string;
  llm_provider: string;
  llm_model: string;
  batches_total: number;
  batches_completed: number;
  strings_translated: number;
  strings_failed: number;
  characters_count: number;
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
  duration_ms: number;
  status: "running" | "completed" | "stopped" | "failed";
  error_message?: string | null;
  logs?: WeblateCycleLogEntry[];
  created_at: string;
}

export interface WeblateTelemetryResponse {
  summary: {
    totalCycles: number;
    totalStringsTranslated: number;
    totalStringsFailed: number;
    totalTokens: number;
    totalDurationMs: number;
  };
  cycles: WeblateCycleRecord[];
  pagination: {
    page: number;
    pageSize: number;
    totalItems: number;
    totalPages: number;
  };
}

export interface WeblateStreamEvent {
  type: "started" | "batch" | "completed" | "stopped" | "error" | "done";
  cycleId?: number;
  projectSlug?: string;
  componentSlug?: string;
  languageCode?: string;
  batchesCompleted?: number;
  batchesTotal?: number;
  stringsTranslated?: number;
  stringsFailed?: number;
  durationMs?: number;
  llmProvider?: string;
  llmModel?: string;
  error?: string;
  log?: WeblateCycleLogEntry;
  cycle?: WeblateCycleRecord;
}

export type ActiveWorkspaceTab = "components" | "workbench" | "history";

export interface WeblateWorkspaceState {
  health: WeblateHealthResponse | null;
  providers: ProviderHealthOption[];
  preferredProvider: string;
  preferredModel: string;
  complexProvider: string;
  complexModel: string;
  projects: WeblateProjectRecord[];
  activeProjectSlug: string | null;
  activeTab: ActiveWorkspaceTab;
  componentFilterQuery: string;
  workbenchComponentSlug: string;
  workbenchUnits: WeblateUnitRecord[];
  failedUnitIndices: number[];
  currentFailedCursor: number;
  isTranslatingWorkbench: boolean;
  historyPage: number;
  historyPageSize: number;
  historyTotalPages: number;
  historyDateFilter: string;
  activeExecutionCycleId: number | null;
  executionAbortController: AbortController | null;
  executionLogs: WeblateCycleLogEntry[];
}
