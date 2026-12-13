import {
  escapeHtml,
  formatDurationMs,
  getEl,
  getLocalDateString,
  showNotification,
  updateScrollNavigationButtons,
} from "../crowdin/domHelpers";
import type { ProviderHealthInfo } from "../crowdin/types";

interface TelemetryCycleRow {
  cycle_id: number;
  cycle_date: string;
  project_name: string;
  target_language_id: string;
  providers_summary: string;
  models_count: number;
  translations_count: number;
  characters_count?: number;
  total_tokens: number;
  duration_ms?: number;
}

interface TelemetrySummary {
  totalCycles?: number;
  totalTranslations?: number;
  totalCharacters?: number;
  totalPromptTokens?: number;
  totalCompletionTokens?: number;
  totalTokens?: number;
  totalDurationMs?: number;
}

interface CyclesApiResponse {
  executedProviders?: Array<{
    provider_id: string;
    provider_label: string;
  }>;
  summary?: TelemetrySummary;
  cycles?: TelemetryCycleRow[];
}

function setDashboardStatus(
  message: string,
  tone: "idle" | "loading" | "error",
): void {
  const badge = getEl<HTMLDivElement>("dashboardStatusBadge");
  const dotColors: Record<typeof tone, string> = {
    idle: "bg-emerald-400",
    loading: "bg-amber-400 animate-pulse",
    error: "bg-rose-500",
  };
  badge.innerHTML = `<span class="w-2 h-2 rounded-full ${dotColors[tone]}"></span><span>${escapeHtml(message)}</span>`;
}

async function loadProvidersOverview(): Promise<void> {
  const grid = getEl<HTMLDivElement>("dashProvidersGrid");
  const activeMetric = getEl<HTMLParagraphElement>("dashActiveProvidersMetric");
  const activeSubtext = getEl<HTMLParagraphElement>(
    "dashActiveProvidersSubtext",
  );

  try {
    const response = await fetch("/api/providers/health");
    const data = (await response.json()) as {
      providers?: ProviderHealthInfo[];
      error?: string;
    };

    if (!response.ok) {
      throw new Error(data.error || "Error consultando proveedores");
    }

    const providers = Array.isArray(data.providers) ? data.providers : [];
    const onlineProviders = providers.filter((item) => item.available);

    activeMetric.textContent = `${onlineProviders.length} / ${providers.length}`;
    activeSubtext.textContent =
      onlineProviders.length > 0
        ? `${onlineProviders.map((p) => p.label).join(", ")}`
        : "Ningún proveedor activo";

    if (providers.length === 0) {
      grid.innerHTML =
        '<div class="col-span-full text-xs text-slate-500 text-center py-4">Sin proveedores configurados.</div>';
      return;
    }

    grid.innerHTML = providers
      .map(
        (provider) => `
      <div class="bg-slate-950/90 border ${provider.available ? "border-emerald-800/60" : "border-slate-800"} rounded-xl p-3 flex items-start gap-2.5">
        <span class="w-2.5 h-2.5 rounded-full mt-1 shrink-0 ${provider.available ? "bg-emerald-400" : "bg-rose-500"}"></span>
        <div class="min-w-0 flex-1">
          <p class="text-xs font-semibold text-slate-200 truncate">${escapeHtml(provider.label)}</p>
          <p class="text-[11px] font-mono text-indigo-300 truncate mt-0.5" title="${escapeHtml(provider.model)}">
            ${escapeHtml(provider.model || "Sin modelo")}
          </p>
          <p class="text-[11px] ${provider.available ? "text-emerald-400/90" : "text-slate-500"} mt-0.5 truncate">
            ${escapeHtml(provider.detail)}
          </p>
        </div>
      </div>
    `,
      )
      .join("");
  } catch (error) {
    activeMetric.textContent = "Error";
    activeSubtext.textContent =
      error instanceof Error ? error.message : "Fallo de conexión";
  }
}

