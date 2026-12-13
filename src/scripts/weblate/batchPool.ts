import {
  fetchPendingUnitsBatchApi,
  saveApprovedUnitsApi,
  translateWorkbenchUnitsApi,
} from "./apiClient";
import { getActiveWeblateProject, weblateWorkspaceState } from "./state";
import type { WeblateUnitRecord } from "./types";

function escapeHtml(rawText: string): string {
  const container = document.createElement("div");
  container.textContent = rawText;
  return container.innerHTML;
}

export function showWeblateBanner(
  message: string,
  tone: "info" | "success" | "warning" | "error" = "info",
): void {
  const banner = document.getElementById("wbToastBanner");
  if (!banner) {
    return;
  }

  const toneClasses: Record<typeof tone, string> = {
    info: "border-sky-500/40 bg-slate-900 text-sky-200",
    success: "border-emerald-500/40 bg-slate-900 text-emerald-200",
    warning: "border-amber-500/40 bg-slate-900 text-amber-200",
    error: "border-rose-500/40 bg-slate-900 text-rose-200",
  };

  banner.className = `rounded-xl border px-4 py-2.5 text-xs ${toneClasses[tone]}`;
  banner.textContent = message;
  banner.classList.remove("hidden");
}

export function syncWorkbenchComponentDropdown(): void {
  const select = document.getElementById(
    "wbWorkbenchComponentSelect",
  ) as HTMLSelectElement | null;
  if (!select) {
    return;
  }

  const activeProject = getActiveWeblateProject();
  if (!activeProject || activeProject.components.length === 0) {
    select.innerHTML = '<option value="">Sin componentes importados</option>';
    weblateWorkspaceState.workbenchComponentSlug = "";
    return;
  }

  select.innerHTML = activeProject.components
    .map(
      (comp) =>
        `<option value="${escapeHtml(comp.slug)}" ${comp.slug === weblateWorkspaceState.workbenchComponentSlug ? "selected" : ""}>${escapeHtml(comp.name)} (${comp.unfinished_strings} pend.)</option>`,
    )
    .join("");

  if (
    !weblateWorkspaceState.workbenchComponentSlug ||
    !activeProject.components.some(
      (c) => c.slug === weblateWorkspaceState.workbenchComponentSlug,
    )
  ) {
    weblateWorkspaceState.workbenchComponentSlug =
      activeProject.components[0].slug;
    select.value = weblateWorkspaceState.workbenchComponentSlug;
  }
}

function updateFailedTranslationsNavigator(): void {
  const box = document.getElementById("wbFailedNavigatorBox");
  const badge = document.getElementById("wbFailedCountBadge");
  if (!box || !badge) {
    return;
  }

  const failedIndices: number[] = [];
  weblateWorkspaceState.workbenchUnits.forEach((unit, idx) => {
    if (unit.hasError) {
      failedIndices.push(idx);
    }
  });

  weblateWorkspaceState.failedUnitIndices = failedIndices;

  if (failedIndices.length === 0) {
    box.classList.add("hidden");
    box.classList.remove("flex");
    weblateWorkspaceState.currentFailedCursor = -1;
    return;
  }

  box.classList.remove("hidden");
  box.classList.add("flex");
  badge.textContent = `${failedIndices.length} fallida${failedIndices.length === 1 ? "" : "s"}`;
}

export function navigateToFailedUnit(direction: "prev" | "next"): void {
  const { failedUnitIndices } = weblateWorkspaceState;
  if (failedUnitIndices.length === 0) {
    return;
  }

  if (direction === "next") {
    weblateWorkspaceState.currentFailedCursor =
      (weblateWorkspaceState.currentFailedCursor + 1) %
      failedUnitIndices.length;
  } else {
    weblateWorkspaceState.currentFailedCursor =
      (weblateWorkspaceState.currentFailedCursor -
        1 +
        failedUnitIndices.length) %
      failedUnitIndices.length;
  }

  const targetIndex =
    failedUnitIndices[weblateWorkspaceState.currentFailedCursor];
  const textarea = document.getElementById(
    `wbUnitTextarea-${targetIndex}`,
  ) as HTMLTextAreaElement | null;

  if (textarea) {
    textarea.scrollIntoView({ behavior: "smooth", block: "center" });
    textarea.focus();
  }
}

