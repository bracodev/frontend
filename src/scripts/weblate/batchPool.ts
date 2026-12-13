import {
  checkIconSvg,
  copyIconSvg,
  escapeHtml,
  formatDurationMs,
  getEl,
  getLocalDateString,
  getOptionalEl,
  pasteIconSvg,
  retryIconSvg,
  showNotification,
} from "../crowdin/domHelpers";
import type {
  ProviderHealthInfo,
  TranslationApiResponse,
} from "../crowdin/types";
import { weblateState } from "./state";
import type {
  WeblateComponent,
  WeblateProject,
  WeblateUnitItem,
} from "./types";

export function updateWeblateStatus(
  message: string,
  tone: "idle" | "loading" | "error",
): void {
  const badge = getEl<HTMLDivElement>("weblateStatusBadge");
  const colors: Record<typeof tone, string> = {
    idle: "bg-emerald-400",
    loading: "bg-amber-400 animate-pulse",
    error: "bg-rose-500",
  };
  badge.innerHTML = `<span class="w-2 h-2 rounded-full ${colors[tone]}"></span><span>${escapeHtml(message)}</span>`;
}

export function updateWeblateBatchMetrics(): void {
  const counter = getEl<HTMLSpanElement>("weblateBatchCounter");
  const saveBtn = getEl<HTMLButtonElement>("weblateSaveUnitsBtn");
  const floatingSaveBtn = getEl<HTMLButtonElement>("weblateFloatingSaveBtn");
  const floatingSaveText = getEl<HTMLSpanElement>("weblateFloatingSaveText");

  const approvedCount = weblateState.units.filter(
    (unit) =>
      unit.approved && !unit.isLocked && unit.translatedText.trim() !== "",
  ).length;

  counter.textContent = `${approvedCount} de ${weblateState.units.length} unidades listas y aprobadas`;
  const disabled = weblateState.isTranslating || approvedCount === 0;

  saveBtn.disabled = disabled;
  floatingSaveBtn.disabled = disabled;
  floatingSaveText.textContent = `Enviar a Weblate (${approvedCount})`;

  if (weblateState.units.length > 0) {
    floatingSaveBtn.classList.remove("hidden");
  } else {
    floatingSaveBtn.classList.add("hidden");
  }
}

function updateWeblateProgress(
  completed: number,
  total: number,
  text: string,
): void {
  const section = getEl<HTMLDivElement>("weblateProgressSection");
  const label = getEl<HTMLSpanElement>("weblateProgressLabel");
  const stats = getEl<HTMLSpanElement>("weblateProgressStats");
  const fill = getEl<HTMLDivElement>("weblateProgressBarFill");

  if (total <= 0) {
    section.classList.add("hidden");
    return;
  }

  const pct = Math.round((completed / total) * 100);
  section.classList.remove("hidden");
  label.textContent = text;
  stats.textContent = `${completed} / ${total} (${pct}%)`;
  fill.style.width = `${pct}%`;
}

export async function loadWeblateProjects(): Promise<void> {
  const projectSelect = getEl<HTMLSelectElement>("weblateProjectSelect");
  updateWeblateStatus("Cargando proyectos de Weblate...", "loading");

  try {
    const response = await fetch("/api/weblate/projects");
    const data = (await response.json()) as {
      projects?: WeblateProject[];
      error?: string;
    };

    if (!response.ok) {
      throw new Error(
        data.error || "No se pudieron obtener los proyectos de Weblate",
      );
    }

    weblateState.projects = Array.isArray(data.projects) ? data.projects : [];
    if (weblateState.projects.length === 0) {
      projectSelect.innerHTML =
        '<option value="">Sin proyectos disponibles</option>';
      updateWeblateStatus("Sin proyectos en Weblate", "idle");
      return;
    }

    projectSelect.innerHTML = weblateState.projects
      .map(
        (proj) =>
          `<option value="${escapeHtml(proj.slug)}">${escapeHtml(proj.name)}</option>`,
      )
      .join("");

    await handleWeblateProjectChange();
    updateWeblateStatus("Proyectos cargados", "idle");
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Error de conexión con Weblate";
    projectSelect.innerHTML =
      '<option value="">Configura Weblate en Ajustes</option>';
    updateWeblateStatus("Weblate no configurado", "error");
    showNotification("Conexión Weblate", message, "warning");
  }
}

