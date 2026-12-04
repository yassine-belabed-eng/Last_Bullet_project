import type { FactCheckVerdict } from "../../api/types";
import type { Locale } from "../../i18n/types";

/** Nombre au format de la langue (virgule décimale en français). */
export function formatNumber(value: number, locale: Locale, digits = 2): string {
  return value.toLocaleString(locale === "ar" ? "ar-TN" : "fr-FR", {
    maximumFractionDigits: digits,
  });
}

/** Remplace {nom} dans un message. */
export function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? String(values[key]) : match,
  );
}

/** Couleur Bootstrap d'un verdict. */
export function verdictVariant(verdict: FactCheckVerdict): "success" | "danger" | "warning" {
  if (verdict === "fiable") return "success";
  if (verdict === "trompeuse") return "danger";
  return "warning";
}

/** Couleur d'une note de 0 à 100. */
export function scoreVariant(score: number): "success" | "warning" | "danger" {
  if (score >= 70) return "success";
  if (score >= 40) return "warning";
  return "danger";
}
