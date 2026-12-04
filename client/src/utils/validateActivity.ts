import { nowDate12, toDate12 } from "./dates";
import { slugify } from "./slug";
import type { ActivityPayload } from "../api/types";
import { fr } from "../i18n/fr";
import type { Messages } from "../i18n/types";

/** Valeurs brutes du formulaire d'activité. */
export interface ActivityFormValues {
  date: string;
  endDate: string;
  timeBegin: string;
  timeEnd: string;
  spotName: string;
  spotAdress: string;
  nbBathers: string;
  nbFishingBoat: string;
  nbPleasureBoat: string;
  nbSailBoat: string;
  products: string[];
  detectedProducts: string[];
  detectedOther: string;
}

export const COUNT_FIELDS = ["nbBathers", "nbFishingBoat", "nbPleasureBoat", "nbSailBoat"] as const;

export const OTHER_PRODUCT = "Autre";

export type ActivityErrors = Partial<Record<keyof ActivityFormValues | "dateBegin" | "dateEnd", string>>;

/**
 * Valide le formulaire côté client (mêmes règles que le serveur) et
 * construit le corps de la requête. Renvoie les erreurs par champ.
 */
export function validateActivity(
  v: ActivityFormValues,
  messages: Messages["validation"] = fr.validation,
  now: Date = new Date(),
): { payload: ActivityPayload; errors: null } | { payload: null; errors: ActivityErrors } {
  const errors: ActivityErrors = {};

  const dateBegin = toDate12(v.date, v.timeBegin);
  const endDate = v.endDate || v.date;
  const dateEnd = toDate12(endDate, v.timeEnd);
  if (!v.date) errors.date = messages.dateRequired;
  if (!v.timeBegin) errors.timeBegin = messages.timeBeginRequired;
  if (!v.timeEnd) errors.timeEnd = messages.timeEndRequired;
  // Le serveur refuse aussi les dates futures (heure de Tunis, tolérance de 10 min)
  const limit = nowDate12(now);
  if (endDate && endDate < v.date) {
    errors.endDate = messages.endDateBeforeBegin;
  } else if (v.date && v.date.replace(/-/g, "") > limit.slice(0, 8)) {
    errors.date = messages.dateFuture;
  } else if (dateBegin && dateBegin > limit) {
    errors.timeBegin = messages.dateFuture;
  } else if (dateBegin && dateEnd && dateEnd <= dateBegin) {
    errors.timeEnd = messages.timeEndAfterBegin;
  } else if (dateEnd && dateEnd > limit) {
    errors.timeEnd = messages.dateFuture;
  }

  const spotName = v.spotName.trim();
  if (!spotName) errors.spotName = messages.spotRequired;
  else if (spotName.length > 64) errors.spotName = messages.spotMax;
  else if (!slugify(spotName)) errors.spotName = messages.spotAlnum;

  const spotAdress = v.spotAdress.trim();
  if (!spotAdress) errors.spotAdress = messages.spotAddressRequired;
  else if (spotAdress.length > 126) errors.spotAdress = messages.spotAddressMax;

  const counts = {} as Record<(typeof COUNT_FIELDS)[number], number>;
  for (const field of COUNT_FIELDS) {
    const raw = v[field].trim();
    const n = Number(raw);
    if (raw === "" || !Number.isInteger(n) || n < 0 || n > 100000) {
      errors[field] = messages.countInteger;
    } else {
      counts[field] = n;
    }
  }

  const detectedOther = v.detectedProducts.includes(OTHER_PRODUCT) ? v.detectedOther.trim() : "";
  if (v.detectedProducts.includes(OTHER_PRODUCT) && !detectedOther) {
    errors.detectedOther = messages.otherRequired;
  } else if (detectedOther.length > 255) {
    errors.detectedOther = messages.otherMax;
  }

  if (Object.keys(errors).length > 0) return { payload: null, errors };
  return {
    errors: null,
    payload: {
      dateBegin,
      dateEnd,
      spotName,
      spotAdress,
      ...counts,
      products: v.products,
      detectedProducts: v.detectedProducts,
      detectedOther,
    },
  };
}