async function checkPlatformsConnectivity(): Promise<void> {
  const crowdinBadge = getEl<HTMLSpanElement>("dashCrowdinConnectionBadge");
  const weblateBadge = getEl<HTMLSpanElement>("dashWeblateConnectionBadge");

  try {
    const crowdinRes = await fetch("/api/projects");
    if (crowdinRes.ok) {
      const crowdinData = (await crowdinRes.json()) as { projects?: unknown[] };
      const count = Array.isArray(crowdinData.projects)
        ? crowdinData.projects.length
        : 0;
      crowdinBadge.textContent = `${count} proyecto(s)`;
      crowdinBadge.className = "text-[11px] font-mono text-emerald-400";
    } else {
      crowdinBadge.textContent = "Sin token / Offline";
      crowdinBadge.className = "text-[11px] font-mono text-amber-400";
    }
  } catch {
    crowdinBadge.textContent = "Offline";
    crowdinBadge.className = "text-[11px] font-mono text-rose-400";
  }

  try {
    const weblateRes = await fetch("/api/weblate/projects");
    if (weblateRes.ok) {
      const weblateData = (await weblateRes.json()) as { projects?: unknown[] };
      const count = Array.isArray(weblateData.projects)
        ? weblateData.projects.length
        : 0;
      weblateBadge.textContent = `${count} proyecto(s)`;
      weblateBadge.className = "text-[11px] font-mono text-emerald-400";
    } else {
      weblateBadge.textContent = "Configurar API";
      weblateBadge.className = "text-[11px] font-mono text-amber-400";
    }
  } catch {
    weblateBadge.textContent = "Pendiente";
    weblateBadge.className = "text-[11px] font-mono text-slate-400";
  }
}

async function loadTelemetryOverview(): Promise<void> {
  const providerSelect = getEl<HTMLSelectElement>("dashCyclesProviderFilter");
  const todayCyclesMetric = getEl<HTMLParagraphElement>(
    "dashTodayCyclesMetric",
  );
  const totalCyclesSubtext = getEl<HTMLParagraphElement>(
    "dashTotalCyclesSubtext",
  );
  const todayStringsMetric = getEl<HTMLParagraphElement>(
    "dashTodayStringsMetric",
  );
  const totalStringsSubtext = getEl<HTMLParagraphElement>(
    "dashTotalStringsSubtext",
  );
  const todayTokensMetric = getEl<HTMLParagraphElement>(
    "dashTodayTokensMetric",
  );
  const totalTokensSubtext = getEl<HTMLParagraphElement>(
    "dashTotalTokensSubtext",
  );
  const tableBody = getEl<HTMLTableSectionElement>("dashRecentCyclesBody");

  const todayDate = getLocalDateString();
  const selectedProvider = providerSelect.value || "all";

  try {
    const [allResponse, todayResponse] = await Promise.all([
      fetch(
        `/api/telemetry/cycles?providerId=${encodeURIComponent(selectedProvider)}`,
      ),
      fetch(
        `/api/telemetry/cycles?providerId=${encodeURIComponent(selectedProvider)}&cycleDate=${encodeURIComponent(todayDate)}`,
      ),
    ]);

    const allData = (await allResponse.json()) as CyclesApiResponse;
    const todayData = (await todayResponse.json()) as CyclesApiResponse;

    if (!allResponse.ok) {
      throw new Error("No se pudieron cargar las métricas de SQLite");
    }

    const executedProviders = Array.isArray(allData.executedProviders)
      ? allData.executedProviders
      : [];
    const optionsHtml = ['<option value="all">Todos los proveedores</option>'];
    for (const prov of executedProviders) {
      optionsHtml.push(
        `<option value="${escapeHtml(prov.provider_id)}" ${prov.provider_id === selectedProvider ? "selected" : ""}>${escapeHtml(prov.provider_label)}</option>`,
      );
    }
    providerSelect.innerHTML = optionsHtml.join("");

    todayCyclesMetric.textContent = (
      todayData.summary?.totalCycles || 0
    ).toLocaleString("es-ES");
    totalCyclesSubtext.textContent = `${(allData.summary?.totalCycles || 0).toLocaleString("es-ES")} ciclos históricos totales`;

    todayStringsMetric.textContent = (
      todayData.summary?.totalTranslations || 0
    ).toLocaleString("es-ES");
    totalStringsSubtext.textContent = `${(allData.summary?.totalTranslations || 0).toLocaleString("es-ES")} cadenas acumuladas en SQLite`;

    todayTokensMetric.textContent = (
      todayData.summary?.totalTokens || 0
    ).toLocaleString("es-ES");
    totalTokensSubtext.textContent = `${(allData.summary?.totalTokens || 0).toLocaleString("es-ES")} tokens históricos acumulados`;

    const cycles = Array.isArray(allData.cycles)
      ? allData.cycles.slice(0, 15)
      : [];
    if (cycles.length === 0) {
      tableBody.innerHTML = `
        <tr>
          <td colspan="8" class="px-4 py-8 text-center text-slate-500">
            No hay ciclos registrados todavía.
          </td>
        </tr>
      `;
      return;
    }

    tableBody.innerHTML = cycles
      .map((row) => {
        const providersBadges = String(row.providers_summary || "")
          .split(",")
          .filter(Boolean)
          .map(
            (label) =>
              `<span class="inline-block px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-indigo-300 text-[11px] font-medium mr-1 mb-0.5">${escapeHtml(label)}</span>`,
          )
          .join("");

        return `
        <tr class="hover:bg-slate-800/50 transition">
          <td class="px-3 py-3 font-mono font-bold text-indigo-300 whitespace-nowrap">Ciclo #${row.cycle_id}</td>
          <td class="px-3 py-3 font-mono text-slate-300 whitespace-nowrap">${escapeHtml(row.cycle_date)}</td>
          <td class="px-3 py-3">
            <div class="font-medium text-slate-200">${escapeHtml(row.project_name)}</div>
            <div class="text-[11px] font-mono text-slate-400">Idioma: ${escapeHtml(row.target_language_id)}</div>
          </td>
          <td class="px-3 py-3">${providersBadges}</td>
          <td class="px-3 py-3 text-right font-mono font-bold text-emerald-400">${Number(row.translations_count).toLocaleString("es-ES")}</td>
          <td class="px-3 py-3 text-right font-mono text-cyan-300">${Number(row.characters_count || 0).toLocaleString("es-ES")}</td>
          <td class="px-3 py-3 text-right font-mono font-bold text-amber-300">${Number(row.total_tokens).toLocaleString("es-ES")}</td>
          <td class="px-3 py-3 text-right font-mono text-rose-300 whitespace-nowrap">${formatDurationMs(row.duration_ms || 0)}</td>
        </tr>
      `;
      })
      .join("");
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Error cargando telemetría";
    tableBody.innerHTML = `
      <tr>
        <td colspan="8" class="px-4 py-6 text-center text-rose-400">${escapeHtml(message)}</td>
      </tr>
    `;
  }
}