export async function handleWeblateProjectChange(): Promise<void> {
  const projectSelect = getEl<HTMLSelectElement>("weblateProjectSelect");
  const componentSelect = getEl<HTMLSelectElement>("weblateComponentSelect");
  const projectSlug = projectSelect.value;

  if (!projectSlug) {
    componentSelect.innerHTML = '<option value="">-</option>';
    return;
  }

  try {
    const response = await fetch(
      `/api/weblate/projects/${encodeURIComponent(projectSlug)}/components`,
    );
    const data = (await response.json()) as {
      components?: WeblateComponent[];
      error?: string;
    };

    if (!response.ok) {
      throw new Error(data.error || "Error cargando componentes");
    }

    weblateState.components = Array.isArray(data.components)
      ? data.components
      : [];
    componentSelect.innerHTML = weblateState.components
      .map(
        (comp) =>
          `<option value="${escapeHtml(comp.slug)}">${escapeHtml(comp.name)}</option>`,
      )
      .join("");

    handleWeblateComponentChange();
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Error cargando componentes";
    showNotification("Componentes Weblate", message, "error");
  }
}

export function handleWeblateComponentChange(): void {
  const componentSelect = getEl<HTMLSelectElement>("weblateComponentSelect");
  const languageSelect = getEl<HTMLSelectElement>("weblateLanguageSelect");
  const selectedSlug = componentSelect.value;

  const comp = weblateState.components.find(
    (item) => item.slug === selectedSlug,
  );
  if (!comp) {
    languageSelect.innerHTML = '<option value="">-</option>';
    return;
  }

  const preferred = ["es", "es_ES", "es-ES", "es_419"];
  const defaultLang =
    preferred.find((code) => comp.targetLanguages.includes(code)) ||
    comp.targetLanguages[0] ||
    "es";

  languageSelect.innerHTML = comp.targetLanguages
    .map(
      (lang) =>
        `<option value="${escapeHtml(lang)}" ${lang === defaultLang ? "selected" : ""}>${escapeHtml(lang)}</option>`,
    )
    .join("");

  void loadWeblateComponentMetrics();
}

export async function loadWeblateComponentMetrics(): Promise<void> {
  const projectSlug = getEl<HTMLSelectElement>("weblateProjectSelect").value;
  const componentSlug = getEl<HTMLSelectElement>(
    "weblateComponentSelect",
  ).value;
  const languageCode = getEl<HTMLSelectElement>("weblateLanguageSelect").value;

  const pendingMetric = getEl<HTMLParagraphElement>(
    "weblatePendingUnitsMetric",
  );
  const pendingSub = getEl<HTMLParagraphElement>("weblatePendingUnitsSubtext");
  const fuzzyMetric = getEl<HTMLParagraphElement>("weblateFuzzyUnitsMetric");
  const progressMetric = getEl<HTMLParagraphElement>(
    "weblateProgressPercentMetric",
  );
  const progressSub = getEl<HTMLParagraphElement>("weblateProgressSubtext");

  if (!projectSlug || !componentSlug || !languageCode) {
    return;
  }

  try {
    const params = new URLSearchParams({ language: languageCode });
    const response = await fetch(
      `/api/weblate/projects/${encodeURIComponent(projectSlug)}/components/${encodeURIComponent(componentSlug)}/metrics?${params.toString()}`,
    );
    const data = (await response.json()) as {
      totalUnits?: number;
      translatedUnits?: number;
      fuzzyUnits?: number;
      untranslatedUnits?: number;
    };

    if (!response.ok) {
      return;
    }

    const total = Number(data.totalUnits || 0);
    const translated = Number(data.translatedUnits || 0);
    const fuzzy = Number(data.fuzzyUnits || 0);
    const untranslated = Number(data.untranslatedUnits || 0);
    const percent = total > 0 ? Math.round((translated / total) * 100) : 0;

    pendingMetric.textContent = untranslated.toLocaleString("es-ES");
    pendingSub.textContent = `De ${total.toLocaleString("es-ES")} unidades totales`;
    fuzzyMetric.textContent = fuzzy.toLocaleString("es-ES");
    progressMetric.textContent = `${percent}%`;
    progressSub.textContent = `${translated.toLocaleString("es-ES")} traducidas (${languageCode})`;
  } catch {}
}

