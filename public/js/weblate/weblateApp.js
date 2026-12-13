import {
  fetchLlmConfig,
  fetchWeblateHealth,
  searchRemoteProjects,
  fetchSavedProjects,
  createWeblateProject,
  updateWeblateProject,
  deleteWeblateProject,
  refreshWeblateProject,
  fetchRemoteComponents,
  importProjectComponents,
  updateComponentConfig,
  toggleComponentEnabled,
  deleteProjectComponent,
  refreshComponentStats,
  executeComponentCycleStream,
  stopWeblateCycle,
  fetchPendingUnitsBatch,
  translateUnitsBatch,
  saveApprovedUnits,
  fetchWeblateCyclesHistory,
  fetchWeblateCycleDetail,
} from "./weblateApi.js";

const appState = {
  sidebarModes: ["mini", "expanded", "collapsed"],
  sidebarIndex: 0,
  providers: [],
  projects: [],
  activeProjectSlug: null,
  activeTab: "components",
  remoteComponentsCache: [],
  selectedRemoteSlugs: new Set(),
  activeCycleId: null,
  liveTimerInterval: null,
  liveStartTimestamp: 0,
  workbenchUnits: [],
  failedUnitIds: [],
  currentFailedCursor: -1,
  historyPage: 1,
  historyTotalPages: 1,
};

function escapeHtml(rawValue) {
  return String(rawValue ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getTodayIsoDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function showToast(message, variant = "info") {
  const banner = document.getElementById("wbToastBanner");
  if (!banner) {
    return;
  }
  const stylesByVariant = {
    info: "border-slate-800 bg-slate-900 text-slate-200",
    success: "border-emerald-800/70 bg-emerald-950/70 text-emerald-200",
    warning: "border-amber-800/70 bg-amber-950/70 text-amber-200",
    error: "border-rose-800/70 bg-rose-950/70 text-rose-200",
  };
  banner.className = `border-b px-5 py-2.5 text-xs ${stylesByVariant[variant] || stylesByVariant.info}`;
  banner.textContent = message;
  banner.classList.remove("hidden");
  clearTimeout(banner._hideTimeout);
  banner._hideTimeout = setTimeout(() => {
    banner.classList.add("hidden");
  }, 5000);
}

function openModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) {
    modal.classList.remove("hidden");
    modal.classList.add("flex");
  }
}

function closeModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) {
    modal.classList.add("hidden");
    modal.classList.remove("flex");
  }
}

function getActiveProject() {
  return (
    appState.projects.find(
      (item) => item.slug === appState.activeProjectSlug,
    ) || null
  );
}

function cycleSidebarMode() {
  appState.sidebarIndex =
    (appState.sidebarIndex + 1) % appState.sidebarModes.length;
  const nextMode = appState.sidebarModes[appState.sidebarIndex];
  const sidebar = document.getElementById("wbAppSidebar");
  if (sidebar) {
    sidebar.setAttribute("data-sidebar-state", nextMode);
  }
}

async function initializeHealthAndProviders() {
  const healthDot = document.getElementById("wbHealthDot");
  const healthText = document.getElementById("wbHealthText");

  try {
    const health = await fetchWeblateHealth();
    if (health.available) {
      healthDot.className = "h-2 w-2 rounded-full bg-emerald-400";
      healthText.textContent = `Weblate OK (${health.latencyMs}ms)`;
    } else {
      healthDot.className = "h-2 w-2 rounded-full bg-rose-500";
      healthText.textContent = "Weblate desconectado";
    }
  } catch {
    healthDot.className = "h-2 w-2 rounded-full bg-rose-500";
    healthText.textContent = "Error de conexión";
  }

  try {
    const config = await fetchLlmConfig();
    appState.providers = Array.isArray(config.providers)
      ? config.providers
      : [];
    const providerSelect = document.getElementById("wbGlobalProviderSelect");
    if (providerSelect && appState.providers.length > 0) {
      providerSelect.innerHTML = appState.providers
        .map(
          (provider) =>
            `<option value="${escapeHtml(provider.id)}" class="bg-slate-900">${escapeHtml(provider.label)}</option>`,
        )
        .join("");
      if (config.defaultProvider) {
        providerSelect.value = config.defaultProvider;
      }
      populateModelsForSelectedProvider();
    }
  } catch {}
}

function populateModelsForSelectedProvider() {
  const providerSelect = document.getElementById("wbGlobalProviderSelect");
  const modelSelect = document.getElementById("wbGlobalModelSelect");
  if (!providerSelect || !modelSelect) {
    return;
  }

  const selectedProvider = appState.providers.find(
    (item) => item.id === providerSelect.value,
  );
  const models = Array.isArray(selectedProvider?.models)
    ? selectedProvider.models
    : [];

  if (models.length === 0) {
    modelSelect.innerHTML = `<option value="" class="bg-slate-900">Modelo por defecto</option>`;
    return;
  }

  modelSelect.innerHTML = models
    .map(
      (modelName) =>
        `<option value="${escapeHtml(modelName)}" class="bg-slate-900">${escapeHtml(modelName)}</option>`,
    )
    .join("");

  if (selectedProvider?.defaultModel) {
    modelSelect.value = selectedProvider.defaultModel;
  }
}

async function loadSavedProjects(preserveSelection = true) {
  try {
    const payload = await fetchSavedProjects();
    appState.projects = Array.isArray(payload.projects) ? payload.projects : [];

    if (
      !preserveSelection ||
      !appState.projects.some((p) => p.slug === appState.activeProjectSlug)
    ) {
      appState.activeProjectSlug = appState.projects[0]?.slug || null;
    }

    renderProjectsSidebar();
    renderActiveProjectWorkspace();
  } catch (error) {
    showToast(`Error cargando proyectos: ${error.message}`, "error");
  }
}

function renderProjectsSidebar() {
  const container = document.getElementById("wbProjectsListContainer");
  const badge = document.getElementById("wbProjectsCountBadge");
  if (badge) {
    badge.textContent = String(appState.projects.length);
  }
  if (!container) {
    return;
  }

  if (appState.projects.length === 0) {
    container.innerHTML = `
      <div class="rounded-xl border border-dashed border-slate-800 p-6 text-center text-xs text-slate-500">
        No hay proyectos registrados.<br/>Crea uno con "+ Nuevo Proyecto".
      </div>
    `;
    return;
  }

  container.innerHTML = appState.projects
    .map((project) => {
      const isSelected = project.slug === appState.activeProjectSlug;
      const percent = Number(project.translated_percent || 0).toFixed(1);
      const compCount = Array.isArray(project.components)
        ? project.components.length
        : 0;

      return `
        <button
          type="button"
          data-select-project="${escapeHtml(project.slug)}"
          class="w-full rounded-2xl border p-3.5 text-left transition ${
            isSelected
              ? "border-emerald-500/60 bg-emerald-500/10 shadow-sm"
              : "border-slate-800 bg-slate-900/70 hover:border-slate-700 hover:bg-slate-900"
          }"
        >
          <div class="flex items-center justify-between gap-2">
            <span class="truncate text-sm font-semibold text-white">${escapeHtml(project.name)}</span>
            <span class="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300">${escapeHtml(project.language_code)}</span>
          </div>
          <p class="mt-0.5 truncate font-mono text-[11px] text-slate-400">${escapeHtml(project.slug)}</p>
          <div class="mt-3 flex items-center justify-between text-[11px] text-slate-400">
            <span>${compCount} comp.</span>
            <span class="font-semibold text-emerald-400">${percent}%</span>
          </div>
          <div class="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div class="h-full rounded-full bg-emerald-500" style="width: ${Math.min(100, Number(percent))}%"></div>
          </div>
        </button>
      `;
    })
    .join("");
}

