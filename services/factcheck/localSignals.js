/**
 * Repérage automatique, SANS IA, des éléments vérifiables d'un texte
 * (français ou arabe) : nombres, dates, lieux et formulations absolues.
 *
 * Déterministe et testable : il est affiché tel quel (« repérage
 * automatique ») et transmis au modèle comme indice, jamais comme preuve.
 */

/** Villes et plages côtières tunisiennes (complétées par les spots en base). */
export const KNOWN_PLACES = Object.freeze([
  "Tunisie",
  "Tunis",
  "Sousse",
  "Sfax",
  "Bizerte",
  "Monastir",
  "Mahdia",
  "Nabeul",
  "Hammamet",
  "Djerba",
  "Gabès",
  "Zarzis",
  "Tabarka",
  "Kélibia",
  "La Marsa",
  "Gammarth",
  "Raf Raf",
  "Kerkennah",
  "Boujaafar",
  "Bou Jaafar",
  "Port El Kantaoui",
  "Méditerranée",
  "تونس",
  "سوسة",
  "صفاقس",
  "بنزرت",
  "المنستير",
  "المهدية",
  "نابل",
  "الحمامات",
  "جربة",
  "قابس",
  "جرجيس",
  "طبرقة",
  "قليبية",
  "المرسى",
  "رفراف",
  "قرقنة",
  "بوجعفر",
  "المتوسط",
]);

// Lettre Unicode : sert de frontière de mot (\b ne gère pas l'arabe)
const L = "\\p{L}";
const word = (w) => `(?<![${L}])${w}(?![${L}])`;

const ABSOLUTE_FR = [
  "tout",
  "tous",
  "toute",
  "toutes",
  "toujours",
  "jamais",
  "aucun",
  "aucune",
  "personne",
  "rien",
  "totalement",
  "entièrement",
  "complètement",
  "définitivement",
  "certainement",
  "garanti",
  "garantie",
  "prouvé",
  "100\\s?%",
  "(?:le|la|les)\\s+plus",
  "(?:le|la|les)\\s+moins",
];
const ABSOLUTE_AR = [
  "كل",
  "جميع",
  "دائما",
  "دائماً",
  "أبدا",
  "أبداً",
  "مطلقا",
  "مطلقاً",
  "تماما",
  "تماماً",
  "نهائيا",
  "نهائياً",
  "الأكثر",
  "الأقل",
  "لا أحد",
  "مؤكد",
];

const ABSOLUTE_RE = new RegExp(
  [...ABSOLUTE_FR, ...ABSOLUTE_AR].map((w) => (w.includes("%") ? w : word(w))).join("|"),
  "giu",
);

// Chiffres latins ou arabo-indiens, décimales, pourcentages
const NUMBER_RE = /[0-9٠-٩]+(?:[.,٫][0-9٠-٩]+)*(?:\s?(?:%|٪|pour\s?cent))?/giu;

const MONTHS_FR =
  "janvier|février|fevrier|mars|avril|mai|juin|juillet|août|aout|septembre|octobre|novembre|décembre|decembre";
const DATE_RES = [
  // 12/07/2025, 12-07-2025
  /\b\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}\b/gu,
  // 12 juillet 2025, juillet 2025
  new RegExp(`(?:\\d{1,2}\\s+)?(?:${MONTHS_FR})(?:\\s+\\d{4})?`, "giu"),
  // années 1900-2099
  /(?<![0-9])(?:19|20)\d{2}(?![0-9])/gu,
  // repères temporels relatifs
  new RegExp(
    [
      "d'ici\\s+\\S+\\s+(?:ans?|mois|semaines?|jours?)",
      "cet\\s+été",
      "cette\\s+année",
      "l'an\\s+dernier",
      "l'année\\s+dernière",
      "aujourd'hui",
      "hier",
      "demain",
      "récemment",
      "في\\s+غضون\\s+\\S+",
      "خلال\\s+\\S+\\s+(?:سنوات|أشهر|أيام)",
      "هذا\\s+الصيف",
      "هذا\\s+العام",
      "العام\\s+الماضي",
      "اليوم",
      "أمس",
    ].join("|"),
    "giu",
  ),
];

/** Minuscules sans accents, pour comparer « Gabès » et « gabes ». */
function fold(text) {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

function unique(values, max = 20) {
  const seen = new Set();
  const out = [];
  for (const raw of values) {
    const value = raw.trim().replace(/\s+/g, " ");
    const key = fold(value);
    if (value && !seen.has(key)) {
      seen.add(key);
      out.push(value);
    }
    if (out.length >= max) break;
  }
  return out;
}

function matches(re, text) {
  return [...text.matchAll(re)].map((m) => m[0]);
}

/**
 * @param {string} text affirmation à analyser
 * @param {string[]} [extraPlaces] noms de lieux supplémentaires (spots en base)
 * @return {{numbers: string[], dates: string[], places: string[], absolutes: string[]}}
 */
export function extractLocalSignals(text, extraPlaces = []) {
  const source = typeof text === "string" ? text : "";
  const dates = unique(DATE_RES.flatMap((re) => matches(re, source)));
  const dateKeys = new Set(dates.map(fold));
  // Une année ou une date n'est pas comptée deux fois comme nombre
  const numbers = unique(matches(NUMBER_RE, source)).filter(
    (n) => ![...dateKeys].some((d) => d.includes(fold(n))),
  );

  const folded = fold(source);
  const places = unique(
    [...KNOWN_PLACES, ...extraPlaces]
      .filter((p) => typeof p === "string" && p.trim().length >= 3)
      .filter((p) => new RegExp(word(escapeRegExp(fold(p))), "u").test(folded)),
  );

  return {
    numbers,
    dates,
    places,
    absolutes: unique(matches(ABSOLUTE_RE, source)),
  };
}

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
