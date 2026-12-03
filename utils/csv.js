/**
 * Génération de CSV pour Excel / LibreOffice (séparateur « ; », usage
 * français), avec protection contre l'injection de formules : une cellule
 * texte commençant par = + - @ ou une tabulation est préfixée d'une
 * apostrophe pour ne pas être exécutée par le tableur.
 */
export const CSV_SEPARATOR = ";";

/** Échappe une cellule. */
export function csvCell(value) {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") return String(value);
  let text = String(value);
  if (/^[=+\-@\t\r]/.test(text)) {
    text = "'" + text;
  }
  if (/[";\r\n]/.test(text)) {
    text = '"' + text.replace(/"/g, '""') + '"';
  }
  return text;
}

/**
 * Construit le contenu CSV (BOM UTF-8 pour Excel, fins de ligne CRLF).
 * @param {string[]} headers
 * @param {Array<Array>} rows
 */
export function toCsv(headers, rows) {
  const lines = [headers, ...rows].map((row) =>
    row.map(csvCell).join(CSV_SEPARATOR)
  );
  return "﻿" + lines.join("\r\n") + "\r\n";
}