function renderActiveProjectWorkspace() {
  const project = getActiveProject();
  const emptyState = document.getElementById("wbEmptyProjectState");
  const workspace = document.getElementById("wbActiveProjectWorkspace");

  if (!project) {
    emptyState?.classList.remove("hidden");
    workspace?.classList.add("hidden");
    return;
  }

  emptyState?.classList.add("hidden");
  workspace?.classList.remove("hidden");

  document.getElementById("wbActiveProjectTitle").textContent = project.name;
  document.getElementById("wbActiveProjectSlugBadge").textContent =
    project.slug;
  document.getElementById("wbActiveProjectLangBadge").textContent =
    project.language_code;
  document.getElementById("wbActiveProjectContextPreview").textContent =
    project.ai_context || "Sin contexto IA personalizado para este proyecto.";

  document.getElementById("wbProjectStatPercent").textContent =
    `${Number(project.translated_percent || 0).toFixed(1)}%`;
  document.getElementById("wbProjectStatStrings").textContent = Number(
    project.hosted_strings || 0,
  ).toLocaleString();
  document.getElementById("wbProjectStatWords").textContent = Number(
    project.hosted_words || 0,
  ).toLocaleString();
  document.getElementById("wbProjectStatCollabs").textContent = String(
    project.collaborators_count || 0,
  );
  document.getElementById("wbProjectStatDefaults").textContent =
    `L:${project.batch_size} · C:${project.concurrency} · ${project.delay_ms}ms`;

  renderImportedComponentsGrid();
  populateWorkbenchComponentSelector();

  if (appState.activeTab === "history") {
    loadCyclesHistory();
  }
}

function renderImportedComponentsGrid() {
  const project = getActiveProject();
  const grid = document.getElementById("wbImportedComponentsGrid");
  const filterInput = document.getElementById(
    "wbFilterImportedComponentsInput",
  );
  if (!project || !grid) {
    return;
  }

  const query = String(filterInput?.value || "")
    .trim()
    .toLowerCase();
  const components = (project.components || []).filter((comp) => {
    if (!query) {
      return true;
    }
    return (
      String(comp.name || "")
        .toLowerCase()
        .includes(query) ||
      String(comp.slug || "")
        .toLowerCase()
        .includes(query)
    );
  });

  if (components.length === 0) {
    grid.innerHTML = `
      <div class="col-span-full rounded-2xl border border-dashed border-slate-800 p-10 text-center text-xs text-slate-500">
        No hay componentes importados que coincidan. Usa "+ Importar Componentes" para añadir desde Weblate.
      </div>
    `;
    return;
  }

  grid.innerHTML = components
    .map((comp) => {
      const isEnabled = Boolean(comp.is_enabled);
      const percent = Number(comp.translated_percent || 0).toFixed(1);
      const effectiveBatch = comp.effective_batch_size ?? project.batch_size;
      const effectiveConc = comp.effective_concurrency ?? project.concurrency;
      const effectiveDelay = comp.effective_delay_ms ?? project.delay_ms;

      return `
        <div class="rounded-2xl border ${isEnabled ? "border-slate-800 bg-slate-900/80" : "border-slate-800/60 bg-slate-900/35 opacity-70"} p-4 space-y-3">
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0">
              <div class="flex items-center gap-2">
                <h3 class="truncate text-sm font-bold text-white">${escapeHtml(comp.name)}</h3>
                <span class="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300">${escapeHtml(comp.language_code)}</span>
              </div>
              <p class="truncate font-mono text-[11px] text-slate-400">${escapeHtml(comp.slug)}</p>
            </div>
            <label class="inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-slate-300">
              <input
                type="checkbox"
                data-toggle-component="${escapeHtml(comp.slug)}"
                ${isEnabled ? "checked" : ""}
                class="h-4 w-4 rounded border-slate-700 bg-slate-950 text-emerald-500 focus:ring-0"
              />
              <span>${isEnabled ? "Activo" : "Pausado"}</span>
            </label>
          </div>

          <div>
            <div class="mb-1 flex justify-between text-[11px]">
              <span class="text-slate-400">${comp.translated_strings || 0} / ${comp.total_strings || 0} cadenas · ${comp.unfinished_strings || 0} pendientes</span>
              <span class="font-semibold text-emerald-400">${percent}%</span>
            </div>
            <div class="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div class="h-full rounded-full bg-emerald-500" style="width: ${Math.min(100, Number(percent))}%"></div>
            </div>
          </div>

          <div class="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-3">
            <span class="font-mono text-[11px] text-slate-400">
              L:${effectiveBatch} · C:${effectiveConc} · ${effectiveDelay}ms
            </span>

            <div class="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                data-execute-component="${escapeHtml(comp.slug)}"
                ${!isEnabled ? "disabled" : ""}
                class="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-40"
              >
                ▶ Traducir Todo
              </button>
              <button
                type="button"
                data-refresh-component="${escapeHtml(comp.slug)}"
                title="Actualizar estadísticas"
                class="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-slate-700"
              >
                ↻
              </button>
              <button
                type="button"
                data-config-component="${escapeHtml(comp.slug)}"
                title="Configurar componente"
                class="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-slate-700"
              >
                ⚙
              </button>
              <button
                type="button"
                data-delete-component="${escapeHtml(comp.slug)}"
                title="Eliminar componente local"
                class="rounded-lg border border-rose-900/60 bg-rose-950/40 px-2.5 py-1.5 text-xs text-rose-300 hover:bg-rose-900/50"
              >
                ✕
              </button>
            </div>
          </div>
        </div>
      `;
    })
    .join("");
}

function populateWorkbenchComponentSelector() {
  const project = getActiveProject();
  const select = document.getElementById("wbWorkbenchComponentSelect");
  if (!project || !select) {
    return;
  }
  const components = project.components || [];
  select.innerHTML = components
    .map(
      (comp) =>
        `<option value="${escapeHtml(comp.slug)}" class="bg-slate-950">${escapeHtml(comp.name)} (${escapeHtml(comp.language_code)})</option>`,
    )
    .join("");
}

