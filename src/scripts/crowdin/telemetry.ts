import {
  escapeHtml,
  formatDurationMs,
  getEl,
  getLocalDateString,
} from "./domHelpers";
import { appState } from "./state";

interface ProviderStatsResponse {
  providerId: string;
  providerLabel: string;
  periodMode: "total" | "range";
  startDate?: string;
  endDate?: string;
  summary?: {
    cyclesCount?: number;
    totalTranslations?: number;
    totalCharacters?: number;
    totalPromptTokens?: number;
    totalCompletionTokens?: number;
    totalTokens?: number;
    totalDurationMs?: number;
    avgDurationPerStringMs?: number;
  };
  modelsBreakdown?: Array<{
    model: string;
    translations_count: number;
    characters_count: number;
    total_tokens: number;
    duration_ms: number;
  }>;
  recentCycles?: Array<{
    cycle_id: number;
    cycle_date: string;
    model: string;
    translations_count: number;
    characters_count: number;
    total_tokens: number;
    duration_ms: number;
  }>;
  error?: string;
}

interface CycleDetailResponse {
  cycle: {
    cycle_id: number;
    project_name: string;
    target_language_id: string;
    cycle_date: string;
    requested_limit: number;
    created_at: string;
  };
  summary?: {
    totalTranslations?: number;
    totalCharacters?: number;
    totalPromptTokens?: number;
    totalCompletionTokens?: number;
    totalTokens?: number;
    totalDurationMs?: number;
  };
  breakdown?: Array<{
    provider_label: string;
    model: string;
    translations_count: number;
    characters_count: number;
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
    duration_ms: number;
  }>;
  error?: string;
}

interface CyclesListResponse {
  executedProviders?: Array<{
    provider_id: string;
    provider_label: string;
    total_translations: number;
    total_characters: number;
    total_tokens: number;
    total_duration_ms: number;
  }>;
  projects?: Array<{
    project_id: number;
    project_name: string;
  }>;
  summary?: {
    totalCycles?: number;
    totalTranslations?: number;
    totalCharacters?: number;
    totalPromptTokens?: number;
    totalCompletionTokens?: number;
    totalTokens?: number;
    totalDurationMs?: number;
  };
  cycles?: Array<{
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
  }>;
  error?: string;
}

export function updateDetailPeriodToggleUI(): void {
  const detailModeRangeBtn = getEl<HTMLButtonElement>("detailModeRangeBtn");
  const detailModeTotalBtn = getEl<HTMLButtonElement>("detailModeTotalBtn");
  const detailRangeInputs = getEl<HTMLDivElement>("detailRangeInputs");

  if (appState.selectedDetailPeriodMode === "range") {
    detailModeRangeBtn.className =
      "px-3 py-1 rounded-md text-xs font-medium bg-indigo-600 text-white transition";
    detailModeTotalBtn.className =
      "px-3 py-1 rounded-md text-xs font-medium text-slate-300 hover:text-white transition";
    detailRangeInputs.classList.remove("hidden");
  } else {
    detailModeTotalBtn.className =
      "px-3 py-1 rounded-md text-xs font-medium bg-indigo-600 text-white transition";
    detailModeRangeBtn.className =
      "px-3 py-1 rounded-md text-xs font-medium text-slate-300 hover:text-white transition";
    detailRangeInputs.classList.add("hidden");
  }
}