function buildUnitBadgeHtml(unit: WeblateUnitItem): string {
  if (!unit.usedProviderLabel) {
    return "";
  }
  const modelPart = unit.usedModel ? ` • ${unit.usedModel}` : "";
  const timePart = unit.durationMs
    ? ` (${formatDurationMs(unit.durationMs)})`
    : "";
  const toneClass = unit.hasError
    ? "bg-rose-950/90 border-rose-700/70 text-rose-300"
    : "bg-slate-800/90 border-slate-700 text-emerald-300";

  return `<span class="text-xs font-mono px-2.5 py-0.5 rounded border ${toneClass}">${escapeHtml(unit.usedProviderLabel + modelPart + timePart)}</span>`;
}

export function renderWeblateUnitsList(): void {
  const container = getEl<HTMLElement>("weblateUnitsContainer");

  if (weblateState.units.length === 0) {
    container.innerHTML = `
      <div class="text-center py-16 bg-slate-900/40 border border-dashed border-slate-800 rounded-xl">
        <p class="text-slate-400 text-sm">No se encontraron unidades pendientes con los filtros actuales.</p>
      </div>
    `;
    updateWeblateBatchMetrics();
    return;
  }

  container.innerHTML = weblateState.units
    .map(
      (unit, index) => `
    <article class="string-card rounded-xl p-5 shadow-md overflow-hidden" data-index="${index}">
      <div class="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-800/80">
        <div class="flex items-center gap-3 min-w-0">
          <input
            type="checkbox"
            class="wl-approve-checkbox dark-checkbox rounded shrink-0"
            data-index="${index}"
            ${unit.approved ? "checked" : ""}
            ${unit.isLocked ? "disabled" : ""}
          >
          <span class="text-xs font-mono px-2 py-0.5 rounded bg-slate-800 text-emerald-300 shrink-0">Unit #${unit.unitId}</span>
          ${unit.isFuzzy ? '<span class="text-xs font-mono px-2 py-0.5 rounded bg-amber-950/80 border border-amber-700/60 text-amber-300 shrink-0">Fuzzy</span>' : ""}
          ${unit.isPlural ? '<span class="text-xs font-mono px-2 py-0.5 rounded bg-purple-950/80 border border-purple-700/60 text-purple-300 shrink-0">Plural</span>' : ""}
          <span class="text-xs font-mono text-slate-400 truncate">${escapeHtml(unit.contextKey)}</span>
        </div>
        <div id="wlBadge-${index}" class="${unit.usedProviderLabel ? "" : "hidden"} flex items-center gap-1.5 shrink-0">
          ${buildUnitBadgeHtml(unit)}
        </div>
      </div>

      ${
        unit.note || unit.location
          ? `
        <div class="mb-3 text-xs text-slate-400 bg-slate-950 px-3 py-2 rounded-lg border border-slate-800 break-all space-y-1">
          ${unit.note ? `<p><strong class="text-slate-300">Nota:</strong> ${escapeHtml(unit.note)}</p>` : ""}
          ${unit.location ? `<p class="font-mono text-[11px] text-slate-500">Archivo: ${escapeHtml(unit.location)}</p>` : ""}
        </div>
      `
          : ""
      }

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div>
          <div class="flex items-center justify-between mb-1.5">
            <span class="block text-xs font-semibold uppercase tracking-wider text-slate-500">Original</span>
            <button
              type="button"
              title="Copiar texto original"
              class="wl-copy-btn w-7 h-7 flex items-center justify-center rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 transition"
              data-index="${index}"
            >
              ${copyIconSvg}
            </button>
          </div>
          <div class="bg-slate-950/90 border border-slate-800/90 rounded-lg p-3 text-sm text-slate-300 whitespace-pre-wrap font-mono leading-relaxed break-words">${escapeHtml(unit.sourceText)}</div>
        </div>

        <div>
          <div class="flex items-center justify-between gap-2 mb-1.5">
            <label class="block text-xs font-semibold uppercase tracking-wider text-emerald-400/80">Traducción Weblate</label>
            <div class="flex items-center gap-2">
              <button
                type="button"
                title="Reintentar traducción con IA"
                class="${unit.isLocked ? "hidden" : ""} wl-retry-btn w-7 h-7 flex items-center justify-center rounded bg-slate-900 hover:bg-indigo-950 border border-slate-700 text-indigo-300 transition"
                data-index="${index}"
              >
                ${retryIconSvg}
              </button>
              <button
                type="button"
                title="Pegar del portapapeles"
                class="${unit.isLocked ? "hidden" : ""} wl-paste-btn w-7 h-7 flex items-center justify-center rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-emerald-300 transition"
                data-index="${index}"
              >
                ${pasteIconSvg}
              </button>
              <span id="wlState-${index}" class="text-xs font-mono ${unit.isLocked ? "text-amber-400" : unit.hasError ? "text-rose-400" : "text-emerald-400"}">
                ${unit.isLocked ? "En cola..." : unit.hasError ? "Error IA" : "Listo"}
              </span>
            </div>
          </div>
          <textarea
            id="wlInput-${index}"
            rows="${unit.isPlural ? 5 : 3}"
            class="wl-translation-input dark-input w-full rounded-lg p-3 text-sm font-mono leading-relaxed disabled:opacity-50"
            data-index="${index}"
            placeholder="Esperando traducción..."
            ${unit.isLocked ? "disabled" : ""}
          >${escapeHtml(unit.translatedText)}</textarea>
        </div>
      </div>
    </article>
  `,
    )
    .join("");

  document
    .querySelectorAll<HTMLButtonElement>(".wl-copy-btn")
    .forEach((btn) => {
      btn.addEventListener("click", async () => {
        const idx = Number(btn.dataset.index);
        const unit = weblateState.units[idx];
        if (!unit) return;
        await navigator.clipboard.writeText(unit.sourceText);
        btn.innerHTML = checkIconSvg;
        window.setTimeout(() => {
          btn.innerHTML = copyIconSvg;
        }, 1400);
      });
    });

  document
    .querySelectorAll<HTMLButtonElement>(".wl-paste-btn")
    .forEach((btn) => {
      btn.addEventListener("click", async () => {
        const idx = Number(btn.dataset.index);
        const unit = weblateState.units[idx];
        if (!unit || unit.isLocked) return;
        const clip = await navigator.clipboard.readText();
        unit.translatedText = clip;
        const textarea = getOptionalEl<HTMLTextAreaElement>(`wlInput-${idx}`);
        if (textarea) textarea.value = clip;
        updateWeblateBatchMetrics();
      });
    });

  document
    .querySelectorAll<HTMLButtonElement>(".wl-retry-btn")
    .forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.index);
        void translateSingleWeblateUnit(idx);
      });
    });

  document
    .querySelectorAll<HTMLInputElement>(".wl-approve-checkbox")
    .forEach((checkbox) => {
      checkbox.addEventListener("change", () => {
        const idx = Number(checkbox.dataset.index);
        weblateState.units[idx].approved = checkbox.checked;
        updateWeblateBatchMetrics();
      });
    });

  document
    .querySelectorAll<HTMLTextAreaElement>(".wl-translation-input")
    .forEach((textarea) => {
      textarea.addEventListener("input", () => {
        const idx = Number(textarea.dataset.index);
        weblateState.units[idx].translatedText = textarea.value;
        updateWeblateBatchMetrics();
      });
    });

  updateWeblateBatchMetrics();
}

