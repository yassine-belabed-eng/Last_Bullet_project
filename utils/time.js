/** Fuseau horaire de référence des dates saisies (heure locale des plages). */
export function appTimeZone(env = process.env) {
  return env.APP_TIMEZONE || "Africa/Tunis";
}

/**
 * Date et heure actuelles au format de la base (AAAAMMJJHHmm), dans le
 * fuseau de l'application. `offsetMinutes` décale le résultat (tolérance).
 */
export function nowDate12({ offsetMinutes = 0, timeZone = appTimeZone(), now = Date.now() } = {}) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(now + offsetMinutes * 60_000));
  const get = (type) => parts.find((p) => p.type === type).value;
  return `${get("year")}${get("month")}${get("day")}${get("hour")}${get("minute")}`;
}