function openCreateProjectModal() {
  document.getElementById("wbProjectModalTitle").textContent =
    "Nuevo Proyecto Weblate";
  document.getElementById("wbProjectEditMode").value = "create";
  document
    .getElementById("wbRemoteProjectSearchBox")
    .classList.remove("hidden");
  document.getElementById("wbRemoteProjectResults").classList.add("hidden");
  document.getElementById("wbRemoteProjectResults").innerHTML = "";
  document.getElementById("wbRemoteProjectQuery").value = "";

  const slugInput = document.getElementById("wbProjectSlugInput");
  slugInput.value = "";
  slugInput.readOnly = false;

  document.getElementById("wbProjectNameInput").value = "";
  document.getElementById("wbProjectUrlInput").value = "";
  document.getElementById("wbProjectLangInput").value = "es";
  document.getElementById("wbProjectAiContextInput").value = "";
  document.getElementById("wbProjectBatchSizeInput").value = "5";
  document.getElementById("wbProjectConcurrencyInput").value = "2";
  document.getElementById("wbProjectDelayInput").value = "500";

  openModal("wbProjectModal");
}

function openEditProjectModal() {
  const project = getActiveProject();
  if (!project) {
    return;
  }

  document.getElementById("wbProjectModalTitle").textContent =
    `Editar Proyecto · ${project.name}`;
  document.getElementById("wbProjectEditMode").value = "edit";
  document.getElementById("wbRemoteProjectSearchBox").classList.add("hidden");

  const slugInput = document.getElementById("wbProjectSlugInput");
  slugInput.value = project.slug;
  slugInput.readOnly = true;

  document.getElementById("wbProjectNameInput").value = project.name || "";
  document.getElementById("wbProjectUrlInput").value = project.url || "";
  document.getElementById("wbProjectLangInput").value =
    project.language_code || "es";
  document.getElementById("wbProjectAiContextInput").value =
    project.ai_context || "";
  document.getElementById("wbProjectBatchSizeInput").value = String(
    project.batch_size ?? 5,
  );
  document.getElementById("wbProjectConcurrencyInput").value = String(
    project.concurrency ?? 2,
  );
  document.getElementById("wbProjectDelayInput").value = String(
    project.delay_ms ?? 500,
  );

  openModal("wbProjectModal");
}

async function handleSearchRemoteProjects() {
  const queryInput = document.getElementById("wbRemoteProjectQuery");
  const resultsBox = document.getElementById("wbRemoteProjectResults");
  const btn = document.getElementById("wbBtnSearchRemoteProjects");
  if (!queryInput || !resultsBox) {
    return;
  }

  btn.disabled = true;
  btn.textContent = "Buscando...";
  resultsBox.classList.remove("hidden");
  resultsBox.innerHTML = `<p class="p-2 text-xs text-slate-400">Consultando API de Weblate...</p>`;

  try {
    const payload = await searchRemoteProjects(queryInput.value);
    const projects = payload.projects || [];
    if (projects.length === 0) {
      resultsBox.innerHTML = `<p class="p-2 text-xs text-slate-500">Sin coincidencias remotas.</p>`;
      return;
    }

    resultsBox.innerHTML = projects
      .map(
        (item) => `
          <button
            type="button"
            data-pick-remote-project-slug="${escapeHtml(item.slug)}"
            data-pick-remote-project-name="${escapeHtml(item.name)}"
            class="flex w-full items-center justify-between rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-left text-xs hover:border-emerald-500/50"
          >
            <span class="font-medium text-white">${escapeHtml(item.name)}</span>
            <span class="font-mono text-[11px] text-emerald-400">${escapeHtml(item.slug)}</span>
          </button>
        `,
      )
      .join("");
  } catch (error) {
    resultsBox.innerHTML = `<p class="p-2 text-xs text-rose-400">${escapeHtml(error.message)}</p>`;
  } finally {
    btn.disabled = false;
    btn.textContent = "Buscar";
  }
}

async function handleSaveProjectForm(event) {
  event.preventDefault();
  const mode = document.getElementById("wbProjectEditMode").value;
  const submitBtn = document.getElementById("wbBtnSaveProject");

  const payload = {
    slug: document.getElementById("wbProjectSlugInput").value.trim(),
    name: document.getElementById("wbProjectNameInput").value.trim(),
    url: document.getElementById("wbProjectUrlInput").value.trim(),
    languageCode: document.getElementById("wbProjectLangInput").value.trim(),
    aiContext: document.getElementById("wbProjectAiContextInput").value.trim(),
    batchSize: Number(document.getElementById("wbProjectBatchSizeInput").value),
    concurrency: Number(
      document.getElementById("wbProjectConcurrencyInput").value,
    ),
    delayMs: Number(document.getElementById("wbProjectDelayInput").value),
  };

  submitBtn.disabled = true;
  submitBtn.textContent = "Guardando...";

  try {
    if (mode === "edit") {
      await updateWeblateProject(payload.slug, payload);
      showToast(`Proyecto "${payload.slug}" actualizado.`, "success");
    } else {
      const created = await createWeblateProject(payload);
      appState.activeProjectSlug = created.project.slug;
      showToast(
        `Proyecto "${created.project.name}" registrado correctamente.`,
        "success",
      );
    }
    closeModal("wbProjectModal");
    await loadSavedProjects(true);
  } catch (error) {
    showToast(error.message, "error");
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = "Guardar Proyecto";
  }
}

async function openImportComponentsModal() {
  const project = getActiveProject();
  if (!project) {
    return;
  }
  appState.selectedRemoteSlugs.clear();
  document.getElementById("wbImportProjectSubtitle").textContent =
    `Proyecto: ${project.name} (${project.slug})`;
  document.getElementById("wbRemoteComponentSearchInput").value = "";
  updateSelectedComponentsCounter();
  openModal("wbImportComponentsModal");
  await handleSearchRemoteComponents();
}

function updateSelectedComponentsCounter() {
  const label = document.getElementById("wbSelectedComponentsCounter");
  if (label) {
    label.textContent = `${appState.selectedRemoteSlugs.size} seleccionados`;
  }
}

async function handleSearchRemoteComponents() {
  const project = getActiveProject();
  if (!project) {
    return;
  }

  const listContainer = document.getElementById("wbRemoteComponentsList");
  const query = document.getElementById("wbRemoteComponentSearchInput").value;
  listContainer.innerHTML = `<p class="py-8 text-center text-xs text-slate-400">Consultando componentes en Weblate...</p>`;

  try {
    const payload = await fetchRemoteComponents(project.slug, query);
    appState.remoteComponentsCache = payload.components || [];

    if (appState.remoteComponentsCache.length === 0) {
      listContainer.innerHTML = `<p class="py-8 text-center text-xs text-slate-500">No se encontraron componentes en Weblate.</p>`;
      return;
    }

    listContainer.innerHTML = appState.remoteComponentsCache
      .map((comp) => {
        const isChecked = appState.selectedRemoteSlugs.has(comp.slug);
        return `
          <label class="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/90 p-3 hover:border-slate-700">
            <div class="flex items-center gap-3 min-w-0">
              <input
                type="checkbox"
                data-remote-comp-checkbox="${escapeHtml(comp.slug)}"
                ${isChecked ? "checked" : ""}
                class="h-4 w-4 rounded border-slate-700 bg-slate-950 text-emerald-500"
              />
              <div class="min-w-0">
                <div class="flex items-center gap-2">
                  <span class="truncate text-xs font-semibold text-white">${escapeHtml(comp.name)}</span>
                  ${
                    comp.isImported
                      ? `<span class="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-medium text-emerald-300">Importado</span>`
                      : ""
                  }
                </div>
                <p class="truncate font-mono text-[11px] text-slate-400">${escapeHtml(comp.slug)}</p>
              </div>
            </div>
            <div class="shrink-0 text-right text-[11px]">
              <p class="font-semibold text-emerald-400">${Number(comp.translatedPercent || 0).toFixed(1)}%</p>
              <p class="text-slate-400">${comp.unfinishedWords || 0} pal. pendientes</p>
            </div>
          </label>
        `;
      })
      .join("");
  } catch (error) {
    listContainer.innerHTML = `<p class="py-8 text-center text-xs text-rose-400">${escapeHtml(error.message)}</p>`;
  }
}