export async function openProviderDetailedStats(
  providerId: string,
): Promise<void> {
  if (!providerId) {
    return;
  }

  const detailStartDateInput = getEl<HTMLInputElement>("detailStartDateInput");
  const detailEndDateInput = getEl<HTMLInputElement>("detailEndDateInput");
  const llmDetailPanel = getEl<HTMLDivElement>("llmDetailPanel");
  const detailLlmBadge = getEl<HTMLSpanElement>("detailLlmBadge");
  const detailLlmTitle = getEl<HTMLHeadingElement>("detailLlmTitle");
  const detailLlmSubtitle = getEl<HTMLParagraphElement>("detailLlmSubtitle");
  const detailCyclesValue = getEl<HTMLParagraphElement>("detailCyclesValue");
  const detailTranslationsValue = getEl<HTMLParagraphElement>(
    "detailTranslationsValue",
  );
  const detailCharactersValue = getEl<HTMLParagraphElement>(
    "detailCharactersValue",
  );
  const detailInOutTokensValue = getEl<HTMLParagraphElement>(
    "detailInOutTokensValue",
  );
  const detailTotalTokensValue = getEl<HTMLParagraphElement>(
    "detailTotalTokensValue",
  );
  const detailDurationValue = getEl<HTMLParagraphElement>(
    "detailDurationValue",
  );
  const detailModelsList = getEl<HTMLDivElement>("detailModelsList");
  const detailCyclesTableBody = getEl<HTMLTableSectionElement>(
    "detailCyclesTableBody",
  );

  appState.selectedDetailProviderId = providerId;
  if (!detailStartDateInput.value) {
    detailStartDateInput.value = getLocalDateString();
  }
  if (!detailEndDateInput.value) {
    detailEndDateInput.value = getLocalDateString();
  }

  updateDetailPeriodToggleUI();
  llmDetailPanel.classList.remove("hidden");
  detailLlmTitle.textContent = "Cargando estadísticas...";

  try {
    const params = new URLSearchParams({
      providerId,
      periodMode: appState.selectedDetailPeriodMode,
      startDate: detailStartDateInput.value || "",
      endDate: detailEndDateInput.value || "",
    });

    const response = await fetch(
      `/api/telemetry/provider-stats?${params.toString()}`,
    );
    const data = (await response.json()) as ProviderStatsResponse;

    if (!response.ok) {
      throw new Error(data.error || "Error cargando estadísticas del LLM");
    }

    detailLlmBadge.textContent = data.providerId.toUpperCase();
    detailLlmTitle.textContent = `Estadísticas de ${data.providerLabel}`;
    detailLlmSubtitle.textContent =
      data.periodMode === "range"
        ? `Período filtrado: ${data.startDate || "inicio"} hasta ${data.endDate || "hoy"}`
        : "Acumulado histórico total en SQLite";

    const summary = data.summary || {};
    detailCyclesValue.textContent = (summary.cyclesCount || 0).toLocaleString(
      "es-ES",
    );
    detailTranslationsValue.textContent = (
      summary.totalTranslations || 0
    ).toLocaleString("es-ES");
    detailCharactersValue.textContent = (
      summary.totalCharacters || 0
    ).toLocaleString("es-ES");
    detailInOutTokensValue.textContent = `${(summary.totalPromptTokens || 0).toLocaleString("es-ES")} / ${(summary.totalCompletionTokens || 0).toLocaleString("es-ES")}`;
    detailTotalTokensValue.textContent = (
      summary.totalTokens || 0
    ).toLocaleString("es-ES");
    detailDurationValue.textContent = `${formatDurationMs(summary.totalDurationMs)} (${formatDurationMs(summary.avgDurationPerStringMs)}/cad)`;

    if (
      !Array.isArray(data.modelsBreakdown) ||
      data.modelsBreakdown.length === 0
    ) {
      detailModelsList.innerHTML =
        '<p class="text-slate-500">Sin datos para este período.</p>';
    } else {
      detailModelsList.innerHTML = data.modelsBreakdown
        .map(
          (item) => `
        <div class="bg-slate-950/90 border border-slate-800 rounded-lg p-2.5 flex items-center justify-between gap-2">
          <div class="min-w-0">
            <p class="font-mono text-indigo-300 font-semibold truncate" title="${escapeHtml(item.model)}">${escapeHtml(item.model)}</p>
            <p class="text-[11px] text-slate-400 mt-0.5">
              ${Number(item.translations_count).toLocaleString("es-ES")} cadenas • ${Number(item.characters_count).toLocaleString("es-ES")} car.
            </p>
          </div>
          <div class="text-right shrink-0 font-mono">
            <p class="text-amber-300 font-bold">${Number(item.total_tokens).toLocaleString("es-ES")} tok</p>
            <p class="text-[11px] text-rose-300">${formatDurationMs(item.duration_ms)}</p>
          </div>
        </div>
      `,
        )
        .join("");
    }

    if (!Array.isArray(data.recentCycles) || data.recentCycles.length === 0) {
      detailCyclesTableBody.innerHTML = `
        <tr>
          <td colspan="6" class="py-4 text-center text-slate-500">Sin ciclos registrados en el rango seleccionado.</td>
        </tr>
      `;
    } else {
      detailCyclesTableBody.innerHTML = data.recentCycles
        .map(
          (row) => `
        <tr class="hover:bg-slate-800/40 cursor-pointer detail-cycle-jump" data-cycle-id="${row.cycle_id}">
          <td class="py-2 pr-3 font-mono whitespace-nowrap">
            <span class="text-indigo-300 underline">#${row.cycle_id}</span>
            <span class="text-slate-500 block text-[10px]">${escapeHtml(row.cycle_date)}</span>
          </td>
          <td class="py-2 px-3 font-mono text-slate-300">${escapeHtml(row.model)}</td>
          <td class="py-2 px-3 text-right font-mono text-emerald-400">${Number(row.translations_count).toLocaleString("es-ES")}</td>
          <td class="py-2 px-3 text-right font-mono text-cyan-300">${Number(row.characters_count).toLocaleString("es-ES")}</td>
          <td class="py-2 px-3 text-right font-mono text-amber-300">${Number(row.total_tokens).toLocaleString("es-ES")}</td>
          <td class="py-2 pl-3 text-right font-mono text-rose-300 whitespace-nowrap">${formatDurationMs(row.duration_ms)}</td>
        </tr>
      `,
        )
        .join("");

      document
        .querySelectorAll<HTMLTableRowElement>(".detail-cycle-jump")
        .forEach((tr) => {
          tr.addEventListener("click", () => {
            void openCycleDetailedStats(Number(tr.dataset.cycleId));
          });
        });
    }
  } catch (error) {
    detailLlmTitle.textContent = `Error: ${error instanceof Error ? error.message : "Error desconocido"}`;
  }
}

