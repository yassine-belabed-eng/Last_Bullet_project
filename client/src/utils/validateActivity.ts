import { toDate12 } from "./dates";
import { slugify } from "./slug";
import type { ActivityPayload } from "../api/types";

/** Valeurs brutes du formulaire d'activité. */
export interface ActivityFormValues {
  date: string;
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

export const COUNT_FIELDS = [
  ["nbBathers", "Baigneurs"],
  ["nbFishingBoat", "Bateaux de pêche"],
  ["nbPleasureBoat", "Bateaux de plaisance"],
  ["nbSailBoat", "Voiliers"],
] as const;

export const OTHER_PRODUCT = "Autre";

export type ActivityErrors = Partial<
  Record<keyof ActivityFormValues | "dateBegin" | "dateEnd", string>
>;

/**
 * Valide le formulaire côté client (mêmes règles que le serveur) et
 * construit le corps de la requête. Renvoie les erreurs par champ.
 */
export function validateActivity(
  v: ActivityFormValues,
): { payload: ActivityPayload; errors: null } | { payload: null; errors: ActivityErrors } {
  const errors: ActivityErrors = {};

  const dateBegin = toDate12(v.date, v.timeBegin);
  const dateEnd = toDate12(v.date, v.timeEnd);
  if (!v.date) errors.date = "Indiquez la date de la session.";
  if (!v.timeBegin) errors.timeBegin = "Indiquez l'heure de début.";
  if (!v.timeEnd) errors.timeEnd = "Indiquez l'heure de fin.";
  if (dateBegin && dateEnd && dateEnd <= dateBegin) {
    errors.timeEnd = "L'heure de fin doit être après l'heure de début.";
  }

  const spotName = v.spotName.trim();
  if (!spotName) errors.spotName = "Indiquez le spot.";
  else if (spotName.length > 64) errors.spotName = "64 caractères maximum.";
  else if (!slugify(spotName))
    errors.spotName = "Le nom doit contenir au moins une lettre ou un chiffre.";

  const spotAdress = v.spotAdress.trim();
  if (!spotAdress) errors.spotAdress = "Indiquez l'adresse ou la plage.";
  else if (spotAdress.length > 126) errors.spotAdress = "126 caractères maximum.";

  const counts = {} as Record<(typeof COUNT_FIELDS)[number][0], number>;
  for (const [field] of COUNT_FIELDS) {
    const raw = v[field].trim();
    const n = Number(raw);
    if (raw === "" || !Number.isInteger(n) || n < 0 || n > 100000) {
      errors[field] = "Nombre entier entre 0 et 100 000.";
    } else {
      counts[field] = n;
    }
  }

  const detectedOther = v.detectedProducts.includes(OTHER_PRODUCT) ? v.detectedOther.trim() : "";
  if (v.detectedProducts.includes(OTHER_PRODUCT) && !detectedOther) {
    errors.detectedOther = "Précisez la pollution observée.";
  } else if (detectedOther.length > 255) {
    errors.detectedOther = "255 caractères maximum.";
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
