/** Utilisateur connecté, tel que renvoyé par /api/v1/auth/*. */
export interface User {
  email: string;
  firstName: string;
  lastName: string;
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