async function handleImportComponents(importAll = false) {
  const project = getActiveProject();
  if (!project) {
    return;
  }

  const componentSlugs = Array.from(appState.selectedRemoteSlugs);
  if (!importAll && componentSlugs.length === 0) {
    showToast("Selecciona al menos un componente para importar.", "warning");
    return;
  }

  try {
    const result = await importProjectComponents(project.slug, {
      componentSlugs,
      importAll,
    });
    showToast(
      `Se importaron ${result.importedCount} componente(s) correctamente.`,
      "success",
    );
    closeModal("wbImportComponentsModal");
    await loadSavedProjects(true);
  } catch (error) {
    showToast(error.message, "error");
  }
}

function openComponentConfigModal(componentSlug) {
  const project = getActiveProject();
  const component = project?.components?.find((c) => c.slug === componentSlug);
  if (!project || !component) {
    return;
  }

  document.getElementById("wbComponentConfigSubtitle").textContent =
    `Hereda de "${project.name}" (L:${project.batch_size}, C:${project.concurrency}, ${project.delay_ms}ms)`;
  document.getElementById("wbCompConfigSlug").value = component.slug;
  document.getElementById("wbCompConfigName").value = component.name || "";
  document.getElementById("wbCompConfigLang").value =
    component.language_code || project.language_code || "es";

  const batchInput = document.getElementById("wbCompConfigBatchSize");
  batchInput.value =
    component.batch_size !== null && component.batch_size !== undefined
      ? String(component.batch_size)
      : "";
  batchInput.placeholder = `Heredado (${project.batch_size})`;

  const concInput = document.getElementById("wbCompConfigConcurrency");
  concInput.value =
    component.concurrency !== null && component.concurrency !== undefined
      ? String(component.concurrency)
      : "";
  concInput.placeholder = `Heredado (${project.concurrency})`;

  const delayInput = document.getElementById("wbCompConfigDelay");
  delayInput.value =
    component.delay_ms !== null && component.delay_ms !== undefined
      ? String(component.delay_ms)
      : "";
  delayInput.placeholder = `Heredado (${project.delay_ms}ms)`;

  openModal("wbComponentConfigModal");
}

async function handleSaveComponentConfig(event) {
  event.preventDefault();
  const project = getActiveProject();
  if (!project) {
    return;
  }

  const componentSlug = document.getElementById("wbCompConfigSlug").value;
  const rawBatch = document
    .getElementById("wbCompConfigBatchSize")
    .value.trim();
  const rawConc = document
    .getElementById("wbCompConfigConcurrency")
    .value.trim();
  const rawDelay = document.getElementById("wbCompConfigDelay").value.trim();

  try {
    await updateComponentConfig(project.slug, componentSlug, {
      name: document.getElementById("wbCompConfigName").value.trim(),
      languageCode: document.getElementById("wbCompConfigLang").value.trim(),
      batchSize: rawBatch === "" ? null : Number(rawBatch),
      concurrency: rawConc === "" ? null : Number(rawConc),
      delayMs: rawDelay === "" ? null : Number(rawDelay),
    });
    showToast(`Componente "${componentSlug}" actualizado.`, "success");
    closeModal("wbComponentConfigModal");
    await loadSavedProjects(true);
  } catch (error) {
    showToast(error.message, "error");
  }
}

function appendLiveExecutionLog(logEntry) {
  const container = document.getElementById("wbLiveLogsContainer");
  if (!container || !logEntry) {
    return;
  }

  const colorsByLevel = {
    info: "text-slate-300",
    success: "text-emerald-400",
    warning: "text-amber-300",
    error: "text-rose-400",
  };

  const line = document.createElement("div");
  line.className = colorsByLevel[logEntry.level] || colorsByLevel.info;
  const timeText = logEntry.timestamp
    ? new Date(logEntry.timestamp).toLocaleTimeString()
    : new Date().toLocaleTimeString();
  line.textContent = `[${timeText}] ${logEntry.message}`;
  container.appendChild(line);
  container.scrollTop = container.scrollHeight;
}

function startLiveTimer() {
  clearInterval(appState.liveTimerInterval);
  appState.liveStartTimestamp = Date.now();
  const elapsedElement = document.getElementById("wbLiveElapsedText");
  appState.liveTimerInterval = setInterval(() => {
    const seconds = ((Date.now() - appState.liveStartTimestamp) / 1000).toFixed(
      1,
    );
    if (elapsedElement) {
      elapsedElement.textContent = `${seconds}s`;
    }
  }, 200);
}

function stopLiveTimer() {
  clearInterval(appState.liveTimerInterval);
}