async function translateSingleWeblateUnit(index: number): Promise<void> {
  const unit = weblateState.units[index];
  if (!unit || unit.isCurrentlyTranslating) return;

  const projectSlug = getEl<HTMLSelectElement>("weblateProjectSelect").value;
  const project = weblateState.projects.find((p) => p.slug === projectSlug);
  const sourceLanguageId = project?.sourceLanguageCode || "en";
  const targetLanguageId = getEl<HTMLSelectElement>(
    "weblateLanguageSelect",
  ).value;
  const preferredProvider = getEl<HTMLSelectElement>(
    "weblateBaseProviderSelect",
  ).value;
  const complexProvider = getEl<HTMLSelectElement>(
    "weblateComplexProviderSelect",
  ).value;
  const prioritizeComplex = getEl<HTMLInputElement>(
    "weblatePrioritizeComplexCheckbox",
  ).checked;
  const longTextThreshold =
    Number(getEl<HTMLInputElement>("weblateLongThresholdInput").value) || 160;

  unit.isCurrentlyTranslating = true;
  unit.isLocked = true;
  const stateEl = getOptionalEl<HTMLSpanElement>(`wlState-${index}`);
  if (stateEl) {
    stateEl.textContent = "Traduciendo...";
    stateEl.className = "text-xs font-mono text-indigo-400 animate-pulse";
  }

  try {
    const response = await fetch("/api/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        cycleId: weblateState.activeCycleId,
        sourceText: unit.sourceText,
        context: [unit.contextKey, unit.note, unit.location]
          .filter(Boolean)
          .join(" | "),
        reviewNote: unit.reviewNote,
        previousTranslation: unit.translatedText,
        sourceLanguageId,
        targetLanguageId,
        isPlural: unit.isPlural,
        preferredProvider,
        enableFallback: true,
        prioritizeComplexRouting: prioritizeComplex,
        complexProvider,
        longTextThreshold,
      }),
    });

    const data = (await response.json()) as TranslationApiResponse;
    if (!response.ok) {
      throw new Error(data.error || "Error traduciendo unidad");
    }

    unit.translatedText = data.translatedText;
    unit.reviewNote = data.reviewNote || "";
    unit.usedProviderLabel = data.usedProviderLabel;
    unit.usedModel = data.usedModel || "";
    unit.durationMs = data.durationMs || 0;
    unit.tokenUsage = data.tokenUsage || null;
    unit.hasError = false;
  } catch (error) {
    unit.hasError = true;
    unit.usedProviderLabel = "Error IA";
    unit.usedModel = error instanceof Error ? error.message : "Fallo";
  } finally {
    unit.isCurrentlyTranslating = false;
    unit.isLocked = false;
    renderWeblateUnitsList();
  }
}