export function renderWorkbenchUnitsList(): void {
  const container = document.getElementById("wbWorkbenchUnitsContainer");
  if (!container) {
    return;
  }

  const units = weblateWorkspaceState.workbenchUnits;
  updateFailedTranslationsNavigator();

  if (units.length === 0) {
    container.innerHTML = `
      <div class="rounded-2xl border border-dashed border-slate-800 p-10 text-center text-xs text-slate-500">
        No hay unidades cargadas. Selecciona un componente y presiona "Cargar Pendientes".
      </div>
    `;
    return;
  }

  container.innerHTML = units
    .map((unit, index) => {
      const errorBorderClass = unit.hasError
        ? "border-2 border-rose-500"
        : "border border-slate-800";

      return `
      <article class="rounded-2xl bg-slate-900/80 p-4 space-y-3 ${errorBorderClass}" data-wb-unit-index="${index}">
        <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-2.5">
          <div class="flex flex-wrap items-center gap-2 min-w-0">
            <input
              type="checkbox"
              class="wb-unit-approve-cb h-4 w-4 rounded border-slate-700 bg-slate-950 text-emerald-500"
              data-index="${index}"
              ${unit.approved ? "checked" : ""}
              ${unit.isLocked ? "disabled" : ""}
            />
            <span class="rounded bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-emerald-300">
              Unit #${unit.unitId}
            </span>
            ${unit.fuzzy ? '<span class="rounded bg-amber-950/80 border border-amber-700/60 px-2 py-0.5 font-mono text-[11px] text-amber-300">Fuzzy</span>' : ""}
            ${unit.isPlural ? '<span class="rounded bg-purple-950/80 border border-purple-700/60 px-2 py-0.5 font-mono text-[11px] text-purple-300">Plural</span>' : ""}
            ${unit.context ? `<span class="truncate font-mono text-[11px] text-slate-400">${escapeHtml(unit.context)}</span>` : ""}
          </div>

          <div class="flex items-center gap-2">
            ${
              unit.usedProviderLabel
                ? `<span class="rounded border ${unit.hasError ? "border-rose-700/70 bg-rose-950/80 text-rose-300" : "border-slate-700 bg-slate-800 text-indigo-300"} px-2 py-0.5 font-mono text-[11px]">
                    ${escapeHtml(unit.usedProviderLabel)}${unit.usedModel ? ` · ${escapeHtml(unit.usedModel)}` : ""}
                  </span>`
                : ""
            }
            <span class="font-mono text-[11px] ${unit.isTranslating ? "text-amber-400 animate-pulse" : unit.hasError ? "text-rose-400" : "text-slate-400"}">
              ${unit.isTranslating ? "Traduciendo..." : unit.hasError ? "Error validación/IA" : unit.translatedText.trim() ? "Listo" : "Pendiente"}
            </span>
          </div>
        </div>

        ${
          unit.note
            ? `<div class="rounded-lg border border-slate-800 bg-slate-950/80 px-3 py-1.5 text-[11px] text-slate-400">
                <strong class="text-slate-300">Nota:</strong> ${escapeHtml(unit.note)}
              </div>`
            : ""
        }

        <div class="grid grid-cols-1 gap-3 lg:grid-cols-2">
          <div>
            <div class="mb-1 flex items-center justify-between">
              <span class="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Original</span>
              <button
                type="button"
                class="wb-unit-copy-btn rounded border border-slate-700 bg-slate-950 px-2 py-0.5 text-[11px] text-slate-300 hover:bg-slate-800"
                data-index="${index}"
              >
                Copiar
              </button>
            </div>
            <div class="rounded-xl border border-slate-800 bg-slate-950 p-3 font-mono text-xs text-slate-300 whitespace-pre-wrap break-words">${escapeHtml(unit.sourceText)}</div>
          </div>

          <div>
            <div class="mb-1 flex items-center justify-between">
              <label for="wbUnitTextarea-${index}" class="text-[11px] font-semibold uppercase tracking-wider text-emerald-400/90">
                Traducción objetivo
              </label>
              <button
                type="button"
                class="wb-unit-retry-btn rounded border border-slate-700 bg-slate-950 px-2 py-0.5 text-[11px] text-indigo-300 hover:bg-indigo-950"
                data-index="${index}"
                ${unit.isTranslating ? "disabled" : ""}
              >
                Reintentar IA
              </button>
            </div>
            <textarea
              id="wbUnitTextarea-${index}"
              rows="${unit.isPlural ? 5 : 3}"
              class="wb-unit-textarea w-full rounded-xl bg-slate-950 p-3 font-mono text-xs text-white focus:outline-none ${unit.hasError ? "border-2 border-rose-500" : "border border-slate-800 focus:border-emerald-500"}"
              data-index="${index}"
              placeholder="Traducción en español..."
              ${unit.isLocked ? "disabled" : ""}
            >${escapeHtml(unit.translatedText)}</textarea>
            ${
              unit.hasError && unit.errorMessage
                ? `<p class="mt-1 text-[11px] text-rose-400">${escapeHtml(unit.errorMessage)}</p>`
                : ""
            }
          </div>
        </div>
      </article>
    `;
    })
    .join("");

  container
    .querySelectorAll<HTMLInputElement>(".wb-unit-approve-cb")
    .forEach((checkbox) => {
      checkbox.addEventListener("change", () => {
        const idx = Number(checkbox.dataset.index);
        if (weblateWorkspaceState.workbenchUnits[idx]) {
          weblateWorkspaceState.workbenchUnits[idx].approved = checkbox.checked;
        }
      });
    });

  container
    .querySelectorAll<HTMLTextAreaElement>(".wb-unit-textarea")
    .forEach((textarea) => {
      textarea.addEventListener("input", () => {
        const idx = Number(textarea.dataset.index);
        const unit = weblateWorkspaceState.workbenchUnits[idx];
        if (unit) {
          unit.translatedText = textarea.value;
          if (unit.hasError && textarea.value.trim() !== "") {
            unit.hasError = false;
            unit.errorMessage = "";
            textarea.classList.remove("border-2", "border-rose-500");
            textarea.classList.add("border", "border-slate-800");
            const card = textarea.closest("article");
            if (card) {
              card.classList.remove("border-2", "border-rose-500");
              card.classList.add("border", "border-slate-800");
            }
            updateFailedTranslationsNavigator();
          }
        }
      });
    });

  container
    .querySelectorAll<HTMLButtonElement>(".wb-unit-copy-btn")
    .forEach((button) => {
      button.addEventListener("click", async () => {
        const idx = Number(button.dataset.index);
        const unit = weblateWorkspaceState.workbenchUnits[idx];
        if (!unit) {
          return;
        }
        await navigator.clipboard.writeText(unit.sourceText);
        button.textContent = "Copiado";
        window.setTimeout(() => {
          button.textContent = "Copiar";
        }, 1200);
      });
    });

  container
    .querySelectorAll<HTMLButtonElement>(".wb-unit-retry-btn")
    .forEach((button) => {
      button.addEventListener("click", () => {
        const idx = Number(button.dataset.index);
        void translateWorkbenchBatch([idx]);
      });
    });
}

