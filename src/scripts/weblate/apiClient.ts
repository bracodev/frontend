import type {
  ProviderHealthOption,
  RemoteProjectsSearchResponse,
  RemoteWeblateComponent,
  WeblateComponentRecord,
  WeblateCycleRecord,
  WeblateHealthResponse,
  WeblateProjectRecord,
  WeblateStreamEvent,
  WeblateTelemetryResponse,
  WeblateUnitRecord,
} from "./types";

async function parseJsonResponse<T>(response: Response): Promise<T> {
  const rawText = await response.text();
  let parsed: Record<string, unknown> = {};
  if (rawText) {
    try {
      parsed = JSON.parse(rawText) as Record<string, unknown>;
    } catch {
      throw new Error(
        `Respuesta inválida del servidor (HTTP ${response.status})`,
      );
    }
  }

  if (!response.ok) {
    const errorMessage =
      typeof parsed.error === "string"
        ? parsed.error
        : `Error HTTP ${response.status}`;
    throw new Error(errorMessage);
  }

  return parsed as T;
}

export async function fetchWeblateHealth(): Promise<WeblateHealthResponse> {
  const response = await fetch("/api/weblate/health", { cache: "no-store" });
  return parseJsonResponse<WeblateHealthResponse>(response);
}

export async function fetchLlmProvidersHealth(): Promise<
  ProviderHealthOption[]
> {
  const response = await fetch("/api/providers/health", { cache: "no-store" });
  const data = await parseJsonResponse<{ providers?: ProviderHealthOption[] }>(
    response,
  );
  return Array.isArray(data.providers) ? data.providers : [];
}

export async function fetchSavedWeblateProjects(): Promise<
  WeblateProjectRecord[]
> {
  const response = await fetch("/api/weblate/projects", { cache: "no-store" });
  const data = await parseJsonResponse<{ projects?: WeblateProjectRecord[] }>(
    response,
  );
  return Array.isArray(data.projects) ? data.projects : [];
}

export async function searchRemoteProjectsApi(
  query: string,
  page = 1,
  pageSize = 10,
): Promise<RemoteProjectsSearchResponse> {
  const params = new URLSearchParams({
    q: query,
    page: String(page),
    pageSize: String(pageSize),
    _ts: String(Date.now()),
  });
  const response = await fetch(
    `/api/weblate/projects/search?${params.toString()}`,
    { cache: "no-store" },
  );
  const data =
    await parseJsonResponse<Partial<RemoteProjectsSearchResponse>>(response);
  const projects = Array.isArray(data.projects) ? data.projects : [];
  return {
    projects,
    pagination: data.pagination || {
      page,
      pageSize,
      totalItems: projects.length,
      totalPages: 1,
      hasPrev: false,
      hasNext: false,
    },
  };
}

export async function saveWeblateProjectApi(payload: {
  slug: string;
  name?: string;
  url?: string;
  aiContext?: string;
  batchSize?: number;
  concurrency?: number;
  delayMs?: number;
  languageCode?: string;
  instructions?: string;
  isEdit?: boolean;
}): Promise<{
  project: WeblateProjectRecord;
  components: WeblateComponentRecord[];
}> {
  const endpoint = payload.isEdit
    ? `/api/weblate/projects/${encodeURIComponent(payload.slug)}`
    : "/api/weblate/projects";
  const method = payload.isEdit ? "PUT" : "POST";

  const response = await fetch(endpoint, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  return parseJsonResponse<{
    project: WeblateProjectRecord;
    components: WeblateComponentRecord[];
  }>(response);
}

export async function deleteWeblateProjectApi(
  projectSlug: string,
): Promise<void> {
  const response = await fetch(
    `/api/weblate/projects/${encodeURIComponent(projectSlug)}`,
    { method: "DELETE" },
  );
  await parseJsonResponse<{ deleted: boolean }>(response);
}

export async function refreshWeblateProjectApi(projectSlug: string): Promise<{
  project: WeblateProjectRecord;
  components: WeblateComponentRecord[];
  newAvailableComponents: RemoteWeblateComponent[];
}> {
  const response = await fetch(
    `/api/weblate/projects/${encodeURIComponent(projectSlug)}/refresh`,
    { method: "POST" },
  );
  return parseJsonResponse<{
    project: WeblateProjectRecord;
    components: WeblateComponentRecord[];
    newAvailableComponents: RemoteWeblateComponent[];
  }>(response);
}

export async function fetchRemoteProjectComponentsApi(
  projectSlug: string,
  query = "",
): Promise<RemoteWeblateComponent[]> {
  const params = new URLSearchParams({ q: query, _ts: String(Date.now()) });
  const response = await fetch(
    `/api/weblate/projects/${encodeURIComponent(projectSlug)}/components/remote?${params.toString()}`,
    { cache: "no-store" },
  );
  const data = await parseJsonResponse<{
    components?: RemoteWeblateComponent[];
  }>(response);
  return Array.isArray(data.components) ? data.components : [];
}

export async function importWeblateComponentsApi(
  projectSlug: string,
  componentSlugs: string[],
  importAll = false,
): Promise<{
  importedCount: number;
  components: WeblateComponentRecord[];
}> {
  const response = await fetch(
    `/api/weblate/projects/${encodeURIComponent(projectSlug)}/components/import`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ componentSlugs, importAll }),
    },
  );
  return parseJsonResponse<{
    importedCount: number;
    components: WeblateComponentRecord[];
  }>(response);
}