async function handleExecuteComponentFullCycle(componentSlug) {
  const project = getActiveProject();
  const component = project?.components?.find((c) => c.slug === componentSlug);
  if (!project || !component) {
    return;
  }

  appState.activeCycleId = null;
  document.getElementById("wbLiveModalTitle").textContent =
    `Traduciendo · ${component.name}`;
  document.getElementById("wbLiveModalSubtitle").textContent =
    `${project.slug} / ${component.slug} (${component.language_code})`;

  const statusBadge = document.getElementById("wbLiveStatusBadge");
  statusBadge.className =
    "rounded-full bg-amber-500/20 px-3 py-1 text-xs font-semibold text-amber-300";
  statusBadge.textContent = "En ejecución";

  document.getElementById("wbLiveBatchLabel").textContent =
    "Preparando lotes...";
  document.getElementById("wbLivePercentLabel").textContent = "0%";
  document.getElementById("wbLiveProgressBar").style.width = "0%";
  document.getElementById("wbLiveTranslatedCount").textContent = "0";
  document.getElementById("wbLiveFailedCount").textContent = "0";
  document.getElementById("wbLiveElapsedText").textContent = "0.0s";
  document.getElementById("wbLiveCycleIdLabel").textContent = "Ciclo #--";
  document.getElementById("wbLiveLogsContainer").innerHTML = "";

  const stopBtn = document.getElementById("wbBtnStopLiveCycle");
  const closeBtn = document.getElementById("wbBtnCloseLiveModal");
  stopBtn.disabled = false;
  stopBtn.textContent = "Detener Proceso";
  closeBtn.disabled = true;

  openModal("wbLiveExecutionModal");
  startLiveTimer();

  const preferredProvider = document.getElementById(
    "wbGlobalProviderSelect",
  ).value;
  const preferredModel = document.getElementById("wbGlobalModelSelect").value;
  const filterMode = document.getElementById("wbGlobalFilterSelect").value;
  const maxBatches = Number(
    document.getElementById("wbMaxBatchesInput")?.value || 0,
  );

  try {
    await executeComponentCycleStream(
      project.slug,
      component.slug,
      {
        languageCode: component.language_code,
        filterMode,
        maxBatches,
        preferredProvider,
        preferredModel,
        clientDate: getTodayIsoDate(),
      },
      (eventData) => {
        if (eventData.cycleId) {
          appState.activeCycleId = eventData.cycleId;
          document.getElementById("wbLiveCycleIdLabel").textContent =
            `Ciclo #${eventData.cycleId}`;
        }

        if (eventData.log) {
          appendLiveExecutionLog(eventData.log);
        }

        if (
          eventData.batchesTotal !== undefined &&
          eventData.batchesCompleted !== undefined
        ) {
          const total = Number(eventData.batchesTotal) || 0;
          const done = Number(eventData.batchesCompleted) || 0;
          const percent = total > 0 ? Math.round((done / total) * 100) : 100;
          document.getElementById("wbLiveBatchLabel").textContent =
            `Lote ${done} de ${total}`;
          document.getElementById("wbLivePercentLabel").textContent =
            `${percent}%`;
          document.getElementById("wbLiveProgressBar").style.width =
            `${percent}%`;
        }

        if (eventData.stringsTranslated !== undefined) {
          document.getElementById("wbLiveTranslatedCount").textContent = String(
            eventData.stringsTranslated,
          );
        }

        if (eventData.stringsFailed !== undefined) {
          document.getElementById("wbLiveFailedCount").textContent = String(
            eventData.stringsFailed,
          );
        }

        if (eventData.type === "completed" || eventData.type === "done") {
          statusBadge.className =
            "rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-semibold text-emerald-300";
          statusBadge.textContent = "Completado";
        } else if (eventData.type === "stopped") {
          statusBadge.className =
            "rounded-full bg-amber-500/20 px-3 py-1 text-xs font-semibold text-amber-300";
          statusBadge.textContent = "Detenido";
        } else if (eventData.type === "error") {
          statusBadge.className =
            "rounded-full bg-rose-500/20 px-3 py-1 text-xs font-semibold text-rose-300";
          statusBadge.textContent = "Error";
          if (eventData.error && !eventData.log) {
            appendLiveExecutionLog({
              level: "error",
              message: eventData.error,
            });
          }
        }
      },
    );
  } catch (error) {
    statusBadge.className =
      "rounded-full bg-rose-500/20 px-3 py-1 text-xs font-semibold text-rose-300";
    statusBadge.textContent = "Error";
    appendLiveExecutionLog({ level: "error", message: error.message });
  } finally {
    stopLiveTimer();
    stopBtn.disabled = true;
    closeBtn.disabled = false;
    await loadSavedProjects(true);
  }
}

async function handleStopLiveCycle() {
  if (!appState.activeCycleId) {
    return;
  }
  const stopBtn = document.getElementById("wbBtnStopLiveCycle");
  stopBtn.disabled = true;
  stopBtn.textContent = "Deteniendo...";
  try {
    await stopWeblateCycle(appState.activeCycleId);
    appendLiveExecutionLog({
      level: "warning",
      message: "Señal de detención enviada al servidor...",
    });
  } catch (error) {
    showToast(error.message, "error");
  }
}

async function handleLoadWorkbenchUnits() {
  const project = getActiveProject();
  const componentSlug = document.getElementById(
    "wbWorkbenchComponentSelect",
  )?.value;
  if (!project || !componentSlug) {
    showToast("Selecciona un componente válido.", "warning");
    return;
  }

  const container = document.getElementById("wbWorkbenchUnitsContainer");
  container.innerHTML = `<div class="rounded-2xl border border-slate-800 p-8 text-center text-xs text-slate-400">Cargando unidades desde Weblate...</div>`;

  try {
    const filterMode = document.getElementById("wbGlobalFilterSelect").value;
    const pageSize = Number(
      document.getElementById("wbWorkbenchPageSizeSelect").value || 25,
    );
    const response = await fetchPendingUnitsBatch({
      projectSlug: project.slug,
      componentSlug,
      filterMode,
      page: 1,
      pageSize,
    });

    appState.workbenchUnits = (response.items || []).map((unit) => ({
      ...unit,
      approved: false,
      failedError: null,
    }));
    appState.failedUnitIds = [];
    appState.currentFailedCursor = -1;
    renderWorkbenchUnits();
  } catch (error) {
    container.innerHTML = `<div class="rounded-2xl border border-rose-900/50 bg-rose-950/30 p-8 text-center text-xs text-rose-300">${escapeHtml(error.message)}</div>`;
  }
}

function renderWorkbenchUnits() {
  const container = document.getElementById("wbWorkbenchUnitsContainer");
  const navBox = document.getElementById("wbFailedNavigatorBox");
  const failedBadge = document.getElementById("wbFailedCountBadge");

  appState.failedUnitIds = appState.workbenchUnits
    .filter((u) => Boolean(u.failedError))
    .map((u) => u.unitId);

  if (appState.failedUnitIds.length > 0) {
    navBox.classList.remove("hidden");
    navBox.classList.add("flex");
    failedBadge.textContent = `${appState.failedUnitIds.length} fallidas`;
  } else {
    navBox.classList.add("hidden");
    navBox.classList.remove("flex");
  }

  if (appState.workbenchUnits.length === 0) {
    container.innerHTML = `<div class="rounded-2xl border border-dashed border-slate-800 p-10 text-center text-xs text-slate-500">No hay cadenas pendientes con el filtro seleccionado.</div>`;
    return;
  }

  container.innerHTML = appState.workbenchUnits
    .map((unit) => {
      const hasError = Boolean(unit.failedError);
      return `
        <div
          id="wbUnitCard_${unit.unitId}"
          class="rounded-2xl border ${hasError ? "wb-card-error border-rose-500" : "border-slate-800"} bg-slate-900/80 p-4 space-y-3"
        >
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-2 text-xs">
              <span class="rounded bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-slate-300">#${unit.unitId}</span>
              ${unit.isPlural ? `<span class="rounded bg-indigo-500/20 px-2 py-0.5 text-[10px] font-semibold text-indigo-300">Plural</span>` : ""}
              ${unit.context ? `<span class="truncate max-w-md font-mono text-[11px] text-slate-400">${escapeHtml(unit.context)}</span>` : ""}
            </div>
            <label class="inline-flex cursor-pointer items-center gap-1.5 text-xs text-slate-300">
              <input
                type="checkbox"
                data-approve-unit="${unit.unitId}"
                ${unit.approved ? "checked" : ""}
                class="h-4 w-4 rounded border-slate-700 bg-slate-950 text-emerald-500"
              />
              <span>Aprobada para subir</span>
            </label>
          </div>

          <div class="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div>
              <span class="mb-1 block text-[11px] font-medium text-slate-400">Original</span>
              <pre class="min-h-[82px] whitespace-pre-wrap rounded-xl border border-slate-800 bg-slate-950/90 p-3 font-mono text-xs text-slate-300">${escapeHtml(unit.sourceText)}</pre>
            </div>
            <div>
              <span class="mb-1 block text-[11px] font-medium text-slate-400">Traducción</span>
              <textarea
                data-unit-textarea="${unit.unitId}"
                rows="3"
                class="min-h-[82px] w-full rounded-xl border border-slate-700 bg-slate-950 p-3 font-mono text-xs text-white focus:border-emerald-500 focus:outline-none"
              >${escapeHtml(unit.translatedText)}</textarea>
            </div>
          </div>

          ${
            hasError
              ? `<p class="text-xs font-medium text-rose-400">Error de validación/traducción: ${escapeHtml(unit.failedError)}</p>`
              : ""
          }
        </div>
      `;
    })
    .join("");
}

