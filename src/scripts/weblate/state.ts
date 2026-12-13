import type { WeblateProjectRecord, WeblateWorkspaceState } from "./types";

export const weblateWorkspaceState: WeblateWorkspaceState = {
  health: null,
  providers: [],
  preferredProvider: "ollama",
  preferredModel: "",
  complexProvider: "gemini",
  complexModel: "",
  projects: [],
  activeProjectSlug: null,
  activeTab: "components",
  componentFilterQuery: "",
  workbenchComponentSlug: "",
  workbenchUnits: [],
  failedUnitIndices: [],
  currentFailedCursor: -1,
  isTranslatingWorkbench: false,
  historyPage: 1,
  historyPageSize: 15,
  historyTotalPages: 1,
  historyDateFilter: "",
  activeExecutionCycleId: null,
  executionAbortController: null,
  executionLogs: [],
};

export function getActiveWeblateProject(): WeblateProjectRecord | null {
  if (!weblateWorkspaceState.activeProjectSlug) {
    return null;
  }
  return (
    weblateWorkspaceState.projects.find(
      (project) => project.slug === weblateWorkspaceState.activeProjectSlug,
    ) || null
  );
}