export async function toggleWeblateComponentApi(
  projectSlug: string,
  componentSlug: string,
  isEnabled: boolean,
): Promise<WeblateComponentRecord> {
  const response = await fetch(
    `/api/weblate/projects/${encodeURIComponent(projectSlug)}/components/${encodeURIComponent(componentSlug)}/toggle`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isEnabled }),
    },
  );
  const data = await parseJsonResponse<{ component: WeblateComponentRecord }>(
    response,
  );
  return data.component;
}

export async function updateWeblateComponentApi(
  projectSlug: string,
  componentSlug: string,
  updates: {
    languageCode?: string;
    batchSize?: number | null;
    concurrency?: number | null;
    delayMs?: number | null;
  },
): Promise<WeblateComponentRecord> {
  const response = await fetch(
    `/api/weblate/projects/${encodeURIComponent(projectSlug)}/components/${encodeURIComponent(componentSlug)}`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updates),
    },
  );
  const data = await parseJsonResponse<{ component: WeblateComponentRecord }>(
    response,
  );
  return data.component;
}

export async function deleteWeblateComponentApi(
  projectSlug: string,
  componentSlug: string,
): Promise<void> {
  const response = await fetch(
    `/api/weblate/projects/${encodeURIComponent(projectSlug)}/components/${encodeURIComponent(componentSlug)}`,
    { method: "DELETE" },
  );
  await parseJsonResponse<{ deleted: boolean }>(response);
}

export async function refreshWeblateComponentApi(
  projectSlug: string,
  componentSlug: string,
): Promise<WeblateComponentRecord> {
  const response = await fetch(
    `/api/weblate/projects/${encodeURIComponent(projectSlug)}/components/${encodeURIComponent(componentSlug)}/refresh`,
    { method: "POST" },
  );
  const data = await parseJsonResponse<{ component: WeblateComponentRecord }>(
    response,
  );
  return data.component;
}

export async function streamComponentExecutionApi(
  params: {
    projectSlug: string;
    componentSlug: string;
    languageCode?: string;
    maxBatches?: number;
    preferredProvider?: string;
    preferredModel?: string;
    complexProvider?: string;
    complexModel?: string;
    clientDate: string;
  },
  onEvent: (event: WeblateStreamEvent) => void,
  signal?: AbortSignal,
): Promise<void> {
  const response = await fetch(
    `/api/weblate/projects/${encodeURIComponent(params.projectSlug)}/components/${encodeURIComponent(params.componentSlug)}/execute`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal,
      body: JSON.stringify({
        languageCode: params.languageCode,
        maxBatches: params.maxBatches ?? 0,
        preferredProvider: params.preferredProvider || "ollama",
        preferredModel: params.preferredModel || "",
        complexProvider: params.complexProvider || "gemini",
        complexModel: params.complexModel || "",
        clientDate: params.clientDate,
        stream: true,
      }),
    },
  );

  if (!response.ok || !response.body) {
    const fallbackError = await response.text();
    throw new Error(
      fallbackError || `Error iniciando ciclo (HTTP ${response.status})`,
    );
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let lineBuffer = "";

  while (true) {
    const { value, done } = await reader.read();
    if (done) {
      break;
    }
    lineBuffer += decoder.decode(value, { stream: true });
    const lines = lineBuffer.split("\n");
    lineBuffer = lines.pop() || "";

    for (const rawLine of lines) {
      const trimmed = rawLine.trim();
      if (!trimmed) {
        continue;
      }
      try {
        const parsedEvent = JSON.parse(trimmed) as WeblateStreamEvent;
        onEvent(parsedEvent);
      } catch {
        continue;
      }
    }
  }

  if (lineBuffer.trim()) {
    try {
      const lastEvent = JSON.parse(lineBuffer.trim()) as WeblateStreamEvent;
      onEvent(lastEvent);
    } catch {}
  }
}