function jumpToFailedUnit(direction) {
  if (appState.failedUnitIds.length === 0) {
    return;
  }
  if (direction === "next") {
    appState.currentFailedCursor =
      (appState.currentFailedCursor + 1) % appState.failedUnitIds.length;
  } else {
    appState.currentFailedCursor =
      (appState.currentFailedCursor - 1 + appState.failedUnitIds.length) %
      appState.failedUnitIds.length;
  }
  const targetUnitId = appState.failedUnitIds[appState.currentFailedCursor];
  const card = document.getElementById(`wbUnitCard_${targetUnitId}`);
  const textarea = card?.querySelector("textarea");
  card?.scrollIntoView({ behavior: "smooth", block: "center" });
  textarea?.focus();
}

async function handleTranslateWorkbenchUnits() {
  const project = getActiveProject();
  const componentSlug = document.getElementById(
    "wbWorkbenchComponentSelect",
  )?.value;
  if (!project || !componentSlug || appState.workbenchUnits.length === 0) {
    showToast("Carga unidades antes de traducir.", "warning");
    return;
  }

  const translateBtn = document.getElementById("wbBtnTranslateLoadedUnits");
  translateBtn.disabled = true;
  translateBtn.textContent = "Traduciendo lote...";

  const preferredProvider = document.getElementById(
    "wbGlobalProviderSelect",
  ).value;
  const preferredModel = document.getElementById("wbGlobalModelSelect").value;
  const component = project.components?.find((c) => c.slug === componentSlug);

  try {
    const response = await translateUnitsBatch({
      projectSlug: project.slug,
      componentSlug,
      languageCode: component?.language_code || project.language_code || "es",
      units: appState.workbenchUnits,
      autoSave: false,
      preferredProvider,
      providerModelOverrides: preferredModel
        ? { [preferredProvider]: preferredModel }
        : {},
    });

    const outcomeMap = new Map(
      (response.results || []).map((item) => [Number(item.unitId), item]),
    );

    appState.workbenchUnits = appState.workbenchUnits.map((unit) => {
      const outcome = outcomeMap.get(Number(unit.unitId));
      if (!outcome) {
        return unit;
      }
      if (outcome.ok) {
        return {
          ...unit,
          translatedText: outcome.translatedText,
          targetForms: outcome.targetForms,
          approved: true,
          failedError: null,
        };
      }
      return {
        ...unit,
        approved: false,
        failedError: outcome.error || "Fallo desconocido",
      };
    });

    renderWorkbenchUnits();
    showToast(
      `Lote procesado: ${response.stringsTranslated} traducidas, ${response.stringsFailed} fallidas.`,
      response.stringsFailed > 0 ? "warning" : "success",
    );
  } catch (error) {
    showToast(error.message, "error");
  } finally {
    translateBtn.disabled = false;
    translateBtn.textContent = "Traducir Lote IA";
  }
}

async function handleSaveApprovedWorkbenchUnits() {
  const project = getActiveProject();
  const componentSlug = document.getElementById(
    "wbWorkbenchComponentSelect",
  )?.value;
  const approvedItems = appState.workbenchUnits.filter((u) => u.approved);

  if (!project || !componentSlug || approvedItems.length === 0) {
    showToast("Marca al menos una cadena aprobada para subir.", "warning");
    return;
  }

  const saveBtn = document.getElementById("wbBtnSaveApprovedUnits");
  saveBtn.disabled = true;
  saveBtn.textContent = "Subiendo...";

  try {
    const result = await saveApprovedUnits({
      projectSlug: project.slug,
      componentSlug,
      translations: approvedItems,
    });
    const savedSet = new Set(result.savedIds || []);
    appState.workbenchUnits = appState.workbenchUnits.filter(
      (u) => !savedSet.has(Number(u.unitId)),
    );
    renderWorkbenchUnits();
    showToast(
      `${result.savedCount} traducciones guardadas en Weblate.`,
      "success",
    );
    await loadSavedProjects(true);
  } catch (error) {
    showToast(error.message, "error");
  } finally {
    saveBtn.disabled = false;
    saveBtn.textContent = "Subir Aprobadas a Weblate";
  }
}

