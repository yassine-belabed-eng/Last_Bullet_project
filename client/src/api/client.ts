import type {
  ActivityPayload,
  FieldError,
  Product,
  ProductsBySpotRecord,
  ProductsByUserRecord,
  SessionsByMonthRecord,
  SignupPayload,
  Spot,
  User,
  MyActivitiesPage,
  MyActivity,
} from "./types";

const API_BASE = "/api/v1";

/** Erreur HTTP de l'API, avec son code métier et les erreurs de champ. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string | undefined;
  readonly fields: FieldError[];

  constructor(status: number, body: { code?: string; error?: string; fields?: FieldError[] }) {
    super(body.error || body.code || `Erreur HTTP ${status}`);
    this.name = "ApiError";
    this.status = status;
    this.code = body.code;
    this.fields = Array.isArray(body.fields) ? body.fields : [];
  }
}

interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  body?: unknown;
  signal?: AbortSignal;
}

/**
 * Appelle l'API. Le cookie de session (HttpOnly) est envoyé par le
 * navigateur : aucun token n'est manipulé en JavaScript.
 */
export async function apiFetch<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = "GET", body, signal } = options;
  const headers: Record<string, string> = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";

  let res: Response;
  try {
    res = await fetch(API_BASE + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: "same-origin",
      signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") throw err;
    throw new ApiError(0, { code: "NETWORK_ERROR", error: "Serveur injoignable" });
  }

  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data);
  return data as T;
}

/** Fonctions typées pour chaque route utilisée par le frontend. */
export const api = {
  me: (signal?: AbortSignal) => apiFetch<{ user: User }>("/auth/me", { signal }),
  login: (userEmail: string, userPassword: string) =>
    apiFetch<{ user: User }>("/auth/login", {
      method: "POST",
      body: { userEmail, userPassword },
    }),
  signup: (payload: SignupPayload) =>
    apiFetch<{ user: User }>("/auth/signup", { method: "POST", body: payload }),
  logout: () => apiFetch<void>("/auth/logout", { method: "POST" }),
  deleteAccount: (password: string) =>
    apiFetch<void>("/auth/me", { method: "DELETE", body: { password } }),

  products: () => apiFetch<{ products: Product[] }>("/products"),
  spots: () => apiFetch<{ spots: Spot[] }>("/spots"),
  addActivity: (payload: ActivityPayload) =>
    apiFetch<{ ok: string; activityId: number }>("/activities", {
      method: "POST",
      body: payload,
    }),
  myActivities: (page = 1, signal?: AbortSignal) =>
    apiFetch<MyActivitiesPage>(`/activities/mine?page=${page}`, { signal }),
  myActivity: (id: number) => apiFetch<{ activity: MyActivity }>(`/activities/${id}`),
  updateActivity: (id: number, payload: ActivityPayload) =>
    apiFetch<{ ok: string; activityId: number }>(`/activities/${id}`, {
      method: "PUT",
      body: payload,
    }),
  deleteActivity: (id: number) => apiFetch<void>(`/activities/${id}`, { method: "DELETE" }),

  sessionsByMonth: () => apiFetch<{ records: SessionsByMonthRecord[] }>("/stats/sessions-by-month"),
  productsBySpot: () => apiFetch<{ records: ProductsBySpotRecord[] }>("/stats/products-by-spot"),
  productsByUser: () => apiFetch<{ records: ProductsByUserRecord[] }>("/stats/products-by-user"),
};

/** URL de l'export CSV (téléchargé avec le cookie de session). */
export const EXPORT_CSV_URL = `${API_BASE}/activities/export`;
