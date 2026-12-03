import type { MyActivity } from "../api/types";
import { fromDate12 } from "./dates";
import type { ActivityFormValues } from "./validateActivity";

/**
 * Activité de l'API -> valeurs du formulaire. Renvoie null si la session
 * s'étend sur plusieurs jours (le formulaire n'a qu'une date).
 */
export function activityToFormValues(a: MyActivity): ActivityFormValues | null {
  const begin = fromDate12(a.dateBegin);
  const end = fromDate12(a.dateEnd);
  if (!begin.date || begin.date !== end.date) return null;
  return {
    date: begin.date,
    timeBegin: begin.time,
    timeEnd: end.time,
    spotName: a.spot.name,
    spotAdress: a.spot.address,
    nbBathers: String(a.nbBathers),
    nbFishingBoat: String(a.nbFishingBoat),
    nbPleasureBoat: String(a.nbPleasureBoat),
    nbSailBoat: String(a.nbSailBoat),
    products: a.products,
    detectedProducts: a.detectedProducts,
    detectedOther: a.detectedOther,
  };
}
