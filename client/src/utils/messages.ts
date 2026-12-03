import { ApiError } from "../api/client";
import { fr } from "../i18n/fr";
import type { Locale, Messages } from "../i18n/types";

const AR_SERVER_FIELDS: Record<string, string> = {
  "champ requis": "هذا الحقل مطلوب",
  "adresse email invalide": "البريد الإلكتروني غير صالح",
  "les mots de passe ne correspondent pas": "كلمتا المرور غير متطابقتين",
  "doit être après la date de début": "يجب أن يكون بعد تاريخ البداية",
  "ne peut pas être dans le futur": "لا يمكن أن يكون في المستقبل",
  "doit contenir au moins une lettre ou un chiffre": "يجب أن يحتوي على حرف أو رقم واحد على الأقل",
};

/** Message à afficher pour une erreur quelconque. */
export function errorMessage(err: unknown, errors: Messages["errors"] = fr.errors): string {
  if (err instanceof ApiError) {
    if (err.code && err.code in errors) {
      return errors[err.code as keyof Messages["errors"]];
    }
    if (err.status === 400) return errors.badRequest;
    if (err.status >= 500) return errors.serverError;
    return err.message;
  }
  return errors.unexpected;
}

/**
 * Erreurs de champ de l'API indexées par nom de champ, pour les afficher
 * sous chaque champ du formulaire.
 */
export function fieldErrors(err: unknown, locale: Locale = "fr"): Record<string, string> {
  if (!(err instanceof ApiError)) return {};
  return Object.fromEntries(
    err.fields.map((f) => [
      f.field,
      locale === "ar" ? (AR_SERVER_FIELDS[f.message] ?? f.message) : f.message,
    ]),
  );
}
