/**
 * Validation des corps de requête, sans dépendance externe.
 *
 * Un schéma associe à chaque champ une règle. Une règle est une fonction
 * `(valeur) => ({ value })` ou `({ error })`. Le middleware `validateBody`
 * renvoie 400 avec la liste des champs invalides, sinon place les valeurs
 * nettoyées dans `req.validated`.
 */

const ok = (value) => ({ value });
const fail = (error) => ({ error });
const isMissing = (v) => v === undefined || v === null || v === "";

/**
 * Chaîne de caractères.
 * @param {{min?: number, max: number, trim?: boolean, optional?: boolean}} opts
 */
export function string({ min = 1, max, trim = true, optional = false }) {
  return (raw) => {
    if (isMissing(raw)) {
      return optional ? ok(null) : fail("champ requis");
    }
    if (typeof raw !== "string") {
      return fail("doit être une chaîne de caractères");
    }
    const value = trim ? raw.trim() : raw;
    if (value.length === 0) {
      return optional ? ok(null) : fail("champ requis");
    }
    if (value.length < min) {
      return fail(`au moins ${min} caractères`);
    }
    if (value.length > max) {
      return fail(`au plus ${max} caractères`);
    }
    return ok(value);
  };
}

/** Case à cocher obligatoire : la valeur doit être exactement true. */
export function accepted() {
  return (raw) => (raw === true ? ok(true) : fail("doit être accepté"));
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Adresse email (format simple, 128 caractères max comme le schéma). */
export function email({ max = 128 } = {}) {
  const base = string({ max });
  return (raw) => {
    const res = base(raw);
    if (res.error) return res;
    if (!EMAIL_REGEX.test(res.value)) {
      return fail("adresse email invalide");
    }
    return res;
  };
}

/**
 * Mot de passe : jamais tronqué ni « trimé ». bcrypt ignore tout ce qui
 * dépasse 72 octets, d'où la limite haute.
 */
export function password({ min = 1, max = 72 } = {}) {
  return (raw) => {
    if (isMissing(raw)) return fail("champ requis");
    if (typeof raw !== "string") return fail("doit être une chaîne de caractères");
    if (raw.length < min) return fail(`au moins ${min} caractères`);
    if (Buffer.byteLength(raw, "utf8") > max) return fail(`au plus ${max} octets`);
    return ok(raw);
  };
}

/**
 * Entier (nombre JSON ou chaîne de chiffres, ex. valeur d'un <input>).
 * @param {{min?: number, max?: number, optional?: boolean}} opts
 */
export function integer({ min = 0, max = Number.MAX_SAFE_INTEGER, optional = false } = {}) {
  return (raw) => {
    if (isMissing(raw)) {
      return optional ? ok(null) : fail("champ requis");
    }
    let value;
    if (typeof raw === "number") {
      value = raw;
    } else if (typeof raw === "string" && /^\s*-?\d+\s*$/.test(raw)) {
      value = Number(raw.trim());
    } else {
      return fail("doit être un nombre entier");
    }
    if (!Number.isInteger(value)) return fail("doit être un nombre entier");
    if (value < min || value > max) return fail(`doit être entre ${min} et ${max}`);
    return ok(value);
  };
}

/**
 * Date au format de la base : AAAAMMJJHHmm (12 chiffres), qui doit
 * correspondre à une date réelle.
 */
export function date12() {
  return (raw) => {
    if (isMissing(raw)) return fail("champ requis");
    if (typeof raw !== "string" || !/^\d{12}$/.test(raw.trim())) {
      return fail("format attendu : AAAAMMJJHHmm");
    }
    const v = raw.trim();
    const [y, mo, d, h, mi] = [
      +v.slice(0, 4),
      +v.slice(4, 6),
      +v.slice(6, 8),
      +v.slice(8, 10),
      +v.slice(10, 12),
    ];
    const date = new Date(Date.UTC(y, mo - 1, d, h, mi));
    if (
      date.getUTCFullYear() !== y ||
      date.getUTCMonth() !== mo - 1 ||
      date.getUTCDate() !== d ||
      date.getUTCHours() !== h ||
      date.getUTCMinutes() !== mi
    ) {
      return fail("date invalide");
    }
    return ok(v);
  };
}

/**
 * Tableau dont chaque élément respecte `rule`. Les doublons sont retirés.
 * @param {Function} rule
 * @param {{max?: number, optional?: boolean}} opts
 */
export function arrayOf(rule, { max = 50, optional = true } = {}) {
  return (raw) => {
    if (isMissing(raw)) {
      return optional ? ok([]) : fail("champ requis");
    }
    if (!Array.isArray(raw)) return fail("doit être une liste");
    if (raw.length > max) return fail(`au plus ${max} éléments`);
    const values = [];
    for (const item of raw) {
      const res = rule(item);
      if (res.error) return fail(`élément invalide : ${res.error}`);
      values.push(res.value);
    }
    return ok([...new Set(values)]);
  };
}

/**
 * Valide `body` selon `schema`.
 * @return {{values: object, errors: Array<{field: string, message: string}>}}
 */
export function validate(schema, body) {
  const values = {};
  const errors = [];
  for (const [field, rule] of Object.entries(schema)) {
    const res = rule(body[field]);
    if (res.error) {
      errors.push({ field, message: res.error });
    } else {
      values[field] = res.value;
    }
  }
  return { values, errors };
}

/**
 * Middleware de validation du corps JSON.
 * @param {object} schema règles par champ
 * @param {(values: object) => Array<{field: string, message: string}>} [check]
 *   vérifications entre champs, appelées si chaque champ est valide
 */
export function validateBody(schema, check) {
  return (req, res, next) => {
    const body = req.body;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      res.status(400).json({ code: "INVALID_BODY", error: "Corps JSON attendu" });
      return;
    }
    const { values, errors } = validate(schema, body);
    if (!errors.length && check) {
      errors.push(...check(values));
    }
    if (errors.length) {
      res.status(400).json({
        code: "INVALID_FIELD",
        error: "Données invalides",
        fields: errors,
      });
      return;
    }
    req.validated = values;
    next();
  };
}
