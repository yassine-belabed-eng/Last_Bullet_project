import type {
  ActivityPayload,
  AttendanceBySpotRecord,
  LegalInfo,
  PollutionComment,
  StatsFilter,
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
  DashboardData,
  SpotDetails,
  ActivityFilters,
  AdminOverview,
  AdminUser,
  AdminActivity,
  AdminComment,
  FactCheckHistoryPage,
  FactCheckResult,
  FactCheckStatus,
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
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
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

/** Filtres des statistiques -> chaîne de requête (« ?spotId=3&from=... »). */
export function statsQuery(f: StatsFilter = {}): string {
  const params = new URLSearchParams();
  if (f.spotId) params.set("spotId", String(f.spotId));
  if (f.from) params.set("from", f.from);
  if (f.to) params.set("to", f.to);
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

export function activityQuery(f: ActivityFilters = {}): string {
  const params = new URLSearchParams();
  if (f.from) params.set("from", f.from);
  if (f.to) params.set("to", f.to);
  if (f.spotId) params.set("spotId", String(f.spotId));
  const qs = params.toString();
  return qs ? `&${qs}` : "";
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
  updateProfile: (firstName: string, lastName: string) =>
    apiFetch<{ user: User }>("/auth/me", { method: "PUT", body: { firstName, lastName } }),
  changePassword: (currentPassword: string, newPassword: string, confirmPassword: string) =>
    apiFetch<{ ok: boolean }>("/auth/me/password", {
      method: "PUT",
      body: { currentPassword, newPassword, confirmPassword },
    }),

  siteInfo: () => apiFetch<{ legal: LegalInfo }>("/site-info"),
  products: () => apiFetch<{ products: Product[] }>("/products"),
  spots: (search = "", signal?: AbortSignal) => {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    const query = params.toString();
    return apiFetch<{ spots: Spot[] }>(`/spots${query ? `?${query}` : ""}`, { signal });
  },
  spot: (slug: string, signal?: AbortSignal) =>
    apiFetch<SpotDetails>(`/spots/${encodeURIComponent(slug)}`, { signal }),
  dashboard: (signal?: AbortSignal) => apiFetch<DashboardData>("/dashboard", { signal }),
  addActivity: (payload: ActivityPayload) =>
    apiFetch<{ ok: string; activityId: number }>("/activities", {
      method: "POST",
      body: payload,
    }),
  myActivities: (page = 1, signal?: AbortSignal, filters: ActivityFilters = {}) =>
    apiFetch<MyActivitiesPage>(`/activities/mine?page=${page}${activityQuery(filters)}`, {
      signal,
    }),
  myActivity: (id: number) => apiFetch<{ activity: MyActivity }>(`/activities/${id}`),
  updateActivity: (id: number, payload: ActivityPayload) =>
    apiFetch<{ ok: string; activityId: number }>(`/activities/${id}`, {
      method: "PUT",
      body: payload,
    }),
  deleteActivity: (id: number) => apiFetch<void>(`/activities/${id}`, { method: "DELETE" }),

  sessionsByMonth: (f?: StatsFilter) =>
    apiFetch<{ records: SessionsByMonthRecord[] }>(`/stats/sessions-by-month${statsQuery(f)}`),
  productsBySpot: (f?: StatsFilter) =>
    apiFetch<{ records: ProductsBySpotRecord[] }>(`/stats/products-by-spot${statsQuery(f)}`),
  productsByUser: (f?: StatsFilter) =>
    apiFetch<{ records: ProductsByUserRecord[] }>(`/stats/products-by-user${statsQuery(f)}`),
  attendanceBySpot: (f?: StatsFilter) =>
    apiFetch<{ records: AttendanceBySpotRecord[] }>(`/stats/attendance-by-spot${statsQuery(f)}`),
  pollutionComments: (f?: StatsFilter) =>
    apiFetch<{ comments: PollutionComment[] }>(`/stats/pollution-comments${statsQuery(f)}`),

  adminOverview: (signal?: AbortSignal) => apiFetch<AdminOverview>("/admin/overview", { signal }),
  adminUsers: (page = 1, search = "", signal?: AbortSignal) => {
    const params = new URLSearchParams({ page: String(page) });
    if (search) params.set("search", search);
    return apiFetch<{ users: AdminUser[]; page: number; pageSize: number; total: number }>(
      `/admin/users?${params}`,
      { signal },
    );
  },
  setUserRole: (email: string, role: "user" | "admin") =>
    apiFetch<{ ok: boolean }>("/admin/users/role", { method: "PATCH", body: { email, role } }),
  adminActivities: (page = 1, signal?: AbortSignal) =>
    apiFetch<{ activities: AdminActivity[]; page: number; pageSize: number; total: number }>(
      `/admin/activities?page=${page}`,
      { signal },
    ),
  adminComments: (page = 1, signal?: AbortSignal) =>
    apiFetch<{ comments: AdminComment[]; page: number; pageSize: number; total: number }>(
      `/admin/comments?page=${page}`,
      { signal },
    ),
  moderateComment: (activityId: number, productId: number, status: "publie" | "rejete") =>
    apiFetch<{ ok: boolean }>(`/admin/comments/${activityId}/${productId}`, {
      method: "PATCH",
      body: { status },
    }),

  factCheckStatus: (signal?: AbortSignal) =>
    apiFetch<FactCheckStatus>("/factcheck/status", { signal }),
  analyzeClaim: (claim: string, lang: "fr" | "ar") =>
    apiFetch<FactCheckResult>("/factcheck/analyze", { method: "POST", body: { claim, lang } }),
  factCheckHistory: (page = 1, signal?: AbortSignal) =>
    apiFetch<FactCheckHistoryPage>(`/factcheck/history?page=${page}`, { signal }),
  factCheck: (id: number) => apiFetch<FactCheckResult>(`/factcheck/history/${id}`),
  deleteFactCheck: (id: number) => apiFetch<void>(`/factcheck/history/${id}`, { method: "DELETE" }),
};

/** URL de l'export CSV (téléchargé avec le cookie de session). */
export const EXPORT_CSV_URL = `${API_BASE}/activities/export`;