export async function openCycleDetailedStats(cycleId: number): Promise<void> {
  if (!cycleId) {
    return;
  }

  const cycleDetailPanel = getEl<HTMLDivElement>("cycleDetailPanel");
  const cycleDetailBadge = getEl<HTMLSpanElement>("cycleDetailBadge");
  const cycleDetailTitle = getEl<HTMLHeadingElement>("cycleDetailTitle");
  const cycleDetailSubtitle = getEl<HTMLParagraphElement>(
    "cycleDetailSubtitle",
  );
  const cycleDetailTranslations = getEl<HTMLParagraphElement>(
    "cycleDetailTranslations",
  );
  const cycleDetailCharacters = getEl<HTMLParagraphElement>(
    "cycleDetailCharacters",
  );
  const cycleDetailPromptTokens = getEl<HTMLParagraphElement>(
    "cycleDetailPromptTokens",
  );
  const cycleDetailCompletionTokens = getEl<HTMLParagraphElement>(
    "cycleDetailCompletionTokens",
  );
  const cycleDetailTotalTokens = getEl<HTMLParagraphElement>(
    "cycleDetailTotalTokens",
  );
  const cycleDetailDuration = getEl<HTMLParagraphElement>(
    "cycleDetailDuration",
  );
  const cycleDetailBreakdownBody = getEl<HTMLTableSectionElement>(
    "cycleDetailBreakdownBody",
  );

  appState.selectedCycleDetailId = Number(cycleId);
  cycleDetailPanel.classList.remove("hidden");
  cycleDetailTitle.textContent = `Cargando Ciclo #${cycleId}...`;

  try {
    const response = await fetch(`/api/telemetry/cycles/${cycleId}`);
    const data = (await response.json()) as CycleDetailResponse;

    if (!response.ok) {
      throw new Error(data.error || "Error cargando el detalle del ciclo");
    }

    const cycle = data.cycle;
    const summary = data.summary || {};

    cycleDetailBadge.textContent = `Ciclo #${cycle.cycle_id}`;
    cycleDetailTitle.textContent = `${cycle.project_name} (${cycle.target_language_id})`;
    cycleDetailSubtitle.textContent = `Fecha: ${cycle.cycle_date} • Lote solicitado: ${cycle.requested_limit} cadenas • Registrado: ${cycle.created_at}`;

    cycleDetailTranslations.textContent = (
      summary.totalTranslations || 0
    ).toLocaleString("es-ES");
    cycleDetailCharacters.textContent = (
      summary.totalCharacters || 0
    ).toLocaleString("es-ES");
    cycleDetailPromptTokens.textContent = (
      summary.totalPromptTokens || 0
    ).toLocaleString("es-ES");
    cycleDetailCompletionTokens.textContent = (
      summary.totalCompletionTokens || 0
    ).toLocaleString("es-ES");
    cycleDetailTotalTokens.textContent = (
      summary.totalTokens || 0
    ).toLocaleString("es-ES");
    cycleDetailDuration.textContent = formatDurationMs(
      summary.totalDurationMs || 0,
    );

    if (!Array.isArray(data.breakdown) || data.breakdown.length === 0) {
      cycleDetailBreakdownBody.innerHTML = `
        <tr>
          <td colspan="8" class="px-4 py-6 text-center text-slate-500">Este ciclo aún no tiene cadenas procesadas registradas.</td>
        </tr>
      `;
    } else {
      cycleDetailBreakdownBody.innerHTML = data.breakdown
        .map(
          (row) => `
        <tr class="hover:bg-slate-800/40">
          <td class="px-3 py-2.5 font-semibold text-indigo-300">${escapeHtml(row.provider_label)}</td>
          <td class="px-3 py-2.5 font-mono text-slate-200">${escapeHtml(row.model)}</td>
          <td class="px-3 py-2.5 text-right font-mono font-bold text-emerald-400">${Number(row.translations_count).toLocaleString("es-ES")}</td>
          <td class="px-3 py-2.5 text-right font-mono text-cyan-300">${Number(row.characters_count).toLocaleString("es-ES")}</td>
          <td class="px-3 py-2.5 text-right font-mono text-sky-300">${Number(row.prompt_tokens).toLocaleString("es-ES")}</td>
          <td class="px-3 py-2.5 text-right font-mono text-purple-300">${Number(row.completion_tokens).toLocaleString("es-ES")}</td>
          <td class="px-3 py-2.5 text-right font-mono font-bold text-amber-300">${Number(row.total_tokens).toLocaleString("es-ES")}</td>
          <td class="px-3 py-2.5 text-right font-mono text-rose-300 whitespace-nowrap">${formatDurationMs(row.duration_ms)}</td>
        </tr>
      `,
        )
        .join("");
    }
  } catch (error) {
    cycleDetailTitle.textContent = `Error: ${error instanceof Error ? error.message : "Error desconocido"}`;
  }
}