export async function stopWeblateCycleApi(cycleId: number): Promise<void> {
  const response = await fetch(`/api/weblate/cycles/${cycleId}/stop`, {
    method: "POST",
  });
  await parseJsonResponse<{ stopped: boolean }>(response);
}

export async function fetchPendingUnitsBatchApi(params: {
  projectSlug: string;
  componentSlug: string;
  languageCode?: string;
  filterMode?: string;
  page?: number;
  pageSize?: number;
}): Promise<{
  count: number;
  items: Array<
    Omit<
      WeblateUnitRecord,
      | "reviewNote"
      | "usedProviderLabel"
      | "usedModel"
      | "durationMs"
      | "approved"
      | "isLocked"
      | "isTranslating"
      | "hasError"
      | "errorMessage"
    >
  >;
}> {
  const response = await fetch("/api/weblate/batches/fetch", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });

  return parseJsonResponse<{
    count: number;
    items: Array<
      Omit<
        WeblateUnitRecord,
        | "reviewNote"
        | "usedProviderLabel"
        | "usedModel"
        | "durationMs"
        | "approved"
        | "isLocked"
        | "isTranslating"
        | "hasError"
        | "errorMessage"
      >
    >;
  }>(response);
}

export async function translateWorkbenchUnitsApi(payload: {
  projectSlug: string;
  componentSlug: string;
  languageCode: string;
  units: Array<{
    unitId: number;
    sourceForms: string[];
    sourceText: string;
    context: string;
    note: string;
    flags: string;
    reviewNote: string;
    previousTranslation: string;
  }>;
  preferredProvider: string;
  complexProvider: string;
  complexModel: string;
  providerModelOverrides: Record<string, string>;
}): Promise<{
  cycleId: number;
  stringsTranslated: number;
  stringsFailed: number;
  results: Array<{
    unitId: number;
    ok: boolean;
    translatedText?: string;
    targetForms?: string[];
    reviewNote?: string;
    usedProviderLabel?: string;
    usedModel?: string;
    durationMs?: number;
    error?: string;
  }>;
}> {
  const response = await fetch("/api/weblate/translate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  return parseJsonResponse<{
    cycleId: number;
    stringsTranslated: number;
    stringsFailed: number;
    results: Array<{
      unitId: number;
      ok: boolean;
      translatedText?: string;
      targetForms?: string[];
      reviewNote?: string;
      usedProviderLabel?: string;
      usedModel?: string;
      durationMs?: number;
      error?: string;
    }>;
  }>(response);
}

export async function saveApprovedUnitsApi(payload: {
  projectSlug: string;
  componentSlug: string;
  translations: Array<{
    unitId: number;
    translatedText: string;
    targetForms?: string[];
    isPlural: boolean;
    state: number;
  }>;
}): Promise<{
  savedCount: number;
  savedIds: number[];
  failedItems: Array<{ unitId: number; reason: string }>;
}> {
  const response = await fetch("/api/weblate/translations/save", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  return parseJsonResponse<{
    savedCount: number;
    savedIds: number[];
    failedItems: Array<{ unitId: number; reason: string }>;
  }>(response);
}

export async function fetchWeblateCyclesTelemetryApi(params: {
  projectSlug: string;
  cycleDate?: string;
  page?: number;
  pageSize?: number;
}): Promise<WeblateTelemetryResponse> {
  const searchParams = new URLSearchParams({
    projectSlug: params.projectSlug,
    cycleDate: params.cycleDate || "",
    page: String(params.page || 1),
    pageSize: String(params.pageSize || 15),
    _ts: String(Date.now()),
  });
  const response = await fetch(
    `/api/weblate/cycles?${searchParams.toString()}`,
    { cache: "no-store" },
  );
  return parseJsonResponse<WeblateTelemetryResponse>(response);
}

export async function fetchWeblateCycleDetailApi(
  cycleId: number,
): Promise<WeblateCycleRecord> {
  const response = await fetch(
    `/api/weblate/cycles/${cycleId}?_ts=${Date.now()}`,
    { cache: "no-store" },
  );
  const data = await parseJsonResponse<{ cycle: WeblateCycleRecord }>(response);
  return data.cycle;
}
