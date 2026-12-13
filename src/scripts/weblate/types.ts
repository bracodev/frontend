import type { ProviderHealthInfo, TokenUsage } from "../crowdin/types";

export interface WeblateProject {
  slug: string;
  name: string;
  sourceLanguageCode: string;
}

export interface WeblateComponent {
  slug: string;
  name: string;
  projectSlug: string;
  targetLanguages: string[];
}

export interface WeblateUnitItem {
  unitId: number;
  contextKey: string;
  sourceText: string;
  note: string;
  location: string;
  isPlural: boolean;
  isFuzzy: boolean;
  translatedText: string;
  reviewNote: string;
  usedProviderLabel: string;
  usedModel: string;
  durationMs: number;
  tokenUsage: TokenUsage | null;
  approved: boolean;
  isLocked: boolean;
  isCurrentlyTranslating: boolean;
  manualOverride: boolean;
  hasError: boolean;
}

export interface WeblateAppState {
  projects: WeblateProject[];
  components: WeblateComponent[];
  units: WeblateUnitItem[];
  providersHealth: ProviderHealthInfo[];
  activeCycleId: number | null;
  isTranslating: boolean;
  isPaused: boolean;
}
