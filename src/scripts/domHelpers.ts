export function readJsonFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.name.endsWith(".json") && file.type !== "application/json") {
      reject(new Error("El archivo debe tener extensión .json"));
      return;
    }

    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () =>
      reject(new Error("No se pudo leer el archivo seleccionado"));
    reader.readAsText(file, "utf-8");
  });
}

export function downloadJsonBlob(filename: string, content: unknown): void {
  const serialized = JSON.stringify(content, null, 2);
  const blob = new Blob([serialized], {
    type: "application/json;charset=utf-8",
  });
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(objectUrl);
}

export function showToastMessage(
  message: string,
  variant: "info" | "success" | "error" = "info",
): void {
  const container = document.getElementById("toastContainer");
  if (!container) return;

  const colorMap: Record<typeof variant, string> = {
    info: "border-sky-500/40 bg-slate-900 text-sky-200",
    success: "border-emerald-500/40 bg-slate-900 text-emerald-200",
    error: "border-rose-500/40 bg-slate-900 text-rose-200",
  };

  const toast = document.createElement("div");
  toast.className = `pointer-events-auto rounded-lg border px-4 py-3 text-sm shadow-xl transition-all duration-300 ${colorMap[variant]}`;
  toast.textContent = message;

  container.appendChild(toast);

  window.setTimeout(() => {
    toast.classList.add("opacity-0", "translate-y-2");
    window.setTimeout(() => toast.remove(), 300);
  }, 3200);
}