export async function fetchAndTranslateWeblateBatch(): Promise<void> {
  const projectSlug = getEl<HTMLSelectElement>("weblateProjectSelect").value;
  const componentSlug = getEl<HTMLSelectElement>(
    "weblateComponentSelect",
  ).value;
  const languageCode = getEl<HTMLSelectElement>("weblateLanguageSelect").value;
  const filterState = getEl<HTMLSelectElement>(
    "weblateStateFilterSelect",
  ).value;
  const limit =
    Number(getEl<HTMLInputElement>("weblateBatchLimitInput").value) || 10;
  const fetchBtn = getEl<HTMLButtonElement>("weblateFetchBatchBtn");

  if (!projectSlug || !componentSlug || !languageCode) {
    showNotification(
      "Selección incompleta",
      "Selecciona proyecto, componente e idioma.",
      "warning",
    );
    return;
  }

  fetchBtn.disabled = true;
  updateWeblateStatus("Descargando unidades de Weblate...", "loading");

  try {
    const response = await fetch("/api/weblate/units/fetch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        projectSlug,
        componentSlug,
        languageCode,
        filterState,
        limit,
        clientDate: getLocalDateString(),
      }),
    });

    const data = (await response.json()) as {
      cycleId?: number;
      units?: Array<{
        unitId: number;
        contextKey: string;
        sourceText: string;
        note?: string;
        location?: string;
        isPlural?: boolean;
        isFuzzy?: boolean;
        currentTranslation?: string;
      }>;
      error?: string;
    };

    if (!response.ok) {
      throw new Error(data.error || "Error obteniendo unidades de Weblate");
    }

    weblateState.activeCycleId = data.cycleId ?? null;
    weblateState.units = (data.units || []).map((item) => ({
      unitId: item.unitId,
      contextKey: item.contextKey || "",
      sourceText: item.sourceText,
      note: item.note || "",
      location: item.location || "",
      isPlural: Boolean(item.isPlural),
      isFuzzy: Boolean(item.isFuzzy),
      translatedText: item.currentTranslation || "",
      reviewNote: "",
      usedProviderLabel: "",
      usedModel: "",
      durationMs: 0,
      tokenUsage: null,
      approved: true,
      isLocked: true,
      isCurrentlyTranslating: false,
      manualOverride: false,
      hasError: false,
    }));

    renderWeblateUnitsList();

    const total = weblateState.units.length;
    if (total === 0) {
      updateWeblateStatus("Sin unidades pendientes", "idle");
      return;
    }

    weblateState.isTranslating = true;
    updateWeblateBatchMetrics();

    const parallelEnabled = getEl<HTMLInputElement>(
      "weblateParallelPoolCheckbox",
    ).checked;
    const concurrency = parallelEnabled ? 3 : 1;
    let cursor = 0;
    let completed = 0;

    const workers = Array.from(
      { length: Math.min(concurrency, total) },
      async () => {
        while (cursor < total) {
          const currentIdx = cursor;
          cursor += 1;
          await translateSingleWeblateUnit(currentIdx);
          completed += 1;
          updateWeblateProgress(
            completed,
            total,
            `Traduciendo unidades: ${completed} de ${total} completadas`,
          );
        }
      },
    );

    await Promise.all(workers);

    weblateState.isTranslating = false;
    updateWeblateBatchMetrics();
    updateWeblateStatus(`Lote completado (${total} unidades)`, "idle");
  } catch (error) {
    weblateState.isTranslating = false;
    const message =
      error instanceof Error ? error.message : "Error desconocido";
    updateWeblateStatus(message, "error");
    showNotification("Error en Weblate", message, "error");
  } finally {
    fetchBtn.disabled = false;
  }
}

