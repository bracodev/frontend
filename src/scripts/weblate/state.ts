import type { WeblateAppState } from "./types";

export const weblateState: WeblateAppState = {
  projects: [],
  components: [],
  units: [],
  providersHealth: [],
  activeCycleId: null,
  isTranslating: false,
  isPaused: false,
};
