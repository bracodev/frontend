const apiBaseUrl = (
  import.meta.env.PUBLIC_API_BASE_URL || "http://localhost:3000"
).replace(/\/$/, "");

export interface TranslationPayload {
  sourceJson: Record<string, unknown>;
  targetLanguages: string[];
  sourceLanguage?: string;
  contextNotes?: string;
  model?: string;
}

export interface TranslationResultItem {
  language: string;
  translatedJson: Record<string, unknown>;
  durationMs: number;
  promptTokens: number;
  completionTokens: number;
  cached?: boolean;
}

export interface TranslationResponse {
  results: TranslationResultItem[];
  summary?: {
    totalLanguages: number;
    totalDurationMs: number;
  };
}

export interface TelemetryMetricsResponse {
  totalRequests: number;
  totalKeysTranslated: number;
  totalPromptTokens: number;
  totalCompletionTokens: number;
  averageLatencyMs: number;
  recentLogs: Array<{
    id: number;
    targetLanguage: string;
    keyCount: number;
    durationMs: number;
    status: string;
    createdAt: string;
  }>;
}

export async function checkBackendHealth(): Promise<boolean> {
  try {
    const response = await fetch(`${apiBaseUrl}/api/health`);
    return response.ok;
  } catch {
    return false;
  }
}

export async function requestTranslation(
  payload: TranslationPayload,
): Promise<TranslationResponse> {
  const response = await fetch(`${apiBaseUrl}/api/translate`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.error || data.message || "Error al procesar la traducción",
    );
  }

  return data as TranslationResponse;
}

export async function fetchTelemetryMetrics(): Promise<TelemetryMetricsResponse> {
  const response = await fetch(`${apiBaseUrl}/api/metrics`);
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || "No se pudieron obtener las métricas");
  }

  return data as TelemetryMetricsResponse;
}
