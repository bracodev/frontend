import {
  deleteWeblateComponentApi,
  deleteWeblateProjectApi,
  fetchLlmProvidersHealth,
  fetchRemoteProjectComponentsApi,
  fetchSavedWeblateProjects,
  fetchWeblateCycleDetailApi,
  fetchWeblateCyclesTelemetryApi,
  fetchWeblateHealth,
  importWeblateComponentsApi,
  refreshWeblateComponentApi,
  refreshWeblateProjectApi,
  saveWeblateProjectApi,
  searchRemoteProjectsApi,
  stopWeblateCycleApi,
  streamComponentExecutionApi,
  toggleWeblateComponentApi,
  updateWeblateComponentApi,
} from "./apiClient";
import {
  loadWorkbenchPendingUnits,
  navigateToFailedUnit,
  renderWorkbenchUnitsList,
  saveApprovedWorkbenchUnits,
  showWeblateBanner,
  syncWorkbenchComponentDropdown,
  translateWorkbenchBatch,
} from "./batchPool";
import { getActiveWeblateProject, weblateWorkspaceState } from "./state";
import type {
  ActiveWorkspaceTab,
  WeblateComponentRecord,
  WeblateProjectRecord,
} from "./types";

let globalListenersBound = false;

function escapeHtml(rawText: string): string {
  const container = document.createElement("div");
  container.textContent = rawText;
  return container.innerHTML;
}