async function refreshAllDashboard(): Promise<void> {
  const refreshBtn = getEl<HTMLButtonElement>("refreshDashboardBtn");
  refreshBtn.disabled = true;
  setDashboardStatus("Sincronizando panel...", "loading");

  try {
    await Promise.all([
      loadProvidersOverview(),
      checkPlatformsConnectivity(),
      loadTelemetryOverview(),
    ]);
    setDashboardStatus("Operativo", "idle");
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Error al sincronizar";
    setDashboardStatus("Error", "error");
    showNotification("Error en Dashboard", message, "error");
  } finally {
    refreshBtn.disabled = false;
  }
}

export async function initDashboardApp(): Promise<void> {
  const refreshBtn = getEl<HTMLButtonElement>("refreshDashboardBtn");
  const providerFilter = getEl<HTMLSelectElement>("dashCyclesProviderFilter");
  const goToTopButton = getEl<HTMLButtonElement>("goToTopButton");
  const goToDownButton = getEl<HTMLButtonElement>("goToDownButton");
  const telemetrySection = getEl<HTMLElement>("telemetrySection");

  window.addEventListener("scroll", updateScrollNavigationButtons, {
    passive: true,
  });
  goToTopButton.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
  goToDownButton.addEventListener("click", () => {
    telemetrySection.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  refreshBtn.addEventListener("click", () => {
    void refreshAllDashboard();
  });

  providerFilter.addEventListener("change", () => {
    void loadTelemetryOverview();
  });

  await refreshAllDashboard();
  updateScrollNavigationButtons();
}

void initDashboardApp();