export async function loadCycleTelemetry(): Promise<void> {
  const filterProviderSelect = getEl<HTMLSelectElement>("filterProviderSelect");
  const filterDateInput = getEl<HTMLInputElement>("filterDateInput");
  const filterProjectSelect = getEl<HTMLSelectElement>("filterProjectSelect");
  const executedLlmsBar = getEl<HTMLDivElement>("executedLlmsBar");
  const summaryCyclesCount = getEl<HTMLParagraphElement>("summaryCyclesCount");
  const summaryTranslationsCount = getEl<HTMLParagraphElement>(
    "summaryTranslationsCount",
  );
  const summaryCharactersCount = getEl<HTMLParagraphElement>(
    "summaryCharactersCount",
  );
  const summaryPromptTokens = getEl<HTMLParagraphElement>(
    "summaryPromptTokens",
  );
  const summaryCompletionTokens = getEl<HTMLParagraphElement>(
    "summaryCompletionTokens",
  );
  const summaryTotalTokens = getEl<HTMLParagraphElement>("summaryTotalTokens");
  const summaryTotalDuration = getEl<HTMLParagraphElement>(
    "summaryTotalDuration",
  );
  const telemetryTableBody =
    getEl<HTMLTableSectionElement>("telemetryTableBody");

  try {
    const params = new URLSearchParams({
      providerId: filterProviderSelect.value || "all",
      cycleDate: filterDateInput.value || "",
      projectId: filterProjectSelect.value || "all",
    });

    const response = await fetch(`/api/telemetry/cycles?${params.toString()}`);
    const data = (await response.json()) as CyclesListResponse;

    if (!response.ok) {
      throw new Error(data.error || "Error cargando telemetría");
    }

    const currentProviderFilter = filterProviderSelect.value;
    const executedProviders = Array.isArray(data.executedProviders)
      ? data.executedProviders
      : [];

    const providerFilterOptions = [
      '<option value="all">Todos los LLMs ejecutados</option>',
    ];
    for (const prov of executedProviders) {
      providerFilterOptions.push(
        `<option value="${escapeHtml(prov.provider_id)}" ${prov.provider_id === currentProviderFilter ? "selected" : ""}>${escapeHtml(prov.provider_label)}</option>`,
      );
    }
    filterProviderSelect.innerHTML = providerFilterOptions.join("");

    if (executedProviders.length === 0) {
      executedLlmsBar.innerHTML =
        '<div class="col-span-full text-xs text-slate-500 py-2">Aún no hay ejecuciones registradas en SQLite.</div>';
    } else {
      executedLlmsBar.innerHTML = executedProviders
        .map((prov) => {
          const isSelected =
            appState.selectedDetailProviderId === prov.provider_id;
          return `
          <button
            type="button"
            class="llm-history-card text-left bg-slate-950/85 hover:bg-slate-800/80 border ${isSelected ? "border-indigo-500 ring-1 ring-indigo-500/50" : "border-slate-800"} rounded-xl p-3 transition"
            data-provider-id="${escapeHtml(prov.provider_id)}"
          >
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs font-bold text-white truncate">${escapeHtml(prov.provider_label)}</span>
              <span class="text-[10px] font-mono px-1.5 py-0.5 rounded bg-indigo-950 text-indigo-300 border border-indigo-800/70">Ver stats</span>
            </div>
            <div class="mt-2 grid grid-cols-2 gap-1 text-[11px] font-mono">
              <span class="text-emerald-400">${Number(prov.total_translations).toLocaleString("es-ES")} cad.</span>
              <span class="text-cyan-300 text-right">${Number(prov.total_characters).toLocaleString("es-ES")} car.</span>
              <span class="text-amber-300">${Number(prov.total_tokens).toLocaleString("es-ES")} tok</span>
              <span class="text-rose-300 text-right">${formatDurationMs(prov.total_duration_ms)}</span>
            </div>
          </button>
        `;
        })
        .join("");

      document
        .querySelectorAll<HTMLButtonElement>(".llm-history-card")
        .forEach((cardButton) => {
          cardButton.addEventListener("click", () => {
            const targetProviderId = cardButton.dataset.providerId || "";
            void openProviderDetailedStats(targetProviderId);
            void loadCycleTelemetry();
          });
        });
    }

    const currentProjectFilter = filterProjectSelect.value;
    const projectOptions = ['<option value="all">Todos los proyectos</option>'];
    for (const proj of data.projects || []) {
      projectOptions.push(
        `<option value="${proj.project_id}" ${String(proj.project_id) === currentProjectFilter ? "selected" : ""}>${escapeHtml(proj.project_name)} (#${proj.project_id})</option>`,
      );
    }
    filterProjectSelect.innerHTML = projectOptions.join("");

    summaryCyclesCount.textContent = (
      data.summary?.totalCycles || 0
    ).toLocaleString("es-ES");
    summaryTranslationsCount.textContent = (
      data.summary?.totalTranslations || 0
    ).toLocaleString("es-ES");
    summaryCharactersCount.textContent = (
      data.summary?.totalCharacters || 0
    ).toLocaleString("es-ES");
    summaryPromptTokens.textContent = (
      data.summary?.totalPromptTokens || 0
    ).toLocaleString("es-ES");
    summaryCompletionTokens.textContent = (
      data.summary?.totalCompletionTokens || 0
    ).toLocaleString("es-ES");
    summaryTotalTokens.textContent = (
      data.summary?.totalTokens || 0
    ).toLocaleString("es-ES");
    summaryTotalDuration.textContent = formatDurationMs(
      data.summary?.totalDurationMs || 0,
    );

    if (!Array.isArray(data.cycles) || data.cycles.length === 0) {
      telemetryTableBody.innerHTML = `
        <tr>
          <td colspan="9" class="px-4 py-8 text-center text-slate-500">No hay ciclos que coincidan con los filtros seleccionados.</td>
        </tr>
      `;
      return;
    }

    telemetryTableBody.innerHTML = data.cycles
      .map((row) => {
        const isSelectedCycle =
          appState.selectedCycleDetailId === Number(row.cycle_id);
        const providersList = String(row.providers_summary || "")
          .split(",")
          .filter(Boolean)
          .map(
            (label) =>
              `<span class="inline-block px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-indigo-300 text-[11px] font-medium mr-1 mb-0.5">${escapeHtml(label)}</span>`,
          )
          .join("");

        return `
        <tr class="cycle-history-row cursor-pointer transition ${isSelectedCycle ? "bg-emerald-950/30 hover:bg-emerald-950/40" : "hover:bg-slate-800/50"}" data-cycle-id="${row.cycle_id}">
          <td class="px-3 py-3 font-mono font-bold text-indigo-300 whitespace-nowrap">Ciclo #${row.cycle_id}</td>
          <td class="px-3 py-3 font-mono text-slate-300 whitespace-nowrap">${escapeHtml(row.cycle_date)}</td>
          <td class="px-3 py-3">
            <div class="font-medium text-slate-200">${escapeHtml(row.project_name)}</div>
            <div class="text-[11px] font-mono text-slate-400">Idioma: ${escapeHtml(row.target_language_id)}</div>
          </td>
          <td class="px-3 py-3">
            <div>${providersList}</div>
            <div class="text-[10px] font-mono text-slate-400 mt-0.5">${Number(row.models_count)} modelo(s)</div>
          </td>
          <td class="px-3 py-3 text-right font-mono font-bold text-emerald-400">${Number(row.translations_count).toLocaleString("es-ES")}</td>
          <td class="px-3 py-3 text-right font-mono text-cyan-300">${Number(row.characters_count || 0).toLocaleString("es-ES")}</td>
          <td class="px-3 py-3 text-right font-mono font-bold text-amber-300">${Number(row.total_tokens).toLocaleString("es-ES")}</td>
          <td class="px-3 py-3 text-right font-mono text-rose-300 whitespace-nowrap">${formatDurationMs(row.duration_ms || 0)}</td>
          <td class="px-3 py-3 text-center">
            <span class="px-2.5 py-1 rounded-md bg-emerald-950/80 border border-emerald-700/70 text-emerald-300 font-mono text-[11px]">
              Ver ciclo
            </span>
          </td>
        </tr>
      `;
      })
      .join("");

    document
      .querySelectorAll<HTMLTableRowElement>(".cycle-history-row")
      .forEach((rowElement) => {
        rowElement.addEventListener("click", () => {
          const targetCycleId = Number(rowElement.dataset.cycleId);
          void openCycleDetailedStats(targetCycleId).then(() =>
            loadCycleTelemetry(),
          );
        });
      });

    if (appState.selectedDetailProviderId) {
      await openProviderDetailedStats(appState.selectedDetailProviderId);
    }

    if (appState.selectedCycleDetailId) {
      await openCycleDetailedStats(appState.selectedCycleDetailId);
    }
  } catch (error) {
    telemetryTableBody.innerHTML = `
      <tr>
        <td colspan="9" class="px-4 py-6 text-center text-rose-400">Error cargando registros: ${escapeHtml(error instanceof Error ? error.message : "Error desconocido")}</td>
      </tr>
    `;
  }
}
