export interface SystemSettingsPayload {
  crowdinBaseUrl: string;
  crowdinToken: string;
  weblateBaseUrl: string;
  weblateToken: string;
  ollamaUrl: string;
  ollamaModel: string;
  geminiKey: string;
  geminiModel: string;
  openrouterKey: string;
  openrouterModel: string;
  mistralKey: string;
  mistralModel: string;
  deepseekKey: string;
  deepseekModel: string;
  longThreshold: number;
  slowWarningSec: number;
  defaultBatchLimit: number;
  targetLocaleLabel: string;
  systemPrompt: string;
}
