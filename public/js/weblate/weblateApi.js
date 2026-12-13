async function parseJsonResponse(response) {
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload.error || `Error HTTP ${response.status}`);
  }
  return payload;
}

export async function fetchLlmConfig() {
  const response = await fetch("/api/config");
  return parseJsonResponse(response);
}

export async function fetchWeblateHealth() {
  const response = await fetch("/api/weblate/health");
  return parseJsonResponse(response);
}

export async function searchRemoteProjects(query) {
  const params = new URLSearchParams({ q: String(query || "") });
  const response = await fetch(
    `/api/weblate/projects/search?${params.toString()}`,
  );
  return parseJsonResponse(response);
}

export async function fetchSavedProjects() {
  const response = await fetch("/api/weblate/projects");
  return parseJsonResponse(response);
}

export async function createWeblateProject(projectPayload) {
  const response = await fetch("/api/weblate/projects", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(projectPayload),
  });
  return parseJsonResponse(response);
}

export async function updateWeblateProject(projectSlug, projectPayload) {
  const response = await fetch(
    `/api/weblate/projects/${encodeURIComponent(projectSlug)}`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(projectPayload),
    },
  );
  return parseJsonResponse(response);
}

export async function deleteWeblateProject(projectSlug) {
  const response = await fetch(
    `/api/weblate/projects/${encodeURIComponent(projectSlug)}`,
    {
      method: "DELETE",
    },
  );
  return parseJsonResponse(response);
}

export async function refreshWeblateProject(projectSlug) {
  const response = await fetch(
    `/api/weblate/projects/${encodeURIComponent(projectSlug)}/refresh`,
    {
      method: "POST",
    },
  );
  return parseJsonResponse(response);
}

export async function fetchRemoteComponents(projectSlug, query = "") {
  const params = new URLSearchParams({ q: String(query || "") });
  const response = await fetch(
    `/api/weblate/projects/${encodeURIComponent(projectSlug)}/components/remote?${params.toString()}`,
  );
  return parseJsonResponse(response);
}

export async function importProjectComponents(
  projectSlug,
  { componentSlugs = [], importAll = false },
) {
  const response = await fetch(
    `/api/weblate/projects/${encodeURIComponent(projectSlug)}/components/import`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ componentSlugs, importAll }),
    },
  );
  return parseJsonResponse(response);
}

export async function updateComponentConfig(
  projectSlug,
  componentSlug,
  updates,
) {
  const response = await fetch(
    `/api/weblate/projects/${encodeURIComponent(projectSlug)}/components/${encodeURIComponent(componentSlug)}`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updates),
    },
  );
  return parseJsonResponse(response);
}

export async function toggleComponentEnabled(
  projectSlug,
  componentSlug,
  isEnabled,
) {
  const response = await fetch(
    `/api/weblate/projects/${encodeURIComponent(projectSlug)}/components/${encodeURIComponent(componentSlug)}/toggle`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isEnabled }),
    },
  );
  return parseJsonResponse(response);
}

export async function deleteProjectComponent(projectSlug, componentSlug) {
  const response = await fetch(
    `/api/weblate/projects/${encodeURIComponent(projectSlug)}/components/${encodeURIComponent(componentSlug)}`,
    {
      method: "DELETE",
    },
  );
  return parseJsonResponse(response);
}

export async function refreshComponentStats(projectSlug, componentSlug) {
  const response = await fetch(
    `/api/weblate/projects/${encodeURIComponent(projectSlug)}/components/${encodeURIComponent(componentSlug)}/refresh`,
    {
      method: "POST",
    },
  );
  return parseJsonResponse(response);
}

export async function executeComponentCycleStream(
  projectSlug,
  componentSlug,
  payload,
  onEvent,
) {
  const response = await fetch(
    `/api/weblate/projects/${encodeURIComponent(projectSlug)}/components/${encodeURIComponent(componentSlug)}/execute`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...payload, stream: true }),
    },
  );

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || `Error HTTP ${response.status}`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let textBuffer = "";

  while (true) {
    const { value, done } = await reader.read();
    if (done) {
      break;
    }
    textBuffer += decoder.decode(value, { stream: true });
    const lines = textBuffer.split("\n");
    textBuffer = lines.pop() || "";

    for (const rawLine of lines) {
      const trimmed = rawLine.trim();
      if (!trimmed) {
        continue;
      }
      try {
        const parsedEvent = JSON.parse(trimmed);
        if (typeof onEvent === "function") {
          onEvent(parsedEvent);
        }
      } catch {}
    }
  }

  if (textBuffer.trim()) {
    try {
      const trailingEvent = JSON.parse(textBuffer.trim());
      if (typeof onEvent === "function") {
        onEvent(trailingEvent);
      }
    } catch {}
  }
}

export async function stopWeblateCycle(cycleId) {
  const response = await fetch(`/api/weblate/cycles/${Number(cycleId)}/stop`, {
    method: "POST",
  });
  return parseJsonResponse(response);
}

export async function fetchPendingUnitsBatch(payload) {
  const response = await fetch("/api/weblate/batches/fetch", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return parseJsonResponse(response);
}

export async function translateUnitsBatch(payload) {
  const response = await fetch("/api/weblate/translate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return parseJsonResponse(response);
}

export async function saveApprovedUnits(payload) {
  const response = await fetch("/api/weblate/translations/save", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return parseJsonResponse(response);
}

export async function fetchWeblateCyclesHistory(filters) {
  const params = new URLSearchParams();
  if (filters.projectSlug) {
    params.set("projectSlug", filters.projectSlug);
  }
  if (filters.componentSlug) {
    params.set("componentSlug", filters.componentSlug);
  }
  if (filters.cycleDate) {
    params.set("cycleDate", filters.cycleDate);
  }
  params.set("page", String(filters.page || 1));
  params.set("pageSize", String(filters.pageSize || 15));

  const response = await fetch(`/api/weblate/cycles?${params.toString()}`);
  return parseJsonResponse(response);
}

export async function fetchWeblateCycleDetail(cycleId) {
  const response = await fetch(`/api/weblate/cycles/${Number(cycleId)}`);
  return parseJsonResponse(response);
}
