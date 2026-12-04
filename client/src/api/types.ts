/** Utilisateur connecté, tel que renvoyé par /api/v1/auth/*. */
export interface User {
  email: string;
  firstName: string;
  lastName: string;
  role?: "user" | "admin";
}

export type ProductCategory = "utilise" | "detecte";

export interface Product {
  id: number;
  name: string;
  category: ProductCategory;
}

export interface Spot {
  id: number;
  name: string;
  address: string;
  slug: string | null;
  sessions?: number;
  lastActivity?: string | null;
}

export interface DashboardData {
  summary: { sessions: number; beaches: number; observations: number };
  mostVisited: { id: number; name: string; slug: string | null; visits: number } | null;
  recent: Array<{ id: number; spot: string; dateBegin: string; dateEnd: string; bathers: number }>;
  history: Array<{ month: string; sessions: number }>;
  achievements: Array<{ key: string; progress: number; target: number; unlocked: boolean }>;
}

export interface SpotDetails {
  spot: Spot;
  summary: {
    sessions: number;
    contributors: number;
    bathers: number;
    fishingBoats: number;
    pleasureBoats: number;
    sailBoats: number;
    lastActivity: string | null;
  };
  pollution: Array<{ name: string; observations: number }>;
  history: Array<{ month: string; sessions: number }>;
}

export interface ActivityFilters {
  from?: string;
  to?: string;
  spotId?: number;
}

export interface AdminOverview {
  users: number;
  sessions: number;
  beaches: number;
  pendingComments: number;
  spotsWithoutSlug: number;
}

export interface AdminUser {
  email: string;
  firstName: string;
  lastName: string;
  role: "user" | "admin";
  sessions: number;
}

export interface AdminActivity {
  id: number;
  spot: string;
  dateBegin: string;
  dateEnd: string;
  bathers: number | null;
  fishingBoats: number | null;
  pleasureBoats: number | null;
  sailBoats: number | null;
  contributor: string;
}

export interface AdminComment {
  activityId: number;
  productId: number;
  pollution: string;
  comment: string;
  spot: string;
  date: string;
}

export interface SignupPayload {
  userFirstName: string;
  userLastName: string;
  userEmail: string;
  userPassword: string;
  userPasswordConf: string;
  consent: boolean;
}

export interface ActivityPayload {
  dateBegin: string;
  dateEnd: string;
  spotName: string;
  spotAdress: string;
  nbBathers: number;
  nbFishingBoat: number;
  nbPleasureBoat: number;
  nbSailBoat: number;
  products: string[];
  detectedProducts: string[];
  detectedOther: string;
}

export interface SessionsByMonthRecord {
  month: string;
  count: number;
}

export interface ProductsBySpotRecord {
  spotId: number;
  spot: string;
  product: string;
  category: ProductCategory;
  count: number;
}

export interface ProductsByUserRecord {
  userId: number;
  user: string;
  product: string;
  category: ProductCategory;
  count: number;
}

export interface AttendanceBySpotRecord {
  spotId: number;
  spot: string;
  sessions: number;
  bathers: number;
  fishingBoats: number;
  pleasureBoats: number;
  sailBoats: number;
}

export interface PollutionComment {
  spotId: number;
  spot: string;
  date: string;
  comment: string;
}

/** Filtres communs des statistiques (dates au format AAAA-MM-JJ). */
export interface StatsFilter {
  spotId?: number;
  from?: string;
  to?: string;
}

/** Activité de l'utilisateur connecté (GET /activities/mine et /activities/:id). */
export interface MyActivity {
  id: number;
  spot: { id: number; name: string; address: string; slug: string | null };
  dateBegin: string;
  dateEnd: string;
  nbBathers: number;
  nbFishingBoat: number;
  nbPleasureBoat: number;
  nbSailBoat: number;
  products: string[];
  detectedProducts: string[];
  detectedOther: string;
}

export interface MyActivitiesPage {
  activities: MyActivity[];
  page: number;
  pageSize: number;
  total: number;
}

/** Erreur de champ renvoyée par l'API (400 INVALID_FIELD). */
export interface FieldError {
  field: string;
  message: string;
}

/** Informations légales publiques (GET /site-info) ; null = non renseigné. */
export interface LegalInfo {
  publisherName: string | null;
  director: string | null;
  contactEmail: string | null;
  hostName: string | null;
  hostAddress: string | null;
  hostPhone: string | null;
}

/** Vérificateur IA « Info ou intox ? » */
export type FactCheckCriterion =
  "sourceCredibility" | "evidence" | "logic" | "numeric" | "verifiability";
export type FactCheckVerdict = "fiable" | "trompeuse" | "a_verifier";
export type FactCheckFindingKind = "evidence" | "interpretation" | "unverified";
export type FactCheckSystemLimitation = "NO_WEB_SEARCH" | "NO_SOURCES_FOUND" | "SEARCH_ERROR";

export interface FactCheckStatus {
  enabled: boolean;
  webSearch: boolean;
  weights: Record<FactCheckCriterion, number>;
  thresholds: Record<string, number>;
  claimMin: number;
  claimMax: number;
}

export interface FactCheckEntities {
  numbers: string[];
  dates: string[];
  places: string[];
  absolutes: string[];
}

export interface FactCheckSource {
  id: string;
  url: string;
  title: string;
  domain: string;
  pageAge: string | null;
  excerpts: string[];
}

export interface FactCheckResult {
  id: number;
  createdAt: string;
  claim: string;
  lang: "fr" | "ar";
  model: string;
  webSearch: boolean;
  verdict: FactCheckVerdict;
  verdictRule: string;
  score: {
    overall: number;
    exact: number;
    breakdown: Array<{
      criterion: FactCheckCriterion;
      weight: number;
      score: number;
      contribution: number;
      explanation: string;
      sourceIds: string[];
    }>;
  };
  analysis: {
    summary: string;
    claims: string[];
    entities: FactCheckEntities;
    evidenceStatus: "supported" | "contradicted" | "mixed" | "insufficient";
    findings: Array<{ text: string; kind: FactCheckFindingKind; sourceIds: string[] }>;
    missingContext: string[];
    contradictions: Array<{ text: string; sourceIds: string[] }>;
    suspicious: string[];
    limitations: string[];
  };
  sources: FactCheckSource[];
  localSignals: FactCheckEntities;
  systemLimitations: FactCheckSystemLimitation[];
}

export interface FactCheckHistoryItem {
  id: number;
  claim: string;
  lang: "fr" | "ar";
  score: number;
  verdict: FactCheckVerdict;
  createdAt: string;
}

export interface FactCheckHistoryPage {
  page: number;
  pageSize: number;
  total: number;
  items: FactCheckHistoryItem[];
}
