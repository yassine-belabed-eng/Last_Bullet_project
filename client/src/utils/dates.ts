import { fr } from "../i18n/fr";
import type { Messages } from "../i18n/types";

/** "2023-06-01" + "10:30" -> "202306011030" (format de l'API). */
export function toDate12(date: string, time: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}/.test(time)) return "";
  return date.replace(/-/g, "") + time.slice(0, 5).replace(":", "");
}

/** Date du jour au format des champs <input type="date"> (heure locale). */
export function todayIso(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** "2020-03" -> "mars 2020" (ou "مارس 2020") */
export function formatMonth(month: string, months: Messages["months"] = fr.months): string {
  const [year, m] = month.split("-");
  return `${months[Number(m) - 1] ?? m} ${year}`;
}

/** "202306011030" -> { date: "2023-06-01", time: "10:30" } (champs du formulaire). */
export function fromDate12(value: string): { date: string; time: string } {
  if (!/^\d{12}$/.test(value)) return { date: "", time: "" };
  return {
    date: `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)}`,
    time: `${value.slice(8, 10)}:${value.slice(10, 12)}`,
  };
}

/** "202306011030" -> "01/06/2023" */
export function formatDay12(value: string): string {
  return `${value.slice(6, 8)}/${value.slice(4, 6)}/${value.slice(0, 4)}`;
}

/** Début et fin AAAAMMJJHHmm -> "01/06/2023 10:30–12:00" */
export function formatRange12(begin: string, end: string): string {
  const { time: t1 } = fromDate12(begin);
  const { time: t2 } = fromDate12(end);
  const sameDay = begin.slice(0, 8) === end.slice(0, 8);
  return sameDay
    ? `${formatDay12(begin)} ${t1}–${t2}`
    : `${formatDay12(begin)} ${t1} – ${formatDay12(end)} ${t2}`;
}

/** Date et heure locales actuelles au format AAAAMMJJHHmm. */
export function nowDate12(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${todayIso(now).replace(/-/g, "")}${pad(now.getHours())}${pad(now.getMinutes())}`;
}

/** "2023-06-01" -> "01/06/2023" */
export function formatIsoDay(value: string): string {
  const [y, m, d] = value.split("-");
  return `${d}/${m}/${y}`;
}
