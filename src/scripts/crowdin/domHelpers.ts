import type { NotificationVariant, StatusTone } from "./types";

export function getEl<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) {
    throw new Error(`Elemento DOM requerido no encontrado: #${id}`);
  }
  return element as T;
}

export function getOptionalEl<T extends HTMLElement>(id: string): T | null {
  return document.getElementById(id) as T | null;
}

export function escapeHtml(rawText: string): string {
  const div = document.createElement("div");
  div.textContent = rawText;
  return div.innerHTML;
}

export function formatDurationMs(
  durationMs: number | string | null | undefined,
): string {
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

export function getLocalDateString(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function updateStatus(message: string, tone: StatusTone): void {
  const statusBadge = getEl<HTMLDivElement>("statusBadge");
  const dotColors: Record<StatusTone, string> = {
    idle: "bg-emerald-400",
    loading: "bg-amber-400 animate-pulse",
    error: "bg-rose-500",
  };
  const dotClass = dotColors[tone] || dotColors.idle;
  statusBadge.innerHTML = `<span class="w-2 h-2 rounded-full ${dotClass}"></span><span>${escapeHtml(message)}</span>`;
}

export function requestDesktopNotificationPermission(): void {
  if ("Notification" in window && Notification.permission === "default") {
    void Notification.requestPermission();
  }
}

export function showNotification(
  title: string,
  message: string,
  variant: NotificationVariant,
): void {
  const toastContainer = getEl<HTMLDivElement>("toastContainer");
  const stylesByVariant: Record<
    NotificationVariant,
    { container: string; badge: string; icon: string; duration: number }
  > = {
    success: {
      container:
        "bg-slate-900 border-emerald-500/60 text-emerald-100 shadow-emerald-950/60",
      badge: "bg-emerald-500/20 text-emerald-400 border-emerald-500/40",
      icon: "✓",
      duration: 6000,
    },
    warning: {
      container:
        "bg-slate-900 border-amber-500/60 text-amber-100 shadow-amber-950/60",
      badge: "bg-amber-500/20 text-amber-400 border-amber-500/40",
      icon: "!",
      duration: 9000,
    },
    error: {
      container:
        "bg-slate-900 border-rose-500/60 text-rose-100 shadow-rose-950/60",
      badge: "bg-rose-500/20 text-rose-400 border-rose-500/40",
      icon: "✕",
      duration: 10000,
    },
  };

  const config = stylesByVariant[variant] || stylesByVariant.success;
  const toastElement = document.createElement("div");
  toastElement.className = `toast-enter pointer-events-auto border rounded-xl p-4 shadow-2xl flex items-start gap-3 ${config.container}`;

  toastElement.innerHTML = `
    <span class="w-6 h-6 rounded-full border flex items-center justify-center text-xs font-bold shrink-0 mt-0.5 ${config.badge}">
      ${config.icon}
    </span>
    <div class="flex-1 min-w-0">
      <p class="text-sm font-semibold">${escapeHtml(title)}</p>
      <p class="text-xs text-slate-300 mt-1 whitespace-pre-line break-words">${escapeHtml(message)}</p>
    </div>
    <button type="button" class="text-slate-400 hover:text-white text-xs font-bold px-1.5 py-0.5 rounded">✕</button>
  `;

  const closeButton = toastElement.querySelector("button");
  const removeToast = () => {
    if (toastElement.parentNode) {
      toastElement.remove();
    }
  };

  closeButton?.addEventListener("click", removeToast);
  toastContainer.appendChild(toastElement);
  window.setTimeout(removeToast, config.duration);

  if ("Notification" in window && Notification.permission === "granted") {
    new Notification(title, { body: message });
  }
}

export function updateScrollNavigationButtons(): void {
  const goToTopButton = getEl<HTMLButtonElement>("goToTopButton");
  const goToDownButton = getEl<HTMLButtonElement>("goToDownButton");
  const telemetrySection = getOptionalEl<HTMLElement>("telemetrySection");
  const scrollTop = window.scrollY || document.documentElement.scrollTop || 0;

  if (scrollTop > 220) {
    goToTopButton.classList.remove("hidden");
  } else {
    goToTopButton.classList.add("hidden");
  }

  const telemetryTop = telemetrySection
    ? telemetrySection.getBoundingClientRect().top
    : 0;
  if (telemetryTop > 120) {
    goToDownButton.classList.remove("hidden");
  } else {
    goToDownButton.classList.add("hidden");
  }
}

export const copyIconSvg = `
  <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
    <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
    <path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"></path>
  </svg>
`;

export const pasteIconSvg = `
  <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
    <path stroke-linecap="round" stroke-linejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2"></path>
    <rect x="9" y="3" width="6" height="4" rx="1"></rect>
  </svg>
`;

export const retryIconSvg = `
  <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
    <path stroke-linecap="round" stroke-linejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"></path>
  </svg>
`;

export const checkIconSvg = `
  <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2.4" viewBox="0 0 24 24">
    <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"></path>
  </svg>
`;
