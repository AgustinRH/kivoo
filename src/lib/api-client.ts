export class ApiClientError extends Error {
  readonly status: number;
  readonly code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
  }
}

type RequestOptions = RequestInit & { tenantKey?: string };

export async function apiFetch<T>(path: string, init?: RequestOptions): Promise<T> {
  const headers = new Headers(init?.headers);
  if (init?.tenantKey) headers.set("x-tenant-key", init.tenantKey);
  if (init?.body && !(init.body instanceof FormData) && !headers.has("content-type")) {
    headers.set("content-type", "application/json");
  }

  let response: Response;
  try {
    response = await fetch(path, { ...init, headers, credentials: "same-origin" });
  } catch {
    throw new ApiClientError("No hay conexión con el servidor", 0, "NETWORK");
  }

  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      payload &&
      typeof payload === "object" &&
      "error" in payload &&
      typeof payload.error === "string"
        ? payload.error
        : "No se pudo completar la operación";
    const code =
      payload &&
      typeof payload === "object" &&
      "code" in payload &&
      typeof payload.code === "string"
        ? payload.code
        : undefined;
    throw new ApiClientError(message, response.status, code);
  }

  return payload as T;
}

const adminKeyName = (slug: string) => `kivoo.adminKey.${slug}`;
const adminKeyListeners = new Set<() => void>();

export function saveAdminKey(slug: string, key: string): void {
  sessionStorage.setItem(adminKeyName(slug), key);
  for (const listener of adminKeyListeners) listener();
}

export function readAdminKey(slug: string): string {
  if (typeof window === "undefined") return "";
  return sessionStorage.getItem(adminKeyName(slug)) ?? "";
}

export function subscribeAdminKey(onStoreChange: () => void): () => void {
  adminKeyListeners.add(onStoreChange);
  return () => adminKeyListeners.delete(onStoreChange);
}