export async function saveApprovedWeblateUnits(): Promise<void> {
  const projectSlug = getEl<HTMLSelectElement>("weblateProjectSelect").value;
  const componentSlug = getEl<HTMLSelectElement>(
    "weblateComponentSelect",
  ).value;
  const languageCode = getEl<HTMLSelectElement>("weblateLanguageSelect").value;
  const markTranslated = getEl<HTMLInputElement>(
    "weblateMarkAsTranslatedCheckbox",
  ).checked;
  const saveBtn = getEl<HTMLButtonElement>("weblateSaveUnitsBtn");

  const approvedUnits = weblateState.units
    .filter(
      (unit) =>
        unit.approved && !unit.isLocked && unit.translatedText.trim() !== "",
    )
    .map((unit) => ({
      unitId: unit.unitId,
      translatedText: unit.translatedText.trim(),
      markTranslated,
    }));

  if (approvedUnits.length === 0) {
    return;
  }

  saveBtn.disabled = true;
  updateWeblateStatus(
    `Enviando ${approvedUnits.length} unidades a Weblate...`,
    "loading",
  );

  try {
    const response = await fetch("/api/weblate/units/save", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        projectSlug,
        componentSlug,
        languageCode,
        units: approvedUnits,
      }),
    });

    const data = (await response.json()) as {
      savedIds?: number[];
      savedCount?: number;
      error?: string;
    };

    if (!response.ok) {
      throw new Error(data.error || "Error guardando unidades en Weblate");
    }

    const savedSet = new Set(data.savedIds || []);
    weblateState.units = weblateState.units.filter(
      (unit) => !savedSet.has(unit.unitId),
    );
    renderWeblateUnitsList();
    await loadWeblateComponentMetrics();

    updateWeblateStatus(
      `${data.savedCount || approvedUnits.length} unidades enviadas`,
      "idle",
    );
    showNotification(
      "Unidades guardadas en Weblate",
      `Se enviaron ${data.savedCount || approvedUnits.length} traducciones a ${componentSlug} (${languageCode}).`,
      "success",
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Error guardando en Weblate";
    updateWeblateStatus(message, "error");
    showNotification("Error al guardar en Weblate", message, "error");
  } finally {
    updateWeblateBatchMetrics();
  }
}

export async function testWeblateProviders(): Promise<void> {
  const btn = getEl<HTMLButtonElement>("weblateTestProvidersBtn");
  btn.disabled = true;
  updateWeblateStatus("Verificando proveedores LLM...", "loading");

  try {
    const response = await fetch("/api/providers/health");
    const data = (await response.json()) as {
      providers?: ProviderHealthInfo[];
    };
    const providers = Array.isArray(data.providers) ? data.providers : [];
    const active = providers.filter((p) => p.available).length;
    updateWeblateStatus(
      `${active} de ${providers.length} proveedores activos`,
      "idle",
    );
    showNotification(
      "Proveedores verificados",
      `${active} proveedores disponibles para Weblate.`,
      "success",
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Error verificando proveedores";
    updateWeblateStatus(message, "error");
  } finally {
    btn.disabled = false;
  }
}