function getLocalDateString(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatDurationMs(durationMs: number): string {
  const safeMs = Math.max(0, Number(durationMs) || 0);
  if (safeMs < 1000) {
    return `${safeMs}ms`;
  }
  const totalSeconds = safeMs / 1000;
  if (totalSeconds < 60) {
    return `${totalSeconds.toFixed(1)}s`;
  }
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = Math.round(totalSeconds % 60);
  return `${minutes}m ${seconds}s`;
}

function updateHeaderHealthDisplay(): void {
  const health = weblateWorkspaceState.health;
  const candidateContainers = [
    document.getElementById("wbHeaderHealthBadge"),
    document.getElementById("wbHealthStatusBadge"),
    document.getElementById("weblateHealthBadge"),
    document.querySelector<HTMLElement>("[data-wb-health-badge]"),
  ].filter((el): el is HTMLElement => el !== null);

  if (candidateContainers.length === 0) {
    const headerRight = document.querySelector("header");
    if (headerRight) {
      const fallbackBadge = document.createElement("div");
      fallbackBadge.id = "wbHeaderHealthBadge";
      fallbackBadge.className =
        "ml-3 inline-flex items-center gap-2 rounded-full border border-slate-800 bg-slate-900 px-3 py-1 text-xs text-slate-300";
      headerRight.appendChild(fallbackBadge);
      candidateContainers.push(fallbackBadge);
    }
  }

  for (const badge of candidateContainers) {
    if (!health) {
      badge.innerHTML =
        '<span class="h-2 w-2 rounded-full bg-amber-400 animate-pulse"></span><span>Verificando...</span>';
      continue;
    }

    if (health.available && health.connected) {
      const countText =
        typeof health.projectsCount === "number"
          ? ` · ${health.projectsCount.toLocaleString("es-ES")} proyectos`
          : "";
      const latencyText =
        typeof health.latencyMs === "number" ? ` (${health.latencyMs}ms)` : "";
      badge.innerHTML = `<span class="h-2 w-2 rounded-full bg-emerald-400"></span><span class="text-emerald-300 font-medium">Weblate Conectado${escapeHtml(countText)}${escapeHtml(latencyText)}</span>`;
    } else {
      badge.innerHTML = `<span class="h-2 w-2 rounded-full bg-rose-500"></span><span class="text-rose-300" title="${escapeHtml(health.detail || "")}">Weblate Desconectado</span>`;
    }
  }
}

function populateHeaderProviderControls(): void {
  const providerSelect = document.getElementById(
    "wbHeaderProviderSelect",
  ) as HTMLSelectElement | null;
  if (!providerSelect || weblateWorkspaceState.providers.length === 0) {
    return;
  }

  providerSelect.innerHTML = weblateWorkspaceState.providers
    .map(
      (prov) =>
        `<option value="${escapeHtml(prov.id)}" ${prov.id === weblateWorkspaceState.preferredProvider ? "selected" : ""}>${escapeHtml(prov.label)} (${escapeHtml(prov.model)})</option>`,
    )
    .join("");
}

function renderProjectsSidebar(): void {
  const listContainer = document.getElementById("wbProjectsListContainer");
  const countBadge = document.getElementById("wbProjectsCountBadge");
  const projects = weblateWorkspaceState.projects;

  if (countBadge) {
    countBadge.textContent = String(projects.length);
  }

  if (!listContainer) {
    return;
  }

  if (projects.length === 0) {
    listContainer.innerHTML = `
      <div class="rounded-xl border border-dashed border-slate-800 p-5 text-center text-xs text-slate-500 space-y-2.5">
        <p>No hay proyectos configurados aún.</p>
        <button
          type="button"
          id="wbSidebarCreateProjectBtn"
          class="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
        >
          + Agregar Proyecto
        </button>
      </div>
    `;
    return;
  }

  listContainer.innerHTML = projects
    .map((project) => {
      const isSelected =
        project.slug === weblateWorkspaceState.activeProjectSlug;
      return `
      <button
        type="button"
        class="wb-project-sidebar-item w-full text-left rounded-xl border p-3.5 transition ${
          isSelected
            ? "border-emerald-500/70 bg-emerald-950/20 shadow-lg"
            : "border-slate-800 bg-slate-900/70 hover:border-slate-700 hover:bg-slate-900"
        }"
        data-slug="${escapeHtml(project.slug)}"
      >
        <div class="flex items-center justify-between gap-2">
          <span class="font-semibold text-xs text-white truncate">${escapeHtml(project.name)}</span>
          <span class="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300 shrink-0">
            ${escapeHtml(project.language_code)}
          </span>
        </div>
        <div class="mt-1.5 flex items-center justify-between text-[11px] text-slate-400">
          <span>${project.components.length} comp.</span>
          <span class="font-mono text-emerald-400">${Number(project.translated_percent || 0).toFixed(1)}%</span>
        </div>
      </button>
    `;
    })
    .join("");
}

function selectActiveWeblateProject(projectSlug: string): void {
  weblateWorkspaceState.activeProjectSlug = projectSlug;
  weblateWorkspaceState.workbenchUnits = [];
  weblateWorkspaceState.historyPage = 1;
  renderProjectsSidebar();
  renderActiveProjectWorkspace();
}

function renderActiveProjectWorkspace(): void {
  const emptyState = document.getElementById("wbEmptyProjectState");
  const workspace = document.getElementById("wbActiveProjectWorkspace");
  const activeProject = getActiveWeblateProject();

  if (!activeProject) {
    emptyState?.classList.remove("hidden");
    workspace?.classList.add("hidden");
    return;
  }

  emptyState?.classList.add("hidden");
  workspace?.classList.remove("hidden");

  const titleEl = document.getElementById("wbActiveProjectTitle");
  const slugBadgeEl = document.getElementById("wbActiveProjectSlugBadge");
  const langBadgeEl = document.getElementById("wbActiveProjectLangBadge");
  const contextEl = document.getElementById("wbActiveProjectContextPreview");
  const percentEl = document.getElementById("wbProjectStatPercent");
  const stringsEl = document.getElementById("wbProjectStatStrings");
  const wordsEl = document.getElementById("wbProjectStatWords");
  const collabsEl = document.getElementById("wbProjectStatCollabs");
  const defaultsEl = document.getElementById("wbProjectStatDefaults");

  if (titleEl) titleEl.textContent = activeProject.name;
  if (slugBadgeEl) slugBadgeEl.textContent = activeProject.slug;
  if (langBadgeEl) langBadgeEl.textContent = activeProject.language_code;
  if (contextEl) {
    contextEl.textContent =
      activeProject.ai_context || "Sin contexto IA definido.";
  }
  if (percentEl) {
    percentEl.textContent = `${Number(activeProject.translated_percent || 0).toFixed(1)}%`;
  }
  if (stringsEl) {
    stringsEl.textContent = Number(
      activeProject.hosted_strings || 0,
    ).toLocaleString("es-ES");
  }
  if (wordsEl) {
    wordsEl.textContent = Number(
      activeProject.hosted_words || 0,
    ).toLocaleString("es-ES");
  }
  if (collabsEl) {
    collabsEl.textContent = Number(
      activeProject.collaborators_count || 0,
    ).toLocaleString("es-ES");
  }
  if (defaultsEl) {
    defaultsEl.textContent = `L:${activeProject.batch_size} · C:${activeProject.concurrency} · ${activeProject.delay_ms}ms`;
  }

  renderImportedComponentsGrid();
  syncWorkbenchComponentDropdown();
  renderWorkbenchUnitsList();
  if (weblateWorkspaceState.activeTab === "history") {
    void loadProjectHistoryTable();
  }
}

function renderImportedComponentsGrid(): void {
  const grid = document.getElementById("wbImportedComponentsGrid");
  const activeProject = getActiveWeblateProject();
  if (!grid || !activeProject) {
    return;
  }

  const filterText = weblateWorkspaceState.componentFilterQuery
    .trim()
    .toLowerCase();
  const filteredComponents = activeProject.components.filter((comp) => {
    if (!filterText) {
      return true;
    }
    return (
      comp.name.toLowerCase().includes(filterText) ||
      comp.slug.toLowerCase().includes(filterText)
    );
  });

  if (filteredComponents.length === 0) {
    grid.innerHTML = `
      <div class="col-span-full rounded-2xl border border-dashed border-slate-800 p-10 text-center text-xs text-slate-500">
        ${
          activeProject.components.length === 0
            ? 'Este proyecto aún no tiene componentes importados. Haz clic en "+ Importar Componentes".'
            : "Ningún componente coincide con el filtro ingresado."
        }
      </div>
    `;
    return;
  }

  grid.innerHTML = filteredComponents
    .map((comp) => {
      const isEnabled = Number(comp.is_enabled) === 1;
      const effectiveBatch =
        comp.effective_batch_size ??
        comp.batch_size ??
        activeProject.batch_size;
      const effectiveConc =
        comp.effective_concurrency ??
        comp.concurrency ??
        activeProject.concurrency;
      const effectiveDelay =
        comp.effective_delay_ms ?? comp.delay_ms ?? activeProject.delay_ms;

      return `
      <article class="rounded-2xl border ${isEnabled ? "border-slate-800 bg-slate-900/80" : "border-slate-800/60 bg-slate-950/60 opacity-75"} p-4 space-y-3">
        <div class="flex items-start justify-between gap-2">
          <div class="min-w-0">
            <h3 class="text-sm font-bold text-white truncate">${escapeHtml(comp.name)}</h3>
            <p class="font-mono text-[11px] text-slate-400 truncate">${escapeHtml(comp.slug)} · ${escapeHtml(comp.language_code)}</p>
          </div>
          <label class="inline-flex items-center gap-1.5 cursor-pointer shrink-0 text-[11px] text-slate-300">
            <input
              type="checkbox"
              class="wb-comp-toggle-cb h-4 w-4 rounded border-slate-700 bg-slate-950 text-emerald-500"
              data-comp-slug="${escapeHtml(comp.slug)}"
              ${isEnabled ? "checked" : ""}
            />
            <span>${isEnabled ? "Activo" : "Pausado"}</span>
          </label>
        </div>

        <div class="space-y-1">
          <div class="flex items-center justify-between text-xs">
            <span class="text-slate-400">Progreso (${comp.translated_strings}/${comp.total_strings} cad.)</span>
            <span class="font-mono font-bold text-emerald-400">${Number(comp.translated_percent || 0).toFixed(1)}%</span>
          </div>
          <div class="h-2 w-full overflow-hidden rounded-full bg-slate-950">
            <div
              class="h-full rounded-full bg-emerald-500 transition-all"
              style="width: ${Math.min(100, Math.max(0, Number(comp.translated_percent || 0)))}%"
            ></div>
          </div>
        </div>

        <div class="grid grid-cols-3 gap-2 rounded-xl border border-slate-800/80 bg-slate-950/70 p-2.5 text-center">
          <div>
            <p class="text-[10px] text-slate-500">Sin traducir</p>
            <p class="font-mono text-xs font-bold text-amber-300">${comp.untranslated_strings}</p>
          </div>
          <div>
            <p class="text-[10px] text-slate-500">Incompletas</p>
            <p class="font-mono text-xs font-bold text-slate-200">${comp.unfinished_strings}</p>
          </div>
          <div>
            <p class="text-[10px] text-slate-500">Config</p>
            <p class="font-mono text-[11px] text-slate-300">L:${effectiveBatch} C:${effectiveConc} ${effectiveDelay}ms</p>
          </div>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
          <button
            type="button"
            class="wb-comp-execute-btn rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
            data-comp-slug="${escapeHtml(comp.slug)}"
            ${!isEnabled ? "disabled" : ""}
          >
            Traducir Todo (Auto)
          </button>

          <div class="flex items-center gap-1.5">
            <button
              type="button"
              class="wb-comp-workbench-btn rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-[11px] text-slate-200 hover:bg-slate-700"
              data-comp-slug="${escapeHtml(comp.slug)}"
            >
              Revisar
            </button>
            <button
              type="button"
              class="wb-comp-config-btn rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-[11px] text-slate-200 hover:bg-slate-700"
              data-comp-slug="${escapeHtml(comp.slug)}"
            >
              Ajustes
            </button>
            <button
              type="button"
              class="wb-comp-refresh-btn rounded-lg border border-slate-700 bg-slate-800 px-2 py-1.5 text-[11px] text-slate-300 hover:bg-slate-700"
              data-comp-slug="${escapeHtml(comp.slug)}"
              title="Actualizar métricas"
            >
              ↻
            </button>
            <button
              type="button"
              class="wb-comp-delete-btn rounded-lg border border-rose-900/60 bg-rose-950/40 px-2 py-1.5 text-[11px] text-rose-300 hover:bg-rose-900/50"
              data-comp-slug="${escapeHtml(comp.slug)}"
              title="Quitar componente"
            >
              ✕
            </button>
          </div>
        </div>
      </article>
    `;
    })
    .join("");
}

function switchActiveWorkspaceTab(tab: ActiveWorkspaceTab): void {
  weblateWorkspaceState.activeTab = tab;

  document.querySelectorAll<HTMLButtonElement>(".wb-tab-btn").forEach((btn) => {
    const isTarget = btn.dataset.wbTab === tab;
    btn.className = isTarget
      ? "wb-tab-btn rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white"
      : "wb-tab-btn rounded-xl border border-slate-800 bg-slate-900 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800";
  });

  document
    .getElementById("wbTabComponents")
    ?.classList.toggle("hidden", tab !== "components");
  document
    .getElementById("wbTabWorkbench")
    ?.classList.toggle("hidden", tab !== "workbench");
  document
    .getElementById("wbTabHistory")
    ?.classList.toggle("hidden", tab !== "history");

  if (tab === "history") {
    void loadProjectHistoryTable();
  }
}

async function loadProjectHistoryTable(): Promise<void> {
  const activeProject = getActiveWeblateProject();
  const tbody = document.getElementById("wbHistoryTableBody");
  if (!activeProject || !tbody) {
    return;
  }

  try {
    const report = await fetchWeblateCyclesTelemetryApi({
      projectSlug: activeProject.slug,
      cycleDate: weblateWorkspaceState.historyDateFilter,
      page: weblateWorkspaceState.historyPage,
      pageSize: weblateWorkspaceState.historyPageSize,
    });

    weblateWorkspaceState.historyTotalPages = Math.max(
      1,
      report.pagination.totalPages || 1,
    );

    const totalCyclesEl = document.getElementById("wbHistoryTotalCycles");
    const totalTranslatedEl = document.getElementById(
      "wbHistoryTotalTranslated",
    );
    const totalTokensEl = document.getElementById("wbHistoryTotalTokens");
    const totalDurationEl = document.getElementById("wbHistoryTotalDuration");
    const pageInfoEl = document.getElementById("wbHistoryPageInfo");

    if (totalCyclesEl) {
      totalCyclesEl.textContent =
        report.summary.totalCycles.toLocaleString("es-ES");
    }
    if (totalTranslatedEl) {
      totalTranslatedEl.textContent =
        report.summary.totalStringsTranslated.toLocaleString("es-ES");
    }
    if (totalTokensEl) {
      totalTokensEl.textContent =
        report.summary.totalTokens.toLocaleString("es-ES");
    }
    if (totalDurationEl) {
      totalDurationEl.textContent = formatDurationMs(
        report.summary.totalDurationMs,
      );
    }
    if (pageInfoEl) {
      pageInfoEl.textContent = `Página ${weblateWorkspaceState.historyPage} de ${weblateWorkspaceState.historyTotalPages}`;
    }

    if (report.cycles.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="8" class="px-4 py-8 text-center text-slate-500">
            No hay ciclos registrados para este proyecto.
          </td>
        </tr>
      `;
      return;
    }

    tbody.innerHTML = report.cycles
      .map(
        (cycle) => `
      <tr class="hover:bg-slate-800/40">
        <td class="px-4 py-3 font-mono text-indigo-300">
          #${cycle.id}
          <span class="block text-[10px] text-slate-500">${escapeHtml(cycle.cycle_date)}</span>
        </td>
        <td class="px-4 py-3 font-mono text-slate-200">${escapeHtml(cycle.component_slug)}</td>
        <td class="px-4 py-3 font-mono text-slate-300">
          ${escapeHtml(cycle.llm_provider)}
          ${cycle.llm_model ? `<span class="block text-[10px] text-slate-500">${escapeHtml(cycle.llm_model)}</span>` : ""}
        </td>
        <td class="px-4 py-3 font-mono text-slate-300">${cycle.batches_completed}/${cycle.batches_total}</td>
        <td class="px-4 py-3 font-mono text-emerald-400">
          ${cycle.strings_translated} ok
          ${cycle.strings_failed > 0 ? `<span class="text-rose-400"> · ${cycle.strings_failed} err</span>` : ""}
        </td>
        <td class="px-4 py-3 font-mono text-amber-300">${Number(cycle.total_tokens || 0).toLocaleString("es-ES")}</td>
        <td class="px-4 py-3">
          <span class="rounded px-2 py-0.5 font-mono text-[11px] ${
            cycle.status === "completed"
              ? "bg-emerald-950 text-emerald-300"
              : cycle.status === "running"
                ? "bg-amber-950 text-amber-300"
                : "bg-rose-950 text-rose-300"
          }">
            ${escapeHtml(cycle.status)}
          </span>
        </td>
        <td class="px-4 py-3 text-right">
          <button
            type="button"
            class="wb-cycle-detail-btn rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] text-slate-200 hover:bg-slate-700"
            data-cycle-id="${cycle.id}"
          >
            Ver logs
          </button>
        </td>
      </tr>
    `,
      )
      .join("");
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Error cargando historial";
    tbody.innerHTML = `
      <tr>
        <td colspan="8" class="px-4 py-6 text-center text-rose-400">${escapeHtml(message)}</td>
      </tr>
    `;
  }
}

function getOrCreateDynamicModalHost(): HTMLElement {
  let host = document.getElementById("wbDynamicModalHost");
  if (!host) {
    host = document.createElement("div");
    host.id = "wbDynamicModalHost";
    document.body.appendChild(host);
  }
  return host;
}

function closeDynamicModal(): void {
  const host = document.getElementById("wbDynamicModalHost");
  if (host) {
    host.innerHTML = "";
  }
}

function openProjectFormModal(
  existingProject: WeblateProjectRecord | null,
): void {
  const host = getOrCreateDynamicModalHost();
  const isEdit = Boolean(existingProject);
  let currentRemotePage = 1;
  let currentRemoteTotalPages = 1;

  host.innerHTML = `
    <div class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
      <div class="w-full max-w-2xl rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto">
        <div class="flex items-center justify-between border-b border-slate-800 pb-3">
          <h3 class="text-base font-bold text-white">
            ${isEdit ? `Editar Proyecto: ${escapeHtml(existingProject?.name || "")}` : "Agregar Proyecto Weblate (con trabajos en Español)"}
          </h3>
          <button type="button" id="wbCloseModalBtn" class="text-slate-400 hover:text-white text-sm">✕</button>
        </div>

        ${
          !isEdit
            ? `
          <div class="space-y-2 rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
            <div class="flex items-center justify-between">
              <label class="block text-xs font-semibold text-emerald-300">
                Proyectos disponibles con cadenas pendientes en Español (es)
              </label>
              <span id="wbRemoteProjectsTotalInfo" class="font-mono text-[11px] text-slate-400"></span>
            </div>
            <div class="flex gap-2">
              <input
                type="text"
                id="wbRemoteProjectSearchInput"
                placeholder="Filtrar por nombre o slug (ej. galette, flarum, nextcloud)..."
                class="flex-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
              />
              <button
                type="button"
                id="wbRemoteProjectSearchBtn"
                class="rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
              >
                Buscar
              </button>
            </div>
            <div id="wbRemoteProjectsResults" class="max-h-56 overflow-y-auto space-y-1.5 pt-1"></div>
            <div class="flex items-center justify-between border-t border-slate-800 pt-2">
              <span id="wbRemoteProjectsPageLabel" class="font-mono text-[11px] text-slate-400">Página 1 de 1</span>
              <div class="flex items-center gap-2">
                <button
                  type="button"
                  id="wbRemoteProjectsPrevBtn"
                  disabled
                  class="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] text-slate-300 hover:bg-slate-800 disabled:opacity-40"
                >
                  ← Anterior (10)
                </button>
                <button
                  type="button"
                  id="wbRemoteProjectsNextBtn"
                  disabled
                  class="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] text-slate-300 hover:bg-slate-800 disabled:opacity-40"
                >
                  Siguiente (10) →
                </button>
              </div>
            </div>
          </div>
        `
            : ""
        }

        <form data-wb-dynamic-project-form="true" data-is-edit="${isEdit ? "true" : "false"}" class="space-y-3">
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="mb-1 block text-xs text-slate-400">Slug del proyecto *</label>
              <input
                type="text"
                name="slug"
                value="${escapeHtml(existingProject?.slug || "")}"
                ${isEdit ? "readonly" : "required"}
                placeholder="galette"
                class="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white"
              />
            </div>
            <div>
              <label class="mb-1 block text-xs text-slate-400">Idioma objetivo</label>
              <input
                type="text"
                name="languageCode"
                value="${escapeHtml(existingProject?.language_code || "es")}"
                class="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white"
              />
            </div>
          </div>

          <div>
            <label class="mb-1 block text-xs text-slate-400">Nombre visible</label>
            <input
              type="text"
              name="name"
              value="${escapeHtml(existingProject?.name || "")}"
              placeholder="Galette"
              class="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
            />
          </div>

          <div>
            <label class="mb-1 block text-xs text-slate-400">Contexto IA del dominio</label>
            <textarea
              name="aiContext"
              rows="2"
              placeholder="Ej. Software de gestión de asociaciones..."
              class="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
            >${escapeHtml(existingProject?.ai_context || "")}</textarea>
          </div>

          <div class="grid grid-cols-3 gap-3">
            <div>
              <label class="mb-1 block text-xs text-slate-400">Tamaño lote</label>
              <input
                type="number"
                name="batchSize"
                min="1"
                max="100"
                value="${existingProject?.batch_size ?? 5}"
                class="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white"
              />
            </div>
            <div>
              <label class="mb-1 block text-xs text-slate-400">Concurrencia</label>
              <input
                type="number"
                name="concurrency"
                min="1"
                max="10"
                value="${existingProject?.concurrency ?? 2}"
                class="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white"
              />
            </div>
            <div>
              <label class="mb-1 block text-xs text-slate-400">Delay (ms)</label>
              <input
                type="number"
                name="delayMs"
                min="0"
                value="${existingProject?.delay_ms ?? 500}"
                class="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white"
              />
            </div>
          </div>

          <div id="wbModalFormFeedback" class="hidden rounded-xl border border-rose-500/40 bg-rose-950/50 px-3 py-2 text-xs text-rose-200"></div>

          <div class="flex justify-end gap-2 pt-3 border-t border-slate-800">
            <button
              type="button"
              id="wbCancelProjectModalBtn"
              class="rounded-xl border border-slate-700 px-4 py-2 text-xs text-slate-300 hover:bg-slate-800"
            >
              Cancelar
            </button>
            <button
              type="submit"
              data-wb-submit-project="true"
              class="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
            >
              Guardar Proyecto
            </button>
          </div>
        </form>
      </div>
    </div>
  `;

  host
    .querySelector("#wbCloseModalBtn")
    ?.addEventListener("click", closeDynamicModal);
  host
    .querySelector("#wbCancelProjectModalBtn")
    ?.addEventListener("click", closeDynamicModal);

  const loadSpanishRemoteProjectsPage = async (
    targetPage: number,
  ): Promise<void> => {
    const searchInput = host.querySelector<HTMLInputElement>(
      "#wbRemoteProjectSearchInput",
    );
    const resultsBox = host.querySelector<HTMLElement>(
      "#wbRemoteProjectsResults",
    );
    const totalInfoEl = host.querySelector<HTMLElement>(
      "#wbRemoteProjectsTotalInfo",
    );
    const pageLabelEl = host.querySelector<HTMLElement>(
      "#wbRemoteProjectsPageLabel",
    );
    const prevBtn = host.querySelector<HTMLButtonElement>(
      "#wbRemoteProjectsPrevBtn",
    );
    const nextBtn = host.querySelector<HTMLButtonElement>(
      "#wbRemoteProjectsNextBtn",
    );

    if (!resultsBox) {
      return;
    }

    resultsBox.innerHTML =
      '<p class="py-4 text-center text-[11px] text-slate-400">Buscando proyectos con traducciones pendientes al español...</p>';
    if (prevBtn) prevBtn.disabled = true;
    if (nextBtn) nextBtn.disabled = true;

    try {
      const response = await searchRemoteProjectsApi(
        searchInput?.value.trim() || "",
        targetPage,
        10,
      );

      currentRemotePage = response.pagination.page;
      currentRemoteTotalPages = response.pagination.totalPages;

      if (totalInfoEl) {
        totalInfoEl.textContent = `${response.pagination.totalItems} encontrados`;
      }
      if (pageLabelEl) {
        pageLabelEl.textContent = `Página ${currentRemotePage} de ${currentRemoteTotalPages}`;
      }
      if (prevBtn) {
        prevBtn.disabled = !response.pagination.hasPrev;
      }
      if (nextBtn) {
        nextBtn.disabled = !response.pagination.hasNext;
      }

      if (response.projects.length === 0) {
        resultsBox.innerHTML =
          '<p class="py-4 text-center text-[11px] text-slate-500">No se encontraron proyectos con cadenas pendientes en español para esta búsqueda.</p>';
        return;
      }

      resultsBox.innerHTML = response.projects
        .map(
          (proj) => `
          <button
            type="button"
            class="wb-pick-remote-proj w-full text-left rounded-xl border border-slate-800 bg-slate-900/90 px-3 py-2 text-xs hover:border-emerald-500 transition flex items-center justify-between gap-2"
            data-slug="${escapeHtml(proj.slug)}"
            data-name="${escapeHtml(proj.name)}"
            data-lang="${escapeHtml(proj.spanishLanguageCode || "es")}"
          >
            <div class="min-w-0">
              <p class="font-semibold text-white truncate">${escapeHtml(proj.name)}</p>
              <p class="font-mono text-[11px] text-slate-400 truncate">${escapeHtml(proj.slug)} · idioma: ${escapeHtml(proj.spanishLanguageCode || "es")}</p>
            </div>
            <div class="text-right font-mono text-[11px] shrink-0">
              <span class="rounded bg-amber-950/80 border border-amber-700/60 px-2 py-0.5 text-amber-300">
                ${proj.spanishPendingStrings.toLocaleString("es-ES")} pend.
              </span>
              <span class="block text-[10px] text-emerald-400 mt-0.5">${proj.spanishTranslatedPercent}% listo</span>
            </div>
          </button>
        `,
        )
        .join("");

      resultsBox
        .querySelectorAll<HTMLButtonElement>(".wb-pick-remote-proj")
        .forEach((btn) => {
          btn.addEventListener("click", () => {
            const slugField =
              host.querySelector<HTMLInputElement>('input[name="slug"]');
            const nameField =
              host.querySelector<HTMLInputElement>('input[name="name"]');
            const langField = host.querySelector<HTMLInputElement>(
              'input[name="languageCode"]',
            );
            if (slugField) slugField.value = btn.dataset.slug || "";
            if (nameField) nameField.value = btn.dataset.name || "";
            if (langField) langField.value = btn.dataset.lang || "es";
          });
        });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Error buscando proyectos";
      resultsBox.innerHTML = `<p class="py-4 text-center text-[11px] text-rose-400">${escapeHtml(message)}</p>`;
    }
  };

  if (!isEdit) {
    host
      .querySelector("#wbRemoteProjectSearchBtn")
      ?.addEventListener("click", () => {
        void loadSpanishRemoteProjectsPage(1);
      });

    host
      .querySelector("#wbRemoteProjectSearchInput")
      ?.addEventListener("keydown", (event) => {
        if ((event as KeyboardEvent).key === "Enter") {
          event.preventDefault();
          void loadSpanishRemoteProjectsPage(1);
        }
      });

    host
      .querySelector("#wbRemoteProjectsPrevBtn")
      ?.addEventListener("click", () => {
        if (currentRemotePage > 1) {
          void loadSpanishRemoteProjectsPage(currentRemotePage - 1);
        }
      });

    host
      .querySelector("#wbRemoteProjectsNextBtn")
      ?.addEventListener("click", () => {
        if (currentRemotePage < currentRemoteTotalPages) {
          void loadSpanishRemoteProjectsPage(currentRemotePage + 1);
        }
      });

    void loadSpanishRemoteProjectsPage(1);
  }
}

async function openImportComponentsModal(): Promise<void> {
  const activeProject = getActiveWeblateProject();
  if (!activeProject) {
    return;
  }

  const host = getOrCreateDynamicModalHost();
  host.innerHTML = `
    <div class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
      <div class="w-full max-w-3xl rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl space-y-4">
        <div class="flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <h3 class="text-base font-bold text-white">
              Importar Componentes · ${escapeHtml(activeProject.name)}
            </h3>
            <p class="text-[11px] text-slate-400">
              Métricas calculadas para el idioma objetivo <span class="font-mono text-emerald-300">${escapeHtml(activeProject.language_code)}</span>
            </p>
          </div>
          <button type="button" id="wbCloseImportModalBtn" class="text-slate-400 hover:text-white text-sm">✕</button>
        </div>

        <div>
          <input
            type="text"
            id="wbFilterRemoteComponentsInput"
            placeholder="Filtrar componentes por nombre o slug..."
            class="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
          />
        </div>

        <div id="wbImportComponentsBody" class="max-h-96 overflow-y-auto space-y-2 text-xs text-slate-400">
          Consultando estadísticas de cadenas, palabras y caracteres en Weblate...
        </div>

        <div class="flex items-center justify-between border-t border-slate-800 pt-3">
          <button
            type="button"
            id="wbImportAllComponentsBtn"
            class="rounded-xl border border-indigo-600/60 bg-indigo-950/50 px-3.5 py-2 text-xs font-semibold text-indigo-300 hover:bg-indigo-900/60"
          >
            Importar Todos
          </button>
          <div class="flex gap-2">
            <button
              type="button"
              id="wbCancelImportModalBtn"
              class="rounded-xl border border-slate-700 px-4 py-2 text-xs text-slate-300 hover:bg-slate-800"
            >
              Cancelar
            </button>
            <button
              type="button"
              id="wbConfirmImportSelectedBtn"
              class="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
            >
              Importar Seleccionados
            </button>
          </div>
        </div>
      </div>
    </div>
  `;

  host
    .querySelector("#wbCloseImportModalBtn")
    ?.addEventListener("click", closeDynamicModal);
  host
    .querySelector("#wbCancelImportModalBtn")
    ?.addEventListener("click", closeDynamicModal);

  const listBody = host.querySelector<HTMLElement>("#wbImportComponentsBody");
  const filterInput = host.querySelector<HTMLInputElement>(
    "#wbFilterRemoteComponentsInput",
  );
  if (!listBody) {
    return;
  }

  try {
    const remoteComponents = await fetchRemoteProjectComponentsApi(
      activeProject.slug,
    );
    if (remoteComponents.length === 0) {
      listBody.innerHTML =
        '<p class="py-6 text-center text-slate-500">No se encontraron componentes en este proyecto.</p>';
      return;
    }

    const renderRemoteList = (queryText = ""): void => {
      const normalized = queryText.trim().toLowerCase();
      const visibleItems = normalized
        ? remoteComponents.filter(
            (comp) =>
              String(comp.name || "")
                .toLowerCase()
                .includes(normalized) ||
              String(comp.slug || "")
                .toLowerCase()
                .includes(normalized),
          )
        : remoteComponents;

      if (visibleItems.length === 0) {
        listBody.innerHTML =
          '<p class="py-6 text-center text-slate-500">Ningún componente coincide con el filtro.</p>';
        return;
      }

      listBody.innerHTML = visibleItems
        .map((comp) => {
          const translatedStrings = Number(comp.translatedStrings ?? 0);
          const totalStrings = Number(comp.totalStrings ?? 0);
          const unfinishedStrings =
            typeof comp.unfinishedStrings === "number"
              ? comp.unfinishedStrings
              : Math.max(0, totalStrings - translatedStrings);

          const translatedWords = Number(comp.translatedWords ?? 0);
          const totalWords = Number(comp.totalWords ?? 0);
          const unfinishedWords =
            typeof comp.unfinishedWords === "number"
              ? comp.unfinishedWords
              : Math.max(0, totalWords - translatedWords);

          const translatedChars = Number(comp.translatedChars ?? 0);
          const totalChars = Number(comp.totalChars ?? 0);
          const unfinishedChars =
            typeof comp.unfinishedChars === "number"
              ? comp.unfinishedChars
              : Math.max(0, totalChars - translatedChars);

          const translatedPercent =
            totalStrings > 0
              ? Number(((translatedStrings / totalStrings) * 100).toFixed(1))
              : Number(comp.translatedPercent ?? 0);

          const langCode = String(
            comp.languageCode || activeProject.language_code || "es",
          );

          return `
        <label class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/80 p-3.5 cursor-pointer hover:border-slate-700">
          <div class="flex items-start gap-3 min-w-0">
            <input
              type="checkbox"
              class="wb-remote-comp-cb mt-0.5 h-4 w-4 rounded border-slate-700 bg-slate-950 text-emerald-500"
              value="${escapeHtml(comp.slug)}"
              ${comp.isImported ? "checked" : ""}
            />
            <div class="min-w-0 space-y-1">
              <div class="flex items-center gap-2">
                <p class="font-semibold text-white truncate">${escapeHtml(comp.name || comp.slug)}</p>
                <span class="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">${escapeHtml(langCode)}</span>
              </div>
              <p class="font-mono text-[11px] text-slate-400 truncate">${escapeHtml(comp.slug)}</p>
              <div class="flex flex-wrap gap-x-3 gap-y-1 pt-0.5 font-mono text-[11px] text-slate-400">
                <span>Cadenas: <strong class="text-slate-200">${translatedStrings.toLocaleString("es-ES")}/${totalStrings.toLocaleString("es-ES")}</strong></span>
                <span>Palabras: <strong class="text-slate-200">${translatedWords.toLocaleString("es-ES")}/${totalWords.toLocaleString("es-ES")}</strong> (<span class="text-amber-300">${unfinishedWords.toLocaleString("es-ES")} faltan</span>)</span>
                <span>Caracteres: <strong class="text-slate-200">${translatedChars.toLocaleString("es-ES")}/${totalChars.toLocaleString("es-ES")}</strong> (<span class="text-amber-300">${unfinishedChars.toLocaleString("es-ES")} faltan</span>)</span>
              </div>
            </div>
          </div>
          <div class="text-right font-mono text-[11px] shrink-0 pl-7 sm:pl-0">
            <span class="text-sm font-bold text-emerald-400">${translatedPercent}%</span>
            <span class="block rounded bg-amber-950/70 border border-amber-800/50 px-2 py-0.5 text-amber-300 mt-1">
              ${unfinishedStrings.toLocaleString("es-ES")} cad. faltan
            </span>
          </div>
        </label>
      `;
        })
        .join("");
    };
    renderRemoteList();

    filterInput?.addEventListener("input", () => {
      renderRemoteList(filterInput.value);
    });

    host
      .querySelector("#wbConfirmImportSelectedBtn")
      ?.addEventListener("click", async () => {
        const selectedSlugs = Array.from(
          listBody.querySelectorAll<HTMLInputElement>(
            ".wb-remote-comp-cb:checked",
          ),
        ).map((cb) => cb.value);

        await importWeblateComponentsApi(
          activeProject.slug,
          selectedSlugs,
          false,
        );
        closeDynamicModal();
        await reloadSavedProjects(activeProject.slug);
        showWeblateBanner(
          `Importados ${selectedSlugs.length} componentes.`,
          "success",
        );
      });

    host
      .querySelector("#wbImportAllComponentsBtn")
      ?.addEventListener("click", async () => {
        const outcome = await importWeblateComponentsApi(
          activeProject.slug,
          [],
          true,
        );
        closeDynamicModal();
        await reloadSavedProjects(activeProject.slug);
        showWeblateBanner(
          `Importados ${outcome.importedCount} componentes.`,
          "success",
        );
      });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Error cargando componentes";
    listBody.innerHTML = `<p class="py-6 text-center text-rose-400">${escapeHtml(message)}</p>`;
  }
}

function openComponentSettingsModal(component: WeblateComponentRecord): void {
  const activeProject = getActiveWeblateProject();
  if (!activeProject) {
    return;
  }

  const host = getOrCreateDynamicModalHost();
  host.innerHTML = `
    <div class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
      <div class="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl space-y-4">
        <div class="flex items-center justify-between border-b border-slate-800 pb-3">
          <h3 class="text-base font-bold text-white">
            Ajustes · ${escapeHtml(component.name)}
          </h3>
          <button type="button" id="wbCloseCompModalBtn" class="text-slate-400 hover:text-white text-sm">✕</button>
        </div>

        <form data-wb-dynamic-comp-form="true" data-comp-slug="${escapeHtml(component.slug)}" class="space-y-3">
          <div>
            <label class="mb-1 block text-xs text-slate-400">Idioma objetivo</label>
            <input
              type="text"
              name="languageCode"
              value="${escapeHtml(component.language_code)}"
              class="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white"
            />
          </div>
          <div class="grid grid-cols-3 gap-3">
            <div>
              <label class="mb-1 block text-xs text-slate-400">Lote</label>
              <input
                type="number"
                name="batchSize"
                value="${component.batch_size ?? activeProject.batch_size}"
                class="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white"
              />
            </div>
            <div>
              <label class="mb-1 block text-xs text-slate-400">Concurrencia</label>
              <input
                type="number"
                name="concurrency"
                value="${component.concurrency ?? activeProject.concurrency}"
                class="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white"
              />
            </div>
            <div>
              <label class="mb-1 block text-xs text-slate-400">Delay (ms)</label>
              <input
                type="number"
                name="delayMs"
                value="${component.delay_ms ?? activeProject.delay_ms}"
                class="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white"
              />
            </div>
          </div>

          <div class="flex justify-end gap-2 pt-3 border-t border-slate-800">
            <button
              type="button"
              id="wbCancelCompModalBtn"
              class="rounded-xl border border-slate-700 px-4 py-2 text-xs text-slate-300 hover:bg-slate-800"
            >
              Cancelar
            </button>
            <button
              type="submit"
              class="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
            >
              Guardar Ajustes
            </button>
          </div>
        </form>
      </div>
    </div>
  `;

  host
    .querySelector("#wbCloseCompModalBtn")
    ?.addEventListener("click", closeDynamicModal);
  host
    .querySelector("#wbCancelCompModalBtn")
    ?.addEventListener("click", closeDynamicModal);
}

function openCycleLogsModal(
  cycleId: number,
  logs: Array<{ timestamp: string; level: string; message: string }>,
): void {
  const host = getOrCreateDynamicModalHost();
  host.innerHTML = `
    <div class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
      <div class="w-full max-w-2xl rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl space-y-4">
        <div class="flex items-center justify-between border-b border-slate-800 pb-3">
          <h3 class="text-base font-bold text-white">Bitácora · Ciclo #${cycleId}</h3>
          <button type="button" id="wbCloseLogsModalBtn" class="text-slate-400 hover:text-white text-sm">✕</button>
        </div>

        <div class="max-h-96 overflow-y-auto rounded-xl border border-slate-800 bg-slate-950 p-3 font-mono text-xs space-y-1.5">
          ${
            logs.length === 0
              ? '<p class="text-slate-500">Sin registros detallados en este ciclo.</p>'
              : logs
                  .map(
                    (entry) => `
                  <div class="${
                    entry.level === "error"
                      ? "text-rose-400"
                      : entry.level === "warning"
                        ? "text-amber-300"
                        : entry.level === "success"
                          ? "text-emerald-400"
                          : "text-slate-300"
                  }">
                    <span class="text-slate-500">[${escapeHtml(entry.timestamp)}]</span> ${escapeHtml(entry.message)}
                  </div>
                `,
                  )
                  .join("")
          }
        </div>
      </div>
    </div>
  `;

  host
    .querySelector("#wbCloseLogsModalBtn")
    ?.addEventListener("click", closeDynamicModal);
}

async function startAutomatedComponentExecution(
  componentSlug: string,
): Promise<void> {
  const activeProject = getActiveWeblateProject();
  if (!activeProject) {
    return;
  }

  const maxBatchesInput = document.getElementById(
    "wbMaxBatchesInput",
  ) as HTMLInputElement | null;
  const maxBatches = Number(maxBatchesInput?.value) || 0;

  const host = getOrCreateDynamicModalHost();
  host.innerHTML = `
    <div class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
      <div class="w-full max-w-2xl rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl space-y-4">
        <div class="flex items-center justify-between border-b border-slate-800 pb-3">
          <h3 class="text-base font-bold text-white">
            Ejecución Automática · ${escapeHtml(componentSlug)}
          </h3>
          <button type="button" id="wbCloseExecModalBtn" class="text-slate-400 hover:text-white text-sm">✕</button>
        </div>

        <div class="grid grid-cols-3 gap-3 rounded-xl border border-slate-800 bg-slate-950 p-3 text-center">
          <div>
            <p class="text-[11px] text-slate-400">Lotes</p>
            <p id="wbExecBatchesText" class="font-mono text-sm font-bold text-white">0 / 0</p>
          </div>
          <div>
            <p class="text-[11px] text-slate-400">Traducidas</p>
            <p id="wbExecTranslatedText" class="font-mono text-sm font-bold text-emerald-400">0</p>
          </div>
          <div>
            <p class="text-[11px] text-slate-400">Fallidas</p>
            <p id="wbExecFailedText" class="font-mono text-sm font-bold text-rose-400">0</p>
          </div>
        </div>

        <div id="wbExecLiveLogsBox" class="h-64 overflow-y-auto rounded-xl border border-slate-800 bg-slate-950 p-3 font-mono text-xs space-y-1.5 text-slate-300">
          <div>Conectando flujo de ejecución...</div>
        </div>

        <div class="flex justify-end gap-2 border-t border-slate-800 pt-3">
          <button
            type="button"
            id="wbStopExecCycleBtn"
            class="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-500"
          >
            Detener Proceso
          </button>
        </div>
      </div>
    </div>
  `;

  const abortController = new AbortController();
  weblateWorkspaceState.executionAbortController = abortController;
  weblateWorkspaceState.activeExecutionCycleId = null;

  const logsBox = host.querySelector<HTMLElement>("#wbExecLiveLogsBox");
  const batchesText = host.querySelector<HTMLElement>("#wbExecBatchesText");
  const translatedText = host.querySelector<HTMLElement>(
    "#wbExecTranslatedText",
  );
  const failedText = host.querySelector<HTMLElement>("#wbExecFailedText");
  const stopBtn = host.querySelector<HTMLButtonElement>("#wbStopExecCycleBtn");

  host
    .querySelector("#wbCloseExecModalBtn")
    ?.addEventListener("click", closeDynamicModal);

  stopBtn?.addEventListener("click", async () => {
    stopBtn.disabled = true;
    stopBtn.textContent = "Deteniendo...";
    if (weblateWorkspaceState.activeExecutionCycleId) {
      try {
        await stopWeblateCycleApi(weblateWorkspaceState.activeExecutionCycleId);
      } catch {}
    }
    abortController.abort();
  });

  try {
    await streamComponentExecutionApi(
      {
        projectSlug: activeProject.slug,
        componentSlug,
        maxBatches,
        preferredProvider: weblateWorkspaceState.preferredProvider,
        preferredModel: weblateWorkspaceState.preferredModel,
        complexProvider: weblateWorkspaceState.complexProvider,
        complexModel: weblateWorkspaceState.complexModel,
        clientDate: getLocalDateString(),
      },
      (event) => {
        if (event.cycleId) {
          weblateWorkspaceState.activeExecutionCycleId = event.cycleId;
        }
        if (
          batchesText &&
          typeof event.batchesCompleted === "number" &&
          typeof event.batchesTotal === "number"
        ) {
          batchesText.textContent = `${event.batchesCompleted} / ${event.batchesTotal}`;
        }
        if (translatedText && typeof event.stringsTranslated === "number") {
          translatedText.textContent = String(event.stringsTranslated);
        }
        if (failedText && typeof event.stringsFailed === "number") {
          failedText.textContent = String(event.stringsFailed);
        }
        if (logsBox && event.log) {
          const line = document.createElement("div");
          line.className =
            event.log.level === "error"
              ? "text-rose-400"
              : event.log.level === "warning"
                ? "text-amber-300"
                : event.log.level === "success"
                  ? "text-emerald-400"
                  : "text-slate-300";
          line.textContent = event.log.message;
          logsBox.appendChild(line);
          logsBox.scrollTop = logsBox.scrollHeight;
        }
      },
      abortController.signal,
    );
  } catch (error) {
    if (!abortController.signal.aborted && logsBox) {
      const errLine = document.createElement("div");
      errLine.className = "text-rose-400";
      errLine.textContent =
        error instanceof Error ? error.message : "Error en ejecución";
      logsBox.appendChild(errLine);
    }
  } finally {
    weblateWorkspaceState.executionAbortController = null;
    if (stopBtn) {
      stopBtn.disabled = true;
      stopBtn.textContent = "Finalizado";
    }
    await reloadSavedProjects(activeProject.slug);
  }
}

async function reloadSavedProjects(
  preferredSelectedSlug?: string,
): Promise<void> {
  weblateWorkspaceState.projects = await fetchSavedWeblateProjects();

  if (preferredSelectedSlug) {
    weblateWorkspaceState.activeProjectSlug = preferredSelectedSlug;
  } else if (
    !weblateWorkspaceState.activeProjectSlug ||
    !weblateWorkspaceState.projects.some(
      (p) => p.slug === weblateWorkspaceState.activeProjectSlug,
    )
  ) {
    weblateWorkspaceState.activeProjectSlug =
      weblateWorkspaceState.projects[0]?.slug || null;
  }

  renderProjectsSidebar();
  renderActiveProjectWorkspace();
}

function bindDelegatedWorkspaceListeners(): void {
  if (globalListenersBound) {
    return;
  }
  globalListenersBound = true;

  document.addEventListener("submit", async (event) => {
    const targetForm = event.target as HTMLFormElement | null;
    if (!targetForm) {
      return;
    }

    if (targetForm.hasAttribute("data-wb-dynamic-project-form")) {
      event.preventDefault();
      const isEdit = targetForm.dataset.isEdit === "true";
      const submitBtn = targetForm.querySelector<HTMLButtonElement>(
        'button[type="submit"]',
      );
      const feedbackBox = targetForm.querySelector<HTMLElement>(
        "#wbModalFormFeedback",
      );

      const slug =
        targetForm
          .querySelector<HTMLInputElement>('input[name="slug"]')
          ?.value.trim() || "";
      const name =
        targetForm
          .querySelector<HTMLInputElement>('input[name="name"]')
          ?.value.trim() || "";
      const languageCode =
        targetForm
          .querySelector<HTMLInputElement>('input[name="languageCode"]')
          ?.value.trim() || "es";
      const aiContext =
        targetForm
          .querySelector<HTMLTextAreaElement>('textarea[name="aiContext"]')
          ?.value.trim() || "";
      const batchSize = Number(
        targetForm.querySelector<HTMLInputElement>('input[name="batchSize"]')
          ?.value || 5,
      );
      const concurrency = Number(
        targetForm.querySelector<HTMLInputElement>('input[name="concurrency"]')
          ?.value || 2,
      );
      const delayMs = Number(
        targetForm.querySelector<HTMLInputElement>('input[name="delayMs"]')
          ?.value || 500,
      );

      if (!slug) {
        if (feedbackBox) {
          feedbackBox.textContent = "El slug del proyecto es obligatorio.";
          feedbackBox.classList.remove("hidden");
        }
        return;
      }

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Guardando...";
      }
      if (feedbackBox) {
        feedbackBox.classList.add("hidden");
      }

      try {
        const saved = await saveWeblateProjectApi({
          slug,
          name,
          languageCode,
          aiContext,
          batchSize,
          concurrency,
          delayMs,
          isEdit,
        });
        closeDynamicModal();
        await reloadSavedProjects(saved.project?.slug || slug);
        showWeblateBanner(
          `Proyecto "${saved.project?.name || name || slug}" guardado correctamente.`,
          "success",
        );
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Error guardando proyecto";
        if (feedbackBox) {
          feedbackBox.textContent = message;
          feedbackBox.classList.remove("hidden");
        }
        showWeblateBanner(message, "error");
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = "Guardar Proyecto";
        }
      }
      return;
    }

    if (targetForm.hasAttribute("data-wb-dynamic-comp-form")) {
      event.preventDefault();
      const activeProject = getActiveWeblateProject();
      const compSlug = targetForm.dataset.compSlug || "";
      if (!activeProject || !compSlug) {
        return;
      }

      const languageCode =
        targetForm
          .querySelector<HTMLInputElement>('input[name="languageCode"]')
          ?.value.trim() || "es";
      const batchSize = Number(
        targetForm.querySelector<HTMLInputElement>('input[name="batchSize"]')
          ?.value || activeProject.batch_size,
      );
      const concurrency = Number(
        targetForm.querySelector<HTMLInputElement>('input[name="concurrency"]')
          ?.value || activeProject.concurrency,
      );
      const delayMs = Number(
        targetForm.querySelector<HTMLInputElement>('input[name="delayMs"]')
          ?.value || activeProject.delay_ms,
      );

      try {
        await updateWeblateComponentApi(activeProject.slug, compSlug, {
          languageCode,
          batchSize,
          concurrency,
          delayMs,
        });
        closeDynamicModal();
        await reloadSavedProjects(activeProject.slug);
        showWeblateBanner("Ajustes del componente guardados.", "success");
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Error guardando ajustes";
        showWeblateBanner(message, "error");
      }
    }
  });

  document.addEventListener("click", (event) => {
    const target = event.target as HTMLElement | null;
    if (!target) {
      return;
    }

    const clickedButton = target.closest("button");
    if (!clickedButton) {
      return;
    }

    const buttonId = clickedButton.id;
    const buttonText = (clickedButton.textContent || "").trim().toLowerCase();

    if (
      buttonId === "wbBtnNewProject" ||
      buttonId === "wbAddProjectBtn" ||
      buttonId === "wbNewProjectBtn" ||
      buttonId === "wbSidebarCreateProjectBtn" ||
      clickedButton.hasAttribute("data-wb-new-project") ||
      buttonText.includes("agregar proyecto") ||
      buttonText.includes("nuevo proyecto")
    ) {
      event.preventDefault();
      openProjectFormModal(null);
      return;
    }

    const sidebarProjectBtn = target.closest<HTMLButtonElement>(
      ".wb-project-sidebar-item",
    );
    if (sidebarProjectBtn) {
      selectActiveWeblateProject(sidebarProjectBtn.dataset.slug || "");
      return;
    }

    if (
      buttonId === "wbBtnOpenImportComponents" ||
      buttonText.includes("importar componentes")
    ) {
      void openImportComponentsModal();
      return;
    }

    if (buttonId === "wbBtnEditActiveProject") {
      const activeProject = getActiveWeblateProject();
      if (activeProject) {
        openProjectFormModal(activeProject);
      }
      return;
    }

    if (buttonId === "wbBtnDeleteActiveProject") {
      const activeProject = getActiveWeblateProject();
      if (!activeProject) {
        return;
      }
      void deleteWeblateProjectApi(activeProject.slug)
        .then(() => reloadSavedProjects())
        .then(() =>
          showWeblateBanner(
            `Proyecto "${activeProject.name}" eliminado.`,
            "info",
          ),
        )
        .catch((error: unknown) =>
          showWeblateBanner(
            error instanceof Error
              ? error.message
              : "Error eliminando proyecto",
            "error",
          ),
        );
      return;
    }

    if (buttonId === "wbBtnRefreshProject") {
      const activeProject = getActiveWeblateProject();
      if (!activeProject) {
        return;
      }
      clickedButton.disabled = true;
      clickedButton.textContent = "Sincronizando...";
      void refreshWeblateProjectApi(activeProject.slug)
        .then(() => reloadSavedProjects(activeProject.slug))
        .then(() =>
          showWeblateBanner(
            "Proyecto y componentes sincronizados con Weblate.",
            "success",
          ),
        )
        .catch((error: unknown) =>
          showWeblateBanner(
            error instanceof Error ? error.message : "Error sincronizando",
            "error",
          ),
        )
        .finally(() => {
          clickedButton.disabled = false;
          clickedButton.textContent = "Sincronizar Weblate";
        });
      return;
    }

    const tabButton = target.closest<HTMLButtonElement>(".wb-tab-btn");
    if (tabButton) {
      switchActiveWorkspaceTab(
        (tabButton.dataset.wbTab || "components") as ActiveWorkspaceTab,
      );
      return;
    }

    const execCompBtn = target.closest<HTMLButtonElement>(
      ".wb-comp-execute-btn",
    );
    if (execCompBtn) {
      void startAutomatedComponentExecution(execCompBtn.dataset.compSlug || "");
      return;
    }

    const reviewCompBtn = target.closest<HTMLButtonElement>(
      ".wb-comp-workbench-btn",
    );
    if (reviewCompBtn) {
      weblateWorkspaceState.workbenchComponentSlug =
        reviewCompBtn.dataset.compSlug || "";
      switchActiveWorkspaceTab("workbench");
      syncWorkbenchComponentDropdown();
      void loadWorkbenchPendingUnits();
      return;
    }

    const configCompBtn = target.closest<HTMLButtonElement>(
      ".wb-comp-config-btn",
    );
    if (configCompBtn) {
      const activeProject = getActiveWeblateProject();
      const comp = activeProject?.components.find(
        (c) => c.slug === configCompBtn.dataset.compSlug,
      );
      if (comp) {
        openComponentSettingsModal(comp);
      }
      return;
    }

    const refreshCompBtn = target.closest<HTMLButtonElement>(
      ".wb-comp-refresh-btn",
    );
    if (refreshCompBtn) {
      const activeProject = getActiveWeblateProject();
      const compSlug = refreshCompBtn.dataset.compSlug || "";
      if (!activeProject || !compSlug) {
        return;
      }
      refreshCompBtn.disabled = true;
      void refreshWeblateComponentApi(activeProject.slug, compSlug)
        .then(() => reloadSavedProjects(activeProject.slug))
        .then(() =>
          showWeblateBanner(
            `Métricas actualizadas para ${compSlug}.`,
            "success",
          ),
        )
        .catch((error: unknown) =>
          showWeblateBanner(
            error instanceof Error ? error.message : "Error actualizando stats",
            "error",
          ),
        )
        .finally(() => {
          refreshCompBtn.disabled = false;
        });
      return;
    }

    const deleteCompBtn = target.closest<HTMLButtonElement>(
      ".wb-comp-delete-btn",
    );
    if (deleteCompBtn) {
      const activeProject = getActiveWeblateProject();
      const compSlug = deleteCompBtn.dataset.compSlug || "";
      if (!activeProject || !compSlug) {
        return;
      }
      void deleteWeblateComponentApi(activeProject.slug, compSlug)
        .then(() => reloadSavedProjects(activeProject.slug))
        .then(() =>
          showWeblateBanner(`Componente ${compSlug} eliminado.`, "info"),
        )
        .catch((error: unknown) =>
          showWeblateBanner(
            error instanceof Error
              ? error.message
              : "Error eliminando componente",
            "error",
          ),
        );
      return;
    }

    if (buttonId === "wbBtnLoadBatchUnits") {
      void loadWorkbenchPendingUnits();
      return;
    }

    if (buttonId === "wbBtnTranslateLoadedUnits") {
      void translateWorkbenchBatch();
      return;
    }

    if (buttonId === "wbBtnSaveApprovedUnits") {
      void saveApprovedWorkbenchUnits(async () => {
        const activeProject = getActiveWeblateProject();
        await reloadSavedProjects(activeProject?.slug);
      });
      return;
    }

    if (buttonId === "wbBtnPrevFailed") {
      navigateToFailedUnit("prev");
      return;
    }

    if (buttonId === "wbBtnNextFailed") {
      navigateToFailedUnit("next");
      return;
    }

    if (buttonId === "wbBtnReloadHistory") {
      void loadProjectHistoryTable();
      return;
    }

    if (buttonId === "wbBtnHistoryPrevPage") {
      if (weblateWorkspaceState.historyPage > 1) {
        weblateWorkspaceState.historyPage -= 1;
        void loadProjectHistoryTable();
      }
      return;
    }

    if (buttonId === "wbBtnHistoryNextPage") {
      if (
        weblateWorkspaceState.historyPage <
        weblateWorkspaceState.historyTotalPages
      ) {
        weblateWorkspaceState.historyPage += 1;
        void loadProjectHistoryTable();
      }
      return;
    }

    const cycleDetailBtn = target.closest<HTMLButtonElement>(
      ".wb-cycle-detail-btn",
    );
    if (cycleDetailBtn) {
      const cycleId = Number(cycleDetailBtn.dataset.cycleId);
      void fetchWeblateCycleDetailApi(cycleId)
        .then((detail) => openCycleLogsModal(detail.id, detail.logs || []))
        .catch((error: unknown) =>
          showWeblateBanner(
            error instanceof Error ? error.message : "Error cargando logs",
            "error",
          ),
        );
    }
  });

  document.addEventListener("change", (event) => {
    const target = event.target as HTMLElement | null;
    if (!target) {
      return;
    }

    if (target.classList.contains("wb-comp-toggle-cb")) {
      const checkbox = target as HTMLInputElement;
      const activeProject = getActiveWeblateProject();
      const compSlug = checkbox.dataset.compSlug || "";
      if (!activeProject || !compSlug) {
        return;
      }
      void toggleWeblateComponentApi(
        activeProject.slug,
        compSlug,
        checkbox.checked,
      )
        .then(() => reloadSavedProjects(activeProject.slug))
        .catch((error: unknown) =>
          showWeblateBanner(
            error instanceof Error ? error.message : "Error cambiando estado",
            "error",
          ),
        );
      return;
    }

    if (target.id === "wbWorkbenchComponentSelect") {
      weblateWorkspaceState.workbenchComponentSlug = (
        target as HTMLSelectElement
      ).value;
      return;
    }

    if (target.id === "wbHistoryDateFilter") {
      weblateWorkspaceState.historyDateFilter = (
        target as HTMLInputElement
      ).value;
      weblateWorkspaceState.historyPage = 1;
      void loadProjectHistoryTable();
      return;
    }

    if (target.id === "wbHeaderProviderSelect") {
      weblateWorkspaceState.preferredProvider = (
        target as HTMLSelectElement
      ).value;
    }
  });

  document.addEventListener("input", (event) => {
    const target = event.target as HTMLElement | null;
    if (target && target.id === "wbFilterImportedComponentsInput") {
      weblateWorkspaceState.componentFilterQuery = (
        target as HTMLInputElement
      ).value;
      renderImportedComponentsGrid();
    }
  });
}

export async function initWeblateApp(): Promise<void> {
  bindDelegatedWorkspaceListeners();
  updateHeaderHealthDisplay();

  const [healthResult, providersResult] = await Promise.allSettled([
    fetchWeblateHealth(),
    fetchLlmProvidersHealth(),
  ]);

  if (healthResult.status === "fulfilled") {
    weblateWorkspaceState.health = healthResult.value;
  } else {
    weblateWorkspaceState.health = {
      available: false,
      connected: false,
      detail:
        healthResult.reason instanceof Error
          ? healthResult.reason.message
          : "Error de red",
    };
  }
  updateHeaderHealthDisplay();

  if (providersResult.status === "fulfilled") {
    weblateWorkspaceState.providers = providersResult.value;
    const firstAvailable = providersResult.value.find((p) => p.available);
    if (firstAvailable) {
      weblateWorkspaceState.preferredProvider = firstAvailable.id;
    }
    populateHeaderProviderControls();
  }

  try {
    await reloadSavedProjects();
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Error cargando proyectos";
    showWeblateBanner(message, "error");
  }
}

document.addEventListener("astro:page-load", () => {
  void initWeblateApp();
});

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => {
    void initWeblateApp();
  });
} else {
  void initWeblateApp();
}