async function loadCyclesHistory(page = 1) {
  const project = getActiveProject();
  const dateFilter =
    document.getElementById("wbHistoryDateFilter")?.value || "";

  try {
    const report = await fetchWeblateCyclesHistory({
      projectSlug: project?.slug || "all",
      cycleDate: dateFilter,
      page,
      pageSize: 15,
    });

    appState.historyPage = report.pagination?.page || 1;
    appState.historyTotalPages = report.pagination?.totalPages || 1;

    document.getElementById("wbHistoryTotalCycles").textContent = String(
      report.summary?.totalCycles || 0,
    );
    document.getElementById("wbHistoryTotalTranslated").textContent = String(
      report.summary?.totalTranslations || 0,
    );
    document.getElementById("wbHistoryTotalTokens").textContent = Number(
      report.summary?.totalTokens || 0,
    ).toLocaleString();
    document.getElementById("wbHistoryTotalDuration").textContent =
      `${((report.summary?.totalDurationMs || 0) / 1000).toFixed(1)}s`;
    document.getElementById("wbHistoryPageInfo").textContent =
      `Página ${appState.historyPage} de ${appState.historyTotalPages}`;

    const tbody = document.getElementById("wbHistoryTableBody");
    const cycles = report.cycles || [];
    if (cycles.length === 0) {
      tbody.innerHTML = `<tr><td colspan="8" class="px-4 py-8 text-center text-slate-500">Sin ciclos registrados para este filtro.</td></tr>`;
      return;
    }

    tbody.innerHTML = cycles
      .map((cycle) => {
        const statusStyles = {
          completed: "bg-emerald-500/15 text-emerald-300",
          running: "bg-amber-500/15 text-amber-300",
          stopped: "bg-slate-700/60 text-slate-300",
          failed: "bg-rose-500/15 text-rose-300",
        };
        return `
          <tr class="hover:bg-slate-900/90">
            <td class="px-4 py-3 font-mono text-slate-300">#${cycle.id}<br/><span class="text-[10px] text-slate-500">${escapeHtml(cycle.cycle_date)}</span></td>
            <td class="px-4 py-3 font-medium text-white">${escapeHtml(cycle.component_slug)}<br/><span class="font-mono text-[10px] text-slate-400">${escapeHtml(cycle.language_code)}</span></td>
            <td class="px-4 py-3 text-slate-300">${escapeHtml(cycle.llm_provider)}<br/><span class="font-mono text-[10px] text-slate-500">${escapeHtml(cycle.llm_model || "-")}</span></td>
            <td class="px-4 py-3 text-slate-300">${cycle.batches_completed}/${cycle.batches_total}</td>
            <td class="px-4 py-3 text-emerald-400 font-semibold">${cycle.strings_translated} <span class="text-rose-400 font-normal">(${cycle.strings_failed} err)</span></td>
            <td class="px-4 py-3 font-mono text-slate-300">${Number(cycle.total_tokens || 0).toLocaleString()}</td>
            <td class="px-4 py-3"><span class="rounded-full px-2 py-0.5 text-[10px] font-semibold ${statusStyles[cycle.status] || statusStyles.completed}">${escapeHtml(cycle.status)}</span></td>
            <td class="px-4 py-3 text-right">
              <button type="button" data-view-cycle="${cycle.id}" class="rounded-lg border border-slate-700 px-2.5 py-1 text-[11px] text-slate-200 hover:bg-slate-800">
                Ver Logs
              </button>
            </td>
          </tr>
        `;
      })
      .join("");
  } catch (error) {
    showToast(`Error cargando historial: ${error.message}`, "error");
  }
}

async function handleInspectCycleDetail(cycleId) {
  try {
    const payload = await fetchWeblateCycleDetail(cycleId);
    const cycle = payload.cycle;
    document.getElementById("wbCycleDetailTitle").textContent =
      `Ciclo #${cycle.id} · ${cycle.project_slug}/${cycle.component_slug}`;

    const logsHtml = (cycle.parsedLogs || [])
      .map(
        (entry) =>
          `<div class="font-mono text-[11px] text-slate-300">[${escapeHtml(entry.timestamp || "")}] ${escapeHtml(entry.message)}</div>`,
      )
      .join("");

    document.getElementById("wbCycleDetailBody").innerHTML = `
      <div class="grid grid-cols-2 gap-3 rounded-xl border border-slate-800 bg-slate-950 p-3.5 sm:grid-cols-4">
        <div><span class="text-slate-400">Estado:</span><p class="font-semibold text-white">${escapeHtml(cycle.status)}</p></div>
        <div><span class="text-slate-400">Traducidas:</span><p class="font-semibold text-emerald-400">${cycle.strings_translated}</p></div>
        <div><span class="text-slate-400">Fallidas:</span><p class="font-semibold text-rose-400">${cycle.strings_failed}</p></div>
        <div><span class="text-slate-400">Duración:</span><p class="font-semibold text-white">${(Number(cycle.duration_ms || 0) / 1000).toFixed(2)}s</p></div>
      </div>
      <div>
        <p class="mb-1.5 font-semibold text-slate-200">Registro de eventos:</p>
        <div class="max-h-64 space-y-1 overflow-y-auto rounded-xl border border-slate-800 bg-slate-950 p-3 wb-scroll">
          ${logsHtml || `<p class="text-slate-500">Sin logs detallados.</p>`}
        </div>
      </div>
    `;
    openModal("wbCycleDetailModal");
  } catch (error) {
    showToast(error.message, "error");
  }
}

function switchActiveTab(tabName) {
  appState.activeTab = tabName;
  document.querySelectorAll("[data-wb-tab]").forEach((btn) => {
    const isTarget = btn.getAttribute("data-wb-tab") === tabName;
    btn.className = isTarget
      ? "wb-tab-btn rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white"
      : "wb-tab-btn rounded-xl border border-slate-800 bg-slate-900 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800";
  });

  document
    .getElementById("wbTabComponents")
    ?.classList.toggle("hidden", tabName !== "components");
  document
    .getElementById("wbTabWorkbench")
    ?.classList.toggle("hidden", tabName !== "workbench");
  document
    .getElementById("wbTabHistory")
    ?.classList.toggle("hidden", tabName !== "history");

  if (tabName === "history") {
    loadCyclesHistory(1);
  }
}

