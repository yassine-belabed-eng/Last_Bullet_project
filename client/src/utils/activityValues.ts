import type { MyActivity } from "../api/types";
import { fromDate12 } from "./dates";
import type { ActivityFormValues } from "./validateActivity";

/**
 * Activité de l'API -> valeurs du formulaire, y compris les sessions de nuit.
 */
export function activityToFormValues(a: MyActivity): ActivityFormValues {
  const begin = fromDate12(a.dateBegin);
  const end = fromDate12(a.dateEnd);
  return {
    date: begin.date,
    endDate: end.date,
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