export async function loadWorkbenchPendingUnits(): Promise<void> {
  const activeProject = getActiveWeblateProject();
  const componentSelect = document.getElementById(
    "wbWorkbenchComponentSelect",
  ) as HTMLSelectElement | null;
  const pageSizeSelect = document.getElementById(
    "wbWorkbenchPageSizeSelect",
  ) as HTMLSelectElement | null;
  const loadButton = document.getElementById(
    "wbBtnLoadBatchUnits",
  ) as HTMLButtonElement | null;

  const componentSlug =
    componentSelect?.value || weblateWorkspaceState.workbenchComponentSlug;

  if (!activeProject || !componentSlug) {
    showWeblateBanner(
      "Selecciona un proyecto y un componente importado primero.",
      "warning",
    );
    return;
  }

  weblateWorkspaceState.workbenchComponentSlug = componentSlug;
  const pageSize = Number(pageSizeSelect?.value) || 25;

  if (loadButton) {
    loadButton.disabled = true;
    loadButton.textContent = "Cargando...";
  }

  try {
    const batch = await fetchPendingUnitsBatchApi({
      projectSlug: activeProject.slug,
      componentSlug,
      filterMode: "untranslated",
      page: 1,
      pageSize,
    });

    weblateWorkspaceState.workbenchUnits = batch.items.map(
      (item): WeblateUnitRecord => ({
        ...item,
        reviewNote: "",
        usedProviderLabel: "",
        usedModel: "",
        durationMs: 0,
        approved: true,
        isLocked: false,
        isTranslating: false,
        hasError: false,
        errorMessage: "",
      }),
    );

    renderWorkbenchUnitsList();
    showWeblateBanner(
      `Se cargaron ${batch.items.length} cadenas pendientes de ${batch.count} totales.`,
      "info",
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Error cargando cadenas";
    showWeblateBanner(message, "error");
  } finally {
    if (loadButton) {
      loadButton.disabled = false;
      loadButton.textContent = "Cargar Pendientes";
    }
  }
}

export async function translateWorkbenchBatch(
  specificIndices?: number[],
): Promise<void> {
  const activeProject = getActiveWeblateProject();
  const componentSlug = weblateWorkspaceState.workbenchComponentSlug;

  if (!activeProject || !componentSlug) {
    showWeblateBanner(
      "Selecciona un componente en el banco de trabajo.",
      "warning",
    );
    return;
  }

  const targetIndices =
    specificIndices && specificIndices.length > 0
      ? specificIndices
      : weblateWorkspaceState.workbenchUnits.map((_, idx) => idx);

  if (targetIndices.length === 0) {
    showWeblateBanner("No hay cadenas cargadas para traducir.", "warning");
    return;
  }

  const translateBtn = document.getElementById(
    "wbBtnTranslateLoadedUnits",
  ) as HTMLButtonElement | null;

  weblateWorkspaceState.isTranslatingWorkbench = true;
  if (translateBtn) {
    translateBtn.disabled = true;
    translateBtn.textContent = "Traduciendo...";
  }

  for (const idx of targetIndices) {
    const unit = weblateWorkspaceState.workbenchUnits[idx];
    if (unit) {
      unit.isTranslating = true;
      unit.isLocked = true;
    }
  }
  renderWorkbenchUnitsList();

  try {
    const componentRecord = activeProject.components.find(
      (c) => c.slug === componentSlug,
    );
    const languageCode =
      componentRecord?.language_code || activeProject.language_code || "es";

    const unitsPayload = targetIndices
      .map((idx) => weblateWorkspaceState.workbenchUnits[idx])
      .filter(Boolean)
      .map((unit) => ({
        unitId: unit.unitId,
        sourceForms: unit.sourceForms,
        sourceText: unit.sourceText,
        context: unit.context,
        note: unit.note,
        flags: unit.flags,
        reviewNote: unit.reviewNote,
        previousTranslation: unit.translatedText,
      }));

    const providerModelOverrides: Record<string, string> = {};
    if (weblateWorkspaceState.preferredModel) {
      providerModelOverrides[weblateWorkspaceState.preferredProvider] =
        weblateWorkspaceState.preferredModel;
    }

    const response = await translateWorkbenchUnitsApi({
      projectSlug: activeProject.slug,
      componentSlug,
      languageCode,
      units: unitsPayload,
      preferredProvider: weblateWorkspaceState.preferredProvider,
      complexProvider: weblateWorkspaceState.complexProvider,
      complexModel: weblateWorkspaceState.complexModel,
      providerModelOverrides,
    });

    const resultsByUnitId = new Map(
      response.results.map((entry) => [entry.unitId, entry]),
    );

    for (const idx of targetIndices) {
      const unit = weblateWorkspaceState.workbenchUnits[idx];
      if (!unit) {
        continue;
      }
      unit.isTranslating = false;
      unit.isLocked = false;

      const outcome = resultsByUnitId.get(unit.unitId);
      if (!outcome) {
        continue;
      }

      if (outcome.ok) {
        unit.translatedText = outcome.translatedText || "";
        if (Array.isArray(outcome.targetForms)) {
          unit.targetForms = outcome.targetForms;
        }
        unit.reviewNote = outcome.reviewNote || "";
        unit.usedProviderLabel = outcome.usedProviderLabel || "";
        unit.usedModel = outcome.usedModel || "";
        unit.durationMs = outcome.durationMs || 0;
        unit.hasError = false;
        unit.errorMessage = "";
        unit.approved = true;
      } else {
        unit.hasError = true;
        unit.errorMessage = outcome.error || "Error durante la traducción";
        unit.usedProviderLabel = "Error IA";
        unit.approved = false;
      }
    }

    renderWorkbenchUnitsList();
    showWeblateBanner(
      `Lote procesado: ${response.stringsTranslated} traducidas, ${response.stringsFailed} fallidas.`,
      response.stringsFailed > 0 ? "warning" : "success",
    );
  } catch (error) {
    for (const idx of targetIndices) {
      const unit = weblateWorkspaceState.workbenchUnits[idx];
      if (unit) {
        unit.isTranslating = false;
        unit.isLocked = false;
      }
    }
    renderWorkbenchUnitsList();
    const message =
      error instanceof Error ? error.message : "Error traduciendo lote";
    showWeblateBanner(message, "error");
  } finally {
    weblateWorkspaceState.isTranslatingWorkbench = false;
    if (translateBtn) {
      translateBtn.disabled = false;
      translateBtn.textContent = "Traducir Lote IA";
    }
  }
}

export async function saveApprovedWorkbenchUnits(
  onSavedCallback?: () => Promise<void>,
): Promise<void> {
  const activeProject = getActiveWeblateProject();
  const componentSlug = weblateWorkspaceState.workbenchComponentSlug;

  if (!activeProject || !componentSlug) {
    return;
  }

  const approvedUnits = weblateWorkspaceState.workbenchUnits.filter(
    (unit) =>
      unit.approved &&
      !unit.isLocked &&
      !unit.hasError &&
      unit.translatedText.trim() !== "",
  );

  if (approvedUnits.length === 0) {
    showWeblateBanner(
      "No hay unidades aprobadas válidas listas para subir.",
      "warning",
    );
    return;
  }

  const saveBtn = document.getElementById(
    "wbBtnSaveApprovedUnits",
  ) as HTMLButtonElement | null;

  if (saveBtn) {
    saveBtn.disabled = true;
    saveBtn.textContent = "Subiendo...";
  }

  try {
    const translationsPayload = approvedUnits.map((unit) => {
      let targetForms: string[] | undefined;
      if (unit.isPlural) {
        try {
          const parsed = JSON.parse(unit.translatedText) as Record<
            string,
            string
          >;
          targetForms = Object.keys(parsed)
            .sort()
            .map((key) => String(parsed[key] ?? ""));
        } catch {
          targetForms = undefined;
        }
      }

      return {
        unitId: unit.unitId,
        translatedText: unit.translatedText.trim(),
        targetForms,
        isPlural: unit.isPlural,
        state: 20,
      };
    });

    const outcome = await saveApprovedUnitsApi({
      projectSlug: activeProject.slug,
      componentSlug,
      translations: translationsPayload,
    });

    const savedSet = new Set(outcome.savedIds);
    weblateWorkspaceState.workbenchUnits =
      weblateWorkspaceState.workbenchUnits.filter(
        (unit) => !savedSet.has(unit.unitId),
      );

    renderWorkbenchUnitsList();

    if (onSavedCallback) {
      await onSavedCallback();
    }

    showWeblateBanner(
      `Subidas ${outcome.savedCount} traducciones a Weblate.${outcome.failedItems.length > 0 ? ` Fallaron ${outcome.failedItems.length}.` : ""}`,
      outcome.failedItems.length > 0 ? "warning" : "success",
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Error subiendo traducciones";
    showWeblateBanner(message, "error");
  } finally {
    if (saveBtn) {
      saveBtn.disabled = false;
      saveBtn.textContent = "Subir Aprobadas a Weblate";
    }
  }
}