function bindGlobalEvents() {
  document
    .getElementById("wbBtnToggleSidebar")
    ?.addEventListener("click", cycleSidebarMode);

  document
    .getElementById("wbGlobalProviderSelect")
    ?.addEventListener("change", populateModelsForSelectedProvider);

  document
    .getElementById("wbBtnOpenNewProjectModal")
    ?.addEventListener("click", openCreateProjectModal);

  document
    .getElementById("wbBtnEditActiveProject")
    ?.addEventListener("click", openEditProjectModal);

  document
    .getElementById("wbBtnDeleteActiveProject")
    ?.addEventListener("click", async () => {
      const project = getActiveProject();
      if (!project) {
        return;
      }
      if (
        !window.confirm(
          `¿Eliminar el proyecto "${project.name}" y su configuración local?`,
        )
      ) {
        return;
      }
      try {
        await deleteWeblateProject(project.slug);
        showToast(`Proyecto "${project.name}" eliminado.`, "info");
        await loadSavedProjects(false);
      } catch (error) {
        showToast(error.message, "error");
      }
    });

  document
    .getElementById("wbBtnRefreshProject")
    ?.addEventListener("click", async () => {
      const project = getActiveProject();
      if (!project) {
        return;
      }
      showToast("Sincronizando métricas con Weblate...", "info");
      try {
        const refreshed = await refreshWeblateProject(project.slug);
        const newCount = refreshed.newAvailableComponents?.length || 0;
        showToast(
          newCount > 0
            ? `Sincronizado. Hay ${newCount} componente(s) nuevo(s) disponible(s) para importar.`
            : "Proyecto y componentes actualizados.",
          "success",
        );
        await loadSavedProjects(true);
      } catch (error) {
        showToast(error.message, "error");
      }
    });

  document
    .getElementById("wbBtnSearchRemoteProjects")
    ?.addEventListener("click", handleSearchRemoteProjects);

  document
    .getElementById("wbProjectForm")
    ?.addEventListener("submit", handleSaveProjectForm);

  document
    .getElementById("wbBtnOpenImportComponents")
    ?.addEventListener("click", openImportComponentsModal);

  document
    .getElementById("wbBtnSearchRemoteComponents")
    ?.addEventListener("click", handleSearchRemoteComponents);

  document
    .getElementById("wbBtnImportSelectedComponents")
    ?.addEventListener("click", () => handleImportComponents(false));

  document
    .getElementById("wbBtnImportAllComponents")
    ?.addEventListener("click", () => handleImportComponents(true));

  document
    .getElementById("wbComponentConfigForm")
    ?.addEventListener("submit", handleSaveComponentConfig);

  document
    .getElementById("wbFilterImportedComponentsInput")
    ?.addEventListener("input", renderImportedComponentsGrid);

  document
    .getElementById("wbBtnStopLiveCycle")
    ?.addEventListener("click", handleStopLiveCycle);

  document
    .getElementById("wbBtnCloseLiveModal")
    ?.addEventListener("click", () => closeModal("wbLiveExecutionModal"));

  document
    .getElementById("wbBtnLoadBatchUnits")
    ?.addEventListener("click", handleLoadWorkbenchUnits);

  document
    .getElementById("wbBtnTranslateLoadedUnits")
    ?.addEventListener("click", handleTranslateWorkbenchUnits);

  document
    .getElementById("wbBtnSaveApprovedUnits")
    ?.addEventListener("click", handleSaveApprovedWorkbenchUnits);

  document
    .getElementById("wbBtnPrevFailed")
    ?.addEventListener("click", () => jumpToFailedUnit("prev"));

  document
    .getElementById("wbBtnNextFailed")
    ?.addEventListener("click", () => jumpToFailedUnit("next"));

  document
    .getElementById("wbBtnReloadHistory")
    ?.addEventListener("click", () => loadCyclesHistory(1));

  document
    .getElementById("wbBtnHistoryPrevPage")
    ?.addEventListener("click", () => {
      if (appState.historyPage > 1) {
        loadCyclesHistory(appState.historyPage - 1);
      }
    });

  document
    .getElementById("wbBtnHistoryNextPage")
    ?.addEventListener("click", () => {
      if (appState.historyPage < appState.historyTotalPages) {
        loadCyclesHistory(appState.historyPage + 1);
      }
    });

  document.addEventListener("click", async (event) => {
    const closeTarget = event.target.closest("[data-close-modal]");
    if (closeTarget) {
      closeModal(closeTarget.getAttribute("data-close-modal"));
      return;
    }

    const tabTarget = event.target.closest("[data-wb-tab]");
    if (tabTarget) {
      switchActiveTab(tabTarget.getAttribute("data-wb-tab"));
      return;
    }

    const projectCard = event.target.closest("[data-select-project]");
    if (projectCard) {
      appState.activeProjectSlug = projectCard.getAttribute(
        "data-select-project",
      );
      renderProjectsSidebar();
      renderActiveProjectWorkspace();
      return;
    }

    const pickedRemoteProject = event.target.closest(
      "[data-pick-remote-project-slug]",
    );
    if (pickedRemoteProject) {
      document.getElementById("wbProjectSlugInput").value =
        pickedRemoteProject.getAttribute("data-pick-remote-project-slug");
      document.getElementById("wbProjectNameInput").value =
        pickedRemoteProject.getAttribute("data-pick-remote-project-name");
      return;
    }

    const executeCompBtn = event.target.closest("[data-execute-component]");
    if (executeCompBtn) {
      const compSlug = executeCompBtn.getAttribute("data-execute-component");
      await handleExecuteComponentFullCycle(compSlug);
      return;
    }

    const refreshCompBtn = event.target.closest("[data-refresh-component]");
    if (refreshCompBtn) {
      const project = getActiveProject();
      const compSlug = refreshCompBtn.getAttribute("data-refresh-component");
      if (project && compSlug) {
        try {
          await refreshComponentStats(project.slug, compSlug);
          showToast(`Estadísticas de "${compSlug}" actualizadas.`, "success");
          await loadSavedProjects(true);
        } catch (error) {
          showToast(error.message, "error");
        }
      }
      return;
    }

    const configCompBtn = event.target.closest("[data-config-component]");
    if (configCompBtn) {
      openComponentConfigModal(
        configCompBtn.getAttribute("data-config-component"),
      );
      return;
    }

    const deleteCompBtn = event.target.closest("[data-delete-component]");
    if (deleteCompBtn) {
      const project = getActiveProject();
      const compSlug = deleteCompBtn.getAttribute("data-delete-component");
      if (
        project &&
        compSlug &&
        window.confirm(
          `¿Eliminar el componente "${compSlug}" de este proyecto?`,
        )
      ) {
        try {
          await deleteProjectComponent(project.slug, compSlug);
          showToast(`Componente "${compSlug}" eliminado.`, "info");
          await loadSavedProjects(true);
        } catch (error) {
          showToast(error.message, "error");
        }
      }
      return;
    }

    const viewCycleBtn = event.target.closest("[data-view-cycle]");
    if (viewCycleBtn) {
      await handleInspectCycleDetail(
        viewCycleBtn.getAttribute("data-view-cycle"),
      );
    }
  });

  document.addEventListener("change", async (event) => {
    const remoteCheckbox = event.target.closest("[data-remote-comp-checkbox]");
    if (remoteCheckbox) {
      const slug = remoteCheckbox.getAttribute("data-remote-comp-checkbox");
      if (remoteCheckbox.checked) {
        appState.selectedRemoteSlugs.add(slug);
      } else {
        appState.selectedRemoteSlugs.delete(slug);
      }
      updateSelectedComponentsCounter();
      return;
    }

    const toggleCompCheckbox = event.target.closest("[data-toggle-component]");
    if (toggleCompCheckbox) {
      const project = getActiveProject();
      const compSlug = toggleCompCheckbox.getAttribute("data-toggle-component");
      if (project && compSlug) {
        try {
          await toggleComponentEnabled(
            project.slug,
            compSlug,
            toggleCompCheckbox.checked,
          );
          await loadSavedProjects(true);
        } catch (error) {
          showToast(error.message, "error");
        }
      }
      return;
    }

    const approveUnitCheckbox = event.target.closest("[data-approve-unit]");
    if (approveUnitCheckbox) {
      const unitId = Number(
        approveUnitCheckbox.getAttribute("data-approve-unit"),
      );
      const targetUnit = appState.workbenchUnits.find(
        (u) => Number(u.unitId) === unitId,
      );
      if (targetUnit) {
        targetUnit.approved = approveUnitCheckbox.checked;
      }
    }
  });

  document.addEventListener("input", (event) => {
    const unitTextarea = event.target.closest("[data-unit-textarea]");
    if (unitTextarea) {
      const unitId = Number(unitTextarea.getAttribute("data-unit-textarea"));
      const targetUnit = appState.workbenchUnits.find(
        (u) => Number(u.unitId) === unitId,
      );
      if (targetUnit) {
        targetUnit.translatedText = unitTextarea.value;
        if (targetUnit.isPlural) {
          try {
            const parsed = JSON.parse(unitTextarea.value);
            targetUnit.targetForms = Object.keys(parsed)
              .sort()
              .map((k) => String(parsed[k] ?? ""));
          } catch {}
        } else {
          targetUnit.targetForms = [unitTextarea.value];
        }
      }
    }
  });
}

document.addEventListener("DOMContentLoaded", async () => {
  bindGlobalEvents();
  await initializeHealthAndProviders();
  await loadSavedProjects(false);
});
